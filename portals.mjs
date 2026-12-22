import Plan from './public/plan.js'
import {isDeepStrictEqual as same} from 'node:util'
const roles=['Admin','Miembro','Constructor','Invitado']
// Los planos anteriores tienen una salida de retorno implícita. null significa que fue eliminada.
export const returnAccess=r=>r.returnAccess===undefined?{enabled:true,roles}:r.returnAccess
export function mayReturn(r,role){
 const a=returnAccess(r)
 return !!a?.enabled&&a.roles.includes(role)
}
export function resolveReturn(r,m,s,mayEdit,catalog){
 const {from,to,dx,dy}=s
 const prev=returnAccess(r)
 const before=prev&&{...prev,tile:Plan.remap(from.start,from,to,dx,dy)}
 const a=m.returnAccess===undefined?before:m.returnAccess
 if(!same(before,a))check(mayEdit&&m.format===2&&Array.isArray(m.portals),'No podés modificar el acceso de retorno.')
 if(a===null){
  to.start=Plan.landing(m.cells,m.areas,m.items,m.portals||[],to,catalog)
  check(to.start>=0,'Dejá una casilla de piso libre para llegar al salón.')
  return null
 }
 check(Number.isInteger(a?.tile)&&a.tile>=0&&a.tile<to.size&&typeof a.enabled==='boolean'&&Array.isArray(a.roles)&&a.roles.every(k=>roles.includes(k)))
 to.start=a.tile
 return {enabled:a.enabled,roles:[...new Set(a.roles)]}
}
export const portalList=r=>r.portals??Object.entries(r.gates).map(([i,target])=>({
 tiles:[+i],target,arrival:null,mode:'both',roles,enabled:!r.closedDoors?.includes(+i)
}))
export function exits(world,floor,role){
 const result={}
 for(const origin of Object.values(world.rooms)){
  for(const p of portalList(origin)){
   const open=p.enabled&&p.roles.includes(role)
   const anchor=p.tiles[0]
   if(origin.id===floor&&p.mode!=='in'){
    const edge={anchor,target:p.target,arrival:p.arrival,open,both:p.mode==='both'}
    for(const tile of p.tiles)result[tile]=edge
   }
   if(p.target===floor&&p.mode!=='out'&&p.arrival!=null){
    result[p.arrival]={anchor:p.arrival,target:origin.id,arrival:anchor,open,both:false}
   }
  }
 }
 return result
}
function check(ok,msg='Revisá los accesos y sus destinos.'){
 if(!ok)throw Error(msg)
}
export function installPortals(copy,edit,r,m,shape,mayEdit,newRoom){
 const {from,to,dx,dy}=shape
 const old=portalList(r).map(a=>({...a,tiles:a.tiles.map(i=>Plan.remap(i,from,to,dx,dy))}))
 check(Array.isArray(m.portals)&&m.portals.length<=to.size&&m.cells.every(v=>v<60))
 if(!mayEdit)check(same(old.filter(a=>a.target!==m.deleteRoom?.id),m.portals),'No podés modificar accesos.')
 edit.cells=m.cells.slice();edit.gates={};edit.closedDoors=[]
 const limit=copy.next
 edit.portals=m.portals.map(a=>{
  check(Array.isArray(a?.tiles)&&a.tiles.length>0&&a.tiles.length<=to.size&&a.tiles.every(Number.isInteger))
  check(['in','out','both'].includes(a.mode)&&typeof a.enabled==='boolean'&&Array.isArray(a.roles)&&a.roles.every(k=>roles.includes(k)))
  check(a.arrival===null?a.mode!=='in':Number.isInteger(a.arrival))
  let target=a.target
  if(target===null){
   check(mayEdit&&(a.track===true||Plan.fits(a.w,a.h))&&copy.next-limit<24,'Revisá las medidas del salón nuevo.')
   target=copy.next++
   const child=copy.rooms[target]=newRoom(target,edit.id,a.track?Plan.trackSize:[a.w,a.h])
   if(a.track){child.track=true;child.meetings=[];child.name='Circuito'}
   if(typeof a.name==='string'&&a.name.trim())child.name=a.name.trim().slice(0,24)
  }else check(Number.isInteger(target)&&target!==r.id&&target<limit&&!!copy.rooms[target],'El salón de destino ya no está disponible.')
  const anchor=a.tiles[0]
  edit.gates[anchor]=target
  if(!a.enabled||a.mode==='in')edit.closedDoors.push(anchor)
  return {tiles:a.tiles,target,arrival:a.arrival,mode:a.mode,roles:[...new Set(a.roles)],enabled:a.enabled}
 })
}
export function verifyPortals(copy,edit,shape,catalog,affected){
 const {from,to,dx,dy}=shape
 const used=new Map(),blocked=new Map()
 function validate(r,idx,reserve){
  const d=Plan.of(r)
  if(!blocked.has(r.id))blocked.set(r.id,Plan.cover(r.items,catalog,d).blocked)
  check(idx>=0&&idx<d.size&&idx!==d.start&&Plan.walk(r.cells[idx])&&!blocked.get(r.id).has(idx),'El acceso y la llegada deben quedar en piso transitable, fuera de la entrada principal.')
  if(!used.has(r.id))used.set(r.id,new Set())
  if(reserve){
   check(!used.get(r.id).has(idx),'Dos accesos se superponen. Revisá también las llegadas.')
   used.get(r.id).add(idx)
  }
 }
 for(const r of Object.values(copy.rooms))for(const a of portalList(r)){
  if(r!==edit&&a.target!==edit.id)continue
  for(const i of a.tiles)validate(r,i,true)
  if(a.arrival==null)continue
  if(a.target===edit.id&&r!==edit){
   const next=Plan.remap(a.arrival,from,to,dx,dy)
   if(next!==a.arrival){
    a.arrival=next
    if(!affected.has(r.id)){affected.add(r.id);r.rev++}
   }
  }
  validate(copy.rooms[a.target],a.arrival,a.mode!=='out')
 }
 // Reservar también los extremos de las conexiones entre otros salones.
 for(const r of Object.values(copy.rooms))for(const a of portalList(r)){
  if(r===edit||a.target===edit.id)continue
  for(const i of a.tiles)validate(r,i,true)
  if(a.arrival!=null)validate(copy.rooms[a.target],a.arrival,a.mode!=='out')
 }
}
