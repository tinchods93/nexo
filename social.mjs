import {puestos} from './puestos.mjs'
import Plan from './public/plan.js'
import {randomUUID} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'

// Un salón nuevo mide 18 × 8 salvo que la puerta pida otro tamaño (ancho × alto en casillas).
function newRoom(id,parent,size){
 const d=id>1&&size&&Plan.fits(size[0],size[1])&&(size[0]!==18||size[1]!==8)?Plan.shape(size[0],size[1]):Plan.base
 return {id,parent,meetings:Plan.defaults(id),rev:0,name:id===0?'Planta baja':id===1?'Taller':'Salón '+id,
  cells:id===1?Plan.initial():Array(d.size).fill(1),areas:Plan.initialAreas(id,d),gates:{},
  ...(d===Plan.base?{}:{ancho:d.w,alto:d.h,entrada:d.start})}
}
export function social({users,send,syncChat,planFile,saved,persist,profiles,records,catalog=()=>new Map()}){
 let world={next:2,rooms:{0:newRoom(0,null),1:newRoom(1,0)}}
 if(!saved&&!persist&&planFile&&existsSync(planFile))saved=JSON.parse(readFileSync(planFile,'utf8'))
 if(saved){
  if(Array.isArray(saved)&&Plan.valid(saved))world.rooms[1].cells=saved
  else if(saved?.rooms?.[0]&&saved.rooms[1]&&Object.values(saved.rooms).every(r=>Plan.valid(r.cells,r.areas,undefined,Plan.of(r))))world=saved
  else throw Error('Plano inválido')
 }
 for(const r of Object.values(world.rooms)){
  r.meetings??=Plan.defaults(r.id)
  // Las sesiones LAN se crean con identificadores temporales en cada arranque.
  if(!persist)for(const s of Object.values(r.spaces||{}))s.owner=null
 }
 const links=new Map(),doors=new Map()
 const room=p=>world.rooms[p.floor]
 const shape=p=>Plan.of(room(p))
 // Capas del catálogo: lo que bloquea el paso y los escritorios extra de cada salón.
 const cover=r=>Plan.cover(r.items,catalog(),Plan.of(r))
 const walkable=(r,i)=>Plan.walk(r.cells[i])&&!cover(r).blocked.has(i)
 const isDesk=(r,i)=>Number.isInteger(i)&&(Plan.desk(r.cells[i])||cover(r).desks.has(i))
 const locks=p=>{if(!doors.has(p.floor))doors.set(p.floor,{});return doors.get(p.floor)}
 const near=(a,b)=>Plan.near(room(a).areas,a,b,room(a).meetings,shape(a))
 const zone=p=>Plan.zone(room(p).areas,p,room(p).meetings,shape(p))
 const tell=(id,data)=>{const u=users.get(id);if(u)send(u.ws,data)}
 const notice=(p,error)=>tell(p.id,{type:'warning',error})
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
 function layout(p){
  const r=room(p),gates={}
  for(const [i,id] of Object.entries(r.gates))gates[i]=world.rooms[id].name
  const d=Plan.of(r)
  const spaces=Object.fromEntries(Object.entries(r.spaces||{}).map(([key,s])=>[key,{...s,ownerName:s.owner?seats.directory().find(a=>a.id===s.owner)?.name:null}]))
  return {spaces,size:{w:d.w,h:d.h,start:d.start},meetings:r.meetings,cells:r.cells,areas:r.areas,tiles:r.tiles||null,items:r.items||null,rev:r.rev,roomName:r.name,locks:locks(p),gates,
   exitName:world.rooms[r.parent??1].name}
 }
 function arrived(p){
  for(const u of users.values()){
   if(u.person===p)send(u.ws,{type:'enter',...layout(p),...seats.state(p),people:here(p).map(v=>view(v.person,p.floor))})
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
  local(p,{type:'presence',id:p.id,mic:p.mic,cast:p.cast,look:p.look,desk:p.desk,tint:p.tint})
 }
 function leave(p){
  const keys=locks(p)
  for(const [k,id] of Object.entries(keys))if(id===p.id){
   delete keys[k];local(p,{type:'locks',locks:keys})
  }
 }
 function join(p){
  p.floor??=0
  if(!room(p))Object.assign(p,{floor:0,x:288,y:184})
  p.mic=false;p.cast=false;p.tint??=0
  if(p.floor&&(!inside(p,p.x,p.y)||!walkable(room(p),Plan.index(p.x,p.y,shape(p))))||locks(p)[zone(p)])Object.assign(p,{floor:0,x:288,y:184})
  seats.join(p)
  return {...layout(p),...seats.state(p)}
 }
 function moved(p,old){
  if(zone(p)!==old){leave(p);if(p.cast){p.cast=false;announce(p)}syncChat(p)}
  routes()
 }
 function allowed(p,x,y){
  if(p.floor&&!walkable(room(p),Plan.index(x,y,shape(p))))return false
  const dest=zone({floor:p.floor,x,y})
  return !locks(p)[dest]||dest===zone(p)
 }
 function cross(p,m){
  const r=room(p),tile=Plan.gate(p,r.cells,shape(p))
  if(m.from!==p.floor||tile<0||tile!==m.tile)return notice(p,'Acercate a la puerta para cruzar.')
  const next=tile===shape(p).start?r.parent??1:r.gates[tile]
  const dest=world.rooms[next]
  if(!dest)return
  const there=Plan.of(dest)
  const portal=next===r.parent?Number(Object.keys(dest.gates).find(k=>dest.gates[k]===p.floor)??there.start):there.start
  const [x,y]=next===0&&portal===there.start?[288,276]:Plan.center(portal,there)
  const pos={x:Math.max(18,Math.min(Plan.pixels(there).W-18,x)),y,floor:next}
  if(locks(pos)[zone(pos)])return notice(p,'La sala está cerrada.')
  leave(p);p.cast=false
  Object.assign(p,pos);seats.locate(p);arrived(p);syncChat(p)
 }
 // Forma nueva pedida al publicar: ancho × alto y un corrimiento de todo el contenido (dx, dy casillas).
 // La planta baja no cambia de forma. Devuelve null si el pedido no es válido.
 function reshaped(r,m){
  const from=Plan.of(r),dx=m.mover?.dx??0,dy=m.mover?.dy??0
  const w=m.ancho??from.w,h=m.alto??from.h
  if(!r.id)return w===from.w&&h===from.h&&!dx&&!dy?{from,to:from,dx,dy}:null
  if(w<from.w||h<from.h||!Plan.fits(w,h)||!Number.isInteger(dx)||!Number.isInteger(dy))return null
  const start=Plan.remap(from.start,from,Plan.shape(w,h),dx,dy)
  return start<0?null:{from,to:Plan.shape(w,h,start),dx,dy}
 }
 function publish(p,m){
  const r=room(p)
  if(m.rev!==r.rev||m.floor!==r.id)return notice(p,'Cambió el plano. Volvé a abrir el constructor.')
  const s=reshaped(r,m)
  if(!s)return notice(p,'Ese tamaño no entra: va de '+Plan.limits.min.join(' × ')+' a '+Plan.limits.max.join(' × ')+' casillas y la entrada tiene que quedar adentro.')
  const d=s.to
  if(!Array.isArray(m.cells)||!Array.isArray(m.areas)||m.cells.length!==d.size||
   [m.tiles,m.items].some(layer=>layer!=null&&!Array.isArray(layer)))return notice(p,'Plano incompleto.')
  const layers=r.id?Plan.cleanLayers(m.cells,m.tiles,m.items,catalog(),d):m.tiles?.some(Boolean)||m.items?.some(Boolean)?null:{}
  if(!layers)return notice(p,'Revisá los elementos del catálogo: no pueden superponerse ni tapar puertas, muebles o la entrada.')
  if(!Plan.valid(m.cells,m.areas,undefined,d)||!Plan.valid(m.cells,m.areas,Plan.cover(layers.items,catalog(),d).blocked,d)||m.cells.some((v,i)=>v>=60&&m.areas[i]||!r.id&&v!==1&&v!==61))return notice(p,'Revisá los accesos, las puertas y los caminos.')
  if(here(p).some(u=>u.person.mic||u.person.cast)||Object.keys(locks(p)).length)
   return notice(p,'Apaguen la voz y las pantallas en este salón y abran las salas antes de publicar.')
  const copy=structuredClone(world),edit=copy.rooms[r.id]
  const removed=new Set()
  function drop(id){
   removed.add(id)
   for(const n of Object.values(copy.rooms[id].gates))drop(n)
   delete copy.rooms[id]
  }
  // Las puertas se guardan por casilla: si el salón cambió de forma, cada una se busca en su lugar nuevo.
  const gates={}
  for(const [i,id] of Object.entries(r.gates)){
   const j=Plan.remap(Number(i),s.from,d,s.dx,s.dy)
   if(j<0||!(m.cells[j]>=60)){
    if(!m.confirmRemoval)return notice(p,'Confirmá que querés quitar ese salón.')
    drop(id)
   }else gates[j]=id
  }
  edit.gates=gates
  if([...users.values()].some(u=>removed.has(u.person.floor)))return notice(p,'Todavía hay personas dentro del salón que querés quitar.')
  for(const [i,v] of m.cells.entries())if(v>=60&&!edit.gates[i]){
   const id=copy.next++,size=m.puertas?.[i]
   if(size!=null&&(!Array.isArray(size)||size.length!==2||!Plan.fits(...size)))return notice(p,'Tamaño de salón inválido.')
   edit.gates[i]=id;copy.rooms[id]=newRoom(id,r.id,Array.isArray(size)?size:null)
  }
  if(Object.keys(copy.rooms).length>24)return notice(p,'Máximo de 24 salones.')
  if(!Array.isArray(m.meetings)||m.meetings.length>32||!m.meetings.every(i=>Number.isInteger(i)&&i>=1&&i<=32&&(i!==7||r.id)))return notice(p,'Configuración de reunión inválida.')
  edit.meetings=[...new Set(m.meetings)]
  edit.cells=m.cells;edit.areas=m.areas;edit.rev++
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
   if(owner&&id!==7&&(value.kind==='common'||!edit.areas.includes(id)&&!(id<=6&&!r.id)))return notice(p,'Pintá el espacio antes de asignarlo.')
   edit.spaces[id]={name:value.name.trim().slice(0,32),kind:value.kind,owner}
  }
  let changes
  try{changes=seats.remap(edit,removed)}catch(e){return notice(p,e.message)}
  if(persist){
   publishing=true
   return persist(copy,changes,p,r.id).then(apply).finally(()=>{publishing=false})
  }
  if(planFile)try{
   writeFileSync(planFile+'.tmp',JSON.stringify(copy))
   renameSync(planFile+'.tmp',planFile)
  }catch{return notice(p,'No se pudo guardar en disco.')}
  apply()
  function apply(){
   world=copy
   seats.update(changes)
   for(const i of removed)doors.delete(i)
   // Quien está adentro se corre junto con el contenido, y su escritorio también.
   for(const {person:q} of here(p)){
    if(s.dx||s.dy){q.x+=s.dx*32;q.y+=s.dy*32}
   }
   local(p,{type:'plan',...layout(p),by:p.id})
   for(const {person:q} of here(p)){
    if(s.dx||s.dy)announce(q)
    if(q.floor&&(!Plan.inside(q.x,q.y,d)||!walkable(edit,Plan.index(q.x,q.y,d)))){
     ;[q.x,q.y]=Plan.center(d.start,d)
     q.x=Math.max(18,Math.min(Plan.pixels(d).W-18,q.x))
    }
    if(q.floor)local(p,{type:'floor',person:view(q,p.floor)})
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
  if(m.type==='directory'&&host)return tell(p.id,{type:'directory',directory:seats.directory()})
  if(m.type==='plan'&&!host)return notice(p,'Solo administración puede publicar espacios y asignar puestos.')
  if(m.type==='signal'){
   const pipe=[...links.values()].find(s=>s.key===m.key)
   if(!pipe||![pipe.from,pipe.to].includes(id)||typeof m.data!=='object'||!m.data)return
   const other=id===pipe.from?pipe.to:pipe.from
   tell(other,{type:'signal',key:pipe.key,data:m.data})
  }else if(m.type==='floor'){
   cross(p,m)
  }else if(m.type==='lock'&&z&&z!==(p.floor?7:5)){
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
  }else if(m.type==='plan'&&host){
   return write(p,()=>publish(p,m))
  }
 }
 const keysFor=locks
 return {rename:seats.rename,near,allowed,inside,join,moved,zone,handle,routes,leave,view,local,locked:(x,y)=>!!locks({floor:0})[zone({x,y,floor:0})]}
}
