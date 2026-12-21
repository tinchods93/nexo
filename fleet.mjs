import Plan from './public/plan.js'

// La identidad del auto sobrevive a un traslado. Solo se envían los estacionados
// del salón actual. En movimiento, el auto viaja en la presencia del conductor.
export function fleet({world,local,notice,announce,zone,walkable,moveTo}){
 const cars=new Map()
 const designs=Object.keys(Plan.carDesigns)
 function ensure(floor){
  if(!world().rooms[floor]?.track)return
  for(const [slot,pos] of Plan.garage.entries()){
   const id=floor+'-'+slot
   if(!cars.has(id))cars.set(id,{id,home:floor,slot,floor,design:designs[slot%designs.length],...pos,dir:'right'})
  }
 }
 function parked(floor){
  ensure(floor)
  return [...cars.values()].filter(c=>!c.driver&&c.floor===floor)
   .map(({id,x,y,dir,design})=>({id,x,y,dir,design}))
 }
 function sync(floor){local({floor},{type:'cars',cars:parked(floor)})}
 function reset(c){
  const old=c.floor
  Object.assign(c,Plan.garage[c.slot],{floor:c.home,dir:'right'})
  return old
 }
 function recall(p){
  if(!world().rooms[p.floor]?.track)return
  const affected=new Set()
  let count=0
  for(const c of cars.values()){
   if(c.home!==p.floor||c.driver)continue
   const spot=Plan.garage[c.slot]
   if(c.floor===p.floor&&c.x===spot.x&&c.y===spot.y)continue
   affected.add(reset(c));count++
  }
  if(count)affected.add(p.floor)
  for(const id of affected)sync(id)
  notice(p,count?'Autos recuperados: '+count:'No hay autos libres para recuperar.')
 }
 function park(p){
  const c=cars.get(p.car)
  if(!c||c.driver!==p.id)return
  Object.assign(c,{floor:p.floor,x:p.x,y:p.y,dir:p.dir,driver:null})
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
   if(removed.has(c.home)){
    affected.add(c.floor);cars.delete(id);continue
   }
   if(c.driver)continue
   if(removed.has(c.floor)){reset(c);affected.add(c.home);continue}
   if(c.floor!==edit.id)continue
   c.x+=shape.dx*32;c.y+=shape.dy*32
   const i=Plan.index(c.x,c.y,shape.to)
   if(i<0||!walkable(edit,i)){
    reset(c);affected.add(c.home);affected.add(edit.id)
   }
  }
  for(const id of affected)sync(id)
 }
 return {parked,use,customize,recall,park,reconcile,drivingFrom:removed=>[...cars.values()].some(c=>c.driver&&removed.has(c.home))}
}
