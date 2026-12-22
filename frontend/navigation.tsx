import React,{useRef} from 'react'
import {bridge as b} from './bridge'

const paths={
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 center:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-6 2zM15 5l4 4',
 down:'m6 9 6 6 6-6',
 right:'m9 5 7 7-7 7',
 x:'M5 5l14 14M5 19 19 5',
 ok:'m4 12 5 5L20 6',
 desk:'M3 4h18v12H3zM12 16v4m-5 0h10',
 admin:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2Z',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 layers:'M2 7 12 2l10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 6 6 6',
 people:'M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 21v-2q0-5 8-5t8 5v2M17 4q6 3 0 7m1 3q5 1 4 7',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16',
 hammer:'M9 5l4-3 8 8-3 3-2-2-10 10-3-3 10-10-2-2-2 2-3-3z',
 brush:'M5 4h15v7H5zM2 7H1v8h11v3m-1 0h2v4h-2z',
 hand:'M4 14 2 9q0-2 2-1l3 4V5q1-3 3 0v5-7q1-3 3 0v7-6q2-3 3 0v7-4q2-3 3 0v8q0 7-7 7-5 0-8-8Z',
 plus:'M5 12h14M12 5v14',
 key:'M2 5h20v14H2zM6 9h.1m3.8 0h.1m4 0h.1m3.8 0h.1M6 12h.1m3.8 0h.1m4 0h.1m3.8 0h.1M8 16h8',
 flag:'M5 22V3q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
 arrow:'M5 12h14m-6-6 6 6-6 6',
 link:'M10 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2M14 10a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l2-2',
 float:'m6 11 6-6 6 6m-12 5 6-6 6 6M3 21h18',
 meeting:'M2 5h13v14H2ZM15 10l7-4v12l-7-4',
 building:'M4 21V3h13v18M2 21h20M8 7h1m4 0h.1M8 11h1m4 0h.1M9 21v-6h3v6',
 filter:'M2 5h20l-8 8v6l-4 2v-8Z',
 undo:'M8 4 2 10l6 6M2 10h12q7 0 7 9'
}
export function Icon({name}:{name:keyof typeof paths}){
 return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

export function Popup({id,title,trigger,children,className=''}:{
 id:string;title:string;trigger:React.ReactNode;children:React.ReactNode;className?:string
}){
 const button=useRef<HTMLButtonElement>(null)
 return <>
  <button ref={button} className={className} aria-label={title} title={title} popoverTarget={id}>{trigger}</button>
  <div popover="auto" id={id} className="nxPop" role="group" aria-label={title}
   onBeforeToggle={e=>{if(e.newState==='open')b.placeMenu(button.current!,e.currentTarget)}}
   onClick={e=>{if((e.target as Element).closest('button'))e.currentTarget.hidePopover()}}>
   {children}
  </div>
 </>
}
const modes={
 decorate:['brush','Decorar','Muebles, pisos e imágenes','decorate'],
 build:['hammer','Construir','Plano, paredes y accesos','build'],
 manage:['admin','Administrar','Espacios, roles y permisos','manageOffice']
} as const
export type Mode=keyof typeof modes
export function Tools({current,change}:{current?:Mode;change:(mode:Mode)=>void}){
 const r=b.auth.rights
 const enabled=b.track?{build:r.build&&r.doors,decorate:false,manage:false}:{build:r.build||r.rename,decorate:r.own||r.common||r.other,manage:b.admin}
 if(!Object.values(enabled).some(Boolean))return null
 const title=(k:Mode)=>k==='build'&&!r.build?'Renombrar':modes[k][1]
 const label=current?title(current):'Herramientas'
 return <Popup id={current?'editModeList':'toolsList'} title={current?'Cambiar herramienta':label} className="nxTools"
  trigger={<><Icon name={current?modes[current][0]:'grid'}/><span>{label}</span><Icon name="down"/></>}>
  {b.track&&b.user.car&&<small>Bajá del auto para editar los generadores.</small>}
  {(Object.keys(modes) as Mode[]).filter(k=>enabled[k]).map(k=>
   <button key={k} id={current?undefined:modes[k][3]} aria-label={title(k)} disabled={b.track&&!!b.user.car} onClick={()=>change(k)}>
    <Icon name={modes[k][0]}/><span>{title(k)}<small>{b.track?'Áreas de generación de autos':k==='build'&&!r.build?'Nombres de salones y espacios':modes[k][2]}</small></span>
    {current===k&&<Icon name="ok"/>}
   </button>)}
 </Popup>
}

export function Rooms(){
 function go(tile?:number){
  if(b.editing)b.show('')
  if(!b.editing)b.travel(tile)
 }
 const entries=Object.entries(b.names)
 return <>
  <small>{b.editing?'Salir del editor e ir a':b.model.roomName+' · Accesos'}</small>
  {b.exitName&&<button id={b.editing?undefined:"floorSwitch"} onClick={()=>go()}><Icon name="undo"/>{b.exitName}</button>}
  {entries.map(([i,name])=><button key={i} onClick={()=>go(+i)}><Icon name="arrow"/>{name}</button>)}
  {!b.exitName&&!entries.length&&<small>Sin accesos disponibles</small>}
 </>
}

export function CarDesign(){
 const me=b.user,design=me.carDesign||'classic'
 return <Popup id="carDesigns" title="Diseño del auto"
   trigger={<><img className="carIcon" alt="" src={b.carPreview(design)}/><span>{b.plan.carDesigns[design]}</span><Icon name="down"/></>}>
   <small>Diseño del auto</small>
   {Object.entries(b.plan.carDesigns).map(([key,label])=>
    <button key={key} aria-pressed={key===design} onClick={()=>{
     if(key!==design)b.action({type:'carDesign',id:me.car,design:key})
    }}><img alt="" src={b.carPreview(key)}/><span>{label}</span>{key===design&&<Icon name="ok"/>}</button>)}
 </Popup>
}
export function DrivingHelp(){
 const {carDesign}=b.user
 return <Popup id="driveHelp" title="Controles del auto" trigger={<Icon name="key"/>}>
  <small>Controles del auto</small>
  {b.user.racing?<><div>Acelerar <kbd>W</kbd></div><div>Frenar / reversa <kbd>S</kbd></div><div>Girar <kbd>A D</kbd></div><div>Freno de mano <kbd>Shift</kbd></div></>:<div>Moverse <kbd>W A S D</kbd></div>}
  {!b.user.racing&&<div>Subir / bajar <kbd>E</kbd></div>}
  {carDesign==='delorean'&&<div>Flotar / aterrizar <kbd>Espacio</kbd></div>}
  <small>También podés usar las flechas.</small>
 </Popup>
}
