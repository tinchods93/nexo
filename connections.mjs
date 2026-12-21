import Plan from './public/plan.js'

export const enabled=(r,i)=>Object.hasOwn(r.gates,i)&&!r.closedDoors?.includes(+i)

// El retorno sigue el camino de entrada, siempre que el acceso siga habilitado.
export function navigation(getWorld,canReturn,canExit){
 const trails=new WeakMap()
 function back(p){
  const {rooms}=getWorld(),last=trails.get(p)?.at(-1)
  if(last&&last.to===p.floor){
   const origin=rooms[last.from]
   if(origin&&canReturn(p,origin,last.tile)&&enabled(origin,last.tile)&&origin.gates[last.tile]===p.floor)return last
  }
  return {from:p.floor===0?1:0,tile:null}
 }
 function travel(p,tile,to,remember=true){
  if(!remember){trails.delete(p);return}
  const trail=trails.get(p)||[]
  if(tile===Plan.of(getWorld().rooms[p.floor]).start){
   if(back(p).tile===null)trail.length=0
   else trail.pop()
  }else{
   trail.push({from:p.floor,tile,to})
   if(trail.length>64)trail.shift()
  }
  trails.set(p,trail)
 }
 function remap(p,source,shape){
  const trail=trails.get(p)
  if(!trail)return
  for(const edge of trail)if(edge.from===source)edge.tile=Plan.remap(edge.tile,shape.from,shape.to,shape.dx,shape.dy)
  const {rooms}=getWorld()
  const invalid=trail.findLastIndex(e=>!rooms[e.from]||!enabled(rooms[e.from],e.tile)||rooms[e.from].gates[e.tile]!==e.to)
  if(invalid>=0)trail.splice(0,invalid+1)
 }
 // Buscar la primera puerta sin asumir que el grafo es un árbol.
 function first(p,target){
  const {rooms}=getWorld(),queue=[{id:p.floor}],seen=new Set()
  const returns=new Map([[0,1],[1,0]])
  for(const edge of trails.get(p)||[]){
   const src=rooms[edge.from]
   if(src&&enabled(src,edge.tile)&&src.gates[edge.tile]===edge.to)returns.set(edge.to,edge.from)
  }
  returns.set(p.floor,back(p).from)
  for(const {id,first} of queue){
   if(seen.has(id))continue
   seen.add(id)
   if(id===target)return first??null
   const r=rooms[id]
   for(const [tile,to] of Object.entries(r.gates)){
    if(enabled(r,tile)&&canReturn(p,r,+tile))queue.push({id:to,first:first??+tile})
   }
   if(returns.has(id)&&canExit(p,r))queue.push({id:returns.get(id),first:first??Plan.of(r).start})
  }
  return null
 }
 return {back,travel,remap,first}
}

// Solo se quita el salón seleccionado. Sus destinos siguen en el directorio.
export function deleteRoom(copy,edit,request,removed,affected){
 const {id,rev,confirmed}=request
 const target=copy.rooms[id]
 if(!Number.isInteger(id)||id<2||id===edit.id||!target||target.rev!==rev||confirmed!==true)
  throw Error('Revisá el salón a eliminar y confirmá la eliminación.')
 removed.add(id)
 delete copy.rooms[id]
 for(const r of Object.values(copy.rooms)){
  if(r.parent===id)r.parent=null
  if(r.portals)r.portals=r.portals.filter(a=>a.target!==id)
  for(const [tile,to] of Object.entries(r.gates)){
   if(to!==id)continue
   delete r.gates[tile]
   r.cells[tile]%=10
   r.closedDoors=r.closedDoors?.filter(n=>n!==+tile)
   if(r!==edit&&!affected.has(r.id)){r.rev++;affected.add(r.id)}
  }
 }
}
