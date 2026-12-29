'use strict'
let roomShape=Plan.base,draftShape=Plan.base,shift={dx:0,dy:0},doorSizes={}
function modular(d=draft?draftShape:roomShape){return !!me&&Plan.modular(me.floor,d)}
const shapeOf=m=>m.size?Plan.shape(m.size.w,m.size.h,m.size.start):Plan.base
let cells=Plan.initial(),rev=0,locks={},editor=false,draft=null,undo=[],tool=10,source=-1,hover=-1
const tints=outfitColors.slice(1,7)
const grounds=[null,['#ce875e','#ffc287','#ffd098','#f8ba80'],['#985e83','#e7a6be','#efb6c8','#edacc3'],['#449b95','#88dabe','#9ee2cb','#90dbcc'],['#648aca','#8fbbf4','#a4cbfb','#99c8ef'],['#8a62b9','#cdaaf1','#b996e7','#cea9f8']]
let pictures=[],draftPictures=[]
let meetings=[],draftMeetings=[]
const rounded=p=>({floor:p.floor,x:Math.round(p.x),y:Math.round(p.y)})
const roomOf=p=>Plan.zone(areas,rounded(p),meetings,roomShape)
function locationName(i){
 return titleOf(i)
}
let areas=[],draftAreas=null,roomName='',gates={},exitName='',crossing=false,stand=-1
let office2=null,activeId=null
// Catálogo del backoffice: códigos → datos, imágenes cacheadas y capas del salón (tiles = pisos, items = objetos).
let catalog=new Map(),tiles=null,items=null,draftTiles=null,draftItems=null,blocked=new Set(),seatSpots=new Map(),repaint=0
const sprites=new Map(),blank=()=>Array(draftShape.size).fill(0)
function spriteOf(c){
 const item=catalog.get(c)
 if(!item)return null
 let s=sprites.get(c)
 if(!s||s.v!==item.v){
  const img=new Image();s={img,v:item.v};sprites.set(c,s)
  img.onload=()=>{if(sprites.get(c)!==s)return;cancelAnimationFrame(repaint);repaint=requestAnimationFrame(()=>{paintStudio();renderCatalogTools()})}
  img.src='/sprites/'+c+'.png?v='+item.v
 }
 return s.img.complete&&s.img.naturalWidth?s.img:null
}
function setCatalog(list){
 catalog=new Map((list||[]).map(i=>[i.codigo,i]))
 renderCatalogTools();paintStudio();if(me)updateGrid()
}
function renderCatalogTools(){if(draft)window.Nexo?.update()}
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
  let bytes=0
  for(const [id,v] of [...graphicCache].reverse()){
   bytes+=v.canvas.width*v.canvas.height*4
   if(bytes>12*1024*1024){clearTimeout(v.timer);graphicCache.delete(id);v.canvas.width=0;if(!id){objects.length=0;walls.length=0}}
  }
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
 if(draft&&document.body.matches('.decorating,.managing'))return
 const d=draft?draftShape:roomShape
 for(let i=0;i<d.size;i++){
  const [x,y]=Plan.center(i,d),id=modular(d)?zones[i]:Plan.locationId(zones,{floor:0,x,y}),z=(draft?draftMeetings:meetings).includes(id)?id:0
  if(draft&&selectedZone>=0&&(modular(d)||id>=8)&&id){
   const c=zoneColor(id)
   if(draft)r(x-16,y-16,32,32,c+(selectedZone===id?'88':'33'))
   if(zones[i-d.w]!==id)r(x-16,y-16,32,2,c)
   if(zones[i+d.w]!==id)r(x-16,y+14,32,2,c)
   if(i%d.w===0||zones[i-1]!==id)r(x-16,y-16,2,32,c)
   if(i%d.w===d.w-1||zones[i+1]!==id)r(x+14,y-16,2,32,c)
  }
  if(!modular(d)&&id<8&&z&&draft)r(x-16,y-16,32,32,Plan.colors[id]+'55')
  if(draft){g.strokeStyle='#24234355';g.strokeRect(x-15.5,y-15.5,31,31)}
 }
 if(draft)for(const a of draftGenerators){
  const tiles=new Set(a.tiles)
  g.save();g.fillStyle=a.enabled?'#14b88e66':'#67476588'
  g.strokeStyle=a.enabled?'#72ffda':'#ffac94';g.lineWidth=2
  for(const i of tiles){
   const [x,y]=Plan.center(i,d)
   g.fillRect(x-16,y-16,32,32)
   g.beginPath()
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(tiles.has(i+dx+dy*d.w)&&i%d.w+dx>=0&&i%d.w+dx<d.w)continue
    g.moveTo(x+15*dx-16*dy,y+15*dy-16*dx);g.lineTo(x+15*dx+16*dy,y+15*dy+16*dx)
   }
   g.stroke()
  }
  const [x,y]=Plan.center(a.tiles[0],d)
  box(x-10,y-9,20,18,'#20213e')
  const c=a.enabled?'#82ffdb':'#ffb89d'
  r(x-7,y-2,14,5,c);r(x-4,y-5,8,4,c);r(x-5,y+3,2,2,c);r(x+3,y+3,2,2,c)
  g.restore()
 }
 if(draft)for(const a of draftPortals)for(const i of a.tiles){
  const [x,y]=Plan.center(i,d)
  const color=a.enabled?'#62f4fa':'#ffac94'
  g.fillStyle=a.enabled?'#344ca37a':'#a6484977';g.fillRect(x-16,y-16,32,32)
  g.strokeStyle=color;g.lineWidth=2;g.strokeRect(x-15,y-15,30,30);g.lineWidth=1
  g.fillStyle=cream;g.font='bold 16px sans-serif';g.textAlign='center'
  g.fillText(!a.enabled?'×':a.target===-1?'★':a.mode==='both'?'↔':a.mode==='in'?'↓':'↑',x,y+5)
 }
}
// Usar la misma zona que el chat y la voz, incluso en la planta de dibujo fijo.
function spaceArea(z,layout,shape){
 const {W,H}=Plan.pixels(shape),path=new Path2D()
 let left=W,top=H,right=0,bottom=0
 for(let i=0;i<shape.size;i++){
  const [x,y]=Plan.center(i,shape)
  if(Plan.locationId(layout,{floor:me.floor,x,y},shape)!==z)continue
  left=Math.min(left,x-16);top=Math.min(top,y-16)
  right=Math.max(right,x+16);bottom=Math.max(bottom,y+16)
  path.rect(x-16,y-16,32,32)
 }
 if(!right)return
 return {path,x:(left+right)/2/W,y:(top+bottom)/2/H,w:(right-left)/W,h:(bottom-top)/H}
}
function spaceLabels(){
 const layer=$('spaceOwners')
 layer.replaceChildren()
 if(!me||track||document.body.classList.contains('managing'))return
 const shape=draft?draftShape:roomShape
 for(const [key,s] of Object.entries(draft?draftSpaces:spaces)){
  if(!s.owner||s.kind==='common')continue
  const name=people.get(s.owner)?.name||directory.find(a=>a.id===s.owner)?.name||s.ownerName
  if(!name)continue
  const area=spaceArea(+key,draft?draftAreas:areas,shape)
  if(!area)continue
  const label=document.createElement('span')
  label.textContent=name
  label.style.left=area.x*100+'%'
  label.style.top=(area.y-area.h/2)*100+'%'
  label.style.maxWidth=area.w*100+'%'
  if(draft&&focusedZone&&focusedZone!==+key)label.style.opacity='.55'
  layer.append(label)
 }
}
function drawOwners(){
 if(!modular()||draft)return
 for(const station of stations){
  const [x,y]=Plan.center(station.seat,roomShape),part=Plan.part(items?.[station.seat],catalog)
  const cx=x+16*((part?.ancho||1)-1)
  if(!part){
   deskArt(cx,y,station.style,station.name,.85)
  }
  else if(!Object.values(spaces).some(s=>s.owner===station.id)){
   box(cx-14,y-28,29,10,ink);g.fillStyle=cream;g.font='bold 7px monospace';g.textAlign='center'
   g.fillText(station.name.slice(0,6),cx,y-21,26)
  }
 }
}
let generators=[],draftGenerators=[]
let portals=[],draftPortals=[],triggers={},returnAccess=null
function gateAt(x,y){
 const i=Plan.index(x,y,roomShape)
 if(triggers[i]?.open===false||closedDoors.includes(i))return -1
 if(triggers[i])return i
 const tile=Plan.gate({floor:me.floor,x,y},cells,roomShape)
 return tile===roomShape.start&&!exitName?-1:tile
}
function checkGate(x,y){
 const i=gateAt(x,y)
 if(i<0){stand=-1;return}
 if(crossing||stand===i||triggers[i]&&triggers[stand]?.anchor===triggers[i].anchor)return
 stand=i
 crossing=true;keys={};me.path=[]
 send({type:'floor',from:me.floor,tile:i})
}
function travel(tile){
 if(draft||!ready||crossing)return
 if(me.racing)return toast('Detené la vuelta antes de salir.')
 if(tile==null)return walkExit()
 if(!gates[tile])return
 if(stand===tile)stand=-1
 walkTo(...Plan.center(tile,roomShape))
}
function walkExit(){
 if(!exitName)return
 if(!modular())walkTo(288,296)
 else walkTo(...Plan.center(roomShape.start,roomShape))
 if(stand===roomShape.start)stand=-1
}
function drawFurniture(code,detail,x,y){
 const obj=Plan.part(code,catalog)
 if(!obj)return
 g.save()
 if(detail?.flip){g.translate(2*x+(obj.ancho-1)*32,0);g.scale(-1,1)}
 if(code>0){
  const image=spriteOf(code)
  if(image)g.drawImage(image,x-16,y-16,obj.ancho*32,obj.alto*32)
 }else drawPiece(obj,x,y)
 for(const child of [...(detail?.parts||[])].sort((a,b)=>Plan.position(a).y-Plan.position(b).y)){
  const p=Plan.position(child)
  drawPiece(Plan.part(child.code),x-16+p.x,y+p.y)
 }
 g.restore()
}
// Completar solo el hueco visual entre dos casillas ocupadas, sin cambiar la
// huella de ninguna pieza. La vista previa usa las mismas franjas que el plano.
function wallJoins(items,d,rect,changed){
 const cells=new Map()
 for(const [i,code] of items.entries()){
  if(!(code<0))continue
  const p=Plan.part(code)
  if(!p?.panel&&p?.tipo!=='pared'&&p?.key!==12&&p?.key!==13)continue
  for(let n=0;n<p.ancho;n++)cells.set(i+n,p)
 }
 const radius=p=>p.key===71?6:p.key===56?8:16
 for(const [i,p] of cells){
  const [x,y]=Plan.center(i,d),a=radius(p)
  const below=cells.get(i+d.w)
  if(below?.key===50&&(!changed||changed.has(i)||changed.has(i+d.w))){
   // El vidrio bajo empieza ocho píxeles más abajo que una pared alta.
   rect(x-a,y+16,2*a,8,ink)
   rect(x-a+2,y+16,2*a-4,8,p.key===56?palette[p.color]:'#addfe2')
  }
  if(i%d.w===d.w-1||changed&&!changed.has(i)&&!changed.has(i+1))continue
  const right=cells.get(i+1)
  if(!right)continue
  const width=32-a-radius(right)
  if(!width)continue
  const strip=(dy,h,c)=>rect(x+a,y+dy,width,h,c)
  const face=a===16?p:right,k=face.key,c=palette[face.color]
  if(k===50||k===71){
   strip(-8,24,ink);strip(-7,2,cream);strip(-5,11,'#b4dbdf')
   strip(6,2,'#78aec5');strip(8,7,'#535577');strip(9,4,face.color?c:'#636384')
  }else if(k===12||k===13){
   strip(-18,34,ink);strip(-16,30,c);strip(-16,3,cream)
   if(k===13)strip(-12,21,'#8acdf2')
  }else if(k===56){
   strip(-18,34,ink);strip(-16,30,face.color?c:'#5b5471')
  }else{
   const campus=k>=60
   strip(-22,38,ink);strip(-21,1,'#746d9b')
   strip(-18,27,(campus?campusFaces:panelLights)[face.color])
   strip(9,5,campus?'#52435a':c)
   if(campus)strip(9,2,'#ab7160')
  }
 }
}
function paintStudio(){
 paintVersion++
 if(!modular()){
  if(me&&activeId===-1)switchGraphics(0,rev)
  return
 }
 if(!office2)switchGraphics(-1,rev)
 const lastG=g;g=office2.getContext('2d')
 const board=draft||cells,d=draft?draftShape:roomShape
 const {W,H}=Plan.pixels(d)
 resizeStudio(d)
 const wallCount=walls.length
 // Mantener estable la textura cuando se mueve una pieza o cambia la presencia.
 const prevSeed=seed
 seed=5321
 g.clearRect(0,0,W,H)
 if(track){
  if(raceMode)raceMode.paint(g,Plan.circuit(roomShape))
  if(draft)drawZones(board,draftAreas)
  g=lastG;return
 }
 panel(0,0,W,H-13)
 if(!me.floor){
  r(0,0,W,37,'#14142a')
  r(0,36,W,6,'#756b9c')
  r(0,36,W,2,'#ada0dc')
 }else for(let x=0;x<Math.ceil((W-6)/190);x++){
  wall(3+x*190,2,190,[['#76caba','#39867c','#aaffed'],['#ffab75','#bb5953','#ffdeb6'],['#8fafff','#5464ae','#b6dcfa']][x%3])
  windowArt(22+x*190,9,58);windowArt(134+x*190,9,39)
  poster(99+x*190,11,tints[x%3+2],'#453666')
 }
 walls.length=wallCount
 floor(0,44,W,d.h*32,['#cf9166','#f1bd86','#f8cd95','#f3c68e'])
 for(const [i,v] of board.entries()){
  const [x,y]=Plan.center(i,d),kind=v%10
  if(v){
   if(kind!==1)floor(x-16,y-16,32,32,grounds[kind],true)
   const edge=grounds[kind][0]
   if(kind>=3){
    if(board[i-d.w]%10!==kind)r(x-16,y-16,32,2,edge)
    if(board[i+d.w]%10!==kind)r(x-16,y+14,32,2,edge)
    if(! (i%d.w)||board[i-1]%10!==kind)r(x-16,y-16,2,32,edge)
    if(i%d.w===d.w-1||board[i+1]%10!==kind)r(x+14,y-16,2,32,edge)
   }
   if(!board[i+d.w])r(x-16,y+13,32,3,'#71485f')
  }else{r(x-16,y-16,32,32,'#17182f');for(let k=-12;k<=12;k+=8)r(x+k,y,1,1,'#454568')}
  const tile=v&&(draftTiles||tiles)?.[i],img=tile&&spriteOf(tile)
  if(tile<0&&[58,70,80,92,95].includes(Plan.part(tile).key))drawPiece(Plan.part(tile),x,y)
  else if(tile<0)drawRug(x,y,i,d,draftTiles||tiles,tile)
  else if(img)g.drawImage(img,x-16,y-16,32,32)
 }
 const furniture=draftItems||items||[]
 // Luz de los ventanales y sombras de contacto sobre los materiales del piso.
 for(const [i,c] of furniture.entries()){
  if(c>=0)continue
  const part=Plan.part(c),[x,y]=Plan.center(i,d),k=part.key
  if([14,52,65,96].includes(k)){
   for(let j=0;j<62;j++){
    const offset=Math.floor(j/3),width=part.ancho*32-18
    for(let t=0;t<3;t++)r(x-9+offset+t*Math.floor(width/3),y+16+j,Math.floor(width/3)-2,1,j<29?'#ffedb152':'#ffedb128')
   }
  }
  if(k===47||part.panel){
   r(x-16,y+16,part.ancho*32,4,'#44212f2e')
  }
 }
 if(!draft&&exitName&&returnAccess?.enabled){
  const [ex,ey]=Plan.center(d.start,d)
  carpet(ex-15,ey-13,30,25,['#58519c','#443979','#c0a6fc'])
  for(let i=-6;i<=6;i++){const n=Math.floor(7/(Math.abs(i)+1));r(ex-n,ey-1+i,2*n,1,'#fff399')}
 }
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
 for(const [i,c] of furniture.entries()){
  if(c<0){
   const part=Plan.part(c),[x,y]=Plan.center(i,d),detail=(draft?draftDetails:details)[i]
   seed=2000+i*13
   drawFurniture(c,detail,x,y)
   if(draft&&detail?.locked)box(x-14,y+6,7,7,'#ffce63')
   if(part.key===12)for(const step of [-1,1,-d.w,d.w]){
    if(Math.abs(step)===1&&Math.floor((i+step)/d.w)!==Math.floor(i/d.w))continue
    if(Plan.part((draftItems||items)[i+step])?.key===12){
     if(Math.abs(step)===1)r(step<0?x-16:x,y-8,16,8,palette[part.color])
     else r(x-5,step<0?y-16:y,10,16,palette[part.color])
    }
   }
   continue
  }
  const item=c&&catalog.get(c),img=item&&spriteOf(c)
  if(!img)continue
  const [x,y]=Plan.center(i,d)
  g.drawImage(img,x-16,y-16,item.ancho*32,item.alto*32)
 }
 wallJoins(furniture,d,r)
 drawZones(board,draftAreas||areas);g=lastG;seed=prevSeed
}
function updateGrid(){
 ;({blocked,seats:seatSpots}=Plan.cover(items,catalog,roomShape))
 const {W,H}=Plan.pixels(roomShape)
 if(track)return
 stride=W/4;grid.length=stride*H/4
 for(let y=0;y<H/4;y++)for(let x=0;x<stride;x++)grid[y*stride+x]=canMove(x*4,y*4)
}
function studioWelcome(m){
 mine=m.mine||[];destinations=m.destinations||[];directory=[];deskEvent(m)
 editor=!!m.editor;Object.assign(accessState,{role:m.role,rights:m.rights,labels:m.labels,policy:m.policy})
 catalog=new Map((m.catalog||[]).map(i=>[i.codigo,i]));renderCatalogTools()
 const resume=screen==='builder'&&draft
 if(resume){window.Nexo?.rememberDraft();closingDraft=true;show('');closingDraft=false}
 loadRoom(m)
 if(resume)window.Nexo?.recoverDraft()
}
function loadRoom(m){
 fleetInfo=m.fleet||{total:0,free:0}
 parkedCars=m.cars||[]
 followPlayer()
 pendingSeat=-1
 lastOperation=m.operation
 pictures=m.pictures||[];details=m.details||{};track=!!m.track;paintVersion++;raceMode=null
 if(track)window.Nexo?.circuit()
 roomShape=shapeOf(m)
 const hit=switchGraphics(!me.floor&&modular(roomShape)?-1:me.floor,m.rev)
 ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items,closedDoors=[],doorTargets={},triggers={},returnSettings:returnAccess,accessAreas:portals=[],generators=[]}=m)
 draft=null;draftAreas=null;draftTiles=draftItems=null;crossing=false;keys={};target=null;lastPos=''
 me.path=[];stand=gateAt(me.x,me.y)
 if(!hit||stations.length||track||items?.some(c=>c>0)||tiles?.some(c=>c>0))paintStudio()
 for(const code of sprites.keys())if(!items?.includes(code)&&!tiles?.includes(code))sprites.delete(code)
 updateGrid();syncFloor()
}
function syncFloor(){
 window.Nexo?.seat()
 window.Nexo?.update()
 for(const p of people.values()){
  p.tag.hidden=!!draft||p.floor!==me.floor
  if(p.tag.hidden)p.bubble.hidden=true
 }
}
function updatePosition(p,data){
 Object.assign(p,{x:undefined,y:undefined,tx:data.x,ty:data.y,path:[],mic:false,cast:false,desk:null,sitting:null,car:null,carDesign:null,hovering:false,lift:0,racing:false,heading:undefined,desiredHeading:undefined,slip:false,braking:false},data)
}
function studioEvent(m){
 if(m.type==='cars'||m.type==='plan'){
  parkedCars=m.cars||[];window.Nexo?.seat()
  if(m.fleet){fleetInfo=m.fleet;window.Nexo?.update()}
 }
 if(m.triggers){triggers=m.triggers;gates=m.gates;exitName=m.exitName}
 if(m.destinations)destinations=m.destinations
 if(m.renamedRoom)for(const a of people.values())if(a.floor===m.renamedRoom.id)a.roomName=m.renamedRoom.name
 if(m.mine){mine=m.mine;window.Nexo?.update()}
 if(m.type==='mine'){gates=m.gates;exitName=m.exitName;syncFloor()}
 deskEvent(m)
 const p=people.get(m.id)
 if(m.type==='desks'){
  for(const a of people.values())if(a.floor===me.floor)Object.assign(a,m.outfits?.[a.id])
  $('portrait').src=portrait(me.look,false,me)
  if(screen==='account')deskMenu()
  paintStudio()
 }
 if(m.type==='warning'){crossing=false;window.Nexo?.warning(m.error)}
 if(m.type==='rights'){Object.assign(accessState,m);syncFloor();window.Nexo?.update();toast('Permisos actualizados')}
 if(m.type==='enter'){
  for(const a of people.values())if(a!==me)updatePosition(a,{})
  for(const data of m.people)updatePosition(people.get(data.id),data)
  loadRoom(m);syncDevices();refresh()
 }
 if(m.type==='floor'){
  const a=people.get(m.person.id)
  if(a)updatePosition(a,m.person)
  if(a===me){stand=gateAt(me.x,me.y);target=null;lastPos=""}
  syncFloor();refresh()
 }
 if(m.type==='plan'){
  if(!m.keepPath){pendingSeat=-1;me.path=[]}
  lastOperation=m.operation
  ;({cells,locks,rev,areas,roomName,gates,exitName,meetings,tiles,items,closedDoors=[],doorTargets={},triggers={},returnSettings:returnAccess,accessAreas:portals=[],generators=[]}=m)
  roomShape=shapeOf(m);pictures=m.pictures||[];details=m.details||{}
  if(draft&&m.by===me.id){closingDraft=true;show('');closingDraft=false;toast('Plano publicado')}
  else if(draft)window.Nexo?.warning('Cambió el plano. Tu borrador sigue abierto. Revisá los cambios antes de recargar.',true)
  paintStudio();if(!m.onlySpaces)updateGrid();refresh();window.Nexo?.update()
 }
 if(m.type==='catalog')setCatalog(m.items)
 if(m.type==='locks'){locks=m.locks;updateGrid();window.Nexo?.update();me.path=[];toast(locks[roomOf(me)]?'Sala cerrada':'Cambió el acceso a una sala')}
 if(m.type==='carAppearance'&&p&&p.car===m.car){
  p.carDesign=m.carDesign;p.hovering=m.hovering
  if(p===me)window.Nexo?.update()
 }
 if(m.type==='presence'&&p){
  const {mic,cast,look,tint,desk}=m
  const lapChange=!!m.racing!==!!p.racing
  if(m.car!==p.car||lapChange){
   if(m.carDir&&(m.car!==p.car||m.racing))p.dir=m.carDir
   p.heading=p.desiredHeading=m.carHeading
   p.slip=p.braking=false
   if(p===me){raceMode?.reset();me.path=[];keys={};me.speed=0}
  }
  Object.assign(p,m);window.Nexo?.seat();window.Nexo?.update()
  if(me===p){
   pick(look);$('portrait').src=portrait(look,false,me)
   localStorage.setItem('officeLook',look);sessionStorage.setItem('active',JSON.stringify({look,name:me.name}))
   syncDevices()
  }
  if(!track)paintStudio()
  refresh()
 }
}
function visit(a){
 if(a.floor!==me.floor){toast(a.name+' está en '+a.roomName+'. Usá la puerta para cambiar de salón.');return}
 walkTo(a.x+(a.x>Plan.pixels(roomShape).W/2?-23:23),a.y+5)
}

// La máscara sigue los mismos límites que la voz y el chat. Se calcula al cambiar de plano o zona.
let shadeCache
function shadeMeetings(){
 const zone=roomOf(me)
 if(!zone&&!meetings.length)return
 if(shadeCache?.areas!==areas||shadeCache.zone!==zone||shadeCache.meetings!==meetings){
  const d=roomShape,{W,H}=Plan.pixels(d),path=new Path2D()
  const cuts=(n,offset,extra)=>[...new Set([0,n,...extra,...Array.from({length:Math.floor((n-offset)/32)+1},(_,i)=>offset+32*i)])].sort((a,b)=>a-b)
  const xs=cuts(W,0,modular(d)?[]:[190,387]),ys=cuts(H,44,modular(d)?[]:[151,192])
  for(let row=1;row<ys.length;row++)for(let col=1;col<xs.length;col++){
   const x=xs[col-1],y=ys[row-1]
   if(Plan.zone(areas,{floor:me.floor,x,y},meetings,d)!==zone)path.rect(x,y,xs[col]-x,ys[row]-y)
  }
  shadeCache={areas,meetings,zone,path}
 }
 g.save();g.fillStyle='rgba(0,0,0,0.10)';g.fill(shadeCache.path);g.restore()
}

let mine=[],lastOperation,destinations=[],doorTargets={},closedDoors=[],draftClosed=[]
let paintVersion=0,details={},draftDetails={},track=false,raceMode=null,previewValid=true,closingDraft=false
const accessState={rights:{}}
function bitmap(w,h,fn){
 const result=document.createElement('canvas'),old=g,orig=seed
 result.width=w;result.height=h;g=result.getContext('2d');g.imageSmoothingEnabled=false
 try{fn()}finally{g=old;seed=orig}
 return result
}
function sceneArt(){
 const {W:w,H:h}=Plan.pixels(draft?draftShape:roomShape)
 return bitmap(w,h,()=>{
  g.drawImage(modular()?office2:scene,0,0)
  drawOwners();spaceLabels()
  if(!modular()){
   if(me)drawZones(draft||cells,draftAreas||areas)
   for(const o of objects)o.draw()
  }
  const area=draft&&window.nexoBridge.focusArea
  if(area){
   const outside=new Path2D(area.path);outside.rect(0,0,w,h)
   g.fillStyle="rgba(13,12,39,.23)";g.fill(outside,"evenodd")
  }
 })
}
function avatarArt(a,step){
 return bitmap(48,48,()=>{
  oval(24,40,10,3,shade)
  const chair=seatSpots.get(a.sitting)
  const y=chair?chair.key===7?42:38:40
  const atDesk=chair?.key===6&&a.sitting>=roomShape.w&&blocked.has(a.sitting-roomShape.w)
  sprite(a.look,24,y,chair?0:step,atDesk?'up':chair?'down':a.dir,1,a)
  if(atDesk){
   box(14,32,21,12,palette[chair.color],ink,2)
   r(17,34,15,2,'#ffffff58');r(22,41,5,5,ink)
  }
 })
}
function bindStudio(){
 $('roomList').onbeforetoggle=e=>{if(e.newState==='open')placeMenu($('locationMenu'),$('roomList'))}
 $('roomList').onclick=()=>$('roomList').hidePopover()
 $('door').onclick=()=>send({type:'lock'})
}
function endBuild(){
 if(!draft)return
 draft=draftAreas=draftTiles=draftItems=null
 hover=-1;draftDetails={};draftSpaces={};window.nexoBridge.focusArea=undefined;window.Nexo?.close()
 document.body.classList.remove('building');paintStudio();syncFloor()
}
let focusedZone=0
function toDraft(model,focus=0){
 pendingSeat=-1
 draftPictures=model.pictures||[]
 draft=model.cells;draftItems=model.items;draftAreas=model.areas;draftTiles=model.tiles
 draftGenerators=model.generators;draftPortals=model.portals;draftClosed=model.closedDoors;draftMeetings=model.meetings;draftDetails=model.details;draftShape=model.size
 selectedZone=model.zone;draftSpaces=model.spaces;focusedZone=focus
 window.nexoBridge.focusArea=focus?spaceArea(focus,draftAreas,draftShape):undefined
 document.body.classList.add('building');me.path=[]
 if(screen!=='builder')show('builder')
 paintStudio();syncFloor()
}
function snapshot(){
 const pad=()=>Array(roomShape.size).fill(0)
 const links=portals.slice()
 const size={...roomShape}
 if(modular(roomShape)){
  if(returnAccess)links.push({...returnAccess,tiles:[size.start],target:-1,mode:'out',arrival:null})
  else size.start=-1
 }
 return structuredClone({generators,pictures,lastOperation,floor:me.floor,rev,size,zone:1,portals:links,cells:cells.map(v=>v>=60?v%10:v),areas,spaces,meetings,name:roomName,
   tiles:tiles||pad(),items:items||pad(),details,doorTargets,closedDoors,puertas:{},trackDoors:[],doorNames:{},mover:{dx:0,dy:0}})
}
function previewPiece(code){
 const part=Plan.part(code,catalog)
 if(code>0)return '/sprites/'+code+'.png?v='+part.v
 // Recortar el margen de la casilla, sin cambiar el tamaño de la pieza en el plano.
 const sprite=bitmap(part.ancho*32+8,68+(part.alto-1)*32,()=>drawPiece(part,20,42))
 const {width:w,height:h}=sprite,data=sprite.getContext('2d').getImageData(0,0,w,h).data
 let x0=w,y0=h,x1=0,y1=0
 for(let i=0;i<w*h;i++)if(data[i*4+3]){
  const x=i%w,y=Math.floor(i/w)
  x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
 }
 if(x1<x0)return sprite.toDataURL()
 return bitmap(x1-x0+5,y1-y0+5,()=>g.drawImage(sprite,2-x0,2-y0)).toDataURL()
}
function openDraft(mode){
 if(!ready||track&&(me.car||mode!=='build'||!accessState.rights.build||!accessState.rights.doors)){toast(track?'Bajá del auto para editar los generadores.':'Esperá a que se restablezca la conexión.');return}
 followPlayer();zoom=1;send({type:'directory'});send({type:'editor'})
 return snapshot()
}
