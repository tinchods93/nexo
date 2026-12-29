import Plan from './public/plan.js'

// Las áreas se guardan en el plano, por separado de los objetos y las puertas.
export function validateGenerators(room,list,catalog){
 const d=Plan.of(room)
 if(!Array.isArray(list)||list.length>d.size)throw Error('Lista de generadores inválida.')
 const used=new Set((room.portals||[]).flatMap(a=>a.tiles))
 used.add(d.start)
 const {blocked,seats}=Plan.cover(room.items,catalog,d)
 const valid=(v,choices)=>Array.isArray(v)&&v.length>0&&v.length<=choices.length&&new Set(v).size===v.length&&v.every(k=>choices.includes(k))
 return list.map(a=>{
  if(typeof a?.name!=='string'||!a.name.trim()||a.name.length>32||typeof a.enabled!=='boolean'||
   !valid(a.designs,Object.keys(Plan.carDesigns))||!valid(a.roles,Plan.generatorRoles)||
   !Array.isArray(a.tiles)||!a.tiles.length||a.tiles.length>d.size)throw Error('Revisá el nombre, los modelos y los roles del generador.')
  for(const i of a.tiles){
   if(!Number.isInteger(i)||i<0||i>=d.size||used.has(i)||blocked.has(i)||seats.has(i)||room.cells[i]<1||room.cells[i]>=10)
    throw Error('Los generadores necesitan piso transitable, sin asientos, accesos ni otras áreas de generación.')
   used.add(i)
  }
  return {name:a.name.trim(),tiles:a.tiles,enabled:a.enabled,roles:a.roles,designs:a.designs}
 })
}

// La identidad del auto sobrevive a un traslado. Solo se envían los estacionados
// del salón actual. En movimiento, el auto viaja en la presencia del conductor.
export function fleet({world,local,notice,announce,zone,role,allowed,walkable,moveTo}){
 const cars=new Map()
 // Un único cupo para todos los salones. Los identificadores no se reutilizan.
 let serial=0
 function parked(floor){
  return [...cars.values()].filter(c=>!c.driver&&c.floor===floor)
   .map(({id,x,y,dir,design})=>({id,x,y,dir,design}))
 }
 function nearby(p,anchor){
  const r=world().rooms[p.floor]
  if(!r)return
  const found=Plan.nearbyGenerator(r.generators,p,Plan.of(r),role(p),r.areas,r.meetings,(x,y)=>allowed(p,x,y))
  if(found&&(anchor===undefined||anchor===found.area.tiles[0]))return found
 }
 function status(floor){
  if(!world().rooms[floor]?.generators?.length)return {}
  let free=0
  for(const c of cars.values())if(!c.driver)free++
  return {fleet:{total:cars.size,free}}
 }
 function sync(...changed){
  const floors=new Set(changed)
  for(const room of Object.values(world().rooms))if(room.generators?.length)floors.add(room.id)
  for(const floor of floors){
   if(!world().rooms[floor])continue
   local({floor},{type:'cars',cars:parked(floor),...status(floor)})
  }
 }
 function generate(p,design,anchor){
  const spawn=nearby(p,anchor)
  if(!spawn||!spawn.area.designs.includes(design))return notice(p,'Acercate a un generador habilitado para ese modelo.')
  if(cars.size>=Plan.carLimit)return notice(p,'Ya hay '+Plan.carLimit+' autos. Usá uno libre o eliminá los que estén sin conductor.')
  if(!moveTo(p,spawn.x-p.x,spawn.y-p.y))return
  // Crear y ocupar son una sola operación, incluso si dos personas llegan juntas.
  const id=p.floor+'-'+serial++
  cars.set(id,{id,home:p.floor,driver:p.id,design})
  Object.assign(p,{car:id,carDesign:design,hovering:false,dir:'left',lap:null})
  sync(p.floor);announce(p)
 }
 function clearFree(p,anchor){
  if(!nearby(p,anchor))return
  const affected=new Set()
  let count=0
  for(const [id,c] of cars){
   if(c.driver)continue
   cars.delete(id);affected.add(c.floor);count++
  }
  if(count)sync(...affected)
  notice(p,count?'Autos libres eliminados: '+count:'No hay autos libres para eliminar.')
 }
 function park(p){
  const c=cars.get(p.car)
  if(!c||c.driver!==p.id)return
  Object.assign(c,{floor:p.floor,x:p.x,y:p.y,dir:p.dir,driver:null})
  delete p.heading;delete p.slip;delete p.braking
  p.car=null;p.carDesign=null;p.hovering=false;p.racing=false;p.checkpoint=0;delete p.started
  sync(p.floor)
 }
 function use(p,id){
  if(p.car){
   if(p.car!==id)return
   park(p)
   for(const [x,y] of [[0,25],[0,-27],[32,0],[-32,0]])if(moveTo(p,x,y))break
   announce(p)
   return
  }
  const c=cars.get(id)
  if(!c||c.driver||c.floor!==p.floor)return notice(p,'Ese auto ya no está disponible.')
  if(p.sitting!=null||Math.hypot(c.x-p.x,c.y-p.y)>46||zone(c)!==zone(p)||!moveTo(p,c.x-p.x,c.y-p.y))
   return notice(p,'Acercate al auto desde el mismo espacio.')
  c.driver=p.id;p.car=id;p.carDesign=c.design;p.hovering=false;p.dir=c.dir
  sync(p.floor);announce(p)
 }
 function customize(p,{id,type,design}){
  const c=cars.get(id)
  if(!c||p.car!==id||c.driver!==p.id)return
  if(type==='carHover'){
   if(c.design!=='delorean')return
   p.hovering=!p.hovering
  }else{
   if(typeof design!=='string'||!Object.hasOwn(Plan.carDesigns,design)||c.design===design)return
   c.design=design
   p.carDesign=design
   p.hovering=false
  }
  // Un cambio visual no interrumpe el movimiento, la vuelta ni la voz.
  local(p,{type:'carAppearance',id:p.id,car:id,carDesign:c.design,hovering:p.hovering})
 }
 function reconcile(edit,shape,removed){
  const affected=new Set()
  for(const [id,c] of cars){
   if(c.driver)continue
   if(removed.has(c.home)||removed.has(c.floor)){
    affected.add(c.floor);cars.delete(id);continue
   }
   if(c.floor!==edit.id)continue
   c.x+=shape.dx*32;c.y+=shape.dy*32
   const i=Plan.index(c.x,c.y,shape.to)
   if(i<0||!walkable(edit,i)){
    cars.delete(id);affected.add(edit.id)
   }
  }
  if(affected.size)sync(...affected)
 }
 return {parked,status,use,customize,generate,clearFree,park,reconcile,drivingFrom:removed=>[...cars.values()].some(c=>c.driver&&removed.has(c.home))}
}
