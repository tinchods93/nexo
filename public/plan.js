// Cada casilla guarda suelo + 10 × objeto. La entrada queda libre.
// Los elementos del catálogo van aparte, en dos capas opcionales del mismo largo que el plano (0 = vacío):
// tiles (piso dibujado sobre el suelo) e items (objeto anclado en su esquina superior izquierda).
// Cada número es el código del catálogo. Un código desconocido o inactivo se ignora.
// Cada salón tiene su forma d = {w, h, start}: columnas, filas y casilla de entrada. La planta baja
// y los salones viejos usan la forma base de 18 × 8 con la entrada en 134, que es el valor por defecto.
const Plan=(()=>{
 const limits={min:[6,4],max:[40,24]}
 const entry=(w,h)=>(h-1)*w+Math.floor((w-1)/2)
 const shape=(w=18,h=8,start=entry(w,h))=>({w,h,size:w*h,start})
 const base=shape()
 // Forma guardada en un salón: ancho, alto y entrada son opcionales.
 const of=r=>r?.ancho?shape(r.ancho,r.alto,r.entrada??entry(r.ancho,r.alto)):base
 const fits=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>=limits.min[0]&&w<=limits.max[0]&&h>=limits.min[1]&&h<=limits.max[1]
 // Tamaño en píxeles del salón dibujado: 44 de pared arriba, 32 por casilla y 24 de borde abajo.
 const pixels=(d=base)=>({W:d.w*32,H:44+d.h*32+24})
 const width=18,size=144,start=134
 const index=(x,y,d=base)=>{
  const c=Math.floor(x/32),f=Math.floor((y-44)/32)
  return c<0||c>=d.w||f<0||f>=d.h?-1:c+d.w*f
 }
 const center=(i,d=base)=>[16+32*(i%d.w),60+32*Math.floor(i/d.w)]
 // Límites donde puede pararse un personaje.
 const inside=(x,y,d=base)=>{const {W}=pixels(d);return x>=18&&x<=W-18&&y>=54&&y<=44+d.h*32-4}
 // Códigos negativos para las piezas locales. Los positivos siguen siendo sprites de Supabase.
 // Paneles con decoración integrada. También se pueden colocar como muebles.
 const decoratedPanels=new Set([48,49,52,55,60,61,62,63,64,65,66,69,74,76,77,84,96])
 const pieces=[null,...[
  ['Escritorio',1,1,true],['Escritorio largo',3,1,true],['Mesa grande',3],['Mesa baja',2],
  ['Mesa redonda'],['Silla'],['Sofá',2],['Planta'],['Cajonera'],['Biblioteca'],['Pizarra',2],
  ['Pared'],['Mampara'],['Ventana',2],['Cuadro'],['Arcade'],['Cafetera'],['Mesada',2],
  ['Heladera'],['Lámpara'],['Monitor'],['Doble monitor compacto'],['Notebook'],['Taza'],['Florero'],
  ['Macetero',2],['Alfombra',1,1,false,true],['Taburete'],['Teclado'],['Libros'],['Mate'],['Monitor panorámico'],['Tres monitores compactos'],['Sillón'],
  ['Mouse'],['Planta de escritorio'],['Sofá de tres cuerpos',3],
  ['Puerta de madera'],['Puerta de vidrio'],['Puerta doble',2],['Puerta corrediza',2],['Ascensor',2],['Escalera ascendente',2],['Escalera descendente',2],
  ['Mesa de equipo',6],['Barra de cocina',4],['Panel de pared'],['Lámina de sol'],['Lámina de código'],['Panel de vidrio'],
  ['Gabinete con cajones'],['Ventana amplia',3],['Planta de interior'],['Bandeja de café'],['Cartelera de equipo',2],['Divisor vertical'],['Carpeta'],['Baldosa de cerámica',1,1,false,true],
  ['Árbol con banco circular',4,3],['Jardín vertical Nexo',5],['Listones con enredadera'],['Librero empotrado'],
  ['Reloj de pared'],['Mural de montañas',3],['Ventanal de estudio',2],['Lámpara colgante'],
  ['Macetero de madera',2],['Puf'],['Barra de café',3],['Señal de colores',1,1,false,true],
  ['Mampara lateral'],['Alfombra tejida',1,1,false,true],['Lámpara de pie'],['Panel de notas',2],
  ['Rincón de lectura',2],['Cuadro botánico'],['Mural de formas',3],['Banco de roble',2],['Alfombra de bienvenida',4,2],
  ['Césped',1,1,false,true],['Hamaca paraguaya',3],['Estanque del pato',5,3],['Escenario Tech Talks',8,3],
  ['Mural de carpincho',3],['Metegol',3,2],['Copa del mundo',2,2],['Bandera argentina',2,2],
  ['Mosaico Nexo',6,2],['Guitarra'],['Gatito'],['Estación de pair programming',4],
  ['Césped con flores',1,1,false,true],['Pelota de fútbol'],['Banderines',3],['Sendero de jardín',1,1,false,true],['Ventana en arco',3]
 ].map(([nombre,ancho=1,alto=1,escritorio=false,caminable=false],i)=>({key:i+1,nombre,ancho,alto,escritorio,panel:decoratedPanels.has(i+1),caminable:caminable||i+1===6||i+1===28||i+1===79||i+1===88||i+1===94||(i+1>=38&&i+1<=44),tipo:caminable?'piso':[47,50,56,71].includes(i+1)?'pared':'mueble'}))]
 const code=(key,color=0,top=0,accent=0)=>-(key*1000+color*100+top*10+accent)
 function part(c,catalog){
  if(c>=0)return catalog?.get(c)
  const key=Math.floor(-c/1000),color=Math.floor(-c/100)%10,top=Math.floor(-c/10)%10,accent=-c%10
  if(!pieces[key]||color>6||accent>6||top>5||top&&key>5)return
  return {...pieces[key],color,top,accent}
 }
 // Huella de apoyo en píxeles de la superficie, independiente de la altura visual.
 const pads={8:[30,10],17:[28,14],20:[18,8],21:[31,6],22:[31,7],23:[20,12],24:[10,7],25:[16,7],29:[26,6],30:[21,10],31:[13,9],32:[30,7],33:[31,8],35:[6,6],36:[14,7],54:[24,9],57:[14,8]}
 const screen=code=>[21,22,32,33].includes(part(code)?.key)
 const support=code=>pads[part(code)?.key]
 const position=child=>({x:child.x??child.slot*16+8,y:child.y??-3})
 function fitsTop(base,parts,code,x,y){
  const obj=part(base),pad=support(code)
  if(!obj||![1,2,3,4,5,45,46].includes(obj.key)||!pad||!Number.isInteger(x)||!Number.isInteger(y))return false
  const [w,h]=pad
  if(x<Math.floor(w/2)||x+Math.ceil(w/2)>obj.ancho*32||y< -12+Math.floor(h/2)||y+Math.ceil(h/2)>9)return false
  return parts.every(c=>{
   const [cw,ch]=support(c.code),p=position(c)
   return Math.abs(x-p.x)>=(w+cw)/2||!(screen(code)&&screen(c.code))&&Math.abs(y-p.y)>=(h+ch)/2
  })
 }
 function accessory(base,parts,code,px,py){
  const width=part(base).ancho*32
  let slot=0
  while(parts.some(c=>c.slot===slot))slot++
  const cx=Math.max(0,Math.min(width,Math.round(px))),cy=Math.max(-12,Math.min(8,Math.round(py)))
  let best,dist=Infinity
  for(let y=-12;y<9;y++){
   const dy=(y-cy)**2
   for(let dx=0;dx<=width&&dy+dx*dx<dist;dx++){
    for(const x of dx?[cx-dx,cx+dx]:[cx]){
     if(!fitsTop(base,parts,code,x,y))continue
     best={code,slot,x,y};dist=dy+dx*dx;break
    }
   }
  }
  if(best&&slot<32)return best
  throw Error('No hay lugar suficiente sobre esta mesa.')
 }
 const desk=v=>Math.floor(v/10)===1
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
  for(const i of [1,3,7,9,11,14,16,56,60,65,69,93,95,97,99,101,105,107,129,137])cells[i]+=10
  for(const i of [0,17,36,53,72,89,127,142])cells[i]+=20
  for(const i of [113,114,119,120])cells[i]+=30
  for(const i of [18,35,77,84])cells[i]+=40
  return cells
 }
 const beside=(i,d)=>[i-d.w,i+d.w,...(i%d.w?[i-1]:[]),...(i%d.w<d.w-1?[i+1]:[])].filter(j=>j>=0&&j<d.size)
 function valid(cells,areas=Array(cells?.length||size).fill(0),blocked=new Set(),d=base){
  if(!Array.isArray(cells)||cells.length!==d.size||cells[d.start]!==1||
    !cells.every(v=>Number.isInteger(v)&&(v===0||v>0&&v<=65&&v%10>=1&&v%10<=5)))return false
  function connected(test){
   const all=cells.map((v,i)=>test(v,i)?i:-1).filter(i=>i>=0)
   if(!all.length)return true
   const seen=new Set([all[0]])
   for(const i of seen)for(const j of beside(i,d))if(test(cells[j],j))seen.add(j)
   return seen.size===all.length
  }
  return connected((v,i)=>walk(v)&&!blocked.has(i))&&validAreas(areas,d)&&areas.every((v,i)=>!v||cells[i]>0)
 }
 function validAreas(areas,d=base){
  if(!Array.isArray(areas)||areas.length!==d.size||!areas.every(n=>Number.isInteger(n)&&n>=0&&n<=32&&n!==7)||areas[d.start])return false
  for(const zone of new Set(areas)){
   if(!zone)continue
   const seen=new Set([areas.indexOf(zone)])
   for(const i of seen)for(const j of beside(i,d))if(areas[j]===zone)seen.add(j)
   if(seen.size!==areas.filter(n=>n===zone).length)return false
  }
  return true
 }
 const labels=['Proximidad','Menta','Cielo','Lila','Coral','Sol','Reunión']
 const colors=['','#29d295','#52baff','#ae79ff','#ff617d','#ffbb2b','#6352dd']
 function initialAreas(id,d=base){
  return Array.from({length:d.size},(_,i)=>{
   if(d!==base&&id)return 0
   const x=i%18,y=Math.floor(i/18)
   if(id===0&&y<3)return x<6?4:x>=12?2:6
   if(id===1&&y<3)return x<5?1:x>=13?2:0
   return 0
  })
 }
 const baseNames=['','Living','Estudio Azul','Cafetería','Estudio Coral','Oficina central','Sala de reuniones']
 const defaults=floor=>floor?[1,2,3,4,5,6]:[2,4,6]
 const modular=(floor,d=base)=>!!floor||d.w!==base.w||d.h!==base.h
 // El rectángulo puede cruzar varias zonas, incluso en la planta original.
 function pictureFits(a,d,floor,cells,areas,spaces,rights,user){
  const {x,y,w,h}=a
  if(![x,y,w,h].every(Number.isInteger)||w<1||h<1||w>320||h>320||
   x<0||y<0||x+w>d.w*32||y+h>44+d.h*32)return false
  for(let v=y;v<y+h;v+=32-(v-44+64)%32){
   for(let u=x;u<x+w;u+=32-u%32){
    const bottom=Math.min(y+h-1,v+31-(v-44+64)%32)
    const right=Math.min(x+w-1,u+31-u%32)
    for(const px of [u,right])for(const py of [v,bottom]){
     const pos={x:px,y:Math.max(44,py),floor}
     if(!cells[index(px,pos.y,d)])return false
     if(!rights)continue
     const owner=spaces?.[locationId(areas,pos,d)]?.owner
     if(!(owner?owner===user?rights.own:rights.other:rights.common))return false
    }
   }
  }
  return true
 }
 function locationId(areas,p,d=base){
  const painted=areas[index(p.x,p.y,d)]
  if(modular(p.floor,d))return painted||7
  if(painted>=8)return painted
  if(p.y<151)return p.x<190?4:p.x>386?2:6
  if(p.y>191&&p.x<190)return 1
  if(p.y>191&&p.x>386)return 3
  return 5
 }
 function zone(areas,p,meetings,d=base){
  const id=locationId(areas,p,d)
  return meetings.includes(id)?id:0
 }
 function near(cells,a,b,meetings,d=base){
  if(a.floor!==b.floor)return false
  const z=zone(cells,a,meetings,d)
  return z===zone(cells,b,meetings,d)&&(z!==0||Math.hypot(a.x-b.x,a.y-b.y)<=92)
 }
 // Sin retorno, llegar al salón sigue necesitando piso libre, sin reservar una casilla en el editor.
 function landing(cells,areas,items,portals,d,catalog){
  const used=new Set(portals.flatMap(a=>a.tiles))
  const free=i=>cells[i]===1&&!areas[i]&&!used.has(i)
  const occupied=new Set()
  for(const [i,c] of (items||[]).entries()){
   if(!c)continue
   const piece=part(c,catalog)
   for(const n of piece&&span(i,piece,d)||[i])occupied.add(n)
  }
  const start=entry(d.w,d.h)
  if(free(start)&&!occupied.has(start))return start
  return cells.findLastIndex((_,i)=>free(i)&&!occupied.has(i))
 }
 function gate(p,cells,d=base){
  if(!modular(p.floor,d)&&p.y>=288&&Math.abs(p.x-288)<=32)return d.start
  const i=index(p.x,p.y,d)
  return i<0?-1:(modular(p.floor,d)&&i===d.start)||cells[i]>=60?i:-1
 }
 // Celdas que ocupa un objeto anclado en i, o null si no entra en el plano.
 function span(i,item,d=base){
  const x=i%d.w,y=Math.floor(i/d.w),out=[]
  if(x+item.ancho>d.w||y+item.alto>d.h)return null
  for(let dy=0;dy<item.alto;dy++)for(let dx=0;dx<item.ancho;dx++)out.push(i+dx+dy*d.w)
  return out
 }
 // catalog: Map código → {tipo,ancho,alto,caminable,escritorio}. Devuelve celdas bloqueadas y escritorios.
 // Cada plaza se identifica por una casilla. La posición visual sigue al cojín.
 const seatsFor=new Set([6,7,28,34,37,59,68,75,78])
 function cover(items,catalog,d=base){
  const blocked=new Set(),desks=new Set(),seats=new Map()
  for(const [i,c] of (items||[]).entries()){
   const item=c&&part(c,catalog)
   if(!item||item.tipo==='piso')continue
   const cells=span(i,item,d)
   if(!cells)continue
   if(!item.caminable)for(const j of cells)blocked.add(j)
   if(item.escritorio)desks.add(i)
   if(c<0&&seatsFor.has(item.key)){
    // El banco del árbol sólo tiene plazas en el borde frontal.
    for(const j of cells.slice(-item.ancho)){
     const [x,y]=center(j,d),offset=(j-i)%item.ancho-(item.ancho-1)/2
     const spacing=item.key===37?22:item.key===7?26:item.key===59?27:32
     seats.set(j,{key:item.key,color:item.color,x:x+offset*(spacing-32),y:y+(item.key===59?-4:0)})
    }
   }
  }
  return {blocked,desks,seats}
 }
 const layer=(a,d)=>a==null||Array.isArray(a)&&a.length===d.size&&a.every(c=>Number.isSafeInteger(c)&&(c>=0||!!part(c)))
 // Revisa las capas del catálogo de un plano y quita los códigos que ya no existen.
 function cleanLayers(cells,tiles,items,catalog,d=base){
  if(!layer(tiles,d)||!layer(items,d))return null
  tiles=(tiles||Array(d.size).fill(0)).map((c,i)=>{const t=c&&part(c,catalog);return t?.tipo==='piso'&&cells[i]>0?c:0})
  items=(items||Array(d.size).fill(0)).map(c=>{const t=c&&part(c,catalog);return t&&t.tipo!=='piso'?c:0})
  const used=new Set()
  for(const [i,c] of items.entries()){
   if(!c)continue
   const cells2=span(i,part(c,catalog),d)
   if(!cells2||cells2.some(j=>used.has(j)||j===d.start||!cells[j]||cells[j]>=10))return null
   for(const j of cells2)used.add(j)
  }
  return {tiles,items}
 }
 // Lleva una casilla de la forma vieja a la nueva corriendo todo dx columnas y dy filas.
 // Devuelve -1 si queda afuera.
 function remap(i,from,to,dx=0,dy=0){
  const x=i%from.w+dx,y=Math.floor(i/from.w)+dy
  return x<0||y<0||x>=to.w||y>=to.h?-1:x+y*to.w
 }
 // Copia una capa a la forma nueva. Lo que queda afuera se pierde; lo nuevo se llena con fill.
 function reshape(list,from,to,dx=0,dy=0,fill=0){
  const out=Array(to.size).fill(fill)
  for(const [i,v] of list.entries()){const j=remap(i,from,to,dx,dy);if(j>=0)out[j]=v}
  return out
 }
 const generatorRoles=['Admin','Constructor','Miembro','Invitado']
 function carGenerator(tiles){
  return {name:'Generador de autos',tiles,enabled:true,roles:[...generatorRoles],designs:Object.keys(carDesigns)}
 }
 // El cliente y el servidor usan la misma distancia, zona y casilla de llegada.
 function nearbyGenerator(generators,p,d,role,areas,meetings,canStep){
  if(!generators?.length||p.car||p.sitting!=null)return
  let nearest,range=46
  const here=zone(areas,p,meetings,d)
  for(const area of generators){
   if(!area.enabled||!area.roles.includes(role))continue
   for(const tile of area.tiles){
    const [x,y]=center(tile,d),distance=Math.hypot(p.x-x,p.y-y)
    if(distance>range||nearest&&distance===range)continue
    let clear=true
    for(let n=1;n<=12;n++){
     const u=p.x+(x-p.x)*n/12,v=p.y+(y-p.y)*n/12
     if(!canStep(u,v)||zone(areas,{floor:p.floor,x:u,y:v},meetings,d)!==here){clear=false;break}
    }
    if(clear){nearest={area,tile,x,y};range=distance}
   }
  }
  return nearest
 }
 // El dibujo, los límites de la carrera y el orden de paso usan la misma línea.
 const carLimit=15,trackSize=shape(64,36)
 let lastTrack
 function circuit(d){
  const {W,H}=pixels(d)
  if(lastTrack?.W===W&&lastTrack.H===H)return lastTrack
  const scaleX=W/704,scaleY=(H-68)/384
  const point=(x,y)=>[x*scaleX,44+(y-44)*scaleY]
  const start=point(352,361),line=[start],targets=[]
  function curve(a,b,c,e,x,y,gate=false){
   const [x0,y0]=line.at(-1),[x1,y1]=point(a,b),[x2,y2]=point(c,e),[x3,y3]=point(x,y)
   for(let i=1;i<=24;i++){
    const t=i/24,u=1-t
    line.push([u**3*x0+3*u*u*t*x1+3*u*t*t*x2+t**3*x3,u**3*y0+3*u*u*t*y1+3*u*t*t*y2+t**3*y3])
   }
   if(gate)targets.push(line.at(-1))
  }
  line.push(point(157,361));targets.push(line.at(-1))
  curve(45,361,39,270,104,245,true)
  curve(143,230,183,232,183,178)
  curve(183,122,207,99,271,99,true)
  line.push(point(561,99))
  curve(673,99,670,190,583,190,true)
  curve(530,190,476,173,476,231,true)
  curve(476,292,620,244,620,314,true)
  curve(620,351,585,361,524,361)
  line.push(start);targets.push(start)
  const [x,y]=point(333,230)
  return lastTrack={W,H,line,targets,start,box:{x,y},radius:Math.min(74,30*Math.min(scaleX,scaleY))}
 }
 function boundary(x,y,d){
  const {line,radius}=circuit(d)
  let best=Infinity,nx=0,ny=0
  for(let i=1;i<line.length;i++){
   const [a,b]=line[i-1],[c,e]=line[i]
   if(x<Math.min(a,c)-radius-8||x>Math.max(a,c)+radius+8||y<Math.min(b,e)-radius-8||y>Math.max(b,e)+radius+8)continue
   const dx=c-a,dy=e-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
   const u=x-a-t*dx,v=y-b-t*dy,dist=u*u+v*v
   if(dist<=radius**2)return null
   if(dist<best){nx=u;ny=v;best=dist}
  }
  const len=Math.sqrt(best)
  return {x:nx/len,y:ny/len}
 }
 const road=(x,y,d)=>!boundary(x,y,d)
 // El paso alrededor de una silla sigue libre. Si ya estamos encima,
 // podemos alejarnos aunque otra persona se haya sentado recién.
 function entersSeat(p,x,y,seat){
  const d=(x-seat.x)**2+(y-seat.y)**2
  return d<11**2&&d<=(p.x-seat.x)**2+(p.y-seat.y)**2&&(p.x!==x||p.y!==y)
 }
 const carDesigns={classic:'Clásico',formula:'Fórmula',buggy:'Buggy',delorean:'DeLorean',batimovil:'Batimóvil'}
 return {generatorRoles,carGenerator,nearbyGenerator,pictureFits,entersSeat,circuit,boundary,trackSize,carLimit,carDesigns,modular,road,pieces,code,part,support,position,accessory,fitsTop,desk,span,cover,cleanLayers,defaults,locationId,baseNames,landing,gate,initial,initialAreas,colors,validAreas,valid,index,center,start,walk,labels,zone,near,
  base,shape,of,fits,limits,entry,pixels,inside,remap,reshape,width}
})()
if(typeof module!=='undefined')module.exports=Plan
