// Cada casilla guarda suelo + 10 × objeto. La entrada queda libre.
// Los elementos del catálogo van aparte, en dos capas opcionales de 144 números (0 = vacío):
// tiles (piso dibujado sobre el suelo) e items (objeto anclado en su esquina superior izquierda).
// Cada número es el código del catálogo. Un código desconocido o inactivo se ignora.
const Plan=(()=>{
 const width=18,size=144,start=134
 const index=(x,y)=>Math.floor(x/32)+width*Math.floor((y-44)/32)
 const center=i=>[16+32*(i%width),60+32*Math.floor(i/width)]
 const walk=v=>v>0&&(v<10||v>=60)
 const initial=()=>{
  const cells=Array(size).fill(1)
  for(let i=0;i<size;i++){
   const x=i%18,y=Math.floor(i/18)
   if(x<5&&y<3)cells[i]=3
   if(x>=13&&y<3)cells[i]=4
   if(x>=6&&x<=11&&y<3)cells[i]=2
   if(y>5&&(x===0||x===17))cells[i]=0
  }
  for(const i of [1,3,7,9,11,14,16,56,60,65,69])cells[i]+=10
  for(const i of [0,17,36,53,72,89,127,142])cells[i]+=20
  for(const i of [113,114,119,120])cells[i]+=30
  for(const i of [18,35,77,84])cells[i]+=40
  return cells
 }
 function valid(cells,areas=Array(size).fill(0),blocked=new Set()){
  if(!Array.isArray(cells)||cells.length!==size||cells[start]!==1||
    !cells.every(v=>Number.isInteger(v)&&(v===0||v>0&&v<=65&&v%10>=1&&v%10<=5)))return false
  function connected(test){
   const all=cells.map((v,i)=>test(v,i)?i:-1).filter(i=>i>=0)
   if(!all.length)return true
   const seen=new Set([all[0]])
   for(const i of seen)for(const j of [i-18,i+18,i-1,i+1]){
    if(j>=0&&j<size&&Math.abs(i%18-j%18)<=1&&test(cells[j],j))seen.add(j)
   }
   return seen.size===all.length
  }
  return connected((v,i)=>walk(v)&&!blocked.has(i))&&validAreas(areas)&&areas.every((v,i)=>!v||cells[i]>0)
 }
 function validAreas(areas){
  if(!Array.isArray(areas)||areas.length!==size||!areas.every(n=>Number.isInteger(n)&&n>=0&&n<=6)||areas[start])return false
  for(const zone of new Set(areas)){
   if(!zone)continue
   const seen=new Set([areas.indexOf(zone)])
   for(const i of seen)for(const j of [i-18,i+18,i-1,i+1])
    if(areas[j]===zone&&Math.abs(i%18-j%18)<=1)seen.add(j)
   if(seen.size!==areas.filter(n=>n===zone).length)return false
  }
  return true
 }
 const labels=['Proximidad','Menta','Cielo','Lila','Coral','Sol','Reunión']
 const colors=['','#29d295','#52baff','#ae79ff','#ff617d','#ffbb2b','#6352dd']
 function initialAreas(id){
  return Array.from({length:size},(_,i)=>{
   const x=i%18,y=Math.floor(i/18)
   if(id===0&&y<3)return x<6?4:x>=12?2:6
   if(id===1&&y<3)return x<5?1:x>=13?2:0
   return 0
  })
 }
 const baseNames=['','Living','Estudio Azul','Cafetería','Estudio Coral','Oficina central','Sala de reuniones']
 const defaults=floor=>floor?[1,2,3,4,5,6]:[2,4,6]
 function locationId(areas,p){
  if(p.floor)return areas[index(p.x,p.y)]||7
  if(p.y<151)return p.x<190?4:p.x>386?2:6
  if(p.y>191&&p.x<190)return 1
  if(p.y>191&&p.x>386)return 3
  return 5
 }
 function zone(areas,p,meetings){
  const id=locationId(areas,p)
  return meetings.includes(id)?id:0
 }
 function near(cells,a,b,meetings){
  if(a.floor!==b.floor)return false
  const z=zone(cells,a,meetings)
  return z===zone(cells,b,meetings)&&(z!==0||Math.hypot(a.x-b.x,a.y-b.y)<=92)
 }
 function gate(p,cells){
  if(!p.floor&&p.y>=288&&Math.abs(p.x-288)<=32)return start
  const i=index(p.x,p.y)
  return (p.floor&&i===start)||cells[i]>=60?i:-1
 }
 // Celdas que ocupa un objeto anclado en i, o null si no entra en el plano.
 function span(i,item){
  const x=i%width,y=Math.floor(i/width),out=[]
  if(x+item.ancho>width||y+item.alto>size/width)return null
  for(let dy=0;dy<item.alto;dy++)for(let dx=0;dx<item.ancho;dx++)out.push(i+dx+dy*width)
  return out
 }
 // catalog: Map código → {tipo,ancho,alto,caminable,escritorio}. Devuelve celdas bloqueadas y escritorios.
 function cover(items,catalog){
  const blocked=new Set(),desks=new Set()
  for(const [i,c] of (items||[]).entries()){
   const item=c&&catalog.get(c)
   if(!item||item.tipo==='piso')continue
   const cells=span(i,item)
   if(!cells)continue
   if(!item.caminable)for(const j of cells)blocked.add(j)
   if(item.escritorio)desks.add(i)
  }
  return {blocked,desks}
 }
 const layer=a=>a==null||Array.isArray(a)&&a.length===size&&a.every(c=>Number.isInteger(c)&&c>=0)
 // Revisa las capas del catálogo de un plano y quita los códigos que ya no existen.
 function cleanLayers(cells,tiles,items,catalog){
  if(!layer(tiles)||!layer(items))return null
  tiles=(tiles||Array(size).fill(0)).map((c,i)=>{const t=c&&catalog.get(c);return t?.tipo==='piso'&&cells[i]>0?c:0})
  items=(items||Array(size).fill(0)).map(c=>{const t=c&&catalog.get(c);return t&&t.tipo!=='piso'?c:0})
  const used=new Set()
  for(const [i,c] of items.entries()){
   if(!c)continue
   const cells2=span(i,catalog.get(c))
   if(!cells2||cells2.some(j=>used.has(j)||j===start||!cells[j]||cells[j]>=10))return null
   for(const j of cells2)used.add(j)
  }
  return {tiles,items}
 }
 return {span,cover,cleanLayers,defaults,locationId,baseNames,gate,initial,initialAreas,colors,validAreas,valid,index,center,start,walk,labels,zone,near}
})()
if(typeof module!=='undefined')module.exports=Plan
