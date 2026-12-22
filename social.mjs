import {validatePictures} from './pictures.mjs'
import {fleet,validateGenerators} from './fleet.mjs'
import {authorize,metadata,initial,updateRights,effective,labels} from './permissions.mjs'
import {returnAccess,mayReturn,resolveReturn,portalList,installPortals,verifyPortals,exits} from './portals.mjs'
import {navigation,deleteRoom,enabled} from './connections.mjs'
import {reconcile} from './reservas.mjs'
import {puestos} from './puestos.mjs'
import Plan from './public/plan.js'
import {isDeepStrictEqual as same} from 'node:util'
import {randomUUID} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'

// Un salón nuevo mide 18 × 8 salvo que la puerta pida otro tamaño (ancho × alto en casillas).
function circuitGenerators(d){
 const {box}=Plan.circuit(d)
 return [Plan.carGenerator([Plan.index(box.x,box.y,d)])]
}
function newRoom(id,parent,size){
 const d=size===Plan.trackSize?size:id>1&&size&&Plan.fits(size[0],size[1])&&(size[0]!==18||size[1]!==8)?Plan.shape(size[0],size[1]):Plan.base
 return {id,parent,meetings:Plan.defaults(id),rev:0,name:id===0?'Planta baja':id===1?'Taller':'Salón '+id,
  cells:id===1?Plan.initial():Array(d.size).fill(1),areas:Plan.initialAreas(id,d),gates:{},
  ...(d===Plan.trackSize?{generators:circuitGenerators(d)}:{}),
  ...(d===Plan.base?{}:{ancho:d.w,alto:d.h,entrada:d.start})}
}
// Las pistas son planos generados y protegidos. Ampliar también las existentes
// al cargar el mundo sin cambiar los identificadores ni los permisos de acceso.
export function expandCircuits(world){
 const d=Plan.trackSize
 for(const r of Object.values(world.rooms)){
  if(!r.track)continue
  const old=Plan.of(r)
  if(old.w!==22||old.h!==12){
   // Un plano vacío guardado intencionalmente no debe regenerar los boxes.
   r.generators??=circuitGenerators(old)
   continue
  }
  for(const source of Object.values(world.rooms))for(const a of source.portals||[]){
   if(a.target!==r.id||a.arrival==null)continue
   const x=a.arrival%old.w,y=Math.floor(a.arrival/old.w)
   a.arrival=Math.floor((x+.5)*d.w/old.w)+d.w*Math.floor((y+.5)*d.h/old.h)
  }
  Object.assign(r,{ancho:d.w,alto:d.h,entrada:d.start,generators:circuitGenerators(d),cells:Array(d.size).fill(1),areas:Array(d.size).fill(0)})
 }
}
export function demoWorld(){
 const base=newRoom(0,null),workshop=newRoom(1,0),large=newRoom(2,1,[30,14]),race=newRoom(3,1,Plan.trackSize)
 for(const i of [115,117])workshop.cells[i]=61
 workshop.gates={115:2,117:3}
 large.name='Estudio libre';race.name='Circuito GP';race.track=true;race.meetings=[]
 const small=newRoom(4,2,[8,6]),hall=newRoom(5,2,[40,24])
 small.name='Reunión chica';small.meetings=[7];hall.name='Gran salón'
 large.gates={373:4,375:5}
 for(const i of [373,375])large.cells[i]=61
 large.spaces={1:{kind:'common',owner:null,name:'Diseño'},2:{kind:'common',owner:null,name:'Producto'}}
 for(let y=1;y<=4;y++)for(let x=9;x<21;x++){
  const i=y*30+x
  large.areas[i]=x<15?1:2
  large.cells[i]=x<15?3:4
 }
 return {next:6,rooms:{0:base,1:workshop,2:large,3:race,4:small,5:hall}}
}
// La decoración puede cambiar colisiones, pero no los límites de voz, chat o pantalla.
function sameSpacesAndAccess(a,b){
 const before=Plan.of(a),after=Plan.of(b)
 return before.w===after.w&&before.h===after.h&&(before.start===after.start||a.returnAccess===null)
  &&same(a.areas,b.areas)&&same(a.meetings,b.meetings)
  &&same(returnAccess(a),returnAccess(b))&&same(portalList(a),portalList(b))
}
function sameDecoration(a,b){
 const layer=(list)=>list?.some(Boolean)?list:null
 return same(a.cells,b.cells)&&same(layer(a.items),layer(b.items))&&same(layer(a.tiles),layer(b.tiles))
  &&same(a.details||{},b.details||{})
}
export function social({art,users,send,syncChat,planFile,saved,persist,profiles,records,catalog=()=>new Map()}){
 let world={next:2,rooms:{0:newRoom(0,null),1:newRoom(1,0)}}
 if(!saved&&!persist&&planFile&&existsSync(planFile))saved=JSON.parse(readFileSync(planFile,'utf8'))
 if(saved){
  if(Array.isArray(saved)&&Plan.valid(saved))world.rooms[1].cells=saved
  else if(saved?.rooms?.[0]&&saved.rooms[1]&&Object.values(saved.rooms).every(r=>Plan.valid(r.cells,r.areas,undefined,Plan.of(r))))world=saved
  else throw Error('Plano inválido')
 }
 expandCircuits(world)
 for(const r of Object.values(world.rooms)){
  r.meetings??=Plan.defaults(r.id)
  // Las sesiones LAN se crean con identificadores temporales en cada arranque.
  if(!persist)for(const s of Object.values(r.spaces||{}))s.owner=null
 }
 const report=reconcile(world,records,catalog())
 world=report.world
 const review=new Set(report.review.map(r=>r.room))
 if(report.review.length)console.warn('Puestos para revisar antes de editar:',report.review.length)
 let policy=world.rooms[0].policy??initial()
 for(const [role,defaults] of Object.entries(initial().roles))policy.roles[role].upload??=defaults.upload
 const role=p=>users.get(p.id)?.editor?'Admin':policy.members[p.id]?.role||'Miembro'
 const nav=navigation(()=>world,(p,r,tile)=>!r.portals||r.portals.some(a=>a.tiles[0]===tile&&a.roles.includes(role(p))),(p,r)=>mayReturn(r,role(p)))
 const destinations=(p,admin)=>{
  const rights=effective(policy,p.id,admin)
  return rights.build&&(rights.doors||rights.remove)?Object.values(world.rooms).map(r=>({id:r.id,name:r.name,rev:r.rev,w:Plan.of(r).w,h:Plan.of(r).h})):[]
 }
 const permits=(p,admin)=>({role:role(p),rights:effective(policy,p.id,admin),destinations:destinations(p,admin),...(admin?{labels,policy}:{})})
 const links=new Map(),doors=new Map()
 const room=p=>world.rooms[p.floor]
 const shape=p=>Plan.of(room(p))
 const modular=p=>Plan.modular(p.floor,shape(p))
 // Durante la escritura en Supabase, evitar que alguien entre en una casilla que se va a bloquear.
 let decorating=null
 const freeAfter=(r,i)=>decorating?.id!==r.id||walkable(decorating,i)
 function sameSeat(r,next,i){
  const a=cover(r).seats.get(i),b=cover(next).seats.get(i)
  return a&&b&&a.key===b.key&&a.x===b.x&&a.y===b.y
 }
 function spawn(){
  const r=world.rooms[0],d=Plan.of(r)
  if(!Plan.modular(0,d))return
  const blocked=cover(r).blocked
  const occupied=new Set([...users.values()].filter(u=>!u.person.floor).map(u=>Plan.index(u.person.x,u.person.y,d)))
  const access=new Set(Object.keys(exits(world,0,'Admin')).map(Number))
  const candidates=r.cells.map((_,i)=>i).filter(i=>Plan.walk(r.cells[i])&&i!==d.start&&!blocked.has(i)&&freeAfter(r,i)&&!access.has(i)&&!r.meetings.includes(r.areas[i]||7))
  const dist=i=>Math.abs(i%d.w-d.start%d.w)+Math.abs(Math.floor(i/d.w)-Math.floor(d.start/d.w)+2)
  candidates.sort((a,b)=>dist(a)-dist(b))
  const [x,y]=Plan.center(candidates.find(i=>!occupied.has(i))??candidates[0]??d.start,d)
  return [Math.max(18,Math.min(Plan.pixels(d).W-18,x)),y]
 }
 // Capas del catálogo: lo que bloquea el paso y los escritorios extra de cada salón.
 // Evitar reconstruir las colisiones de todas las oficinas por cada paso.
 const footprints=new WeakMap()
 function cover(r){
  if(footprints.has(r))return footprints.get(r)
  const value=Plan.cover(r.items,catalog(),Plan.of(r))
  if(!r.items?.some(code=>code>0))footprints.set(r,value)
  return value
 }
 const walkable=(r,i)=>Plan.walk(r.cells[i])&&!cover(r).blocked.has(i)
 const isDesk=(r,i)=>Number.isInteger(i)&&(Plan.desk(r.cells[i])||cover(r).desks.has(i))
 const locks=p=>{if(!doors.has(p.floor))doors.set(p.floor,{});return doors.get(p.floor)}
 const near=(a,b)=>Plan.near(room(a).areas,a,b,room(a).meetings,shape(a))
 const zone=p=>Plan.zone(room(p).areas,p,room(p).meetings,shape(p))
 const tell=(id,data)=>{const u=users.get(id);if(u)send(u.ws,data)}
 const notice=(p,error)=>tell(p.id,{type:'warning',error})
 const assigned=p=>Object.values(world.rooms).flatMap(r=>Object.entries(r.spaces||{}).filter(([,s])=>s.owner===p.id).map(([zone,s])=>{
  return {room:r.id,roomName:r.name,name:s.name,zone:+zone,door:nav.first(p,r.id)}
 }))
 const seats=puestos({profiles,records,users,send,room:id=>world.rooms[id],isDesk,save:persist,notice})
 // Serializar reservas con las publicaciones evita leer el plano a mitad de un traslado.
 let pending=Promise.resolve(),publishing=false
 function write(p,action){
  if(!persist)return action()
  pending=pending.then(action).catch(e=>{
   console.warn(e.message)
   notice(p,'No se pudo guardar el cambio. Intentá de nuevo.')
   tell(p.id,{type:'desks',...seats.state(p)})
  })
  return pending
 }
 const here=p=>[...users.values()].filter(u=>u.person.floor===p.floor)
 function local(p,data,except){for(const u of here(p))if(u!==except)send(u.ws,data)}
 function view(p,floor){
  if(p.floor===floor)return {...p,roomName:room(p).name}
  const {id,name,look,status}=p
  return {id,name,look,status,floor:p.floor,roomName:room(p).name}
 }
 function connections(p){
  const r=room(p),gates={}
  const triggers=exits(world,r.id,role(p))
  for(const [i,a] of Object.entries(triggers))if(a.open&&a.anchor===+i)gates[i]=world.rooms[a.target].name
  return {gates,triggers,accessAreas:portalList(r),doorTargets:r.gates,closedDoors:r.closedDoors||[],returnSettings:returnAccess(r),exitName:mayReturn(r,role(p))?world.rooms[nav.back(p).from].name:''}
 }
 const vehicles=fleet({world:()=>world,local,notice,announce,zone,role,allowed,walkable,moveTo(p,dx,dy){
  for(let i=1;i<=12;i++){
   const x=p.x+dx*i/12,y=p.y+dy*i/12
   if(!inside(p,x,y)||!allowed(p,x,y)||zone({...p,x,y})!==zone(p))return false
  }
  p.x+=dx;p.y+=dy
  tell(p.id,{type:'reset',x:p.x,y:p.y})
  local(p,{type:'move',id:p.id,x:p.x,y:p.y,dir:p.dir},users.get(p.id))
  routes()
  return true
 }})
 function layout(p){
  const r=room(p)
  const d=Plan.of(r)
  const spaces=Object.fromEntries(Object.entries(r.spaces||{}).map(([key,s])=>[key,{...s,ownerName:s.owner?seats.directory().find(a=>a.id===s.owner)?.name:null}]))
  return {generators:r.generators||[],pictures:r.pictures||[],cars:vehicles.parked(r.id),...vehicles.status(r.id),spaces,operation:r.operation,format:r.format||1,details:r.details||{},track:!!r.track,size:{w:d.w,h:d.h,start:d.start},meetings:r.meetings,cells:r.cells,areas:r.areas,tiles:r.tiles||null,items:r.items||null,rev:r.rev,roomName:r.name,locks:locks(p),...connections(p)}
 }
 function arrived(p){
  for(const u of users.values()){
   if(u.person===p)send(u.ws,{type:'enter',mine:assigned(p),...layout(p),...seats.state(p),people:here(p).map(v=>view(v.person,p.floor))})
   else send(u.ws,{type:'floor',person:view(p,u.person.floor)})
  }
  routes()
 }
 function routes(){
  const wanted=new Set()
  for(const {person:a} of users.values()){
   if(!a.mic&&!a.cast)continue
   for(const {person:b} of users.values()){
    if(a===b||!near(a,b))continue
    for(const kind of ['mic','cast']){
     if(!a[kind])continue
     const key=a.id+b.id+kind
     wanted.add(key)
     if(links.has(key))continue
     const pipe={type:'pipe',key:randomUUID(),from:a.id,to:b.id,kind}
     links.set(key,pipe)
     tell(b.id,pipe);tell(a.id,pipe)
    }
   }
  }
  for(const [k,pipe] of links)if(!wanted.has(k)){
   links.delete(k)
   for(const id of [pipe.from,pipe.to])tell(id,{type:'cut',key:pipe.key})
  }
 }
 function announce(p){
  local(p,{type:'presence',id:p.id,mic:p.mic,cast:p.cast,look:p.look,desk:p.desk,tint:p.tint,scarf:p.scarf,shirt:p.shirt,glasses:p.glasses,sitting:p.sitting??null,car:p.car??null,carDir:p.car?p.dir:undefined,carHeading:p.car?p.heading:undefined,carDesign:p.carDesign??null,hovering:!!p.hovering,racing:!!p.racing,checkpoint:p.checkpoint||0,lap:p.lap||null})
 }
 function clearDrive(p){delete p.heading;delete p.slip;delete p.braking}
 function release(p){
  clearDrive(p)
  p.sitting=null;p.racing=false;p.checkpoint=0;p.lap=null;delete p.started
 }
 function leave(p){
  const keys=locks(p)
  for(const [k,id] of Object.entries(keys))if(id===p.id){
   delete keys[k];local(p,{type:'locks',locks:keys})
  }
 }
 function home(){const [x,y]=spawn()||[288,184];return {floor:0,x,y}}
 function join(p){
  p.car=null;p.carDesign=null;p.hovering=false;release(p);p.floor??=0
  if(!room(p))Object.assign(p,home())
  p.mic=false;p.cast=false;p.tint??=0
  const i=Plan.index(p.x,p.y,shape(p))
  if(modular(p)&&(!inside(p,p.x,p.y)||!walkable(room(p),i)||!freeAfter(room(p),i))||locks(p)[zone(p)])Object.assign(p,home())
  seats.join(p)
  return {mine:assigned(p),...layout(p),...seats.state(p)}
 }
 function moved(p,old,changed=true){
  if(changed&&p.sitting!=null){p.sitting=null;announce(p)}
  if(p.racing&&room(p).track){
   const {targets,radius}=Plan.circuit(shape(p))
   const [x,y]=targets[p.checkpoint]
   // La meta se cruza hacia la izquierda. El radio de los controles no adelanta el tiempo.
   const finish=p.checkpoint===targets.length-1
   const passed=finish?p.x<=x&&p.x>=x-90&&Math.abs(p.y-y)<=radius:Math.hypot(p.x-x,p.y-y)<=radius+5
   if(passed){
    if(++p.checkpoint===targets.length){
     // La misma marca de tiempo cierra una vuelta y abre la siguiente.
     const now=Date.now()
     p.lap=now-p.started;p.started=now;p.checkpoint=0
    }
    announce(p)
   }
  }
  if(zone(p)!==old){leave(p);if(p.cast){p.cast=false;announce(p)}syncChat(p)}
  routes()
 }
 function allowed(p,x,y){
  if(p.racing&&!Plan.road(x,y,shape(p)))return false
  if(modular(p)){
   const i=Plan.index(x,y,shape(p))
   if(!walkable(room(p),i)||!freeAfter(room(p),i))return false
   const seat=cover(room(p)).seats.get(i)
   if(seat&&Plan.entersSeat(p,x,y,seat)&&here(p).some(u=>u.person!==p&&u.person.sitting===i))return false
  }
  const dest=zone({floor:p.floor,x,y})
  return !locks(p)[dest]||dest===zone(p)
 }
 function cross(p,m){
  const r=room(p),d=shape(p),idx=Plan.index(p.x,p.y,d)
  const edge=exits(world,p.floor,role(p))[idx]
  const tile=edge?idx:Plan.gate(p,r.cells,d)
  if(p.racing)return notice(p,'Detené la vuelta antes de salir.')
  if(m.from!==p.floor||tile<0||tile!==m.tile)return notice(p,'Acercate a la puerta para cruzar.')
  const returning=!edge&&tile===d.start
  if(returning&&!mayReturn(r,role(p)))return notice(p,'Ese acceso de retorno no está disponible.')
  if(!returning&&!edge?.open)return notice(p,'Esta puerta está deshabilitada o tu rol no tiene acceso.')
  const entry=nav.back(p)
  const next=returning?entry.from:edge.target
  const dest=world.rooms[next]
  if(!dest)return
  const there=Plan.of(dest)
  const portal=(returning?entry.tile:edge.arrival)??there.start
  const [x,y]=!Plan.modular(next,there)&&portal===there.start?[288,276]:Plan.center(portal,there)
  const pos={x:Math.max(18,Math.min(Plan.pixels(there).W-18,x)),y,floor:next}
  if(!freeAfter(dest,portal))return notice(p,'Se está modificando la llegada. Volvé a intentar.')
  if(locks(pos)[zone(pos)])return notice(p,'La sala está cerrada.')
  nav.travel(p,edge?.anchor??tile,next,returning||edge.both)
  leave(p);release(p);p.cast=false
  Object.assign(p,pos);seats.locate(p);arrived(p);syncChat(p)
 }
 // Forma nueva pedida al publicar: ancho × alto y un corrimiento de todo el contenido (dx, dy casillas).
 // Para reemplazar el dibujo fijo se requiere la conversión explícita desde el constructor.
 function reshaped(r,m){
  const from=Plan.of(r),dx=m.mover?.dx??0,dy=m.mover?.dy??0
  const w=m.ancho??from.w,h=m.alto??from.h
  if(r.track||!Plan.modular(r.id,from)&&!m.campus)return w===from.w&&h===from.h&&!dx&&!dy?{from,to:from,dx,dy}:null
  if(w<from.w||h<from.h||!Plan.fits(w,h)||!Number.isInteger(dx)||!Number.isInteger(dy))return null
  const start=Plan.remap(from.start,from,Plan.shape(w,h),dx,dy)
  return start<0&&r.returnAccess!==null?null:{from,to:Plan.shape(w,h,start),dx,dy}
 }
 function changePermissions(p,m){
  if(users.get(p.id)?.person!==p||!users.get(p.id)?.editor)return notice(p,'Solo administración puede modificar los permisos.')
  let next
  try{next=updateRights(policy,m,new Set(seats.directory().map(a=>a.id)))}
  catch(e){return notice(p,e.message)}
  const copy=structuredClone(world)
  next.audit=[{actor:p.name,target:m.member?seats.directory().find(a=>a.id===m.member)?.name:m.role,
   role:m.role,at:Date.now(),rules:m.member?next.members[m.member].rules:next.roles[m.role]},...(policy.audit||[])].slice(0,40)
  copy.rooms[0].policy=next
  copy.rooms[0].epoch=(world.rooms[0].epoch||0)+1
  function apply(){
   world=copy;policy=next
   for(const {person:q,editor} of users.values())tell(q.id,{type:'rights',...permits(q,editor),...connections(q)})
  }
  if(persist)return persist(copy,new Map(),p,0).then(apply)
  try{
   if(planFile){writeFileSync(planFile+'.tmp',JSON.stringify(copy));renameSync(planFile+'.tmp',planFile)}
   apply()
  }catch{notice(p,'No se pudieron guardar los permisos.')}
 }
 function publish(p,m,host){
  const r=room(p)
  if(users.get(p.id)?.person!==p)return
  if(m.format===2&&r.items?.some((code,i)=>code>0&&!catalog().has(code)&&m.items?.[i]===code))
   return notice(p,'Hay piezas del catálogo que todavía no están disponibles.')
  if(review.has(r.id))return notice(p,'Hay reservas ambiguas en este salón. Revisá las asignaciones antes de publicar.')
  if(r.track){
   if(m.format!==2||!Array.isArray(m.generators))return notice(p,'En el circuito solo podés editar generadores.')
   // El resto del circuito se conserva aunque llegue un plano manipulado.
   m={format:2,floor:m.floor,rev:m.rev,operation:m.operation,generators:m.generators,items:r.items,cells:r.cells,areas:r.areas,meetings:r.meetings,tiles:r.tiles,details:r.details}
  }
  if(r.format===2&&m.format!==2)return notice(p,'Actualizá Nexo antes de editar este plano.')
  if(m.rev!==r.rev||m.floor!==r.id)return notice(p,'Cambió el plano. Volvé a abrir el constructor.')
  if(m.campus&&(!host||r.id||Plan.modular(0,Plan.of(r))||m.ancho!==40||m.alto!==24||Object.keys(r.gates).length||Object.values(r.spaces||{}).some(s=>s.owner)))return notice(p,'Revisá la planta baja y las asignaciones antes de convertirla.')
  const s=reshaped(r,m)
  if(!s)return notice(p,'Ese tamaño no entra: va de '+Plan.limits.min.join(' × ')+' a '+Plan.limits.max.join(' × ')+' casillas y la entrada tiene que quedar adentro.')
  const d=s.to
  if(!Array.isArray(m.cells)||!Array.isArray(m.areas)||m.cells.length!==d.size||
   [m.tiles,m.items].some(layer=>layer!=null&&!Array.isArray(layer)))return notice(p,'Plano incompleto.')
  const rights=effective(policy,p.id,host)
  const mayEdit=rights.build&&rights.doors
  let back
  if(Plan.modular(r.id,d)){
   try{back=resolveReturn(r,m,s,mayEdit,catalog())}catch(e){return notice(p,e.message)}
  }
  const layers=Plan.modular(r.id,d)?Plan.cleanLayers(m.cells,m.tiles,m.items,catalog(),d):m.tiles?.some(Boolean)||m.items?.some(Boolean)?null:{}
  if(layers&&m.format===2)for(const k of ['tiles','items']){
   const prev=Plan.reshape(r[k]||[],s.from,d,s.dx,s.dy)
   if(m[k]?.some((code,i)=>code>0&&(!catalog().has(code)||catalog().get(code).archived&&code!==prev[i])))
    return notice(p,'El catálogo cambió. Quitá las piezas retiradas antes de publicar.')
  }
  if(!layers)return notice(p,'Revisá los elementos del catálogo: no pueden superponerse ni tapar puertas, muebles o la entrada.')
  if(!Plan.valid(m.cells,m.areas,undefined,d)||!Plan.valid(m.cells,m.areas,Plan.cover(layers.items,catalog(),d).blocked,d)||m.cells.some((v,i)=>v>=60&&m.areas[i]||!Plan.modular(r.id,d)&&v!==1&&v!==61))return notice(p,'Revisá los accesos, las puertas y los caminos.')
  const copy=structuredClone(world),edit=copy.rooms[r.id]
  if(m.format===2){
   edit.format=2
   edit.operation={actor:p.id,id:typeof m.operation==='string'&&/^[a-f0-9-]{36}$/.test(m.operation)?m.operation:randomUUID()}
  }
  copy.rooms[0].epoch=(world.rooms[0].epoch||0)+1
  const removed=new Set(),affected=new Set()
  if(back!==undefined)edit.returnAccess=back
  if(m.portals!==undefined){
   try{installPortals(copy,edit,r,m,s,mayEdit,newRoom)}catch(e){return notice(p,e.message)}
  }else{
   if(r.portals)return notice(p,'Actualizá Nexo para editar los accesos.')
   const gates={},closed=new Set()
   for(const [i,id] of Object.entries(r.gates)){
    const j=Plan.remap(Number(i),s.from,d,s.dx,s.dy)
    if(j<0||m.cells[j]<60){
     if(!mayEdit&&m.deleteRoom?.id!==id)return notice(p,'No podés eliminar puertas.')
     continue
    }
    if(m.puertas?.[j]!=null){
     if(!mayEdit)return notice(p,'No podés reemplazar puertas.')
     continue
    }
    gates[j]=id
    if(!enabled(r,i))closed.add(j)
   }
   edit.gates=gates
   edit.closedDoors=[...closed]
   edit.cells=m.cells.slice()
   for(const [i,v] of m.cells.entries())if(v>=60&&!Object.hasOwn(edit.gates,i)){
    const dest=m.doorTargets?.[i]

    if(!mayEdit)return notice(p,'No podés crear puertas.')
    if(dest!=null){
     if(!Number.isInteger(dest)||dest===r.id||!copy.rooms[dest]||dest>=world.next)
      return notice(p,'Elegí otro salón existente.')
     edit.gates[i]=dest
     continue
    }
    const id=copy.next++,size=m.puertas?.[i]
    if(size!=null&&(!Array.isArray(size)||size.length!==2||!Plan.fits(...size)))return notice(p,'Tamaño de salón inválido.')
    const track=Array.isArray(m.trackDoors)&&m.trackDoors.includes(i)
    edit.gates[i]=id
    const child=copy.rooms[id]=newRoom(id,r.id,track?Plan.trackSize:Array.isArray(size)?size:null)
    if(track){child.track=true;child.name='Circuito';child.meetings=[]}
    if(typeof m.doorNames?.[i]==='string'&&m.doorNames[i].trim())child.name=m.doorNames[i].trim().slice(0,24)
   }
   if(m.closedDoors!==undefined){
    if(!Array.isArray(m.closedDoors)||m.closedDoors.some(i=>!Number.isInteger(i)||!Object.hasOwn(edit.gates,i)))return notice(p,'Revisá las puertas deshabilitadas.')
    const next=new Set(m.closedDoors.filter(i=>Object.hasOwn(edit.gates,i)))
    if(!mayEdit&&(edit.closedDoors.length!==next.size||edit.closedDoors.some(i=>!next.has(i))))return notice(p,'No podés cambiar el estado de las puertas.')
    edit.closedDoors=[...next]
   }
  }
  if(m.deleteRoom){
   if(!Object.hasOwn(world.rooms,m.deleteRoom.id))return notice(p,'Ese salón ya no existe.')
   if(!rights.build||!rights.remove)return notice(p,'No podés eliminar salones.')
   if(m.deleteRoom.name!=null&&m.deleteRoom.name!==world.rooms[m.deleteRoom.id].name)return notice(p,'Cambió el salón a eliminar. Actualizá el plano.')
   try{deleteRoom(copy,edit,m.deleteRoom,removed,affected)}
   catch(e){return notice(p,e.message)}
  }
  if(vehicles.drivingFrom(removed))return notice(p,'Todavía hay autos de ese salón en uso.')
  if([...removed].some(id=>review.has(id)))return notice(p,'Hay reservas pendientes de revisión.')
  if([...removed].some(id=>Object.values(world.rooms[id].spaces||{}).some(s=>s.owner)))return notice(p,'Liberá las asignaciones de los salones afectados antes de borrar.')
  if([...users.values()].some(u=>removed.has(u.person.floor)))return notice(p,'Todavía hay personas dentro del salón que querés quitar.')
  if(Object.keys(copy.rooms).length>24)return notice(p,'Máximo de 24 salones.')
  if(!Array.isArray(m.meetings)||m.meetings.length>32||!m.meetings.every(i=>Number.isInteger(i)&&i>=1&&i<=32&&(i!==7||Plan.modular(r.id,d))))return notice(p,'Configuración de reunión inválida.')
  edit.meetings=[...new Set(m.meetings)]
  edit.areas=m.areas;edit.rev++
  if(layers.items){edit.tiles=layers.tiles;edit.items=layers.items}
  if(d.w===18&&d.h===8&&d.start===Plan.base.start){delete edit.ancho;delete edit.alto;delete edit.entrada}
  else Object.assign(edit,{ancho:d.w,alto:d.h,entrada:d.start})
  if(typeof m.name==='string'&&m.name.trim())edit.name=m.name.trim().slice(0,24)
  edit.spaces={}
  for(const [key,value] of Object.entries(m.spaces??r.spaces??{})){
   const id=Number(key)
   if(!Number.isInteger(id)||id<1||id>32||String(id)!==key||!['office','desk','common'].includes(value?.kind)||typeof value.name!=='string')
    return notice(p,'Espacio inválido.')
   const owner=value.owner||null
   if(owner&&id===7&&value.kind!=='office')return notice(p,'Para asignar un escritorio pintá una zona en el plano.')
   if(owner&&id!==7&&(value.kind==='common'||!edit.areas.includes(id)&&!(id<=6&&!Plan.modular(r.id,d))))return notice(p,'Pintá el espacio antes de asignarlo.')
   const uid=r.spaces?.[key]?.uid
   edit.spaces[id]={name:value.name.trim().slice(0,32),kind:value.kind,owner,...(uid||m.format===2?{uid:uid||randomUUID()}:{})}
  }
  let changes
  try{
   edit.pictures=validatePictures(r,edit,m.pictures,s,p.id,rights,art)
   verifyPortals(copy,edit,s,catalog(),affected)
   const previous=(r.generators||[]).map(a=>({...a,tiles:a.tiles.map(i=>Plan.remap(i,s.from,d,s.dx,s.dy))}))
   const generators=m.generators===undefined?previous:m.generators
   if((r.track||!same(generators,previous))&&(!rights.build||!rights.doors))throw Error('Sin permiso para gestionar generadores.')
   edit.generators=validateGenerators(edit,generators,catalog())
   edit.details=metadata(m.details,edit,catalog())
   if(!host)authorize(m.portals?{...r,cells:r.cells.map(v=>v>=60?v%10:v)}:r,edit,s,p.id,effective(policy,p.id,false),catalog(),removed)
   changes=seats.remap(edit,removed)
  }catch(e){return notice(p,e.message)}
  const live=!removed.size&&!affected.size&&copy.next===world.next&&!s.dx&&!s.dy&&!m.campus&&sameSpacesAndAccess(r,edit)
  const onlySpaces=live&&sameDecoration(r,edit)
  if(!live&&(here(p).some(u=>u.person.mic||u.person.cast)||Object.keys(locks(p)).length))
   return notice(p,'Hay una conversación activa o una sala cerrada. Guardá la decoración y las asignaciones sin cambiar salones, accesos ni zonas.')
  if(live&&!onlySpaces&&modular(p)){
   for(const {person:q} of here(p)){
    if(!walkable(edit,Plan.index(q.x,q.y,d)))return notice(p,'Hay alguien en esa casilla. Dejá libre el lugar que ocupa.')
    if(q.sitting!=null&&!sameSeat(r,edit,q.sitting))return notice(p,'Hay alguien sentado. Esperá a que se levante para mover o quitar ese asiento.')
   }
  }
  if(persist){
   publishing=!live
   if(live&&!onlySpaces)decorating=edit
   const save=()=>persist(copy,changes,p,r.id)
   return (art?art.commit(world,copy,save):save()).then(apply).finally(()=>{publishing=false;decorating=null})
  }
  function saveFile(){
   if(!planFile)return
   writeFileSync(planFile+'.tmp',JSON.stringify(copy))
   renameSync(planFile+'.tmp',planFile)
  }
  try{if(art)art.commit(world,copy,saveFile);else saveFile()}
  catch{return notice(p,'No se pudo guardar en disco.')}
  apply()
  function apply(){
   world=copy
   vehicles.reconcile(edit,s,removed)
   seats.update(changes)
   for(const {person:q,editor} of users.values()){
    nav.remap(q,r.id,s)
    tell(q.id,{type:'mine',mine:assigned(q),destinations:destinations(q,editor),...connections(q),
     ...(edit.name!==r.name?{renamedRoom:{id:r.id,name:edit.name}}:{})})
    if(affected.has(q.floor))tell(q.id,{type:'plan',...layout(q),by:p.id})
   }
   for(const i of removed)doors.delete(i)
   if(live){
    const keepPath=onlySpaces||same(cover(r).blocked,cover(edit).blocked)&&r.cells.every((v,i)=>Plan.walk(v)===Plan.walk(edit.cells[i]))
    for(const {person:q} of here({floor:r.id}))tell(q.id,{type:'plan',...layout(q),by:p.id,onlySpaces,keepPath})
    return
   }
   // Quien está adentro se corre junto con el contenido, y su escritorio también.
   for(const {person:q} of here(p)){
    if(q.sitting!=null){q.sitting=null;announce(q)}
    if(m.campus)Object.assign(q,home())
    else if(s.dx||s.dy){q.x+=s.dx*32;q.y+=s.dy*32}
   }
   for(const {person:q} of here(p))tell(q.id,{type:'plan',...layout(q),by:p.id})
   for(const {person:q} of here(p)){
    if(s.dx||s.dy)announce(q)
    if(modular(q)&&(!Plan.inside(q.x,q.y,d)||!walkable(edit,Plan.index(q.x,q.y,d)))){
     ;[q.x,q.y]=Plan.center(d.start,d)
     q.x=Math.max(18,Math.min(Plan.pixels(d).W-18,q.x))
    }
    if(modular(q))local(p,{type:'floor',person:view(q,p.floor)})
    syncChat(q)
   }
   routes()
  }
 }
 // Límites del salón donde está la persona, para validar los movimientos.
 const inside=(p,x,y)=>Plan.inside(x,y,shape(p))
 function handle(p,m,host){
  const id=p.id,z=zone(p),locks=keysFor(p),cells=room(p).cells
  if(publishing&&['floor','media','lock'].includes(m.type))return notice(p,'Se está guardando el plano. Intentá en un momento.')
  if(m.type==='directory'&&(host||effective(policy,p.id,false).assign))return tell(p.id,{type:'directory',directory:seats.directory()})
  if(m.type==='rights'&&host)return write(p,()=>changePermissions(p,m))
  if(['car','carDesign','carHover','generateCar','clearCars','sit','race'].includes(m.type)&&users.get(id)?.person!==p)return
  if(m.type==='generateCar')return vehicles.generate(p,m.design,m.anchor)
  if(m.type==='clearCars')return vehicles.clearFree(p,m.anchor)
  if(m.type==='car')return p.racing?notice(p,'Detené la vuelta antes de bajar.'):vehicles.use(p,m.id)
  if(m.type==='carDesign'||m.type==='carHover')return vehicles.customize(p,m)
  if(m.type==='sit'){
   if(p.car)return notice(p,'Bajá del auto para sentarte.')
   const r=room(p),i=m.seat
   if(p.sitting!=null){
    if(m.seat!==p.sitting)return
    p.sitting=null
   }
   else{
    const seat=cover(r).seats.get(i)
    if(decorating?.id===r.id&&!sameSeat(r,decorating,i))return notice(p,'Se está moviendo ese asiento.')
    if(!seat)return notice(p,'Acercate a un asiento libre.')
    const {x,y}=seat
    if(here(p).some(u=>u.person.sitting===i))return notice(p,'Este asiento está ocupado.')
    if(Math.hypot(p.x-x,p.y-y)>48||zone({...p,x,y})!==z)return notice(p,'El asiento está ocupado o fuera de tu espacio.')
    p.sitting=i
   }
   announce(p);return
  }
  if(m.type==='race'&&room(p).track&&p.car){
   const start=m.on??!p.racing
   if(typeof start!=='boolean'||start===!!p.racing)return
   if(start){
    const [x,y]=Plan.circuit(shape(p)).start
    if(!Plan.road(p.x,p.y,shape(p))||Math.hypot(p.x-x,p.y-y)>45)return notice(p,'Acercate a la línea de salida.')
    p.heading=Math.PI;p.dir='left';p.slip=p.braking=false
    p.started=Date.now();p.lap=null
   }else{
    clearDrive(p);delete p.started
   }
   p.racing=start;p.checkpoint=0;announce(p);return
  }
  if(m.type==='signal'){
   const pipe=[...links.values()].find(s=>s.key===m.key)
   if(!pipe||![pipe.from,pipe.to].includes(id)||typeof m.data!=='object'||!m.data)return
   const other=id===pipe.from?pipe.to:pipe.from
   tell(other,{type:'signal',key:pipe.key,data:m.data})
  }else if(m.type==='floor'){
   cross(p,m)
  }else if(m.type==='lock'&&z&&z!==(modular(p)?7:5)){
   if(locks[z]&&locks[z]!==id)return notice(p,'Solo quien cerró la sala puede abrirla.')
   if(locks[z])delete locks[z];else locks[z]=id
   local(p,{type:'locks',locks})
  }else if(m.type==='media'&&['mic','cast'].includes(m.kind)&&typeof m.on==='boolean'){
   if(m.kind==='cast'&&m.on&&(!z||m.zone!==z)){
    notice(p,'Compartir pantalla requiere una zona de reunión.');announce(p);return
   }
   p[m.kind]=m.on;announce(p);routes()
  }else if(m.type==='profile'){
   if(Number.isInteger(m.look)&&m.look>=0&&m.look<12)p.look=m.look
   if(m.look!==undefined)announce(p)
   if(m.desk!==undefined||m.style||m.tint!==undefined)return write(p,()=>seats.change(p,m))
  }else if(m.type==='plan'){
   if(!host&&m.format!==2)return notice(p,'Solo administración puede publicar espacios y asignar puestos.')
   return write(p,()=>publish(p,m,host))
  }
 }
 const keysFor=locks
 const myPictures=p=>Object.values(world.rooms).flatMap(r=>(r.pictures||[]).filter(a=>a.author===p.id))
 return {myPictures,pictureRoom:room,disconnect(p){vehicles.park(p);leave(p)},spawn,inUse:code=>Object.values(world.rooms).some(r=>r.items?.includes(code)||r.tiles?.includes(code)),permits,rename:seats.rename,near,allowed,inside,join,moved,zone,handle,routes,leave,view,local,locked:(x,y)=>!!locks({floor:0})[zone({x,y,floor:0})]}
}
