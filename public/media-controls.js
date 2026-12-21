'use strict'
// Adaptador de la barra de la oficina. Al cambiar de panel las pistas siguen en media.js.
function deviceButtons(){
 for(const kind of ['mic','cast']){
  const on=!!streams[kind],b=$(kind)
  b.setAttribute('aria-pressed',on)
  b.title=kind==='cast'?(on?'Dejar de compartir':'Compartir pantalla en una reunión'):(on?'Silenciar micrófono':'Activar micrófono')
  b.setAttribute('aria-label',b.title)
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
  $('door').hidden=!z||z===(modular()?7:5)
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
