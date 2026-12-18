'use strict'
let roomShape=Plan.base,draftShape=Plan.base,shift={dx:0,dy:0},doorSizes={}
const shapeOf=m=>m.size?Plan.shape(m.size.w,m.size.h,m.size.start):Plan.base
let cells=Plan.initial(),rev=0,locks={},editor=false,draft=null,undo=[],tool=10,source=-1,hover=-1
const tints=['#8562ee','#23a99e','#4285e8','#e85682','#eb862d','#668f32']
const grounds=[null,['#ce875e','#ffc287','#ffd098','#f8ba80'],['#985e83','#e7a6be','#efb6c8','#edacc3'],['#449b95','#88dabe','#9ee2cb','#90dbcc'],['#648aca','#8fbbf4','#a4cbfb','#99c8ef'],['#8a62b9','#cdaaf1','#b996e7','#cea9f8']]
let meetings=[],draftMeetings=[]
const rounded=p=>({floor:p.floor,x:Math.round(p.x),y:Math.round(p.y)})
const roomOf=p=>Plan.zone(areas,rounded(p),meetings,roomShape)
function locationName(i){
 return titleOf(i)
}
function meetingSettings(){
 const list=$('meetingModes')
 list.replaceChildren()
 const current=Plan.locationId(areas,rounded(me),roomShape)
 for(const i of zoneIds()){
  const label=el('label'),check=el('input')
  check.type='checkbox';check.checked=draftMeetings.includes(i)
  check.onchange=()=>{
   remember()
   if(i===selectedZone)$('spaceMeeting').checked=check.checked
   if(check.checked)draftMeetings.push(i)
   else draftMeetings=draftMeetings.filter(v=>v!==i)
   builderInfo()
  }
  label.append(check,el('span','',titleOf(i,draftSpaces)+(i===current?' · acá':'')))
  list.append(label)
 }
}
let areas=[],draftAreas=null,roomName='',gates={},exitName='',crossing=false,stand=-1
let office2=null,activeId=null
// Catálogo del backoffice: códigos → datos, imágenes cacheadas y capas del salón (tiles = pisos, items = objetos).
let catalog=new Map(),tiles=null,items=null,draftTiles=null,draftItems=null,blocked=new Set(),repaint=0
const sprites=new Map(),blank=()=>Array(draftShape.size).fill(0)
function spriteOf(c){
 const item=catalog.get(c)
 if(!item)return null
 let s=sprites.get(c)
 if(!s||s.v!==item.v){
  const img=new Image();s={img,v:item.v};sprites.set(c,s)
  img.onload=()=>{cancelAnimationFrame(repaint);repaint=requestAnimationFrame(()=>{paintStudio();renderCatalogTools()})}
  img.src='/sprites/'+c+'.png?v='+item.v
 }
 return s.img.complete&&s.img.naturalWidth?s.img:null
}
function setCatalog(list){
 catalog=new Map((list||[]).map(i=>[i.codigo,i]))
 renderCatalogTools();paintStudio();if(me)updateGrid()
}
function renderCatalogTools(){
 const list=$('catalogTools')
 if(!list)return
 list.replaceChildren(...[...catalog.values()].map(item=>{
  const b=button(item.nombre+' ('+item.ancho+'×'+item.alto+')',null,()=>pickTool(b,1000+item.codigo))
  b.setAttribute('aria-pressed',tool===1000+item.codigo)
  const img=spriteOf(item.codigo)
  if(img){const icon=el('img','');icon.src=img.src;icon.alt='';icon.style.cssText='width:18px;height:18px;object-fit:contain;image-rendering:pixelated';b.prepend(icon)}
  return b
 }))
 if(tool>=1000&&!catalog.has(tool-1000))tool=1
}
function pickTool(b,id){
 tool=id;source=-1
 for(const a of document.querySelectorAll('#tools button,#kit .tools button'))a.setAttribute('aria-pressed',a===b)
 builderInfo()
}
const graphicCache=new Map()
const cacheTTL=180000
function ensureBase(){
 const slot=graphicCache.get(0)
 if(slot)clearTimeout(slot.timer)
 graphicCache.delete(0)
 if(scene.width)return
 scene.width=W;scene.height=H
 const ctx=g;g=scene.getContext('2d');seed=811;paintMap();g=ctx
}
function switchGraphics(id,revision){
 if(activeId!==null&&activeId!==id){
  const key=activeId,entry={canvas:key?office2:scene,revision:rev}
  entry.timer=setTimeout(()=>{
   if(graphicCache.get(key)!==entry)return
   graphicCache.delete(key);entry.canvas.width=0;entry.canvas.height=0
   if(key===0){objects.length=0;walls.length=0}
  },cacheTTL)
  graphicCache.set(key,entry)
 }
 activeId=id
 if(!id){ensureBase();office2=null;return true}
 const cached=graphicCache.get(id)
 if(cached){clearTimeout(cached.timer);graphicCache.delete(id)}
 office2=cached?.canvas||document.createElement('canvas')
 if(!cached)resizeStudio(roomShape)
 return cached?.revision===revision
}
function resizeStudio(d){
 const {W,H}=Plan.pixels(d)
 if(office2.width!==W||office2.height!==H){office2.width=W;office2.height=H}
}
function drawZones(board,zones){
 const d=draft?draftShape:roomShape
 for(let i=0;i<d.size;i++){
  const [x,y]=Plan.center(i,d),id=me.floor?zones[i]:Plan.locationId(zones,{floor:0,x,y}),z=(draft?draftMeetings:meetings).includes(id)?id:0
  if((z||draft)&&(me.floor||id>=8)&&id){
   const c=zoneColor(id)
   if(draft)r(x-16,y-16,32,32,c+(selectedZone===id?'88':'33'))
   if(zones[i-d.w]!==id)r(x-16,y-16,32,2,c)
   if(zones[i+d.w]!==id)r(x-16,y+14,32,2,c)
   if(i%d.w===0||zones[i-1]!==id)r(x-16,y-16,2,32,c)
   if(i%d.w===d.w-1||zones[i+1]!==id)r(x+14,y-16,2,32,c)
  }
  if(!me.floor&&id<8&&z&&draft)r(x-16,y-16,32,32,Plan.colors[id]+'55')
  if(draft){g.strokeStyle='#24234355';g.strokeRect(x-15.5,y-15.5,31,31)}
  if(board[i]>=60){
   oval(x,y+10,15,5,shade);box(x-12,y-18,25,30,'#82629a',ink,2)
   box(x-8,y-15,17,26,'#2c2753');r(x-6,y-12,12,18,'#54659a')
   for(let j=0;j<5;j++)r(x-j,y-9+j,2*j+1,1,'#8affde')
   r(x-1,y-4,3,6,'#8affde');r(x-13,y+9,27,3,'#89fad9')
  }
 }
}
function drawOwners(){
 if(!me?.floor||draft)return
 for(const s of stations){
  const [x,y]=Plan.center(s.seat,roomShape),part=Plan.part(items?.[s.seat],catalog)
  const cx=x+16*((part?.ancho||1)-1)
  if(Object.keys(s.style).length||!part){
   if(part?.key===2)drawPiece({...part,top:0},x,y)
   deskArt(cx,y,s.style,s.name,.85)
  }
  else{
   box(cx-14,y-28,29,10,ink);g.fillStyle=cream;g.font='bold 7px monospace';g.textAlign='center'
   g.fillText(s.name.slice(0,6),cx,y-21,26)
  }
 }
}
function checkGate(x,y){
 const i=Plan.gate({floor:me.floor,x,y},cells,roomShape)
 if(i<0){stand=-1;return}
 if(crossing||stand===i||me.path.length)return
 stand=i;crossing=true;keys={}
 send({type:'floor',from:me.floor,tile:i})
}
function walkExit(){
 if(!me.floor)walkTo(288,296)
 else walkTo(...Plan.center(roomShape.start,roomShape))
 stand=-1
}
function paintStudio(){
 if(!office2||!me?.floor)return
 const lastG=g;g=office2.getContext('2d')
 const board=draft||cells,d=draft?draftShape:roomShape
 const {W,H}=Plan.pixels(d)
 resizeStudio(d)
 const wallCount=walls.length
 g.clearRect(0,0,W,H)
 panel(0,0,W,H-13)
 for(let x=0;x<Math.ceil((W-6)/190);x++){
  wall(3+x*190,2,190,[['#76caba','#39867c','#aaffed'],['#ffab75','#bb5953','#ffdeb6'],['#8fafff','#5464ae','#b6dcfa']][x%3])
  windowArt(22+x*190,9,58);windowArt(134+x*190,9,39)
  poster(99+x*190,11,tints[x%3+2],'#453666')
 }
 walls.length=wallCount
 r(0,44,W,d.h*32,'#17182f')
 for(const [i,v] of board.entries()){
  const [x,y]=Plan.center(i,d),kind=v%10
  if(v){
   floor(x-16,y-16,32,32,grounds[kind],kind!==1)
   const edge=grounds[kind][0]
   if(kind>=3){
    if(board[i-d.w]%10!==kind)r(x-16,y-16,32,2,edge)
    if(board[i+d.w]%10!==kind)r(x-16,y+14,32,2,edge)
    if(! (i%d.w)||board[i-1]%10!==kind)r(x-16,y-16,2,32,edge)
    if(i%d.w===d.w-1||board[i+1]%10!==kind)r(x+14,y-16,2,32,edge)
   }
   if(!board[i+d.w])r(x-16,y+13,32,3,'#71485f')
  }else for(let k=-12;k<=12;k+=8)r(x+k,y,1,1,'#454568')
  const tile=v&&(draftTiles||tiles)?.[i],img=tile&&spriteOf(tile)
  if(tile<0)drawPiece(Plan.part(tile),x,y)
  else if(img)g.drawImage(img,x-16,y-16,32,32)
  if(draft){g.strokeStyle='#2920444d';g.strokeRect(x-15.5,y-15.5,31,31)}
 }
 const [ex,ey]=Plan.center(d.start,d)
 carpet(ex-15,ey-13,30,25,['#58519c','#443979','#c0a6fc'])
 for(let i=-6;i<=6;i++){const n=Math.floor(7/(Math.abs(i)+1));r(ex-n,ey-1+i,2*n,1,'#fff399')}
 for(const [i,v] of board.entries()){
  const [x,y]=Plan.center(i,d),obj=Math.floor(v/10)
  if(!obj||obj===6||obj===1&&!draft&&stations.some(s=>s.seat===i))continue
  const c=tints[i%5]
  oval(x,y+10,14,4,shade)
  if(obj===1){
   wood(x-15,y-6,30,15);laptop(x-12,y-7);mug(x+6,y+1,c);seat(x,y+16,c)
  }else if(obj===2)plant(x,y+10,1.4,cream,true)
  else if(obj===3){
   box(x-15,y-9,30,22,'#b83c72');box(x-13,y-8,26,12,'#fc86b0')
   box(x-13,y+2,26,9,'#ee6899');box(x-9,y-4,9,9,'#ffe885')
  }else if(obj===4)shelf(x-14,y-15,28)
  else{box(x-16,y-16,32,31,'#655d90',ink,2);r(x-14,y-14,28,6,'#b9b3eb');r(x-12,y-6,24,11,'#80b2dd');r(x-10,y-5,20,2,cream)}
 }
 for(const [i,c] of ((draftItems||items)||[]).entries()){
  if(!draft&&c<0&&Plan.part(c).escritorio&&stations.some(s=>s.seat===i&&Object.keys(s.style).length))continue
  if(c<0){drawPiece(Plan.part(c),...Plan.center(i,d));continue}
  const item=c&&catalog.get(c),img=item&&spriteOf(c)
  if(!img)continue
  const [x,y]=Plan.center(i,d)
  g.drawImage(img,x-16,y-16,item.ancho*32,item.alto*32)
 }
 drawZones(board,draftAreas||areas);g=lastG
}
function updateGrid(){
 blocked=Plan.cover(items,catalog,roomShape).blocked
 const {W,H}=Plan.pixels(roomShape)
 stride=W/4;grid.length=stride*H/4
 for(let y=0;y<H/4;y++)for(let x=0;x<stride;x++)grid[y*stride+x]=canMove(x*4,y*4)
}
function studioWelcome(m){
 directory=[];deskEvent(m)
 editor=!!m.editor
 catalog=new Map((m.catalog||[]).map(i=>[i.codigo,i]));renderCatalogTools()
 if(screen==='builder')show('')
 loadRoom(m)
}
function loadRoom(m){
 roomShape=shapeOf(m)
 const hit=switchGraphics(me.floor,m.rev)
 ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items}=m)
 draft=null;draftAreas=null;draftTiles=draftItems=null;crossing=false;keys={};target=null;lastPos=''
 me.path=[];stand=Plan.gate(me,cells,roomShape)
 if(!hit||stations.length)paintStudio()
 updateGrid();syncFloor()
}
function syncFloor(){
 $('floorSwitch').textContent=(me.floor?'↩ ':'↓ ')+exitName
 $('floorSwitch').title='Caminar a la puerta de '+exitName
 $('build').hidden=!editor
 for(const p of people.values()){
  p.tag.hidden=!!draft||p.floor!==me.floor
  if(p.tag.hidden)p.bubble.hidden=true
 }
}
function updatePosition(p,data){
 Object.assign(p,{x:undefined,y:undefined,tx:data.x,ty:data.y,path:[],mic:false,cast:false,desk:null},data)
}
function studioEvent(m){
 deskEvent(m)
 const p=people.get(m.id)
 if(m.type==='desks')paintStudio()
 if(m.type==='warning')crossing=false
 if(m.type==='enter'){
  for(const a of people.values())if(a!==me)updatePosition(a,{})
  for(const data of m.people)updatePosition(people.get(data.id),data)
  loadRoom(m);syncDevices();refresh()
 }
 if(m.type==='floor'){
  const a=people.get(m.person.id)
  if(a)updatePosition(a,m.person)
  if(a===me){stand=Plan.gate(me,cells,roomShape);target=null;lastPos=""}
  syncFloor();refresh()
 }
 if(m.type==='plan'){
  ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items}=m)
  roomShape=shapeOf(m)
  if(draft){show('');toast(m.by===me.id?'Plano publicado':'Otra persona publicó cambios. Volvé a abrir el constructor.')}
  paintStudio();updateGrid();me.path=[];refresh()
 }
 if(m.type==='catalog')setCatalog(m.items)
 if(m.type==='locks'){locks=m.locks;updateGrid();me.path=[];toast(locks[roomOf(me)]?'Sala cerrada':'Cambió el acceso a una sala')}
 if(m.type==='presence'&&p){
  const {mic,cast,look,tint,desk}=m
  Object.assign(p,{mic,cast,look,tint,desk})
  if(me===p){
   pick(look);$('portrait').src=avatars[look]
   localStorage.setItem('officeLook',look);sessionStorage.setItem('active',JSON.stringify({look,name:me.name}))
   syncDevices()
  }
  paintStudio();refresh()
 }
}
function visit(a){
 if(a.floor!==me.floor){toast(a.name+' está en '+a.roomName+'. Usá la puerta para cambiar de salón.');return}
 walkTo(a.x+(a.x>Plan.pixels(roomShape).W/2?-23:23),a.y+5)
}
function customize(){
 const choices=$('changeLook'),personal=$('personal')
 $('newName').value=me.name
 $('saveName').onclick=()=>{const name=$('newName').value.trim();if(name&&name!==me.name)send({type:'profile',name})}
 choices.replaceChildren();personal.replaceChildren()
 avatars.forEach((src,i)=>{
  const b=button('Personaje '+(i+1),null,()=>send({type:'profile',look:i}))
  b.setAttribute('aria-pressed',me.look===i);b.replaceChildren(image(i));choices.append(b)
 })
 deskMenu()
}

function builderInfo(){
 const layers=me.floor?Plan.cleanLayers(draft,draftTiles,draftItems,catalog,draftShape):{}
 const valid=!!layers&&Plan.valid(draft,draftAreas,Plan.cover(draftItems,catalog,draftShape).blocked,draftShape)&&!draft.some((v,i)=>v>=60&&draftAreas[i])
 $('planInfo').textContent=valid?(draft.filter(v=>Math.floor(v/10)===1).length+Plan.cover(draftItems,catalog,draftShape).desks.size+' puestos · '+draft.filter(Boolean).length+' casillas'):'Uní los caminos y las zonas del mismo color. Dejá las puertas fuera de las reuniones.'
 if(tool===-1&&valid)$('planInfo').textContent=source===-1?'Elegí el mueble para mover.':'Elegí el destino sobre un suelo libre.'
 if(!me.floor&&valid)$('planInfo').textContent=draftMeetings.length+' zonas de reunión'
 if(valid&&$('builder').dataset.tab==='mode')$('planInfo').textContent=tool===100?'Borrando zona':tool===-10?'Elegí + Nuevo para dibujar una zona.':'Pintando · '+titleOf(selectedZone,draftSpaces)
 $('publish').disabled=!valid;$('undo').disabled=!undo.length
 paintStudio()
}
function remember(){
 undo.push([[...draft],[...draftAreas],[...draftTiles],[...draftItems],draftShape,shift,{...doorSizes},structuredClone(draftSpaces),[...draftMeetings],selectedZone])
 if(undo.length>60)undo.shift()
}
function dimensions(prefix){
 const w=$(prefix+'Width').valueAsNumber,h=$(prefix+'Height').valueAsNumber
 if(Plan.fits(w,h))return [w,h]
 toast('Elegí entre 6 y 40 columnas y entre 4 y 24 filas.')
}
function syncDimensions(){
 $('roomWidth').value=$('roomWidth').min=draftShape.w
 $('roomHeight').value=$('roomHeight').min=draftShape.h
}
function reshapeDraft(w,h,dx=0,dy=0){
 const from=draftShape,to=Plan.shape(w,h)
 if(w<from.w||h<from.h)return toast('Solo se puede agrandar el salón.')
 const dest=i=>Plan.remap(i,from,to,dx,dy)
 to.start=dest(from.start)
 if(to.start<0||draft.some((v,i)=>dest(i)<0&&(v>1||draftAreas[i]||draftTiles[i]||draftItems[i])))
  return toast('Primero agregá espacio en ese borde para no perder contenido.')
 const move=(list,fill)=>Plan.reshape(list,from,to,dx,dy,fill)
 const nextItems=move(draftItems)
 if(nextItems.some((c,i)=>c&&Plan.part(c,catalog)&&!Plan.span(i,Plan.part(c,catalog),to)))return toast('Un mueble quedaría fuera del salón.')
 remember()
 draft=move(draft,1);draftAreas=move(draftAreas);draftItems=nextItems;draftTiles=move(draftTiles)
 doorSizes=Object.fromEntries(Object.entries(doorSizes).filter(([i])=>draft[dest(+i)]>=60).map(([i,size])=>[dest(+i),size]))
 shift={dx:shift.dx+dx,dy:shift.dy+dy}
 draftShape=to;source=hover=-1;syncDimensions();builderInfo()
}
// Índice del objeto del catálogo que ocupa la casilla i, o -1.
function itemAt(i){
 for(const [a,c] of draftItems.entries()){const item=c&&Plan.part(c,catalog);if(item&&Plan.span(a,item,draftShape)?.includes(i))return a}
 return -1
}
function tileAt(e){
 const b=world.getBoundingClientRect()
 const x=(e.clientX-b.x)*stage.width/b.width,y=(e.clientY-b.y)*stage.height/b.height
 return Plan.index(x,y,draftShape)
}
function applyTile(i){
 if(tool===-10||i<0||i===draftShape.start)return
 const v=draft[i]
 if(me.floor&&tool<0&&useKit(i)){builderInfo();return}
 if(tool>=1000){
  const c=tool-1000,item=catalog.get(c)
  if(!item||!me.floor)return
  if(item.tipo==='piso'){if(!v)draft[i]=1;draftTiles[i]=c}
  else{
   const cells2=Plan.span(i,item,draftShape)
   if(cells2&&cells2.every(j=>j!==draftShape.start&&draft[j]>0&&draft[j]<10&&itemAt(j)<0))draftItems[i]=c
   else if(!dragging)toast('No entra ahí: necesita suelo libre sin muebles ni puertas.')
  }
 }else if(tool>=100){
  if(v&&v<60)draftAreas[i]=tool-100
 }else if(tool===60){
  const [x,y]=Plan.center(i,draftShape)
  if(v&&v<10&&itemAt(i)<0&&(me.floor||canMove(x,y))){
   const size=dimensions('door')
   if(!size)return
   draft[i]=v%10+60;draftAreas[i]=0;doorSizes[i]=size
  }
 }else if(tool===-1){
  if(source<0){if(v>=10&&v<60)source=i}
  else if(Plan.walk(v)&&v<10&&itemAt(i)<0){remember();draft[i]+=draft[source]-draft[source]%10;draft[source]%=10;source=-1}
 }else if(tool===0){draft[i]=0;draftAreas[i]=0;draftTiles[i]=0;const a=itemAt(i);if(a>=0)draftItems[a]=0}
 else if(tool===-2){const a=itemAt(i);if(a>=0)draftItems[a]=0;else if(draftTiles[i]&&draft[i]<10)draftTiles[i]=0;else draft[i]%=10}
 else if(tool<10)draft[i]=v-v%10+tool
 else if(v&&itemAt(i)<0)draft[i]=v%10+tool
 builderInfo()
}
let draftRev,dragging=false
function endBuild(){
 if(!draft)return
 draft=null;draftAreas=null;draftTiles=draftItems=null;dragging=false;source=hover=-1
 document.body.classList.remove('building','baseEdit');paintStudio();syncFloor()
}
function editorTab(tab){
 $('builder').dataset.tab=tab
 for(const b of $('editorTabs').children)b.setAttribute('aria-pressed',b.dataset.tab===tab)
 $('editorBody').scrollTop=0
 $('buildGuide').textContent=tab==='gate'?'Una puerta crea un salón al publicar. Entrá para diseñarlo. Borrar la puerta elimina su salón.':
  tab==='surface'?'Elegí una herramienta y pintá sobre el plano. La estrella indica la salida.':
  'Creá o elegí un espacio. Pintá sus casillas y publicá para guardar la asignación.'
 source=-1
 if(tab==='mode')loadSpace()
 else document.querySelector(tab==='mode'?'#tools button':tab==='gate'?'.gateTools button':'.surfaceTools button').click()
}
function bindStudio(){
 $('grow').onclick=()=>{const size=dimensions('room');if(size)reshapeDraft(...size)}
 for(const b of $('shift').querySelectorAll('button'))b.onclick=()=>reshapeDraft(draftShape.w,draftShape.h,+b.dataset.x,+b.dataset.y)
 for(const b of $('editorTabs').children)b.onclick=()=>editorTab(b.dataset.tab)
 $('floorSwitch').onclick=()=>{if(!draft&&ready)walkExit()}
 bindSpaces();bindKit()
 $('door').onclick=()=>send({type:'lock'})
 $('build').onclick=()=>{
  if(!editor||draft)return
  if(me.cast||me.mic){toast('Apagá el micrófono y la pantalla antes de construir.');return}
  draftSpaces=structuredClone(spaces);selectedZone=1;send({type:'directory'})
  draftShape=roomShape;shift={dx:0,dy:0};doorSizes={};syncDimensions()
  draft=[...cells];draftAreas=[...areas];draftMeetings=[...meetings];draftTiles=[...(tiles||blank())];draftItems=[...(items||blank())];meetingSettings();$('roomName').value=roomName
  document.body.classList.toggle('baseEdit',!me.floor)
  draftRev=rev;undo=[];me.path=[];zoom=1
  document.body.classList.add('building');show('builder');syncFloor();editorTab('mode');send({type:'editor'})
 }
 for(const [group,items] of [['Conexiones',[[60,'Nueva puerta'],[-2,'Borrar objeto']]],['Suelos',[[1,'Madera'],[2,'Alfombra'],[3,'Menta'],[4,'Cielo'],[5,'Lila'],[0,'Quitar piso']]],['Plano clásico',[[10,'Puesto equipado'],[30,'Sillón']]]]){
  const list=el('div','tools')
  if(group==='Conexiones')list.classList.add('gateTools')
  else list.classList.add('extraTools')
  if(group==='Zonas de reunión')list.classList.add('zoneTools')
  if(group==='Suelos')list.classList.add('surfaceTools')
  $('tools').append(el('h3','',group),list)
  for(const [id,name] of items){
   const b=button(name,null,()=>pickTool(b,id))
   b.setAttribute('aria-pressed',tool===id)
   if(id>100){const sw=el('span','dot');sw.style.color=Plan.colors[id-100];b.prepend(sw)}
   if(id>0&&id<10){const sw=el('span','dot');sw.style.color=grounds[id][1];b.prepend(sw)}
   list.append(b)
  }
 }
 const extra=el('div','tools extraTools');extra.id='catalogTools'
 $('tools').append(el('h3','','Catálogo'),extra);renderCatalogTools()
 $('undo').onclick=()=>{if(undo.length){[draft,draftAreas,draftTiles,draftItems,draftShape,shift,doorSizes,draftSpaces,draftMeetings,selectedZone]=undo.pop();syncDimensions();meetingSettings();if($('builder').dataset.tab==='mode')loadSpace();source=hover=-1;builderInfo()}}
 $('restore').onclick=()=>{remember();const original=me.floor===1&&draftShape.w===18&&draftShape.h===8&&draftShape.start===Plan.start
  draft=original?Plan.initial():Array(draftShape.size).fill(1);draftAreas=original?Plan.initialAreas(1):blank();doorSizes={};draftTiles=blank();draftItems=blank();source=-1;builderInfo()}
 $('emptyLot').onclick=()=>{
  remember();draft=blank();draft[draftShape.start]=1;draftAreas=blank();doorSizes={};draftTiles=blank();draftItems=blank();source=-1
  editorTab('surface')
 }
 $('discard').onclick=()=>show('')
 $('publish').onclick=()=>{
  const removing=Object.keys(gates).some(i=>!(draft[Plan.remap(Number(i),roomShape,draftShape,shift.dx,shift.dy)]>=60))
  if(removing&&!confirm('Al borrar una puerta se elimina ese salón con sus salones interiores. ¿Publicar igual?'))return
  send({type:'plan',floor:me.floor,rev:draftRev,ancho:draftShape.w,alto:draftShape.h,mover:shift,puertas:doorSizes,cells:draft,areas:draftAreas,...(me.floor?{tiles:draftTiles,items:draftItems}:{}),spaces:draftSpaces,meetings:draftMeetings,name:$('roomName').value,confirmRemoval:removing})
 }
 stage.onpointerdown=e=>{
  if(!draft||tool===-10)return
  stage.setPointerCapture(e.pointerId);dragging=tool!==-1&&tool!==-5&&tool!==60&&tool>-100
  if(tool!==-1&&tool!==-5)remember()
  hover=tileAt(e);applyTile(hover)
 }
 stage.onpointermove=e=>{if(draft){const i=tileAt(e);if(hover!==i&&dragging)applyTile(i);hover=i}}
 stage.onpointerleave=()=>hover=-1
 stage.onpointerup=stage.onpointercancel=()=>dragging=false
}
// La máscara sigue los mismos límites que la voz y el chat. Se calcula al cambiar de plano o zona.
let shadeCache
function shadeMeetings(){
 const zone=roomOf(me)
 if(!zone&&!meetings.length)return
 if(shadeCache?.areas!==areas||shadeCache.zone!==zone||shadeCache.meetings!==meetings){
  const d=roomShape,{W,H}=Plan.pixels(d),path=new Path2D()
  const cuts=(n,offset,extra)=>[...new Set([0,n,...extra,...Array.from({length:Math.floor((n-offset)/32)+1},(_,i)=>offset+32*i)])].sort((a,b)=>a-b)
  const xs=cuts(W,0,me.floor?[]:[190,387]),ys=cuts(H,44,me.floor?[]:[151,192])
  for(let row=1;row<ys.length;row++)for(let col=1;col<xs.length;col++){
   const x=xs[col-1],y=ys[row-1]
   if(Plan.zone(areas,{floor:me.floor,x,y},meetings,d)!==zone)path.rect(x,y,xs[col]-x,ys[row]-y)
  }
  shadeCache={areas,meetings,zone,path}
 }
 g.save();g.fillStyle='rgba(0,0,0,0.10)';g.fill(shadeCache.path);g.restore()
}
