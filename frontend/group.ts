import {bridge as b,type Draft,type Ghost} from './bridge'
import {check,erase,placeObject,wall} from './design'

const P=b.plan
export function groupTiles(d:Draft,ids:number[]){
 return ids.flatMap(i=>P.span(i,P.part(d.items[i],b.library)!,d.size)!)
}
export function selectable(d:Draft,i:number){
 if(d.details[i]?.locked)throw Error('Desbloqueá la pieza antes de seleccionarla.')
 if(wall(d.items[i])&&!(b.auth.rights.build&&b.auth.rights.structure))throw Error('Esta pared requiere permiso de construcción.')
 for(const tile of groupTiles(d,[i]))check(d,tile)
}

// Cada desplazamiento se aplica sobre un borrador. Retirar primero todas las
// piezas permite mover un grupo una sola casilla sobre su propia huella.
export function transfer(d:Draft,ids:number[],from:number,to:number,copy:boolean){
 const {w}=d.size
 const dx=to%w-from%w,dy=Math.floor(to/w)-Math.floor(from/w)
 const parts=ids.map(i=>{
  selectable(d,i)
  const dest=P.remap(i,d.size,d.size,dx,dy)
  if(dest<0)throw Error('El grupo sale del plano.')
  return {dest,code:d.items[i],detail:d.details[i]}
 })
 if(!copy)for(const i of ids)erase(d,i)
 return parts.map(({dest,code,detail})=>placeObject(d,dest,code,detail))
}

export function groupPreview(d:Draft,ids:number[],from:number,to:number,copy:boolean){
 const [sx,sy]=P.center(from,d.size),[ex,ey]=P.center(to,d.size)
 const tiles=groupTiles(d,ids),points=tiles.map(i=>P.center(i,d.size))
 const left=Math.min(...points.map(p=>p[0])),top=Math.min(...points.map(p=>p[1]))
 const width=Math.max(...points.map(p=>p[0]))-left+32,height=Math.max(...points.map(p=>p[1]))-top+32
 const parts=ids.slice().sort((a,b)=>a-b).map(i=>{
  const [x,y]=P.center(i,d.size)
  return {x:x-left,y:y-top,code:d.items[i],detail:d.details[i]}
 })
 const ghost:Ghost={code:0,x:left+ex-sx,y:top+ey-sy,group:{width,height,parts}}
 const preview=structuredClone(d)
 try{
  const dest=transfer(preview,ids,from,to,copy)
  b.hover(to,true,groupTiles(preview,dest),ghost)
 }catch{b.hover(to,false,[],ghost)}
}
