'use strict'
let localPreview=false
const pageRelease=document.documentElement.dataset.release
let postponed=''
function offerUpdate(id){
 const pending=!!id&&id!==pageRelease
 $('releaseNotice').hidden=!pending||postponed===id
 $('profileReload').hidden=!pending
 $('reloadLater').onclick=()=>{
  postponed=id
  $('releaseNotice').hidden=true
  toast('Podés actualizar Nexo desde tu perfil.')
 }
 $('profileReload').onclick=$('reloadNow').onclick=()=>{
  if(draft&&window.Nexo?.dirty)return toast('Guardá el plano antes de actualizar.')
  if((streams.mic||streams.cast||pipes.size)&&!confirm('Al recargar vas a salir de la llamada. ¿Actualizar ahora?'))return
  location.reload()
 }
}
function previewIdentity(){
 if(!localPreview)return {}
 const member=$('member').checked
 const key='preview:'+member+':'+$('name').value.trim()
 const device=localStorage.getItem(key)||crypto.randomUUID()
 localStorage.setItem(key,device);sessionStorage.setItem('previewMember',String(member))
 return {member,device}
}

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

function send(data){
 if(ws?.readyState!==1)return false
 ws.send(JSON.stringify(data));return true
}

async function connect(){
 clearTimeout(retry)
 if(!me){$('error').hidden=true;lobby('loading')}
 const token=auth?await authToken():undefined
 connection(me?'Reconectando…':'Conectando…',true)
 const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/office')
 ws=socket
 socket.onopen=()=>socket.send(JSON.stringify({type:'join',release:pageRelease,...previewIdentity(),key:access,token,session:sessionStorage.getItem('session'),name:$('name').value,look}))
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
   $('portrait').src=portrait(me.look,false,me);$('myName').textContent=me.name
   if(document.body.classList.contains('joining'))document.body.classList.add('launching')
   document.body.classList.remove('joining')
   $('error').hidden=true;connection('En línea')
   $('name').blur()
   offerUpdate(m.release)
   studioWelcome(m);window.Nexo?.start();refresh();renderChat();return
  }
  if(!ready)return
  if(m.type==='update'){offerUpdate(m.release);return}
  studioEvent(m);mediaEvent(m)
  if(m.type==='ice')setIce(m.iceServers)
  if(m.type==='joined') {add(m.person,me.id);syncFloor();refresh();toast(m.person.name+' entró a la oficina')}
  if(m.type==='left'){
   const a=people.get(m.id)
   if(a){remove(a);refresh();toast(a.name+' salió de la oficina')}
  }
  if(m.type==='move'){
   const a=people.get(m.id)
   if(a){
    a.tx=m.x;a.ty=m.y;a.dir=m.dir
    if(m.yaw!=null){a.desiredHeading=m.yaw/1000;a.slip=m.slip;a.braking=m.braking}
   }
  }
  if(m.type==='reset'){raceMode?.reset();me.x=m.x;me.y=m.y;me.path=[];target=null}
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
    if(screen==='chat')window.Nexo?.chat(false)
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
