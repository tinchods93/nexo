import React,{useLayoutEffect} from 'react'
import {createRoot,Root} from 'react-dom/client'
import {bridge as b,type Draft} from './bridge'

const roots=new Map<string,Root>()
function mount(id:string,element:React.ReactNode){
 if(!roots.has(id))roots.set(id,createRoot(document.getElementById(id)!))
 roots.get(id)!.render(element)
}
let game:ReturnType<typeof import('./world')['start']>|undefined
let loading=false
let editor:typeof import('./editor')|undefined
let mode='build'
let model:Draft|undefined
let recovered:{user:string,draft:Draft}|undefined
let lastSeat=-2,lastCar:string|undefined
function Chat({scroll}:{scroll:boolean}){
 useLayoutEffect(()=>{const el=document.getElementById('feed')!;if(scroll)el.scrollTop=el.scrollHeight})
 const messages=b.messages
 if(!messages.length)return <small>Todavía no hay mensajes en este chat.</small>
 return <>{messages.map(m=>{
  const reactions=new Map<string,{name:string;id:string}[]>()
  for(const r of m.reactions||[])reactions.set(r.emoji,[...(reactions.get(r.emoji)||[]),r])
  return <div className="line" key={m.n}>
   <img alt="" src={b.controls.avatars[m.look]}/>
   <div className="messageBody">
    <div className="messageHeader"><b>{m.id===b.user.id?'Vos':m.name}</b>
     <time>{new Date(m.at).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}</time>
     <button className="addReaction" aria-label={'Reaccionar al mensaje de '+m.name} aria-expanded={false} onClick={e=>b.openPicker(e.currentTarget,m)} dangerouslySetInnerHTML={{__html:b.icon('smile')}}/>
    </div>
    <p>{m.text}</p>
    <div className="reactionChips" id={'reactions-'+m.n}>
     {[...reactions].map(([emoji,users])=><button key={emoji} aria-pressed={users.some(u=>u.id===b.user.id)}
       title={users.map(u=>u.id===b.user.id?'Vos':u.name).join(', ')} onClick={()=>b.reactTo(m,emoji)}><span>{emoji}</span><span>{users.length}</span></button>)}
    </div>
   </div>
  </div>
 })}</>
}
function People(){
 const {statuses,tones}=b.controls
 return <><small>{b.team.length} en línea</small>
 {b.team.map(a=><div key={a.id} className="person"><img src={b.avatar(a)} alt=""/><span className="dot" style={{color:tones[a.status]}}/>
 <div><b>{a.name}{a===b.user?' (vos)':''}</b><small>{statuses[a.status]} · {b.area(a)}</small></div>
 {a!==b.user&&<><button title={'Ir hacia '+a.name} aria-label={'Ir hacia '+a.name} onClick={()=>{b.visit(a);if(innerWidth<860)b.show('')}} dangerouslySetInnerHTML={{__html:b.icon('pin')}}/>
 <button title={'Escribir a '+a.name} aria-label={'Escribir a '+a.name} onClick={()=>b.inspect(a)} dangerouslySetInnerHTML={{__html:b.icon('chat')}}/></>}
 </div>)}</>
}
const Profile=React.lazy(()=>import('./profile'))
function CarDesign(){
 const me=b.user
 const menu=React.useRef<HTMLDivElement>(null)
 function place(button:HTMLButtonElement){
  const rect=button.getBoundingClientRect(),panel=menu.current!
  panel.style.left=Math.max(8,Math.min(window.innerWidth-268,rect.left+rect.width/2-130))+'px'
  panel.style.top=Math.max(8,Math.min(innerHeight-246,rect.bottom+10))+'px'
 }
 return <>
  <button popoverTarget="carDesigns" aria-label="Diseño del auto" title="Diseño del auto" onClick={e=>place(e.currentTarget)}>
   <img className="carIcon" alt="" src={b.carPreview(me.carDesign||'classic')}/><span>Diseño</span>
  </button>
  <div id="carDesigns" ref={menu} popover="auto" role="group" aria-label="Diseños de auto">
   <strong>Diseño del auto</strong>
   <div className="carOptions">
    {Object.entries(b.plan.carDesigns).map(([design,label])=>
     <button key={design} aria-pressed={design===me.carDesign} onClick={()=>{
      if(design!==me.carDesign)b.action({type:'carDesign',id:me.car,design})
      menu.current?.hidePopover()
      if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
     }}><img alt="" src={b.carPreview(design)}/>{label}</button>)}
   </div>
  </div>
  {me.carDesign==='delorean'&&<button className="hoverCar" aria-keyshortcuts="Space" aria-pressed={!!me.hovering} onClick={()=>b.action({type:'carHover',id:me.car})}>
   {me.hovering?'Aterrizar':'Flotar'} <kbd aria-hidden="true">Espacio</kbd>
  </button>}
 </>
}
function Actions(){
 const me=b.user
 if(b.editing)return null
 if(me.car||b.nearCar())return <>
  <button aria-keyshortcuts="E" onClick={b.useCar}>{me.car?'Bajar del auto':'Subir al auto'} <kbd aria-hidden="true">E</kbd></button>
  {me.car&&<CarDesign/>}
  {me.car&&b.track&&<>
   <button onClick={()=>{
    const {W,H}=b.plan.pixels(b.model.roomShape)
    if(!me.racing&&(!b.plan.road(me.x,me.y,b.model.roomShape)||Math.hypot(me.x-W/2,me.y-H+91)>45)){
     b.walkTo(W/2,H-91);b.toast('En la bandera, tocá Iniciar vuelta.');return
    }
    b.action({type:'race'})
   }}>{me.racing?'Cancelar vuelta':'Iniciar vuelta'}</button>
   <span className="race-note">{me.racing?'W/S acelerar · A/D girar · '+((me.checkpoint||0)+1)+'/5':me.lap?(me.lap/1000).toFixed(2)+' s':'WASD o flechas'}</span>
  </>}
 </>
 if(b.track)return <button onClick={()=>{const pos=b.plan.garage[0];b.walkTo(pos.x,pos.y+20)}}>Ir a la cochera</button>
 if(lastSeat<0&&me.sitting==null){
  if(!b.preview||!me.floor)return null
  return <>{Object.entries(b.names).slice(0,2).map(([i,name])=><button key={i} onClick={()=>b.walkTo(...(b.plan.center(+i,b.model.roomShape) as [number,number]))}>{name} →</button>)}</>
 }
 return <button aria-keyshortcuts="E" onClick={()=>b.sitAt(me.sitting??lastSeat)}>{me.sitting!=null?'Levantarme':'Sentarme'} <kbd aria-hidden="true">E</kbd></button>
}
const api={
 get dirty(){return !!editor?.dirty()},
 chat(force:boolean){
  const el=document.getElementById('feed')!
  mount('feed',<Chat scroll={force||el.scrollHeight-el.clientHeight-el.scrollTop<32}/>)
 },
 people(){mount('members',<People/>)},
 closeProfile(){if(roots.has('personal'))mount('personal',null)},
 profile(){mount('personal',<React.Suspense fallback={<small>Cargando perfil…</small>}><Profile edit={api.edit}/></React.Suspense>)},
 async start(){
  if(!game&&!loading){
   loading=true
   try{
    const mod=await import('./world')
    if(b.user)game=mod.start(document.getElementById('stage') as HTMLCanvasElement)
   }catch(e){console.error(e);b.toast('No se pudo iniciar Phaser. Recargá la oficina.')}
   finally{loading=false;document.body.classList.remove('launching')}
  }
  api.update()
 },
 stop(){
  recovered=undefined;game?.destroy(false);game=undefined
  for(const root of roots.values())root.render(null)
 },
 async circuit(){b.installRace(await import('./circuit'))},
 async edit(tab?:string,ownZone?:number){
  if(b.editing)return
  const floor=b.user.floor
  editor=await import('./editor')
  if(!b.user||floor!==b.user.floor||b.editing)return
  model=b.openDraft(tab)
  if(!model)return
  mode=tab||(b.auth.rights.build||b.auth.rights.rename?'build':'decorate')
  if(tab==='own'){
   const z=Object.entries(model.spaces).find(([,s])=>s.owner===b.user.id)
   if(!z){b.toast(b.seat?.roomName?'Tu espacio está en '+b.seat.roomName+' · usá la puerta':'No tenés un espacio asignado en este salón.');return}
   model.zone=ownZone??Number(z[0])
  }
  editor.begin(model,mode)
  api.update()
 },
 rememberDraft(){if(editor?.dirty())recovered={user:b.user.id,draft:editor.saved()}},
 recoverDraft(){
  const item=recovered;recovered=undefined
  if(!item||!editor||item.user!==b.user.id||b.user.floor!==item.draft.floor)return
  const current=b.snapshot()
  if(item.draft.operation&&item.draft.operation===current.lastOperation?.id&&current.lastOperation.actor===b.user.id){
   b.toast('El servidor confirmó tu publicación.');return
  }
  editor.begin(item.draft,b.auth.rights.build||b.auth.rights.rename?'build':'decorate')
  editor.recovered(current);api.update()
 },
 close(){editor?.end();mount('builder',null)},
 warning(message:string,conflict=false){if(b.editing)editor?.warn(message,conflict)},
 update(){
  if(!b.user)return
  if(b.editing&&editor)mount('builder',React.createElement(editor.Editor))
  if(b.panel==='account')api.profile()
  mount('actions',<Actions/>)
 },
 seat(){
  if(!b.user||b.editing)return
  const i=b.nearestSeat(),car=b.nearCar()
  if(i!==lastSeat||car!==lastCar){lastSeat=i;lastCar=car;api.update()}
 }
}
;(window as any).Nexo=api
if(b.user)api.start()
