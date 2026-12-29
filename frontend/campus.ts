import {bridge as b,type Draft} from './bridge'
import {place,validate} from './design'

// La plantilla usa la misma grilla, catálogo, superficies y validación que el pincel.
export function equip(d:Draft,i:number,tone:number,style=0){
 const [cx,cy]=b.plan.center(i,d.size)
 for(const [key,x,y,c] of [[21,32,-5,tone],[21,64,-5,style%2?2:tone],[29,46,5,0],[35,65,5,0],[style%3===1?31:24,86,2,tone],[style%3===2?57:36,9,0,style%3===2?3:0]]){
  place(d,i,b.plan.code(key,c),-1,false,{x:cx-16+x,y:cy+y})
 }
}
export function campus(d:Draft){
 if(d.generators.length)throw Error('Quitá los generadores antes de convertir la planta.')
 if(d.floor||d.portals.length||Object.values(d.spaces).some(s=>s.owner))throw Error('Revisá los accesos y asignaciones antes de convertir la planta.')
 const P=b.plan,size=P.shape(40,24),at=(x:number,y:number)=>y*size.w+x
 for(const a of d.pictures||[]){a.x+=11*32;a.y+=16*32}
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
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)item(i,j,72,color)
 }
 function top(i:number,key:number,x:number,y:number,color=0){
  const [cx,cy]=P.center(i,size)
  place(d,i,P.code(key,color),-1,false,{x:cx-16+x,y:cy+y})
 }
 const names=['Coral','Menta','Ámbar','Lila','Azul','Índigo','Durazno','Bosque','Cielo','Rosa','Lima','Laguna','Malva','Sol','Turquesa']
 const ids=[4,8,9,10,2,11,12,13,14,15,16,17,18,19,20]
 // Las alas se intercalan para dejar dos pasos longitudinales hacia el patio.
 const offices=[
  // x, y, ancho, columna del escritorio, profundidad, acento y composición de pared
  [0,0,7,2,1,4,[61,76,52,48,62]],
  [8,0,7,1,2,2,[62,65,66,74,61]],
  [16,0,8,3,1,3,[61,63,65,64,62]],
  [25,0,7,2,2,5,[61,77,65,66]],
  [33,0,7,3,1,3,[62,49,52,76,61]],
  [0,7,6,1,1,2,[61,65,74,62]],
  [7,6,6,2,2,5,[62,64,66,61]],
  [27,6,6,1,1,6,[61,76,65,63,62]],
  [34,7,6,2,2,3,[62,74,65,61]],
  [0,13,6,2,2,4,[61,66,77,62]],
  [7,12,6,1,1,6,[62,65,76,63,61]],
  [27,12,6,2,2,3,[61,64,66,62]],
  [34,13,6,1,1,1,[62,52,49,61]],
  [0,19,6,1,2,5,[61,65,0,0,62]],
  [34,19,6,2,2,2,[61,0,0,65,62]]
 ] as const
 function row(x:number,y:number,keys:readonly number[],tone:number){
  for(const key of keys){
   // Cero deja libre un casillero del frente para entrar desde el pasillo.
   if(!key){x++;continue}
   item(x,y,key,[61,62,65,52,76].includes(key)?0:tone)
   x+=P.pieces[key].ancho
  }
 }
 offices.forEach(([x,y,w,offset,depth,tone,back],n)=>{
  const right=x+w-1,leftDesk=offset===1
  area(ids[n],'Estudio '+names[n],x,y,w,5,1,true)
  row(x,y,back,tone)
  if(n!==3&&n!==7&&n!==13)rug(x+offset-(n%3?0:1),y+depth,n%3?3:5,depth===2?2:3,[4,2,3,0,3,2,0,6,3,0,6,3,1,0,2][n])
  const desk=item(x+offset,y+depth,2)
  equip(d,desk,tone,n)
  item(x+offset+1,y+depth+1,6,tone)
  const side=leftDesk?right:x,other=leftDesk?x:right
  item(side,y+1,n%3===2?8:53)
  if(offset>1&&offset+3<w-1)item(other,y+2,n%4===1?73:51)
  else if(depth===1)item(other,y+3,51)
  else item(side,y+2,51)
  if(n%3===1&&depth===1)item(side,y+3,68,tone)
  else if(n%3===0&&depth===1)item(side,y+3,8,4)
  for(const i of [x,x+1])item(i,y+4,50)
  if(n%4===1||n%4===2)item(right-1,y+4,67,n%4===1?5:tone)
  else for(const i of [right-1,right])item(i,y+4,50)
 })
 for(const x of [7,15,24,32])for(let y=0;y<5;y++)item(x,y,y<3?56:71)
 for(const x of [6,33])for(const start of [7,13,19]){
  for(let j=0;j<(start===19?5:4);j++)item(x,start+j,j===0?61:j===1?56:71)
 }
 for(const x of [13,26]){
  for(const y of [6,7,8,12,13,14])item(x,y,71)
 }
 // Sala de equipo, con acceso libre a ambos lados de las sillas del fondo.
 area(6,'Sala de reuniones',15,6,10,6,1)
 row(15,6,[61,65,66,55,66,65,61],2)
 rug(16,8,8,3,1)
 for(const x of [15,24]){item(x,7,53);item(x,9,71);item(x,10,71)}
 for(let x=17;x<23;x++)for(const y of [8,10])item(x,y,6,1)
 const team=item(17,9,45)
 for(const x of [17,67,121,173])top(team,23,x,0,3)
 for(const x of [41,151])top(team,24,x,1,2)
 top(team,25,95,0,4)
 for(const x of [15,23])item(x,11,67,4)
 // Patio y estar central
 item(15,13,59)
 item(20,12,60)
 rug(20,13,5,4,2)
 item(21,13,37,5);item(24,13,73,4)
 item(20,15,68,3);item(24,15,68,4)
 const low=item(22,15,4)
 top(low,30,17,0,3);top(low,25,45,-1,5)
 item(15,17,78);item(17,17,8,5)
 item(22,17,67,4)
 // Living y rincón de lectura
 area(1,'Living',7,18,9,6,1)
 row(7,18,[61,62,64,66,62,76,61],3)
 rug(8,19,6,4,1)
 item(7,19,53);item(9,19,37);item(13,19,16,1);item(15,19,53)
 item(8,21,68,3);item(13,21,68,5)
 const table=item(10,21,4)
 top(table,57,13,-1,3);top(table,24,32,0);top(table,36,52,-1,5)
 item(7,23,67,6);item(14,23,67,6)
 // Café
 area(3,'Cafetería',24,18,9,6,1)
 row(24,18,[61,66,69,66,62,76,61],5)
 for(let x=24;x<33;x++)for(let y=19;y<24;y++)item(x,y,58)
 const bar=item(26,19,46,2)
 top(bar,17,16,-2,1);top(bar,54,49,0,5);top(bar,36,116,-2,4)
 item(30,19,19,3);item(24,19,53);item(32,19,53)
 for(const x of [26,30]){
  item(x-1,21,28,5);item(x+1,21,28,5)
  const t=item(x,21,5)
  top(t,24,8,1);top(t,36,23,-1,4)
 }
 for(const x of [24,31])item(x,23,67,5)
 for(const x of [16,23])for(const y of [19,20,21])item(x,y,71)
 for(const x of [17,22])item(x,22,8,4)
 item(18,20,79)
 d.portals.push({target:-1,tiles:[size.start],arrival:null,mode:'out',enabled:true,roles:['Admin','Miembro','Constructor','Invitado']})
 d.zone=4
 if(!validate(d))throw Error('La plantilla necesita revisar los caminos.')
}
