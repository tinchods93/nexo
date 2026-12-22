import {bridge as b,type Draft} from './bridge'
import {place,validate,resize} from './design'
import {equip} from './campus'

// La planta original se convierte como en campus(). En salones modulares
// conservamos la entrada y solo permitimos preparar un salón sin amueblar.
export function club(d:Draft){
 const P=b.plan,fixed=!P.modular(d.floor,d.size)
 if(!b.admin||d.generators.length||d.pictures.length||d.portals.some(a=>a.target!==-1)||Object.values(d.spaces).some(s=>s.owner))
  throw Error('Usá un salón sin accesos adicionales, imágenes, generadores ni titulares.')
 if(fixed){
  d.campus=true;d.size=P.shape(40,24);d.mover={dx:11,dy:16}
  d.portals.push({target:-1,tiles:[d.size.start],arrival:null,mode:'out',enabled:true,roles:[...P.generatorRoles]})
 }else{
  if(d.items.some(Boolean)||d.tiles.some(Boolean)||d.cells.some(v=>v!==1))throw Error('Para conservar tus cambios, prepará el campus en un salón nuevo y vacío.')
  const {w,h,start}=d.size
  const dx=start<0?0:19-start%w,dy=start<0?0:23-Math.floor(start/w)
  resize(d,40,24,dx,dy)
 }
 const size=d.size,at=(x:number,y:number)=>y*size.w+x
 d.cells=Array(size.size).fill(1);d.tiles=Array(size.size).fill(0)
 d.items=d.tiles.slice();d.areas=d.tiles.slice();d.details={};d.spaces={};d.meetings=[]
 function area(id:number,name:string,x:number,y:number,w:number,h:number,office=false){
  d.spaces[id]={name,owner:null,kind:office?'office':'common'}
  if(office||id===6||id===17)d.meetings.push(id)
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)d.areas[at(i,j)]=id
 }
 function item(x:number,y:number,key:number,color=0){return place(d,at(x,y),P.code(key,color))}
 function fill(x:number,y:number,w:number,h:number,key:number,color=0){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)item(i,j,key,color)
 }
 function row(x:number,y:number,keys:number[],tone=0){
  for(const key of keys){if(!key){x++;continue}item(x,y,key,tone);x+=P.pieces[key].ancho}
 }
 function top(i:number,key:number,x:number,y:number,color=0){
  const [cx,cy]=P.center(i,size)
  place(d,i,P.code(key,color),-1,false,{x:cx-16+x,y:cy+y})
 }
 function studio(id:number,name:string,x:number,y:number,w:number,tone:number,keys:number[],side:number){
  area(id,name,x,y,w,4,true)
  row(x,y,keys,tone)
  const dx=x+Math.floor((w-3)/2)
  fill(dx,y+1,3,3,id%3?72:27,tone)
  equip(d,item(dx,y+1,2),tone,id)
  item(dx+1,y+2,6,tone)
  item(x,y+1,id%2?53:8,tone)
  item(x+w-1,y+(w===5||y===20?1:2),side,tone)
 }
 studio(4,'Órbita',0,0,5,1,[61,96,49],90)
 studio(8,'Menta',5,0,5,2,[63,65,76,61],51)
 studio(9,'Amplificador',10,0,5,4,[62,96,61],89)
 studio(10,'Sol',0,7,5,5,[62,65,48,61],73)
 studio(2,'Azul',6,7,5,1,[61,64,62],68)
 studio(11,'Terraza',27,0,6,5,[61,96,76,62],51)
 studio(12,'Siesta',34,0,6,1,[64,65,61],90)
 studio(13,'Tribuna',27,6,6,2,[62,96,76,61],93)
 studio(14,'Píxel',34,6,6,4,[61,77,65],89)
 studio(15,'Laguna',27,20,6,2,[61,52,0,62],53)
 studio(16,'Atardecer',34,20,6,4,[64,76,0,61],90)
 for(const [x,y] of [[5,7],[33,0],[33,6],[33,20]])fill(x,y,1,3,71)
 // El escenario mira hacia tres filas de cuatro butacas. Los pasillos laterales quedan libres.
 area(6,'Tech Talks',16,0,10,8)
 item(17,0,83)
 for(const x of [16,25]){item(x,1,53);item(x,5,8,5);item(x,6,71)}
 fill(18,3,6,4,72,0)
 for(let y=4;y<=6;y++)for(const [n,x] of [18,19,22,23].entries())item(x,y,6,[1,5,2,4][n])
 // Jardín
 area(18,'Patio del pato',12,9,14,7)
 for(let y=9;y<16;y++)for(let x=12;x<26;x++){
  const inset=y===9||y===15?2:y===10||y===14?1:0
  if(x>=12+inset&&x<26-inset)item(x,y,(x*7+y*3)%5?80:92)
 }
 item(16,10,59,5);item(13,11,81,1);item(20,10,82)
 for(const [x,y] of [[12,12],[13,12],[14,12],[15,12],[16,13],[17,13],[18,14],[19,15],[19,14],[20,13],[21,13],[22,13],[23,13],[24,13],[25,13]])item(x,y,95)
 item(13,13,8,5);item(23,14,8,4)
 item(14,10,53);item(20,14,67,5);item(15,14,68,4)
 // Dos puestos frente a una misma pantalla, con su propio canal de reunión.
 area(17,'Pair programming',28,11,12,4)
 row(28,11,[61,62,65,55,65,74,62,61],2)
 fill(31,12,6,3,72,3)
 item(32,12,91);item(33,13,6,2);item(34,13,6,1)
 item(28,12,53);item(39,12,53);item(29,13,68,5);item(37,13,11)
 // Living
 area(1,'Living',0,15,12,9)
 row(0,15,[61,84,62,66,77,65,61],5)
 fill(1,16,6,7,27,1)
 item(0,16,53);item(1,17,37,4);item(5,17,7,5);item(0,19,73)
 for(const x of [8,9,10])item(x,16,16,x%5)
 item(11,16,8);item(8,20,85)
 const table=item(3,19,4)
 top(table,57,13,-1,3);top(table,24,32,0);top(table,36,52,-1,5)
 item(1,21,68,4);item(5,21,68,5);item(0,23,67,6);item(10,23,67,4)
 item(1,4,67,5);item(9,4,67,2);item(13,4,53);item(28,4,67,4)
 item(11,7,53);item(12,7,78);item(14,7,8,4)
 item(24,8,53);item(38,4,67,4)
 item(0,14,8);item(6,14,94);item(11,14,53)
 item(2,12,78);item(4,12,53);item(9,12,67,4)
 // Cafetería
 area(3,'Cafetería',26,16,14,3)
 fill(26,16,14,3,58)
 row(26,16,[61,66,69,66,62,76,61],5)
 const bar=item(27,17,46,2)
 top(bar,17,16,-2,1);top(bar,54,49,0,5);top(bar,36,116,-2,4)
 item(31,17,19,3);item(26,17,53);item(39,16,8)
 for(const x of [34,37]){
  item(x-1,17,28,5);item(x+1,17,28,4)
  const t=item(x,17,5)
  top(t,24,8,1);top(t,36,23,-1,4)
 }
 // Entrada
 item(16,17,88);item(13,20,86);item(15,20,87);item(18,21,79)
 item(23,21,8,5);item(24,21,8,4)
 for(const x of [12,16,22,24])item(x,23,67,x%3)
 d.zone=4
 if(!validate(d))throw Error('Revisá el acceso y los caminos del campus.')
}
