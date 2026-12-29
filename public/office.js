'use strict'
const $=id=>document.getElementById(id),map=$('map'),world=$('world'),stage=$('stage')
const paths={
 mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3 M8 22h8',
 cast:'M3 4h18v13H3z M8 21h8 M12 17v4 M12 14V7 M9 10l3-3 3 3',
 shuffle:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
 arrow:'M4 12h16m-6-6 6 6-6 6', leave:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
 link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
 smile:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 5 8 0M9 9v1m6-1v1',
 send:'M21 3 9 15M21 3l-7 18-5-6-6-5z',
 pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 down:'M6 9l6 6 6-6',
 chat:'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2 M7 11h.1m4.9 0h.1m4.9 0h.1',
 people:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2 M17 4q6 4 0 8 M19 15q4 1 3 6',
 hand:'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7c-3 0-4-1-6-4l-3-5c-1-2 1-3 2-2l2 2Z',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',center:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',x:'M6 6l12 12M18 6 6 18'
}
const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))

const statuses=['Disponible','Concentrado','Ocupado','Ausente']
const tones=['#64efb9','#b499ff','#ff947c','#f9d370']
const reactions=['👋','👍','❤️','🎉','😂','☕']
const avatars=[]
function prepareAvatars(){
 if(!avatars.length)palettes.forEach((_,i)=>avatars.push(portrait(i)))
}
const people=new Map(),contacts=new Map(),unread=new Map(),drafts=new Map()
const input=$('compose').querySelector('textarea')
let me=null,ws,ready=false,joining=false,retry,timer,wait=500,invitation='',look=0,screen='',channel='near',messages=[]
const initialZoom=()=>innerWidth<731?Math.max(1,Math.min(3.5,990/innerWidth)):1
let zoom=initialZoom(),keys={},target=null,last=0,lastSent=0,lastPos='',nearby=''
if(location.protocol==='https:')connection('Internet')
function lobby(mode){
 $('lobby').dataset.mode=mode
 $('google').hidden=mode!=='login'
 $('loadingOffice').hidden=mode!=='loading'
 $('retryLogin').hidden=mode!=='retry'
 $('enter').hidden=mode!=='local'&&mode!=='setup'
 $('localRole').hidden=!localPreview
 $('setupAvatar').hidden=mode!=='setup'
 if(mode==='setup')setupAvatar()
}
function el(tag,cls,text){
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(text!=null)node.textContent=text
 return node
}
function image(look){
 const img=el('img')
 img.src=avatars[look];img.alt=''
 return img
}
function button(label,svg,fn){
 const btn=el('button')
 btn.title=label;btn.setAttribute('aria-label',label)
 if(svg)btn.innerHTML=icon(svg)
 else btn.textContent=label
 btn.onclick=fn;return btn
}
function toast(text){
 clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=text
 timer=setTimeout(()=>$('toast').hidden=true,3000)
}
function connection(text,waiting=false){
 $('connection').textContent=text
 $('connection').classList.toggle('wait',waiting)
}
function pick(n){
 look=n
 Array.from($('looks').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
}
// El servidor pide completar el perfil recién después de validar la cuenta de Google.
function setupAvatar(){
 prepareAvatars()
 if(!$('looks').childElementCount)avatars.forEach((_,i)=>{
  const b=button('Personaje '+(i+1),null,()=>pick(i))
  b.type='button';b.replaceChildren(image(i));$('looks').append(b)
 })
 pick(look)
}
$('shuffle').onclick=()=>pick((look+1+Math.floor(Math.random()*avatars.length))%avatars.length)
function fail(error,mode=auth?'login':'local'){
 joining=false;ready=false;clearTimeout(retry)
 document.body.classList.remove('launching')
 lobby(mode)
 sessionStorage.removeItem('active')
 document.body.classList.add('joining')
 $('error').textContent=error;$('error').hidden=!error
 $('join').disabled=false;connection(location.protocol==='https:'?'Internet':'Red local')
 show('');clearOffice();me=null;window.Nexo?.stop()
}
$('google').onclick=()=>signIn()
$('retryLogin').onclick=()=>location.reload()
$('enter').onsubmit=e=>{
 e.preventDefault()
 if(joining)return
 if(auth&&!sessionStorage.getItem('auth')){lobby('login');return}
 if(!$('name').value.trim()){fail('Escribí tu nombre.',auth?'setup':'local');return}
 joining=true;$('join').disabled=true;connect()
}
$('leave').onclick=()=>{
 if(auth){sessionStorage.removeItem('auth');sessionStorage.removeItem('active'); $('name').value='';$('looks').replaceChildren();look=0}
 resetMedia();ws?.close();ws=null;sessionStorage.removeItem('session')
 unread.clear();drafts.clear();messages=[];input.value='';channel='near';badge()
 followPlayer();keys={};zoom=initialZoom();target=null;fail('');$('area').textContent='Oficina central'
}
window.addEventListener('pagehide',()=>{resetMedia();clearTimeout(retry);ws?.close();ws=null})
window.addEventListener('pageshow',e=>{if(e.persisted&&joining)connect()})
function add(p,self){
 const a={...p,tx:p.x,ty:p.y,path:[],walk:0,bubble:el('div','bubble'),dot:el('span','dot')}
 a.dot.style.color=tones[p.status]
 a.tag=button(a.name,null,()=>inspect(a))
 a.tag.className='tag'+(p.id===self?' you':'')
 a.tag.replaceChildren(a.dot,el('b','',p.id===self?'Vos':p.name))
 a.bubble.hidden=true
 world.append(a.tag,a.bubble);people.set(a.id,a)
 if(a.id!==self)contacts.set(a.id,a.name)
}
function remove(a){a.tag.remove();a.bubble.remove();people.delete(a.id)}
function clearOffice(){for(const a of people.values())remove(a);contacts.clear()}
function bubble(id,text,reaction=false){
 const a=people.get(id)
 if(!a||a.floor!==me.floor)return
 a.bubble.hidden=false;a.bubble.classList.toggle('emoji',reaction)
 a.bubble.textContent=text.length>90?text.slice(0,88)+'…':text
 a.until=performance.now()+(reaction?2600:5800)
}
function area(a){
 if(me&&a.floor!==me.floor)return a.roomName||'Otro salón'
 return locationName(Plan.locationId(areas,rounded(a),roomShape))
}
function closePeople(){
 const pos={floor:me.floor,x:Math.round(me.x),y:Math.round(me.y)}
 return [...people.values()].filter(a=>a!==me&&Plan.near(areas,pos,{floor:a.floor,x:a.tx,y:a.ty},meetings,roomShape))
}
function inspect(a){
 if(a===me)show('account')
 else{setChannel(a.id);show('chat')}
}
function show(next){
 if(draft&&next!=='builder'){
  if(!closingDraft&&ready&&window.Nexo?.dirty&&!confirm('Hay cambios sin publicar. ¿Descartar el borrador?'))return
  endBuild()
 }
 hidePicker()
 if(screen==='account'&&next!=='account')window.Nexo?.closeProfile()
 keys={};screen=next
 $('profile').setAttribute('aria-expanded',String(next==='account'))
 $('reactBox').hidden=true
 document.querySelector('aside').hidden=!next||next==='account'
 for(const [id,page] of Object.entries({members:'team',talk:'chat',account:'account',share:'share',builder:'builder'}))$(id).hidden=next!==page
 $('title').textContent=({team:'Equipo',chat:'Chat',account:'Mi perfil',share:'Invitar',builder:'Constructor'})[next]||''
 $('team').classList.toggle('active',next==='team')
 if(!me)return
 refresh()
 if(next==='chat'){renderChat();if(!input.disabled&&innerWidth>730)input.focus()}
}
for(const [id,page] of Object.entries({team:'team',chat:'chat',profile:'account',invite:'share',close:''})){
 $(id).onclick=()=>show(screen===page?'':page)
}
document.addEventListener('pointerdown',e=>{
 if(screen==='account'&&!e.target.closest('#account,#profile'))show('')
},true)
const copyLabel=()=>invitation.startsWith('https://')?'Copiar enlace':'Copiar enlace LAN'
$('url').onclick=()=>$('url').select()
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(invitation);$('copy').textContent='¡Copiado!';setTimeout(()=>$('copy').textContent=copyLabel(),2000)}
 catch{$('url').select();$('copy').textContent='Presioná Ctrl + C'}
}
function refresh(){
 if(!me)return
 $('count').textContent=people.size
 if(screen==='team')window.Nexo?.people()
 if(screen==='account')deskMenu()
 if(screen==='chat')chatInfo()
}
const thread=m=>m.channel===me.id?m.id:m.channel
const isDM=key=>key!=='near'
function badge(){
 const total=[...unread.values()].reduce((a,b)=>a+b,0)
 $('unread').hidden=!total;$('unread').textContent=total
 for(const b of $('tabs').children){
  const k=b.dataset.channel
  const n=k==='private'?[...unread].reduce((s,[id,v])=>s+(isDM(id)?v:0),0):unread.get(k)||0
  b.textContent=({near:me&&roomOf(me)?'Reunión':'Cerca',private:'Directos'})[k]+(n?' · '+n:'')
 }
}
function setChannel(k){
 hidePicker()
 drafts.set(channel,input.value);channel=k;input.value=drafts.get(k)||''
 if(screen==='chat')renderChat()
}
for(const b of $('tabs').children)b.onclick=()=>{
 const k=b.dataset.channel
 setChannel(k==='private'?([...unread.keys()].find(isDM)||[...contacts.keys()][0]||'private'):k)
}
function chatInfo(){
 const host=$('chatInfo');host.replaceChildren()
 if(channel==='near'){
  const near=closePeople()
  host.textContent=(roomOf(me)?locationName(roomOf(me))+' · ':'')+(near.length?'Te leen ahora · '+near.map(p=>p.name).join(', '):roomOf(me)?'Estás solo en esta sala.':'Acercate a alguien para conversar.')
 }else if(!contacts.size)host.textContent='Cuando entre alguien, podrás escribirle por acá.'
 else{
  const list=el('select');list.setAttribute('aria-label','Destinatario')
  if(channel==='private')list.append(new Option('Elegí una persona','private'))
  for(const [id,name] of contacts)list.append(new Option(name+(people.has(id)?'':' · sin conexión')+(unread.get(id)?' ('+unread.get(id)+')':''),id))
  list.value=channel;list.onchange=()=>setChannel(list.value);host.append(list)
 }
 input.disabled=!ready||(channel==='near'&&!closePeople().length)||(isDM(channel)&&!people.has(channel))
 $('addEmoji').disabled=input.disabled
 $('compose').querySelector('.primary').disabled=input.disabled
 if(!ready||(!pickerTarget?.msg&&input.disabled))hidePicker()
}
let emojiGroups={},pickerTarget=null
const picker=$('emojiPicker')
function hidePicker(focus=false){
 if(!pickerTarget)return
 const {anchor}=pickerTarget
 anchor.setAttribute('aria-expanded','false')
 pickerTarget=null;picker.hidden=true
 if(focus)anchor.focus()
}
function reactTo(msg,emoji){
 if(!ready||!send({type:'react',n:msg.n,emoji}))toast('Esperá a que se restablezca la conexión.')
}
function insertEmoji(emoji){
 const start=input.selectionStart,end=input.selectionEnd
 if(input.value.length+emoji.length-(end-start)>input.maxLength)return toast('Llegaste al límite de caracteres.')
 input.setRangeText(emoji,start,end,'end')
 input.focus()
}
function openPicker(anchor,msg){
 const same=pickerTarget?.anchor===anchor
 hidePicker()
 if(same)return
 pickerTarget={anchor,msg}
 anchor.setAttribute('aria-expanded','true')
 $('pickerTitle').textContent=msg?'Reaccionar al mensaje':'Insertar emoji'
 const list=$('emojiList')
 list.replaceChildren()
 for(const [label,icons] of Object.entries(emojiGroups)){
  const group=el('div','emojiGrid')
  list.append(el('small','',label),group)
  for(const emoji of icons.split(' ')){
   const b=button(emoji,null,()=>{
    hidePicker(!!msg)
    if(msg)reactTo(msg,emoji)
    else insertEmoji(emoji)
   })
   if(msg)b.setAttribute('aria-pressed',!!msg.reactions?.some(r=>r.id===me.id&&r.emoji===emoji))
   group.append(b)
  }
 }
 picker.hidden=false;list.scrollTop=0
 positionPicker()
 list.querySelector('button')?.focus({preventScroll:true})
}
function positionPicker(){
 if(!pickerTarget)return
 const {anchor,msg}=pickerTarget
 const rect=(msg?anchor:input).getBoundingClientRect(),bounds=$('talk').getBoundingClientRect()
 picker.style.left=bounds.left+10+'px'
 picker.style.width=(bounds.width-20)+'px'
 const above=rect.top-bounds.top,below=bounds.bottom-rect.bottom
 const up=!msg||above>below
 picker.style.maxHeight=Math.min(322,Math.max(118,(up?above:below)-12))+'px'
 const y=up?rect.top-picker.offsetHeight-6:rect.bottom+6
 picker.style.top=Math.max(4,Math.min(innerHeight-picker.offsetHeight-4,y))+'px'
}
$('addEmoji').onclick=()=>openPicker($('addEmoji'))
$('closePicker').onclick=()=>hidePicker(true)
document.addEventListener('pointerdown',e=>{
 if(!picker.hidden&&!picker.contains(e.target)&&!pickerTarget.anchor.contains(e.target))hidePicker()
})
window.addEventListener('resize',positionPicker)
function updateReactions(event){
 const msg=messages.find(m=>m.n===event.n)
 if(!msg)return
 msg.reactions=event.reactions
 if(screen==='chat'&&thread(msg)===channel)window.Nexo?.chat(false)
}
function appendMessage(msg){window.Nexo?.chat(msg.id===me.id)}
function renderChat(){
 if(!me||screen!=='chat')return
 unread.delete(channel);badge()
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.channel===(isDM(channel)?'private':channel))
 chatInfo()
 window.Nexo?.chat(true)
}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('compose').requestSubmit()}}
$('compose').onsubmit=e=>{
 e.preventDefault()
 const text=input.value.trim()
 if(!input.disabled&&text&&send({type:'chat',channel,text})){input.value='';drafts.delete(channel)}
}
$('react').onclick=()=>$('reactBox').hidden=!$('reactBox').hidden
reactions.forEach((s,i)=>$('reactBox').append(button(s,null,()=>{
 send({type:'reaction',icon:i});$('reactBox').hidden=true
})))
function canMove(x,y){
 const up=me?.floor||0
 if(!Plan.inside(x,y,roomShape))return false
 if(me){
  const i=Plan.index(x,y,roomShape),seat=seatSpots.get(i)
  if(seat&&me.sitting!==i&&Plan.entersSeat(me,x,y,seat)&&occupied(i))return false
  const z=roomOf({x:Math.round(x),y:Math.round(y),floor:up})
  if(locks[z]&&z!==roomOf(me))return false
 }
 return Plan.modular(up,roomShape)?Plan.walk(cells[Plan.index(Math.round(x),Math.round(y),roomShape)])&&!blocked.has(Plan.index(Math.round(x),Math.round(y),roomShape)):!walls.some(([l,t,a,b])=>x>l-7&&x<a+7&&y>t-2&&y<b+5)
}
const grid=[]
let stride=0
updateGrid()
function go(a,x,y){
 // Shortest traversable path to the closest reachable point on a 4 px grid.
 let goal=Math.round(y/4)*stride+Math.round(x/4),start=Math.round(a.y/4)*stride+Math.round(a.x/4)
 let prev=new Int32Array(grid.length).fill(-1),q=[start],best=start,cost=Infinity
 prev[start]=start
 for(let n=0;n<q.length;n++){
  let v=q[n],d=(v%stride*4-x)**2+(Math.floor(v/stride)*4-y)**2
  if(d<cost){best=v;cost=d}
  if(v===goal)break
  for(let k of [1,-1,stride,-stride,stride-1,1-stride,stride+1,-stride-1]){
   let i=v+k
   if(!grid[i]||prev[i]!==-1)continue
   if(Math.abs(k)>1&&Math.abs(k)!==stride&&(!grid[v+Math.sign(k)*stride]||!grid[v+k-Math.sign(k)*stride]))continue
   prev[i]=v;q.push(i)
  }
 }
 a.path=[]
 for(let u=best;u!==start;u=prev[u])a.path.push([u%stride*4,Math.floor(u/stride)*4])
}

const walkSpeed=105,runSpeed=168
const running=a=>!a.car&&a.sitting==null&&!!keys.shift
function move(a,dt){
 const old=a.x,oy=a.y
 if(a.racing&&raceMode){
  raceMode.drive(a,dt,keys,(x,y)=>Plan.boundary(Math.round(x),Math.round(y),roomShape),canMove)
  a.walk=old!==a.x||oy!==a.y?a.walk+dt:0
  return
 }
 let dx=0,dy=0
 {
  dx=+(!!(keys.d||keys.arrowright))-(!!(keys.a||keys.arrowleft))
  dy=+(!!(keys.s||keys.arrowdown))-(!!(keys.w||keys.arrowup))
 }
 if(a.car)a.speed=dx||dy||a.path.length?Math.min(245,(a.speed||90)+dt*620):0
 let amt=dt*(a.car?a.speed:running(a)?runSpeed:walkSpeed)
 if(dx||dy){
  pendingSeat=-1;a.path=[]
  const count=Math.max(1,Math.ceil(amt/4)),step=amt/(count*Math.hypot(dx,dy))
  for(let n=0;n<count;n++){
   if(canMove(a.x+dx*step,a.y))a.x+=dx*step
   if(canMove(a.x,a.y+dy*step))a.y+=dy*step
  }
 }else if(a.path.length){
  while(a.path.length&&amt>0){
   let [x,y]=a.path.at(-1);dx=x-a.x;dy=y-a.y
   if(!canMove(x,y)){a.path=[];target=null;break}
   let d=Math.hypot(dx,dy)
   if(amt>=d){a.x=x;a.y=y;a.path.pop();amt-=d}
   else{a.x+=dx*amt/d;a.y+=dy*amt/d;break}
  }
 }
 if(dx||dy)a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up')
 // La cadencia de los pasos sigue la distancia recorrida, también en diagonal.
 a.walk=old!==a.x||oy!==a.y?a.walk+Math.hypot(a.x-old,a.y-oy)/walkSpeed:0
}

let pendingSeat=-1
function walkTo(x,y){
 pendingSeat=-1
 if(track)me.path=[[x,y]]
 else{updateGrid();go(me,x,y)}
 target=me.path[0]
}
function inSeatRange(seat,x,y){
 return Math.hypot(x-seat.x,y-seat.y)<=48&&roomOf(me)===roomOf({floor:me.floor,x:seat.x,y:seat.y})
}
function occupied(i){
 return [...people.values()].some(p=>p.floor===me.floor&&p.sitting===i)
}
function nearestSeat(){
 let best=-1,distance=Infinity
 for(const [i,s] of seatSpots){
  const delta=Math.hypot(s.x-me.x,s.y-me.y)
  if(delta<distance&&inSeatRange(s,me.x,me.y)){best=i;distance=delta}
 }
 return best
}
function sitAt(i){
 if(!ready||draft||me.car||crossing)return
 if(me.sitting!=null){
  pendingSeat=-1;send({type:'sit',seat:me.sitting});return
 }
 const seat=seatSpots.get(i)
 if(!seat)return
 if(occupied(i))return toast('Este asiento está ocupado.')
 keys={}
 if(inSeatRange(seat,me.x,me.y)){me.path=[];target=null}
 else walkTo(seat.x,seat.y)
 pendingSeat=i
}
function finishSeating(x,y){
 if(pendingSeat<0||me.path.length)return
 const i=pendingSeat,seat=seatSpots.get(i)
 pendingSeat=-1
 if(occupied(i))return toast('Este asiento está ocupado.')
 if(!seat||!inSeatRange(seat,x,y))return toast('Acercate al asiento desde el mismo espacio.')
 send({type:'sit',seat:i})
}
// La mano sólo cambia el centro de la cámara, nunca la posición enviada al servidor.
let freeView=null,panDrag=null
function followPlayer(){
 if(!freeView)return
 freeView=panDrag=null
 map.classList.remove('panReady','panning')
 $('pan').setAttribute('aria-pressed','false')
}
$('pan').onclick=()=>{
 if(!ready||draft)return
 if(freeView)return followPlayer()
 freeView={x:me.x,y:me.y}
 map.classList.add('panReady')
 $('pan').setAttribute('aria-pressed','true')
}
map.addEventListener('pointerdown',e=>{
 if(!freeView||panDrag||e.button!==0||![map,world,stage].includes(e.target))return
 e.preventDefault()
 map.setPointerCapture(e.pointerId)
 panDrag={id:e.pointerId,x:e.clientX,y:e.clientY}
 map.classList.add('panning')
})
map.addEventListener('pointermove',e=>{
 if(panDrag?.id!==e.pointerId)return
 const {W,H}=Plan.pixels(roomShape)
 freeView.x-=(e.clientX-panDrag.x)*W/world.clientWidth
 freeView.y-=(e.clientY-panDrag.y)*H/world.clientHeight
 panDrag.x=e.clientX;panDrag.y=e.clientY
})
map.addEventListener('lostpointercapture',e=>{
 if(panDrag?.id!==e.pointerId)return
 panDrag=null;map.classList.remove('panning')
})
function scale(factor){zoom=factor?Math.min(3.5,Math.max(modular()&&!me.floor ? .55:.8,zoom*factor)):1}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2);$('center').onclick=()=>freeView?followPlayer():scale(0)
window.onkeydown=e=>{
 if(!me)return
 if(draft||document.querySelector('#account dialog[open]'))return
 if(e.target.closest?.('#account')&&e.key!=='Escape')return
 if(e.key==='Escape'&&document.querySelector('.nxPop:popover-open'))return
 if(e.key==='Escape'&&screen==='account'){show('');return}
 if(e.key==='Escape'&&freeView){followPlayer();return}
 if(e.key==='Escape'){if(pickerTarget)hidePicker(true);else show('');return}
 if(pickerTarget||draft)return
 if(e.target.isContentEditable||e.target.matches('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey)return
 const k=e.key.toLowerCase()
 if(e.code==='Space'&&ready&&me.car&&me.carDesign==='delorean'&&!crossing){
  if(document.querySelector('.nxPop:popover-open')||e.target.closest('button:focus-visible')&&!e.target.closest('#actions'))return
  e.preventDefault()
  if(!e.repeat)send({type:'carHover',id:me.car})
  return
 }
 if(k==='e'&&!e.repeat&&ready){
  e.preventDefault()
  if(nearGenerator()){
   keys={};me.path=[];pendingSeat=-1;target=null
   window.Nexo?.openGenerator()
  }
  else if(me.car||nearCar())useCar()
  else sitAt(me.sitting??nearestSeat())
  return
 }
 if(k==='shift'&&(!me.car||me.racing))keys.shift=true
 if(['a','d','s','w','arrowup','arrowright','arrowdown','arrowleft'].includes(k)){if(me.car&&e.target.matches('header button'))e.target.blur();followPlayer();keys[k]=true;e.preventDefault()}
 if(k==='enter'&&!e.target.matches('button')){e.preventDefault();show('chat')}
 if(k==='+'||k==='=')scale(1.2)
 if(k==='-')scale(1/1.2)
}
window.onkeyup=e=>delete keys[e.key.toLowerCase()]
window.onblur=()=>keys={}
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys={}})
stage.onclick=e=>{
 if(!ready||draft||freeView)return
 input.blur();$('reactBox').hidden=true
 const bounds=world.getBoundingClientRect(),x=(e.clientX-bounds.x)*Plan.pixels(roomShape).W/bounds.width,y=(e.clientY-bounds.y)*Plan.pixels(roomShape).H/bounds.height
 const a=[...people.values()].find(a=>a.floor===me.floor&&Math.abs(a.x-x)<10&&y>a.y-27&&y<=a.y+4)
 const portal=gateAt(x,y),i=Plan.index(x,y,roomShape)
 if(!modular()&&y>=285&&Math.abs(x-288)<33)walkTo(288,296)
 else if(portal>=0){stand=-1;walkTo(...Plan.center(portal,roomShape))}
 else if(!me.car&&seatSpots.has(i))sitAt(i)
 else if(a&&!(a===me&&nearGenerator()))inspect(a)
 else if(!me.racing)walkTo(x,y)
}
function draw(now){
 const dt=Math.max(0,Math.min(.05,(now-last)*.001));last=now
 const w=map.clientWidth
 const {W:width,H:height}=Plan.pixels(draft?draftShape:roomShape)
 const view=draft?window.nexoBridge.editorLayout?.(w,map.clientHeight,width,height):null
 const h=view?.h??(map.clientHeight-(draft?0:me?80:100))
 const viewWidth=track?(me?.racing?910:me?.car?1160:width):Math.min(width,W)
 const viewHeight=track?(me?.racing?448:me?.car?600:height):Math.min(height,H)
 const sc=view?.sc??(draft?Math.max(.01,Math.min((w-36)/width,(h-20)/height)):
  Math.max(.3,Math.min((w-36)/viewWidth,(h-20)/viewHeight))*(me?zoom*(!me.floor&&modular() ? .7:1):1))
 const offset=(size,limit,center)=>Math.round(size*sc<=limit?(limit-size*sc)/2:Math.min(0,Math.max(limit-size*sc,limit/2-center*sc)))
 if(me&&ready){
  if(!draft&&!crossing)move(me,dt)
  mediaHUD()
  const x=Math.round(me.x),y=Math.round(me.y),rc=me.racing&&raceMode?{yaw:Math.round((me.heading??raceMode.bearing(me.dir))*1000),slip:!!me.slip,braking:!!me.braking}:undefined
  const sig=[x,y,me.dir,rc?.yaw,rc?.slip,rc?.braking].join()
  if(sig!==lastPos&&now-lastSent>=50){
   window.Nexo?.seat();send({type:'move',floor:me.floor,x,y,dir:me.dir,running:running(me)||undefined,...rc});lastSent=now;lastPos=sig
  }
  if(!draft&&!me.racing&&sig===lastPos){checkGate(x,y);if(!crossing)finishSeating(x,y)}
  for(const a of people.values())if(a!==me&&a.floor===me.floor){
   const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy)
   const blend=d<.4||d>38?1:1-Math.exp(-dt*24)
   a.walk=d>.4?a.walk+d*blend/walkSpeed:0
   a.x+=dx*blend;a.y+=dy*blend
   if(a.racing&&a.desiredHeading!=null){
    const current=a.heading??a.desiredHeading,delta=a.desiredHeading-current
    a.heading=current+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*24))
   }
  }
  const where=area(me)
  if($('area').textContent!==where)$('area').textContent=where
  const around=closePeople().map(a=>a.id).join()
  if(around!==nearby){nearby=around;if(screen==='chat'&&channel==='near')chatInfo()}
  if(screen==='team'&&[...people.values()].some(a=>a.zone!==area(a))){
   for(const a of people.values())a.zone=area(a)
   refresh()
  }
 }
 if(freeView){
  const bound=(v,size,span)=>Math.max(span/2,Math.min(size-span/2,v))
  freeView.x=bound(freeView.x,width,Math.min(width,w/sc))
  freeView.y=bound(freeView.y,height,Math.min(height,h/sc))
 }
 const lead=me?.racing&&raceMode?raceMode.ahead():null
 const camera=freeView||(lead?{x:me.x+lead.x,y:me.y+lead.y}:me)
 const left=view?.left??offset(width,w,camera?.x??288),top=view?.top??offset(height,h,camera?.y??162)
 const style='width:'+Math.round(width*sc)+'px;height:'+Math.round(height*sc)+'px;left:'+left+'px;top:'+top+'px'
  +(view?';--editor-cut:'+Math.max(0,Math.round(height*sc)+top-h)+'px':'')
 if(style!==world.dataset.layout){world.style.cssText=style;world.dataset.layout=style}
 const actors=track&&raceMode&&me?raceMode.markers(Plan.circuit(roomShape),me.racing?me.checkpoint:-1):[]
 if(!draft&&me)for(const c of parkedCars)actors.push({id:'car:'+c.id,x:c.x,y:c.y,
  frame:'park-'+c.design+'-'+c.dir,art:()=>carArt(null,c.dir,0,c.design)})
 if(!draft&&me)for(const a of people.values()){
  if(a.floor!==me.floor)continue
  const step=!a.walk?0:a.car?1+Math.floor(now/55)%8:Math.sign(Math.sin(18*a.walk))
  const flight=flightFrame(a,dt,now)
  const seat=seatSpots.get(a.sitting),{x,y}=seat||a
  if(a.car&&step&&!flight)addTrail(actors,a,step)
  const dir=a.car?carFacing(a):a.dir
  const frame=a.car?['car',a.carDesign,a.look,a.shirt,a.glasses,a.scarf,dir,flight?0:step,flight].join('-'):[a.look,step,dir,a.scarf||0,a.shirt||0,a.glasses||0,seat?.key,seat?.color,seat&&blocked.has(a.sitting-roomShape.w)].join('-')
  actors.push({id:a.id,x:Math.round(x),y:Math.round(y),frame,art:()=>a.car?carArt(a.look,dir,flight?0:step,a.carDesign,flight,a):avatarArt(a,step)})
  if(a===me&&a.tag.lastChild.textContent!==(a.car?a.name:'Vos'))a.tag.lastChild.textContent=a.car?a.name:'Vos'
  a.tag.style.left=x/width*100+'%';a.tag.style.top=(y-(a.car?31+Math.min(5,flight):29))/height*100+'%'
  if(!a.bubble.hidden){
   a.bubble.hidden=now>a.until
   a.bubble.style.left=Math.max(a.bubble.offsetWidth/2+4,Math.min(w-a.bubble.offsetWidth/2-4,left+x*sc))-left+'px'
   a.bubble.style.top=Math.max(a.bubble.offsetHeight+5-top,(y-30)*sc-32)+'px'
  }
 }
 return {width,height,actors,left,top,sc,w,h,room:me?.floor,stamp:paintVersion,zone:me?roomOf(me):0,
  pictures:draft?draftPictures:pictures,
  aiming:target&&me?.path.length?target:null,hover,selected,multi,highlight,footprint,ghost,valid:previewValid,editing:!!draft,
  background:sceneArt,shade:()=>bitmap(width,height,shadeMeetings)}
}
bindStudio();bindMedia()
let selected=[],multi=false,footprint=[],ghost,highlight
async function revealLobby(){
 const panel=$('lobby')
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){
  delete panel.dataset.intro
  return
 }
 // El fondo puede tardar o fallar. El acceso siempre tiene que quedar disponible.
 await Promise.race([$('landscape').decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1800))])
 if(!document.body.classList.contains('joining')){
  delete panel.dataset.intro
  return
 }
 panel.querySelector('.signin').addEventListener('animationend',()=>{delete panel.dataset.intro},{once:true})
 panel.dataset.intro='play'
}
revealLobby()

async function openLobby(){
 const response=await fetch('/config.json')
 if(!response.ok)throw Error()
 const config=await response.json()
 if(!config.supabaseUrl){
  localPreview=!!config.preview
  $('member').checked=sessionStorage.getItem('previewMember')==='true'
  const session=JSON.parse(sessionStorage.getItem('active')||'null')
  $('name').value=session?.name||localStorage.getItem('officeName')||''
  look=session?.look??(Number(localStorage.getItem('officeLook'))||0)
  lobby('local')
  if(session)$('enter').requestSubmit()
  return
 }
 auth=config;document.body.classList.add('auth')
 if(authError){fail('No se pudo entrar con Google: '+authError);return}
 if(!sessionStorage.getItem('auth')){lobby('login');return}
 joining=true;connect()
}
openLobby().catch(()=>fail('No se pudo cargar el acceso a Nexo.','retry'))
window.addEventListener('beforeunload',e=>{if(draft&&window.Nexo?.dirty){e.preventDefault();e.returnValue=true}})


function placeMenu(button,panel){
 requestAnimationFrame(()=>{
  if(!panel.matches(':popover-open'))return
  const r=button.getBoundingClientRect()
  panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,r.left))+'px'
  panel.style.top=Math.max(6,r.bottom+panel.offsetHeight+10>innerHeight?r.top-panel.offsetHeight-10:r.bottom+9)+'px'
 })
}
window.addEventListener('resize',()=>document.querySelectorAll('.nxPop:popover-open').forEach(p=>p.hidePopover()))
window.nexoBridge={
 placeMenu,travel,get exitName(){return exitName},
 get messages(){return messages.filter(m=>thread(m)===channel)},openPicker,reactTo,
 get stations(){return stations},get mine(){return mine},get preview(){return localPreview},get user(){return me},get auth(){return accessState},get admin(){return editor},get roster(){return directory},
 get track(){return track},get fleet(){return fleetInfo},nearGenerator,generateCar,get library(){return catalog},get destinations(){return destinations},get names(){return gates},
 get editing(){return !!draft},get online(){return ready},
 get team(){return [...people.values()]},get model(){return {cells,items,areas,spaces,roomShape,roomName}},
 avatar:(a,clear=false,dir='down')=>portrait(a.look,clear,a,dir),
 get canRename(){return !!auth},
 get seat(){return reservation},get controls(){return {avatars,statuses,tones,tints,palette,grounds,outfitColors,shades}},
 get panel(){return screen},get plan(){return Plan},get kits(){return kits},
 openFloor:canMove,openDraft,toDraft,snapshot,previewPiece,bitmap,
 hover(i,valid,tiles=[],preview){
  hover=i;previewValid=valid;footprint=tiles;ghost=preview
  if(valid&&preview?.repeat&&preview.code<0){
   const next=draftItems.slice()
   for(const n of tiles)next[n]=0
   next[Plan.index(preview.x,preview.y,draftShape)]=preview.code
   for(const n of preview.repeat)next[n]=preview.code
   preview.joins=[]
   wallJoins(next,draftShape,(x,y,w,h,c)=>preview.joins.push([x,y,w,h,parseInt(c.slice(1),16)]),new Set(tiles))
  }
 },
 select(tiles,item,group=false){selected=tiles;highlight=item;multi=group},
 ghost(v){
  if(v.group){
   const {width,height,parts}=v.group
   return bitmap(width+32,height+48,()=>{
    for(const p of parts)drawFurniture(p.code,p.detail,32+p.x,48+p.y)
   })
  }
  const p=Plan.part(v.code,catalog)
  return bitmap(p.ancho*32+32,p.alto*32+48,()=>drawFurniture(v.code,v.detail,32,48))
 },
 action(...args){return send(...args)},toast,show,visit,inspect,area,walkTo,sitAt,nearestSeat,nearCar,useCar,carPreview,walkExit,icon,
 frame:draw, installRace(mod){if(track){raceMode=mod;mod.reset();paintStudio()}},
}
