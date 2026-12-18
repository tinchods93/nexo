'use strict'
const streams={mic:null,cast:null},pipes=new Map()
let videoKey='',lastRoom='',iceServers=null
const stun=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]
function setIce(list){if(Array.isArray(list)&&list.length)iceServers=list}
function stopTrack(kind,notify=true){
 const stream=streams[kind]
 streams[kind]=null
 stream?.getTracks().forEach(t=>t.stop())
 if(notify&&ready)send({type:'media',kind,on:false})
 if(kind==='cast'&&videoKey==='self')hideScreen()
 deviceButtons()
}
function closePipe(key){
 const pipe=pipes.get(key)
 if(!pipe)return
 pipes.delete(key)
 pipe.pc.close()
 if(pipe.audio){pipe.audio.srcObject=null;pipe.audio.remove()}
 if(key===videoKey)hideScreen()
}
function resetMedia(){
 for(const key of pipes.keys())closePipe(key)
 stopTrack('mic',false);stopTrack('cast',false)
 $('hear').hidden=true;hideScreen();lastRoom=''
}
function syncDevices(){
 for(const k of ['mic','cast'])if(!me[k]&&streams[k])stopTrack(k,false)
 deviceButtons()
}
function deviceButtons(){
 for(const kind of ['mic','cast']){
  const on=!!streams[kind],b=$(kind)
  b.setAttribute('aria-pressed',on)
  b.title=kind==='cast'?(on?'Dejar de compartir':'Compartir pantalla en una reunión'):(on?'Silenciar micrófono':'Activar micrófono')
  b.setAttribute('aria-label',b.title)
 }
}
async function toggleMedia(kind){
 if(streams[kind]){stopTrack(kind);return}
 if(!ready||draft)return
 const zone=roomOf(me),session=ws,originFloor=me.floor
 if(kind==='cast'&&!zone){toast('Solo podés compartir pantalla en una reunión.');return}

 if(!isSecureContext||!navigator.mediaDevices){toast('Para usar voz o pantalla entrá por HTTPS o en esta PC.');return}
 if(kind==='cast'&&!navigator.mediaDevices.getDisplayMedia){toast('Tu navegador no permite compartir pantalla.');return}
 $(kind).disabled=true
 try{
  const stream=kind==='mic'?await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}):
    await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:10,max:15},width:{ideal:1280,max:1600}},audio:false})
  if(!ready||draft||ws!==session||zone!==roomOf(me)||me.floor!==originFloor){
   stream.getTracks().forEach(t=>t.stop());toast('Cambió tu sala. Volvé a intentarlo.');return
  }
  streams[kind]=stream
  stream.getTracks()[0].onended=()=>{if(streams[kind]===stream)stopTrack(kind)}
  send({type:'media',kind,on:true,zone})
  if(kind==='cast')showScreen('self',stream,'Tu pantalla')
  deviceButtons()
 }catch(e){toast(e.name==='NotAllowedError'?'Permiso cancelado o bloqueado.':'No se pudo abrir el dispositivo. Revisá tus permisos.')}
 finally{$(kind).disabled=false}
}
function showScreen(key,stream,label){
 const view=$('screenView')
 $('nextVideo').hidden=videos().length<2
 videoKey=key;view.hidden=false;view.className=''
 $('presenter').textContent=label
 view.querySelector('video').srcObject=stream
 $('expand').textContent='Ampliar';$('minimize').textContent='Ocultar'
}
function videos(){
 const live=[]
 if(streams.cast)live.push(['self',streams.cast,'Tu pantalla'])
 for(const pipe of pipes.values())if(pipe.video)live.push([pipe.key,pipe.video,'Pantalla de '+people.get(pipe.from)?.name])
 return live
}
function hideScreen(){
 const live=videos()
 if(live.length)return showScreen(...live[0])
 videoKey='';$('screenView').hidden=true;$('screenView').querySelector('video').srcObject=null
}
async function playAudio(audio){
 try{await audio.play()}catch{if(audio.isConnected)$('hear').hidden=false}
}
function mediaEvent(m){
 if(m.type==='cut')return closePipe(m.key)
 if(m.type==='signal'){
  const pipe=pipes.get(m.key)
  if(!pipe)return
  pipe.chain=pipe.chain.then(async()=>{
   const {pc,sending}=pipe,d=m.data
   if(d.sdp&&d.type===(sending?'answer':'offer')){
    await pc.setRemoteDescription(d)
    if(!sending){
     await pc.setLocalDescription(await pc.createAnswer())
     pipe.signal(pc.localDescription)
    }
    for(const c of pipe.queue)await pc.addIceCandidate(c)
    pipe.queue=[]
   }else if(typeof d.candidate==='string'){
    if(pc.remoteDescription)await pc.addIceCandidate(d)
    else pipe.queue.push(d)
   }
  }).catch(()=>{if(pipes.has(m.key))toast('Falló la conexión multimedia. Volvé a activar el dispositivo.')})
  return
 }
 if(m.type!=='pipe'||!window.RTCPeerConnection)return
 const sending=m.from===me.id
 if(sending&&!streams[m.kind])return
 const pc=new RTCPeerConnection({iceServers:iceServers||stun})
 const signal=data=>{if(pipes.has(m.key))send({type:'signal',key:m.key,data})}
 const pipe={pc,sending,signal,queue:[],chain:Promise.resolve(),...m}
 pipes.set(m.key,pipe)
 pc.onicecandidate=e=>{if(e.candidate)signal(e.candidate.toJSON())}
 pc.onconnectionstatechange=()=>{
  if(pc.connectionState==='failed')toast('No se pudo conectar el audio o la pantalla con otra red.')
 }
 if(sending){
  const stream=streams[m.kind]
  const sender=pc.addTransceiver(stream.getTracks()[0],{direction:'sendonly',streams:[stream]}).sender
  if(m.kind==='cast'){
   const params=sender.getParameters()
   if(params.encodings?.length){params.encodings[0].maxBitrate=950000;sender.setParameters(params).catch(()=>{})}
  }
  pipe.chain=pc.createOffer().then(offer=>pc.setLocalDescription(offer)).then(()=>signal(pc.localDescription)).catch(()=>{})
 }else pc.ontrack=e=>{
  if(!pipes.has(m.key)||e.track.kind!==(m.kind==='mic'?'audio':'video'))return
  const stream=new MediaStream([e.track])
  if(m.kind==='cast'){pipe.video=stream;showScreen(m.key,stream,'Pantalla de '+people.get(m.from)?.name)}
  else{
   const audio=el('audio')
   audio.autoplay=true;audio.srcObject=stream;pipe.audio=audio
   document.body.append(audio);playAudio(audio)
  }
 }
}
function mediaHUD(){
 const z=roomOf(me),locked=locks[z]
 const around=closePeople()
 $('nextVideo').hidden=videos().length<2
 const label=(z?'Reunión':'Cerca')+' · '+around.length+(streams.mic?' · Micrófono activo':'')+(streams.cast?' · Compartiendo':'')
 const state=[z,locked,label,!!draft].join()
 if(state!==lastRoom){
  lastRoom=state
  $('audience').textContent=label
  $('cast').disabled=!z&&!streams.cast
  $('cast').title=!z?'Disponible solo en reunión':streams.cast?'Dejar de compartir':'Compartir pantalla en '+locationName(z)
  $('door').hidden=!z||z===(me.floor?7:5)
  $('door').disabled=!!locked&&locked!==me.id
  $('door').textContent=locked?(locked===me.id?'Abrir sala':'Cerrada'):'Cerrar sala'
  $('roomBar').hidden=!!draft
 }
 for(const p of people.values()){
  const badge=(p.mic?' 🎙':'')+(p.cast?' 🖥':'')
  if(p.badge!==badge){p.badge=badge;p.tag.querySelector('b').textContent=(p===me?'Vos':p.name)+badge}
 }
 for(const pipe of pipes.values()){
  const other=people.get(pipe.from)
  if(pipe.audio&&other){
   const volume=z?1:Math.min(1,Math.max(.1,(100-Math.hypot(other.tx-me.x,other.ty-me.y))/48))
   if(pipe.audio.volume!==volume)pipe.audio.volume=volume
  }
 }
}
function bindMedia(){
 $('nextVideo').onclick=()=>{
  const live=videos()
  if(live.length)showScreen(...live[(live.findIndex(v=>v[0]===videoKey)+1)%live.length])
 }
 $('mic').onclick=()=>toggleMedia('mic')
 $('cast').onclick=()=>toggleMedia('cast')
 $('expand').onclick=()=>{
  $('screenView').classList.remove('mini')
  $('minimize').textContent='Ocultar'
  $('expand').textContent=$('screenView').classList.toggle('large')?'Reducir':'Ampliar'
 }
 $('minimize').onclick=()=>{
  $('screenView').classList.remove('large')
  $('expand').textContent='Ampliar'
  $('minimize').textContent=$('screenView').classList.toggle('mini')?'Mostrar':'Ocultar'
 }
 $('hear').onclick=()=>{
  $('hear').hidden=true
  for(const pipe of pipes.values())if(pipe.audio)playAudio(pipe.audio)
 }
}
