'use strict'
let cells=Plan.initial(),rev=0,locks={},editor=false,draft=null,undo=[],tool=10,source=-1,hover=-1
const tints=['#8562ee','#23a99e','#4285e8','#e85682','#eb862d','#668f32']
const grounds=[null,['#ce875e','#ffc287','#ffd098','#f8ba80'],['#985e83','#e7a6be','#efb6c8','#edacc3'],['#449b95','#88dabe','#9ee2cb','#90dbcc'],['#648aca','#8fbbf4','#a4cbfb','#99c8ef'],['#8a62b9','#cdaaf1','#b996e7','#cea9f8']]
let meetings=[],draftMeetings=[]
const rounded=p=>({floor:p.floor,x:Math.round(p.x),y:Math.round(p.y)})
const roomOf=p=>Plan.zone(areas,rounded(p),meetings)
function locationName(i){
 return me.floor?(i===7?roomName:'Sala '+Plan.labels[i]):Plan.baseNames[i]
}
function meetingSettings(){
 const list=$('meetingModes')
 list.replaceChildren()
 const current=Plan.locationId(areas,rounded(me))
 for(let i=1;i<=(me.floor?7:6);i++){
  const label=el('label'),check=el('input')
  check.type='checkbox';check.checked=draftMeetings.includes(i)
  check.onchange=()=>{
   if(check.checked)draftMeetings.push(i)
   else draftMeetings=draftMeetings.filter(v=>v!==i)
   builderInfo()
  }
  label.append(check,el('span','',locationName(i)+(i===current?' · acá':'')))
  list.append(label)
 }
}
let areas=[],draftAreas=null,roomName='',gates={},exitName='',crossing=false,stand=-1
let office2=null,activeId=null
// Catálogo del backoffice: códigos → datos, imágenes cacheadas y capas del salón (tiles = pisos, items = objetos).
let catalog=new Map(),tiles=null,items=null,draftTiles=null,draftItems=null,blocked=new Set(),repaint=0
const sprites=new Map(),blank=()=>Array(144).fill(0)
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
 for(const a of $('tools').querySelectorAll('button'))a.setAttribute('aria-pressed',a===b)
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
 if(!cached){office2.width=576;office2.height=324}
 return cached?.revision===revision
}
function drawZones(board,zones){
 for(let i=0;i<144;i++){
  const [x,y]=Plan.center(i),id=me.floor?zones[i]:Plan.locationId(zones,{floor:0,x,y}),z=(draft?draftMeetings:meetings).includes(id)?id:0
  if(z&&me.floor){
   const c=Plan.colors[z]
   if(draft)r(x-16,y-16,32,32,c+'65')
   if(zones[i-18]!==z)r(x-16,y-16,32,2,c)
   if(zones[i+18]!==z)r(x-16,y+14,32,2,c)
   if(i%18===0||zones[i-1]!==z)r(x-16,y-16,2,32,c)
   if(i%18===17||zones[i+1]!==z)r(x+14,y-16,2,32,c)
  }
  if(!me.floor&&z&&draft)r(x-16,y-16,32,32,Plan.colors[id]+'55')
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
 for(const p of people.values())if(p.floor===me.floor&&p.desk!=null){
  const [x,y]=Plan.center(p.desk)
  seat(x,y+16,tints[p.tint])
  box(x-10,y-23,21,8,tints[p.tint]);g.fillStyle=cream;g.font='bold 7px monospace';g.textAlign='center';g.fillText(p.name.slice(0,3).toUpperCase(),x,y-17,18)
 }
}
function checkGate(x,y){
 const i=Plan.gate({floor:me.floor,x,y},cells)
 if(i<0){stand=-1;return}
 if(crossing||stand===i||me.path.length)return
 stand=i;crossing=true;keys={}
 send({type:'floor',from:me.floor,tile:i})
}
function walkExit(){
 if(!me.floor)walkTo(288,296)
 else walkTo(...Plan.center(Plan.start))
 stand=-1
}
function paintStudio(){
 if(!office2||!me?.floor)return
 const lastG=g;g=office2.getContext('2d')
 const board=draft||cells
 g.clearRect(0,0,W,H)
 panel(0,0,576,311)
 for(let x=0;x<3;x++){
  wall(3+x*190,2,190,[['#76caba','#39867c','#aaffed'],['#ffab75','#bb5953','#ffdeb6'],['#8fafff','#5464ae','#b6dcfa']][x])
  windowArt(22+x*190,9,58);windowArt(134+x*190,9,39)
  poster(99+x*190,11,tints[x+2],'#453666')
 }
 r(0,44,576,256,'#17182f')
 for(const [i,v] of board.entries()){
  const [x,y]=Plan.center(i),kind=v%10
  if(v){
   floor(x-16,y-16,32,32,grounds[kind],kind!==1)
   const edge=grounds[kind][0]
   if(kind>=3){
    if(board[i-18]%10!==kind)r(x-16,y-16,32,2,edge)
    if(board[i+18]%10!==kind)r(x-16,y+14,32,2,edge)
    if(! (i%18)||board[i-1]%10!==kind)r(x-16,y-16,2,32,edge)
    if(i%18===17||board[i+1]%10!==kind)r(x+14,y-16,2,32,edge)
   }
   if(!board[i+18])r(x-16,y+13,32,3,'#71485f')
  }else for(let k=-12;k<=12;k+=8)r(x+k,y,1,1,'#454568')
  const tile=v&&(draftTiles||tiles)?.[i],img=tile&&spriteOf(tile)
  if(img)g.drawImage(img,x-16,y-16,32,32)
  if(draft){g.strokeStyle='#2920444d';g.strokeRect(x-15.5,y-15.5,31,31)}
 }
 carpet(257,271,30,25,['#58519c','#443979','#c0a6fc'])
 for(let i=-6;i<=6;i++){const n=Math.floor(7/(Math.abs(i)+1));r(272-n,283+i,2*n,1,'#fff399')}
 for(const [i,v] of board.entries()){
  const [x,y]=Plan.center(i),obj=Math.floor(v/10)
  if(!obj||obj===6)continue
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
  const item=c&&catalog.get(c),img=item&&spriteOf(c)
  if(!img)continue
  const [x,y]=Plan.center(i)
  g.drawImage(img,x-16,y-16,item.ancho*32,item.alto*32)
 }
 drawZones(board,draftAreas||areas);g=lastG
}
function updateGrid(){
 blocked=Plan.cover(items,catalog).blocked
 for(let y=0;y<81;y++)for(let x=0;x<144;x++)grid[y*144+x]=canMove(x*4,y*4)
}
function studioWelcome(m){
 editor=!!m.editor
 catalog=new Map((m.catalog||[]).map(i=>[i.codigo,i]));renderCatalogTools()
 if(screen==='builder')show('')
 loadRoom(m)
}
function loadRoom(m){
 const hit=switchGraphics(me.floor,m.rev)
 ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items}=m)
 draft=null;draftAreas=null;draftTiles=draftItems=null;crossing=false;keys={};target=null;lastPos=''
 me.path=[];stand=Plan.gate(me,cells)
 if(!hit)paintStudio()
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
 const p=people.get(m.id)
 if(m.type==='warning')crossing=false
 if(m.type==='enter'){
  for(const a of people.values())if(a!==me)updatePosition(a,{})
  for(const data of m.people)updatePosition(people.get(data.id),data)
  loadRoom(m);syncDevices();refresh()
 }
 if(m.type==='floor'){
  const a=people.get(m.person.id)
  if(a)updatePosition(a,m.person)
  syncFloor();refresh()
 }
 if(m.type==='plan'){
  ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items}=m)
  if(m.by===me.id){show('');toast('Plano publicado')}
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
 walkTo(a.x+(a.x>288?-23:23),a.y+5)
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
 const select=el('select');select.setAttribute('aria-label','Escritorio del salón')
 select.append(new Option('Sin escritorio',''))
 let n=0
 const extraDesks=me.floor?Plan.cover(items,catalog).desks:new Set()
 cells.forEach((v,i)=>{
  if(Math.floor(v/10)!==1&&!extraDesks.has(i))return
  const owner=[...people.values()].find(a=>a.floor===me.floor&&a.desk===i)
  const option=new Option('Puesto '+(++n)+(owner?' · '+owner.name:''),i)
  option.disabled=!!owner&&owner!==me;select.append(option)
 })
 select.value=me.desk??''
 select.onchange=()=>send({type:'profile',desk:select.value===''?null:Number(select.value)})
 const colors=el('div','colors')
 tints.forEach((t,i)=>{
  const b=button('Color '+(i+1),null,()=>send({type:'profile',tint:i}))
  b.textContent='';b.style.background=t;b.setAttribute('aria-pressed',me.tint===i);colors.append(b)
 })
 personal.append(select,colors)
 if(me.desk!=null){
  const b=button('Ir a mi puesto',null,()=>{
   show('');walkTo(...Plan.center(me.desk))
  })
  personal.append(b)
 }
}

function builderInfo(){
 const layers=me.floor?Plan.cleanLayers(draft,draftTiles,draftItems,catalog):{}
 const valid=!!layers&&Plan.valid(draft,draftAreas,Plan.cover(draftItems,catalog).blocked)&&!draft.some((v,i)=>v>=60&&draftAreas[i])
 $('planInfo').textContent=valid?(draft.filter(v=>Math.floor(v/10)===1).length+Plan.cover(draftItems,catalog).desks.size+' puestos · '+draft.filter(Boolean).length+' casillas'):'Uní los caminos y las zonas del mismo color. Dejá las puertas fuera de las reuniones.'
 if(tool===-1&&valid)$('planInfo').textContent=source===-1?'Elegí el mueble para mover.':'Elegí el destino sobre un suelo libre.'
 if(!me.floor&&valid)$('planInfo').textContent=draftMeetings.length+' zonas de reunión · '+(6-draftMeetings.length)+' de proximidad'
 $('publish').disabled=!valid;$('undo').disabled=!undo.length
 paintStudio()
}
function remember(){undo.push([[...draft],[...draftAreas],[...draftTiles],[...draftItems]]);if(undo.length>60)undo.shift()}
// Índice del objeto del catálogo que ocupa la casilla i, o -1.
function itemAt(i){
 for(const [a,c] of draftItems.entries()){const item=c&&catalog.get(c);if(item&&Plan.span(a,item)?.includes(i))return a}
 return -1
}
function tileAt(e){
 const b=world.getBoundingClientRect()
 const x=(e.clientX-b.x)*W/b.width,y=(e.clientY-b.y)*H/b.height
 return x>=0&&x<576&&y>=44&&y<300?Plan.index(x,y):-1
}
function applyTile(i){
 if(tool===-10||i<0||i===Plan.start)return
 const v=draft[i]
 if(tool>=1000){
  const c=tool-1000,item=catalog.get(c)
  if(!item||!me.floor)return
  if(item.tipo==='piso'){if(!v)draft[i]=1;draftTiles[i]=c}
  else{
   const cells2=Plan.span(i,item)
   if(cells2&&cells2.every(j=>j!==Plan.start&&draft[j]>0&&draft[j]<10&&itemAt(j)<0))draftItems[i]=c
   else if(!dragging)toast('No entra ahí: necesita suelo libre sin muebles ni puertas.')
  }
 }else if(tool>=100){
  if(v&&v<60)draftAreas[i]=tool-100
 }else if(tool===60){
  const [x,y]=Plan.center(i)
  if(v&&(me.floor||canMove(x,y))){draft[i]=v%10+60;draftAreas[i]=0}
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
  me.floor?'Marcá los espacios con reunión. Pintá las zonas del mismo color para unirlas.':'Marcá las ubicaciones del pin que funcionan como reunión. El resto usa proximidad.'
 source=-1
 if(tab==='mode'&&!me.floor){tool=-10;builderInfo()}
 else document.querySelector(tab==='mode'?'#tools button':tab==='gate'?'.gateTools button':'.surfaceTools button').click()
}
function bindStudio(){
 for(const b of $('editorTabs').children)b.onclick=()=>editorTab(b.dataset.tab)
 $('floorSwitch').onclick=()=>{if(!draft&&ready)walkExit()}
 $('roomName').oninput=()=>{
  if(me.floor)$('meetingModes').lastChild.lastChild.textContent=$('roomName').value.trim()||roomName
 }
 $('door').onclick=()=>send({type:'lock'})
 $('build').onclick=()=>{
  if(!editor||draft)return
  if(me.cast||me.mic){toast('Apagá el micrófono y la pantalla antes de construir.');return}
  draft=[...cells];draftAreas=[...areas];draftMeetings=[...meetings];draftTiles=[...(tiles||blank())];draftItems=[...(items||blank())];meetingSettings();$('roomName').value=roomName
  document.body.classList.toggle('baseEdit',!me.floor)
  draftRev=rev;undo=[];me.path=[];zoom=1
  document.body.classList.add('building');show('builder');syncFloor();editorTab('mode');send({type:'editor'})
 }
 for(const [group,items] of [['Zonas de reunión',Plan.labels.map((v,i)=>[100+i,v])],['Conexiones',[[60,'Nueva puerta'],[-2,'Borrar objeto']]],['Suelos',[[1,'Madera'],[2,'Alfombra'],[3,'Menta'],[4,'Cielo'],[5,'Lila'],[0,'Quitar piso']]],['Muebles',[[10,'Escritorio'],[20,'Planta'],[30,'Sillón'],[40,'Biblioteca'],[50,'Pared'],[-1,'Mover']]]]){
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
 $('undo').onclick=()=>{if(undo.length){[draft,draftAreas,draftTiles,draftItems]=undo.pop();source=-1;builderInfo()}}
 $('restore').onclick=()=>{remember();draft=me.floor===1?Plan.initial():Array(144).fill(1);draftAreas=Plan.initialAreas(me.floor);draftTiles=blank();draftItems=blank();source=-1;builderInfo()}
 $('emptyLot').onclick=()=>{
  remember();draft=Array(144).fill(0);draft[Plan.start]=1;draftAreas=Array(144).fill(0);draftTiles=blank();draftItems=blank();source=-1
  editorTab('surface')
 }
 $('discard').onclick=()=>show('')
 $('publish').onclick=()=>{
  const removing=Object.keys(gates).some(i=>draft[i]<60)
  if(removing&&!confirm('Al borrar una puerta se elimina ese salón con sus salones interiores. ¿Publicar igual?'))return
  send({type:'plan',floor:me.floor,rev:draftRev,cells:draft,areas:draftAreas,...(me.floor?{tiles:draftTiles,items:draftItems}:{}),meetings:draftMeetings,name:$('roomName').value,confirmRemoval:removing})
 }
 stage.onpointerdown=e=>{
  if(!draft||tool===-10)return
  stage.setPointerCapture(e.pointerId);dragging=tool!==-1&&tool!==60
  if(tool!==-1)remember()
  hover=tileAt(e);applyTile(hover)
 }
 stage.onpointermove=e=>{if(draft){const i=tileAt(e);if(hover!==i&&dragging)applyTile(i);hover=i}}
 stage.onpointerleave=()=>hover=-1
 stage.onpointerup=stage.onpointercancel=()=>dragging=false
}
