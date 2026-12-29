import {bridge as b,type Draft} from './bridge'
import {check,stroke,wall} from './design'

const P=b.plan
const wallModel=(code:number)=>wall(code)||code<0&&P.part(code)?.panel===true

// Una pieza del catálogo puede ocupar varias casillas. La conectividad
// se calcula sobre la superficie completa, no solo sobre su origen.
function connected(start:number,width:number,isWall:(i:number)=>boolean){
 const found=new Set<number>()
 if(isWall(start))found.add(start)
 for(const i of found){
  const add=(j:number)=>{if(!found.has(j)&&isWall(j))found.add(j)}
  if(i%width)add(i-1)
  if(i%width<width-1)add(i+1)
  add(i-width);add(i+width)
 }
 return [...found]
}

export function wallStroke(d:Draft,start:number,end:number,code:number,replace:boolean){
 const {w}=d.size
 const piece=P.part(code,b.library)
 const occupied=new Map<number,number>()
 for(const [i,c] of d.items.entries()){
  if(!c)continue
  const obj=P.part(c,b.library)
  for(const j of obj&&P.span(i,obj,d.size)||[i])occupied.set(j,i)
 }
 const legacy=(i:number)=>d.cells[i]>=50&&d.cells[i]<60
 const isWall=(i:number)=>legacy(i)||occupied.has(i)&&wallModel(d.items[occupied.get(i)!])
 const line=replace?connected(start,w,isWall):stroke(d,start,end,false)
 const tiles=new Set<number>(line)
 const anchors:number[]=[]
 const remove=new Set<number>()
 const invalid=(error:string)=>({tiles:[...tiles],anchors,error,apply:undefined})
 if(!piece||!wallModel(code)||b.library.get(code)?.archived)return invalid('Elegí una pared disponible.')
 if(!b.auth.rights.build||!b.auth.rights.structure)return invalid('Necesitás permiso para construir paredes.')
 if(!line.length)return invalid('Usá Shift sobre una pared existente.')
 // Para reemplazar, el modelo debe cubrir exactamente la superficie original.
 // En un trazo nuevo repetimos la pieza completa en la dirección del arrastre.
 const covered=new Set<number>()
 for(const i of line.sort((a,b)=>a-b)){
  if(covered.has(i))continue
  const span=P.span(i,piece,d.size)
  if(!span)return invalid('La pared no entra en este borde.')
  if(span.some(n=>covered.has(n)||replace&&!tiles.has(n)))return invalid('El modelo no encaja en toda la pared conectada.')
  anchors.push(i)
  for(const n of span){covered.add(n);tiles.add(n)}
 }
 for(const n of tiles){
  try{check(d,n)}catch(e){return invalid((e as Error).message)}
  if(d.generators.some(a=>a.tiles.includes(n))||d.portals.some(a=>a.tiles.includes(n)))return invalid('Dejá libres los accesos y generadores.')
  const origin=occupied.get(n)
  if(origin===undefined&&d.cells[n]<10)continue
  if(!isWall(n))return invalid('Hay un objeto en el trazo de la pared.')
  if(origin===undefined)continue
  if(d.details[origin]?.locked)return invalid('Desbloqueá la pared antes de modificarla.')
  if(code<0&&d.items[origin]!==code&&P.part(d.items[origin],b.library)?.key===piece.key&&!b.auth.rights.finishes)
   return invalid('No podés cambiar este acabado.')
  remove.add(origin)
 }
 for(const i of remove){
  const span=P.span(i,P.part(d.items[i],b.library)!,d.size)
  if(!span||span.some(n=>!tiles.has(n)))return invalid('Incluí la pieza completa en el trazo.')
 }
 return {tiles:[...tiles],anchors,error:'',apply(m:Draft){
  for(const i of remove){m.items[i]=0;delete m.details[i]}
  for(const n of tiles)if(legacy(n))m.cells[n]%=10
  for(const i of anchors)m.items[i]=code
 }}
}
