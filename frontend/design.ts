import {bridge as b,type Draft,type Detail} from './bridge'
const P=b.plan
export const key=(code:number)=>P.part(code,b.library)?.key??0
export const wall=(code:number)=>[12,13,47,50,56,71].includes(key(code))||b.library.get(code)?.tipo==='pared'
export function anchor(d:Draft,i:number){
 if(d.items[i])return i
 return d.items.findIndex((c,n)=>c&&P.span(n,P.part(c,b.library)!,d.size)?.includes(i))
}
export function editable(d:Draft,i:number){
 const owner=d.spaces[d.areas[i]||7]?.owner
 const r=b.auth.rights
 return owner?owner===b.user.id?r.own:r.other:r.common
}
export function validate(d:Draft){
 const blocked=P.cover(d.items,b.library,d.size).blocked
 const size=d.size.start<0?{...d.size,start:P.landing(d.cells,d.areas,d.items,d.portals,d.size,b.library)}:d.size
 return size.start>=0&&P.valid(d.cells,d.areas,blocked,size)&&P.cleanLayers(d.cells,d.tiles,d.items,b.library,size)&&!d.cells.some((v,i)=>v>=60&&d.areas[i])
}
function assert(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
export function check(d:Draft,i:number){
 assert(i>=0&&i<d.size.size&&d.cells[i]&&d.cells[i]<60&&i!==d.size.start,'Elegí un piso libre, sin puertas.')
 assert(editable(d,i),'Esta casilla está en un espacio reservado.')
}
export function resize(d:Draft,w:number,h:number,dx=0,dy=0){
 const a=d.size,to=P.shape(w,h)
 assert(P.fits(w,h)&&w>=a.w&&h>=a.h,'Revisá las medidas. Máximo 40 × 24, solo se puede ampliar.')
 const dest=(i:number)=>P.remap(i,a,to,dx,dy)
 to.start=a.start<0?-1:dest(a.start)
 assert((a.start<0||to.start>=0)&&!d.cells.some((c,i)=>dest(i)<0&&(c>1||d.items[i]||d.tiles[i]||d.areas[i])),'El desplazamiento recortaría el plano.')
 for(const k of ['cells','areas','items','tiles'] as const)d[k]=P.reshape(d[k],a,to,dx,dy,k==='cells'?1:0)
 for(const k of ['puertas','details','doorNames','doorTargets'] as const)d[k]=Object.fromEntries(Object.entries(d[k]).map(([i,v])=>[dest(+i),v]))
 for(const a of d.portals){
  a.tiles=a.tiles.map(dest)
  assert(!a.tiles.includes(-1),'El desplazamiento recortaría un acceso.')
 }
 d.closedDoors=d.closedDoors.map(dest)
 d.trackDoors=d.trackDoors.map(dest)
 for(const area of d.generators){
  area.tiles=area.tiles.map(dest)
  assert(!area.tiles.includes(-1),'El desplazamiento recortaría un generador.')
 }
 for(const a of d.pictures||[]){
  a.x+=dx*32;a.y+=dy*32
  assert(P.pictureFits(a,to,d.floor,d.cells,d.areas,d.spaces,null,b.user.id),'Mové las imágenes antes de recortar el salón.')
 }
 d.mover.dx+=dx;d.mover.dy+=dy;d.size=to
 assert(d.items.every((c,i)=>!c||P.span(i,P.part(c,b.library)!,to)),'Un mueble quedaría afuera.')
}
export function verifyArea(d:Draft,tiles:number[],exclude=-1){
 const blocked=P.cover(d.items,b.library,d.size).blocked
 for(const i of tiles){
  assert(i>=0&&i!==d.size.start&&d.cells[i]>0&&d.cells[i]<10&&!blocked.has(i),'Pintá sobre piso transitable y fuera de la entrada.')
  assert(!d.generators.some(a=>a.tiles.includes(i)),'Ya hay un generador en ese lugar.')
  assert(!d.portals.some((a,n)=>n!==exclude&&a.tiles.includes(i)),'Ya hay otro acceso en ese lugar.')
 }
}
export function erase(d:Draft,i:number){
 const a=anchor(d,i)
 if(a>=0){
  assert(!d.details[a]?.locked,'Desbloqueá primero el mueble.')
  assert(!wall(d.items[a])||b.auth.rights.build&&b.auth.rights.structure,'Esta pared requiere permiso de construcción.')
  for(const j of P.span(a,P.part(d.items[a],b.library)!,d.size)||[])check(d,j)
  d.items[a]=0;delete d.details[a]
 }else{
  check(d,i)
  if(d.cells[i]>=50)assert(b.auth.rights.build&&b.auth.rights.structure,'No podés demoler esta pared.')
  if(d.cells[i]>=10)d.cells[i]%=10
  else d.tiles[i]=0
 }
}
export function onTable(d:Draft,a:number,point:{x:number;y:number}){
 const [x,y]=P.center(a,d.size)
 const px=point.x-x+16
 return {x:d.details[a]?.flip?P.part(d.items[a])!.ancho*32-px:px,y:point.y-y}
}
export function place(d:Draft,i:number,c:number,source=-1,copy=false,point?:{x:number;y:number}){
 const obj=P.part(c,b.library)
 check(d,i)
 assert(obj,'La pieza ya no está disponible.')
 if(obj.tipo==='piso'){assert(b.auth.rights.finishes,'No podés cambiar este piso.');d.tiles[i]=c;return i}
 const a=anchor(d,i)
 if(source<0&&a>=0&&d.items[a]<0&&[1,2,3,4,5,45,46].includes(key(d.items[a]))&&P.support(c)){
  const detail=d.details[a]??={parts:[]}
  assert(!detail.locked,'La mesa está bloqueada.')
  for(const j of P.span(a,P.part(d.items[a])!,d.size)||[])check(d,j)
  const pos=point?onTable(d,a,point):{x:(i-a)*32+16,y:0}
  detail.parts.push(P.accessory(d.items[a],detail.parts,c,pos.x,pos.y))
  return a
 }
 const prev=source<0?undefined:d.details[source]
 if(source>=0&&!copy)erase(d,source)
 return placeObject(d,i,c,prev)
}
export function placeObject(d:Draft,i:number,c:number,prev?:Detail){
 const obj=P.part(c,b.library)
 assert(obj&&obj.tipo!=='piso','La pieza ya no está disponible.')
 const span=P.span(i,obj,d.size)
 assert(span,'No entra en este borde.')
 for(const n of span){
  check(d,n)
  assert(obj.caminable&&![6,28].includes(obj.key)||!d.generators.some(a=>a.tiles.includes(n)),'El generador debe quedar transitable.')
  assert(obj.caminable||!d.portals.some(a=>a.tiles.includes(n)),'El área de traslado debe quedar transitable.')
  assert(d.cells[n]<10&&anchor(d,n)<0,'Necesita suelo libre.')
 }
 d.items[i]=c
 if(prev)d.details[i]=structuredClone(prev)
 return i
}
export function stroke(d:Draft,start:number,end:number,rect:boolean){
 const w=d.size.w,x=start%w,y=Math.floor(start/w),dx=end%w-x,dy=Math.floor(end/w)-y
 const result:number[]=[]
 const nx=rect||Math.abs(dx)>=Math.abs(dy)?Math.abs(dx):0
 const ny=rect||Math.abs(dx)<Math.abs(dy)?Math.abs(dy):0
 for(let a=0;a<=nx;a++)for(let j=0;j<=ny;j++)result.push(start+Math.sign(dx)*a+Math.sign(dy)*j*w)
 return result
}
