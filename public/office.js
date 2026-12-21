'use strict'
const $=id=>document.getElementById(id),map=$('map'),world=$('world'),stage=$('stage')
g=stage.getContext('2d')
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
// Supabase devuelve la sesión de Google en el hash: se guarda en esta pestaña y se borra de la barra.
const returned=new URLSearchParams(location.hash.slice(1))
let auth=null,authError=returned.get('error_description')||''
if(returned.get('access_token'))sessionStorage.setItem('auth',JSON.stringify({token:returned.get('access_token'),
 refresh:returned.get('refresh_token'),expires:Date.now()+Number(returned.get('expires_in')||3600)*1000}))
const fromAuth=returned.has('access_token')||returned.has('error')
const access=fromAuth?'':location.hash.slice(1)||sessionStorage.getItem('key')||''
if(location.hash){if(!fromAuth)sessionStorage.setItem('key',access);history.replaceState(null,'',location.pathname)}
async function authToken(){
 const s=JSON.parse(sessionStorage.getItem('auth')||'null')
 if(!s)return ''
 if(s.expires-Date.now()>120000||!s.refresh)return s.token
 try{
  const r=await fetch(auth.supabaseUrl+'/auth/v1/token?grant_type=refresh_token',{method:'POST',
   headers:{apikey:auth.anonKey,'content-type':'application/json'},body:JSON.stringify({refresh_token:s.refresh})})
  if(!r.ok)throw Error()
  const n=await r.json()
  sessionStorage.setItem('auth',JSON.stringify({token:n.access_token,refresh:n.refresh_token,expires:Date.now()+n.expires_in*1000}))
  return n.access_token
 }catch{return s.token}
}
function signIn(){location.href=auth.supabaseUrl+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(location.origin+'/')}
function lobby(mode){
 $('lobby').dataset.mode=mode
 $('google').hidden=mode!=='login'
 $('loadingOffice').hidden=mode!=='loading'
 $('retryLogin').hidden=mode!=='retry'
 $('enter').hidden=mode!=='local'&&mode!=='setup'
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
function send(data){
 if(ws?.readyState!==1)return false
 ws.send(JSON.stringify(data));return true
}
function fail(error,mode=auth?'login':'local'){
 lobby(mode)
 joining=false;ready=false;clearTimeout(retry)
 sessionStorage.removeItem('active')
 document.body.classList.add('joining')
 $('error').textContent=error;$('error').hidden=!error
 $('join').disabled=false;connection(location.protocol==='https:'?'Internet':'Red local')
 show('');clearOffice();me=null
}
async function connect(){
 clearTimeout(retry)
 if(!me){$('error').hidden=true;lobby('loading')}
 const token=auth?await authToken():undefined
 connection(me?'Reconectando…':'Conectando…',true)
 const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/office')
 ws=socket
 socket.onopen=()=>socket.send(JSON.stringify({type:'join',key:access,token,session:sessionStorage.getItem('session'),name:$('name').value,look}))
 socket.onmessage=e=>{
  if(socket!==ws)return
  const m=JSON.parse(e.data)
  if(m.type==='denied'){
   if(m.login)sessionStorage.removeItem('auth')
   if(m.setup){fail(m.error||'','setup');return}
   fail(m.error);return
  }
  if(m.type==='welcome'){
   if(me&&me.id!==m.id){unread.clear();drafts.clear();input.value='';channel='near';badge()}
   clearOffice();ready=true;wait=500;joining=true;lastPos='';nearby=''
   sessionStorage.setItem('session',m.session)
   prepareAvatars()
   for(const p of m.people)add(p,m.id)
   me=people.get(m.id)
   look=me.look
   if(!auth){
    sessionStorage.setItem('active',JSON.stringify({name:me.name,look}))
    localStorage.setItem('officeName',me.name)
    localStorage.setItem('officeLook',look)
   }
   hidePicker();emojiGroups=m.emojis||{};messages=m.messages
   for(const msg of messages)if(msg.channel!=='near'){
    if(msg.id===me.id)contacts.set(msg.channel,msg.recipient)
    else contacts.set(msg.id,msg.name)
   }
   invitation=m.link;setIce(m.iceServers)
   const online=invitation.startsWith('https://')
   for(const n of $('share').querySelectorAll('.lan,.web'))n.hidden=n.classList.contains('lan')===online
   $('shareTitle').textContent=online?'Invitar':'Invitar por red local';$('copy').textContent=copyLabel()
   if(invitation&&!online)document.getElementById('remotePanel').href='http://127.0.0.1:'+(Number(location.port)+1)+'/'
   $('invite').hidden=!invitation;$('url').value=invitation
   $('portrait').src=avatars[me.look];$('myName').textContent=me.name
   document.body.classList.remove('joining')
   $('error').hidden=true;connection('En línea')
   $('name').blur()
   studioWelcome(m);refresh();renderChat();return
  }
  if(!ready)return
  studioEvent(m);mediaEvent(m)
  if(m.type==='ice')setIce(m.iceServers)
  if(m.type==='joined'){add(m.person,me.id);syncFloor();refresh();toast(m.person.name+' entró a la oficina')}
  if(m.type==='left'){
   const a=people.get(m.id)
   if(a){remove(a);refresh();toast(a.name+' salió de la oficina')}
  }
  if(m.type==='move'){
   const a=people.get(m.id)
   if(a){a.tx=m.x;a.ty=m.y;a.dir=m.dir}
  }
  if(m.type==='reset'){me.x=m.x;me.y=m.y;me.path=[];target=null}
  if(m.type==='status'){
   const a=people.get(m.id)
   if(a){a.status=m.status;a.dot.style.color=tones[m.status];refresh()}
  }
  if(m.type==='renamed'){
   const a=people.get(m.id)
   if(a){a.name=m.name;a.badge=null;if(a===me)$('myName').textContent=m.name;else contacts.set(a.id,m.name);refresh()}
  }
  if(m.type==='reaction')bubble(m.id,reactions[m.icon],true)
  if(m.type==='context'){
   messages=m.messages
   unread.delete('near');badge();drafts.delete('near')
   for(const p of people.values())p.bubble.hidden=true
   if(channel==='near'){input.value='';hidePicker();renderChat()}
  }
  if(m.type==='react')updateReactions(m)
  if(m.type==='message'){
   messages.push(m)
   if(messages.length>120){
    const old=messages.shift()
    if(pickerTarget?.msg===old)hidePicker()
    $('reactions-'+old.n)?.closest('.line')?.remove()
   }
   const key=thread(m)
   if(m.channel==='near')bubble(m.id,m.text)
   if(screen==='chat'&&channel===key)appendMessage(m)
   else if(me.id!==m.id){
    unread.set(key,(unread.get(key)||0)+1)
    badge()
    if(m.channel!=='near')toast(m.name+' te mandó un mensaje')
   }
  }
  if(m.type==='warning'){
   toast(m.error)
   if(m.text&&m.channel===channel&&!input.value)input.value=m.text
  }
 }
 socket.onclose=e=>{
  if(socket!==ws||!joining)return
  if(e.code===4009){resetMedia();fail('Entraste desde otra pestaña o dispositivo.');return}
  ready=false;keys={};resetMedia();refresh()
  if(!me){fail('No se pudo conectar. Verificá que el servidor siga abierto.');return}
  connection('Reconectando…',true);retry=setTimeout(connect,wait);wait=Math.min(5000,wait*2)
 }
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
 if(auth){sessionStorage.removeItem('auth');sessionStorage.removeItem('active');$('name').value='';$('looks').replaceChildren();look=0}
 resetMedia();ws?.close();ws=null;sessionStorage.removeItem('session')
 unread.clear();drafts.clear();messages=[];input.value='';channel='near';badge()
 keys={};zoom=initialZoom();target=null;fail('');$('area').textContent='Oficina central'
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
 return locationName(Plan.locationId(areas,rounded(a)))
}
function closePeople(){
 const pos={floor:me.floor,x:Math.round(me.x),y:Math.round(me.y)}
 return [...people.values()].filter(a=>a!==me&&Plan.near(areas,pos,{floor:a.floor,x:a.tx,y:a.ty},meetings))
}
function inspect(a){
 if(a===me)show('account')
 else{setChannel(a.id);show('chat')}
}
function show(next){
 if(draft&&next!=='builder')endBuild()
 hidePicker()
 keys={};screen=next
 $('reactBox').hidden=true
 document.querySelector('aside').hidden=!next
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
const copyLabel=()=>invitation.startsWith('https://')?'Copiar enlace':'Copiar enlace LAN'
$('url').onclick=()=>$('url').select()
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(invitation);$('copy').textContent='¡Copiado!';setTimeout(()=>$('copy').textContent=copyLabel(),2000)}
 catch{$('url').select();$('copy').textContent='Presioná Ctrl + C'}
}
function dot(status){const d=el('span','dot');d.style.color=tones[status];return d}
function refresh(){
 if(!me)return
 $('count').textContent=people.size
 if(screen==='team'){
  $('members').replaceChildren(el('small','',people.size===1?'Solo vos en línea':people.size+' personas en línea'))
  for(const a of people.values()){
   const item=el('div','person'),info=el('div')
   const name=el('b','',a.name+(a===me?' (vos)':''))
   info.append(name,el('small','',statuses[a.status]+' · '+area(a)))
   item.append(image(a.look),dot(a.status),info)
   if(a!==me)item.append(button('Ir hacia '+a.name,'pin',()=>{
    visit(a)
    if(innerWidth<860)show('')
   }),button('Escribir a '+a.name,'chat',()=>inspect(a)))
   $('members').append(item)
  }
 }
 if(screen==='account'){
  customize()
  $('identity').replaceChildren(image(me.look),el('b','',me.name))
  $('states').replaceChildren()
  statuses.forEach((s,i)=>{
   const b=button(s,null,()=>send({type:'status',status:i}));b.prepend(dot(i))
   b.setAttribute('aria-pressed',i===me.status);$('states').append(b)
  })
 }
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
function renderReactions(msg,box){
 const grouped=new Map()
 for(const r of msg.reactions||[]){
  if(!grouped.has(r.emoji))grouped.set(r.emoji,[])
  grouped.get(r.emoji).push(r)
 }
 box.replaceChildren()
 for(const [emoji,users] of grouped){
  const names=users.map(u=>u.id===me.id?'Vos':u.name)
  const chip=button(emoji+' · '+names.join(', '),null,()=>reactTo(msg,emoji))
  chip.replaceChildren(el('span','',emoji),el('span','',users.length))
  chip.setAttribute('aria-pressed',users.some(u=>u.id===me.id))
  box.append(chip)
 }
}
function updateReactions(event){
 const msg=messages.find(m=>m.n===event.n)
 if(!msg)return
 msg.reactions=event.reactions
 if(screen!=='chat'||thread(msg)!==channel)return
 const feed=$('feed'),box=$('reactions-'+event.n)
 if(!box)return
 const bottom=feed.scrollHeight-feed.clientHeight-feed.scrollTop<8
 renderReactions(msg,box)
 if(bottom)feed.scrollTop=feed.scrollHeight
}
function appendMessage(m){
 const feed=$('feed')
 const bottom=feed.scrollHeight-feed.clientHeight-feed.scrollTop<32||m.id===me.id
 feed.querySelector(':scope > small')?.remove()
 const row=el('div','line'),body=el('div','messageBody')
 const heading=el('div','messageHeader')
 const time=el('time','',new Date(m.at).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}))
 const add=button('Reaccionar al mensaje de '+m.name,'smile',()=>openPicker(add,m))
 add.className='addReaction';add.setAttribute('aria-expanded','false')
 heading.append(el('b','',m.id===me.id?'Vos':m.name),time,add)
 const box=el('div','reactionChips');box.id='reactions-'+m.n
 renderReactions(m,box)
 body.append(heading,el('p','',m.text),box)
 row.append(image(m.look),body);feed.append(row)
 if(bottom&&!pickerTarget)feed.scrollTop=feed.scrollHeight
}
function renderChat(){
 if(!me||screen!=='chat')return
 unread.delete(channel);badge()
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.channel===(isDM(channel)?'private':channel))
 chatInfo()
 const feed=$('feed');feed.replaceChildren()
 const shown=messages.filter(m=>thread(m)===channel)
 if(!shown.length)feed.append(el('small','','Todavía no hay mensajes en este chat.'))
 for(const m of shown)appendMessage(m)
 feed.scrollTop=feed.scrollHeight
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
 if(x<18||x>558||y<54||y>296)return false
 if(me){
  const z=roomOf({x:Math.round(x),y:Math.round(y),floor:up})
  if(locks[z]&&z!==roomOf(me))return false
 }
 return up?Plan.walk(cells[Plan.index(x,y)])&&!blocked.has(Plan.index(x,y)):!walls.some(([l,t,a,b])=>x>l-7&&x<a+7&&y>t-2&&y<b+5)
}
const grid=[]
for(let y=0;y<81;y++)for(let x=0;x<144;x++)grid.push(canMove(x*4,y*4))
function go(a,x,y){
 // Shortest traversable path to the closest reachable point on a 4 px grid.
 let goal=Math.round(y/4)*144+Math.round(x/4),start=Math.round(a.y/4)*144+Math.round(a.x/4)
 let prev=new Int32Array(grid.length).fill(-1),q=[start],best=start,cost=Infinity
 prev[start]=start
 for(let n=0;n<q.length;n++){
  let v=q[n],d=(v%144*4-x)**2+(Math.floor(v/144)*4-y)**2
  if(d<cost){best=v;cost=d}
  if(v===goal)break
  for(let k of [1,-1,144,-144,143,-143,145,-145]){
   let i=v+k
   if(!grid[i]||prev[i]!==-1)continue
   if(Math.abs(k)>1&&Math.abs(k)!==144&&(!grid[v+Math.sign(k)*144]||!grid[v+k-Math.sign(k)*144]))continue
   prev[i]=v;q.push(i)
  }
 }
 a.path=[]
 for(let u=best;u!==start;u=prev[u])a.path.push([u%144*4,Math.floor(u/144)*4])
}

function move(a,dt){
 let dx=0,dy=0,amt=dt*(105),old=a.x,oy=a.y
 {
  dx=+(!!(keys.d||keys.arrowright))-(!!(keys.a||keys.arrowleft))
  dy=+(!!(keys.s||keys.arrowdown))-(!!(keys.w||keys.arrowup))
 }
 if(dx||dy){
  a.path=[];let step=amt/Math.hypot(dx,dy)
  if(canMove(a.x+dx*step,a.y))a.x+=dx*step
  if(canMove(a.x,a.y+dy*step))a.y+=dy*step
 }else if(a.path.length){
  while(a.path.length&&amt>0){
   let [x,y]=a.path.at(-1);dx=x-a.x;dy=y-a.y
   let d=Math.hypot(dx,dy)
   if(amt>=d){a.x=x;a.y=y;a.path.pop();amt-=d}
   else{a.x+=dx*amt/d;a.y+=dy*amt/d;break}
  }
 }
 if(dx||dy)a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up')
 a.walk=old!==a.x||oy!==a.y?a.walk+dt:0
}

function walkTo(x,y){updateGrid();go(me,x,y);target=me.path[0]}
function scale(factor){zoom=factor?Math.min(3.5,Math.max(.8,zoom*factor)):1}
$('plus').onclick=()=>scale(1.2);$('minus').onclick=()=>scale(1/1.2);$('center').onclick=()=>scale(0)
window.onkeydown=e=>{
 if(!me)return
 if(e.key==='Escape'){if(pickerTarget)hidePicker(true);else show('');return}
 if(pickerTarget||draft)return
 if(e.target.matches('input,textarea,select')||e.metaKey||e.ctrlKey||e.altKey)return
 const k=e.key.toLowerCase()
 if(['a','d','s','w','arrowup','arrowright','arrowdown','arrowleft'].includes(k)){keys[k]=true;e.preventDefault()}
 if(k==='enter'&&!e.target.matches('button')){e.preventDefault();show('chat')}
 if(k==='+'||k==='=')scale(1.2)
 if(k==='-')scale(1/1.2)
}
window.onkeyup=e=>delete keys[e.key.toLowerCase()]
window.onblur=()=>keys={}
stage.onclick=e=>{
 if(!ready||draft)return
 input.blur();$('reactBox').hidden=true
 const bounds=world.getBoundingClientRect(),x=(e.clientX-bounds.x)*W/bounds.width,y=(e.clientY-bounds.y)*H/bounds.height
 const a=[...people.values()].find(a=>a.floor===me.floor&&Math.abs(a.x-x)<10&&y>a.y-27&&y<=a.y+4)
 const portal=Plan.gate({floor:me.floor,x,y},cells)
 if(!me.floor&&y>=285&&Math.abs(x-288)<33)walkTo(288,296)
 else if(portal>=0)walkTo(...Plan.center(portal))
 else if(a)inspect(a);else walkTo(x,y)
}
function draw(now){
 if(!me){requestAnimationFrame(draw);return}
 const dt=Math.max(0,Math.min(.05,(now-last)*.001));last=now
 const w=map.clientWidth,h=map.clientHeight-(me?80:100)
 const sc=Math.max(.3,Math.min((w-36)/W,(h-20)/H))*(me?zoom:1)
 const offset=(size,limit,center)=>Math.round(size*sc<=limit?(limit-size*sc)/2:Math.min(0,Math.max(limit-size*sc,limit/2-center*sc)))
 if(me&&ready){
  if(!draft&&!crossing)move(me,dt)
  mediaHUD()
  const x=Math.round(me.x),y=Math.round(me.y),sig=[x,y,me.dir].join()
  if(sig!==lastPos&&now-lastSent>=50){
   send({type:'move',floor:me.floor,x,y,dir:me.dir});lastSent=now;lastPos=sig
  }
  if(!draft&&sig===lastPos)checkGate(x,y)
  for(const a of people.values())if(a!==me&&a.floor===me.floor){
   const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy)
   a.walk=d>.4?a.walk+dt:0
   const blend=d<.4||d>38?1:1-Math.exp(-dt*24)
   a.x+=dx*blend;a.y+=dy*blend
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
 world.style.cssText='width:'+Math.round(W*sc)+'px;height:'+Math.round(H*sc)+'px;left:'+offset(W,w,me?.x??288)+'px;top:'+offset(H,h,me?.y??162)+'px'
 g.clearRect(0,0,W,H);g.drawImage(me?.floor?office2:scene,0,0)
 drawOwners()
 if(me&&!me.floor)drawZones(draft||cells,draftAreas||areas)
 if(draft){
  if(!me.floor)for(const obj of objects)obj.draw()
  if(hover>=0){const [x,y]=Plan.center(hover);g.strokeStyle=cream;g.lineWidth=2;g.strokeRect(x-15,y-15,30,30);g.lineWidth=1}
  requestAnimationFrame(draw);return
 }
 if(target&&me?.path.length){const [x,y]=target;oval(x,y,5,3,cream);oval(x,y,3,2,'#8256ed')}
 for(const a of [...(me?.floor?[]:objects),...people.values()].sort((a,b)=>a.y-b.y)){
  if(a.draw){a.draw();continue}
  if(a.floor!==me?.floor)continue
  const step=a.walk?Math.sign(Math.sin(18*a.walk)):0
  oval(a.x,a.y,10,3,shade)
  sprite(a.look,a.x,a.y-(!a.walk&&Math.sin(now/480+a.look)>0?1:0),step,a.dir)
  a.tag.style.left=a.x/W*100+'%';a.tag.style.top=(a.y-29)/H*100+'%'
  if(!a.bubble.hidden){
   a.bubble.hidden=now>a.until
   a.bubble.style.left=Math.max(a.bubble.offsetWidth/2+4,Math.min(w-a.bubble.offsetWidth/2-4,world.offsetLeft+a.x*sc)) - world.offsetLeft+'px'
   a.bubble.style.top=Math.max(a.bubble.offsetHeight+5-world.offsetTop,(a.y-30)*sc-32)+'px'
  }
 }
 requestAnimationFrame(draw)
}
bindStudio();bindMedia()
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
requestAnimationFrame(draw)
