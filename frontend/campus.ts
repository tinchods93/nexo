import {bridge as b,type Draft} from './bridge'
import {place,validate} from './design'

// La plantilla usa la misma grilla, catálogo, superficies y validación que el pincel.
export function equip(d:Draft,i:number,tone:number){
 const [cx,cy]=b.plan.center(i,d.size)
 for(const [key,x,y,c] of [[21,32,-5,tone],[21,64,-5,tone],[29,46,5,0],[35,65,5,0],[24,86,2,tone],[36,9,0,0]]){
  place(d,i,b.plan.code(key,c),-1,false,{x:cx-16+x,y:cy+y})
 }
}
export function campus(d:Draft){
 if(d.floor||d.portals.length||Object.values(d.spaces).some(s=>s.owner))throw Error('Revisá los accesos y asignaciones antes de convertir la planta.')
 const P=b.plan,size=P.shape(40,24),at=(x:number,y:number)=>y*size.w+x
 d.campus=true;d.size=size;d.mover={dx:11,dy:16}
 d.cells=Array(size.size).fill(1);d.tiles=Array(size.size).fill(0)
 d.items=d.tiles.slice();d.areas=d.tiles.slice();d.details={};d.spaces={};d.meetings=[]
 function area(id:number,name:string,x:number,y:number,w:number,h:number,floor:number,office=false){
  d.spaces[id]={name,owner:null,kind:office?'office':'common'}
  if(office||id===6)d.meetings.push(id)
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   d.areas[at(i,j)]=id;d.cells[at(i,j)]=floor
  }
 }
 function item(x:number,y:number,key:number,color=0){return place(d,at(x,y),P.code(key,color))}
 function rug(x:number,y:number,w:number,h:number,color:number){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)item(i,j,27,color)
 }
 function top(i:number,key:number,x:number,y:number,color=0){
  const [cx,cy]=P.center(i,size)
  place(d,i,P.code(key,color),-1,false,{x:cx-16+x,y:cy+y})
 }
 const names=['Coral','Menta','Ámbar','Lila','Azul','Índigo','Durazno','Bosque','Cielo','Rosa','Lima','Laguna','Malva','Sol','Turquesa']
 const ids=[4,8,9,10,2,11,12,13,14,15,16,17,18,19,20]
 for(let n=0;n<15;n++){
  const x=n%5*8,y=Math.floor(n/5)*6,tone=[4,2,5,1,3,1,0,6,3,4,6,3,1,5,2][n]
  const mirror=n%2===1,side=mirror?6:0
  area(ids[n],'Estudio '+names[n],x,y,7,5,[1,5,3,4,1,1,3][tone],true)
  rug(x+1,y+1,5,3,tone)
  item(x+side,y,47,tone);item(x+6-side,y,10,tone)
  item(x+1,y,mirror?49:48,tone);item(x+2,y,52,tone);item(x+5,y,mirror?48:49,tone)
  if(x!==8&&x!==24)for(let j=0;j<5;j++)item(x+7,y+j,56,tone)
  item(x+side,y+1,53);item(x+6-side,y+2,51)
  const desk=item(x+2,y+1,2)
  equip(d,desk,tone)
  item(x+3,y+2,6,tone)
  for(const i of [0,1,5,6])item(x+i,y+4,50,tone)
  item(x+side,y+3,8,tone)
 }
 area(1,'Living',0,18,11,6,2)
 rug(1,19,7,4,1)
 item(1,19,53);item(3,19,37);item(7,19,16,1);item(9,19,10)
 item(1,21,34,4);item(7,21,34,1)
 const table=item(3,21,4)
 top(table,57,13,-1,3);top(table,24,32,0);top(table,36,52,-1,5)
 item(0,23,26,6);item(9,23,26,6)
 for(const x of [11,27])for(let y=19;y<23;y++)item(x,y,56,2)
 area(6,'Sala de reuniones',14,18,10,5,1)
 item(14,18,14,2);item(18,18,55,2);item(22,18,14,2)
 rug(15,19,8,3,1)
 for(const x of [14,23])item(x,19,53)
 for(let x=16;x<22;x++)for(const y of [19,21])item(x,y,6,1)
 const team=item(16,20,45)
 for(const x of [17,67,121,173])top(team,23,x,0,3)
 for(const x of [41,151])top(team,24,x,1,2)
 top(team,25,95,0,4)
 area(3,'Cafetería',28,18,12,6,1)
 for(let x=28;x<40;x++)for(let y=18;y<24;y++)item(x,y,58)
 const bar=item(32,19,46,2)
 top(bar,17,16,-2,1);top(bar,54,49,0,5);top(bar,36,116,-2,4)
 item(36,19,19,3);item(30,19,10);item(38,19,53)
 for(const x of [31,36]){
  item(x-1,21,28,5);item(x+1,21,28,5)
  const t=item(x,21,5)
  top(t,24,8,1);top(t,36,23,-1,4)
 }
 for(const x of [28,38])item(x,23,26,6)
 for(const x of [13,25])item(x,23,8,4)
 d.zone=4
 if(!validate(d))throw Error('La plantilla necesita revisar los caminos.')
}
