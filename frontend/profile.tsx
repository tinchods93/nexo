import React,{useLayoutEffect,useRef,useState} from 'react'
import {bridge as b,type Member} from './bridge'
import './profile.css'

const icons={
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-6 2zM15 5l4 4',
 down:'m6 9 6 6 6-6',
 up:'m6 15 6-6 6 6',
 right:'m9 5 7 7-7 7',
 left:'m15 5-7 7 7 7',
 x:'M5 5l14 14M5 19 19 5',
 ok:'m4 12 5 5L20 6',
 spark:'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2V8M16 5h6M20 18v4m-2-2h4',
 desk:'M3 4h18v12H3zM12 16v4m-5 0h10',
 admin:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
 leave:'M10 3H4v18h6m-1-9h13m-5-5 5 5-5 5',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2Z',
 shirt:'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3q-4 6-8 0Z',
 glasses:'M2 14a4 4 0 1 0 8 0 4 4 0 1 0-8 0m12 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0M10 13q2-2 4 0M2 14l2-8h2m16 8-2-8h-2',
 shuffle:'M3 5h3c5 0 7 14 12 14h3m-3-3 3 3-3 3M3 19h3q2 0 4-4m4-7q2-3 4-3h3m-3-3 3 3-3 3',
 reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7'}

function Icon({name}:{name:keyof typeof icons}){
 return <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" fill="none" aria-hidden="true"><path d={icons[name]}/></svg>
}
const tabs=[['Personaje','user'],['Ropa','shirt'],['Accesorios','glasses']] as const
const directions=['down','right','up','left']
const colors=['Original','Violeta','Turquesa','Azul','Rosa','Naranja','Verde','Marfil','Gris']
type Part='scarf'|'glasses'|'shirt'
function outfit({look,shirt=0,glasses=0,scarf=0}:Member){
 return {look,shirt,glasses,scarf}
}
function AvatarEditor({close}:{close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [draft,change]=useState(()=>outfit(b.user))
 const [angle,rotate]=useState(0)
 const [tab,select]=useState(0)
 const [error,warn]=useState('')
 useLayoutEffect(()=>{
  const el=dialog.current!
  el.showModal()
  return ()=>el.close()
 },[])
 function save(){
  const {look,...style}=draft
  if(!b.action({type:'profile',look,style})){warn('Sin conexión. Volvé a intentar.');return}
  close()
 }
 function palette(key:Part,label:string){
  return <><h2>{label}</h2><div className="colors">
   {b.controls.outfitColors.map((color,i)=>
    <button key={i} aria-label={label+' '+colors[i]} title={colors[i]} aria-pressed={draft[key]===i} className={draft[key]===i?'chosen':''}
     style={{background:color||'#36364e'}} onClick={()=>change({...draft,[key]:i})}>
     {!i?<Icon name="x"/>:draft[key]===i&&<Icon name="ok"/>}
    </button>)}
  </div></>
 }
 return <dialog className="dialog" ref={dialog} aria-labelledby="avatarHeading"
  onCancel={e=>{e.preventDefault();close()}} onClick={e=>{
   if(e.target!==e.currentTarget)return
   const r=e.currentTarget.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
  }}>
  <div className="pfLine title"><Icon name="spark"/><h1 id="avatarHeading">Personalizar avatar</h1><span className="sp"/>
   <button className="square" aria-label="Cerrar editor" onClick={close}><Icon name="x"/></button></div>
  <div className="content">
   <div className="stage" style={{backgroundImage:'linear-gradient(0deg,#191536c7,transparent 34%), url("'+(document.getElementById('landscape') as HTMLImageElement).src+'")'}}>
    <b>{b.user.name}</b><img alt="Vista previa" src={b.avatar(draft,true,directions[angle])}/>
    <div className="turn"><button className="square" aria-label="Girar a la izquierda" onClick={()=>rotate((angle+3)%4)}><Icon name="left"/></button>
     <span>Girar</span><button className="square" aria-label="Girar a la derecha" onClick={()=>rotate((angle+1)%4)}><Icon name="right"/></button></div>
   </div>
   <div><div className="tabs">{tabs.map(([name,icon],i)=>
    <button key={name} className={tab===i?'active':''} aria-pressed={tab===i} onClick={()=>select(i)}><Icon name={icon}/>{name}</button>)}</div>
    {tab===0&&<>
     <div className="row toolbar"><h2>Elegí tu personaje</h2>
      <button className="random" onClick={()=>{const n=b.controls.avatars.length;change({...draft,look:(draft.look+1+Math.floor(Math.random()*(n-1)))%n})}}><Icon name="shuffle"/>Al azar</button></div>
     <div className="grid" id="changeLook">{b.controls.shades.map((color,i)=>
      <button key={i} aria-label={'Personaje '+(i+1)} aria-pressed={draft.look===i} className={'tile '+(draft.look===i?'chosen':'')} style={{'--tone':color+'35'} as React.CSSProperties} onClick={()=>change({...draft,look:i})}>
       <img alt="" src={b.avatar({look:i},true)}/>
       {draft.look===i&&<span className="check"><Icon name="ok"/></span>}
      </button>)}</div>
    </>}
    {tab===1&&<>{palette('shirt','Remera')}{palette('scarf','Bufanda')}</>}
    {tab===2&&palette('glasses','Anteojos')}
    {error&&<p role="alert">{error}</p>}
   </div>
  </div>
  <div className="pfFooter">
   <button className="muted" aria-label="Restablecer" onClick={()=>{change(outfit(b.user));rotate(0)}}><Icon name="reset"/><span>Restablecer</span></button>
   <span className="sp"/><button onClick={close}>Cancelar</button><button className="save" onClick={save}><Icon name="ok"/>Guardar cambios</button>
  </div>
 </dialog>
}

export default function Profile({edit}:{edit:(mode:string,zone?:number)=>void}){
 const {user,mine,controls:{statuses,tones}}=b
 const [panel,set]=useState<'avatar'|'name'|'status'|'spaces'|''>('')
 const [name,rename]=useState(user.name)
 const close=()=>set('')
 const target=mine.find(s=>s.room===user.floor)??mine[0]
 function visit(s:typeof target){
  if(!s)return b.toast('Pedile a un administrador que te asigne una oficina.')
  if(s.room===user.floor){edit('own',s.zone);return}
  if(s.door==null){b.toast('No hay una puerta habilitada hacia ese salón.');return}
  if(user.cast||user.racing){b.toast('Salí de la actividad antes de cruzar.');return}
  b.show('');if(s.door===b.model.roomShape.start)b.walkExit();else b.walkTo(...b.plan.center(s.door,b.model.roomShape))
  b.toast('Seguí hasta '+s.roomName+' y elegí Decorar mi espacio.')
 }
 const status=(i:number)=><><i className="dot" style={{color:tones[i]}}/>{statuses[i]}</>
 return <div onKeyDown={e=>{
  if(e.key==='Escape'&&panel!=='avatar'){e.stopPropagation();if(panel)close();else b.show('')}
 }}>
  <div className="pfLine id">
   <img src={b.avatar(user)} alt=""/>
   <div>{panel==='name'?<form className="pfLine editname" onSubmit={e=>{
    e.preventDefault()
    if(name.trim()===user.name||b.action({type:'profile',name:name.trim()}))close()
   }}>
    <input id="newName" autoFocus maxLength={22} aria-label="Tu nombre" value={name} onChange={e=>rename(e.target.value)}/>
    <button id="saveName" disabled={!name.trim()} aria-label="Guardar nombre"><Icon name="ok"/></button>
   </form>:<div className="pfLine name"><span>{user.name}</span>
    {b.canRename&&<button title="Editar nombre" onClick={()=>{rename(user.name);set('name')}}><Icon name="edit"/></button>}</div>}
    <button id="state" aria-expanded={panel==='status'} onClick={()=>set(panel==='status'?'':'status')}>{status(user.status)}<Icon name={panel==='status'?'up':'down'}/></button>
   </div>
  </div>
  {panel==='status'&&<div id="states">{statuses.map((s,i)=>
   <button className="item" key={s} aria-pressed={user.status===i} onClick={()=>{b.action({type:'status',status:i});close()}}>
    {status(i)}{user.status===i&&<Icon name="ok"/>}</button>)}</div>}
  <button className="item special" onClick={()=>set('avatar')}><Icon name="spark"/>Personalizar avatar<Icon name="right"/></button>
  <div className="divider"/>
  <button className="item" onClick={()=>mine.length>1?set(panel==='spaces'?'':'spaces'):visit(target)}>
   <Icon name="desk"/><span>{mine.length>1?'Mis espacios':'Mi espacio'}<em>{mine.length>1?mine.length+' asignados':target?.name||target?.roomName||'Sin asignar'}</em></span>
   <Icon name={panel==='spaces'?'up':'right'}/></button>
  {panel==='spaces'&&<div className="spaces">{mine.map(s=>
   <button className="item" key={s.room+'-'+s.zone} onClick={()=>visit(s)}>{s.room===user.floor?'Decorar':'Ir a'} · {s.name||s.roomName}</button>)}</div>}
  {b.admin&&<button className="item" title="Administrar espacios y roles" onClick={()=>edit('manage')}><Icon name="admin"/>Administración<Icon name="right"/></button>}
  <div className="divider"/>
  {panel==='avatar'&&<AvatarEditor close={close}/>}
 </div>
}
