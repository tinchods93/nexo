import React from 'react'
import {bridge as b} from './bridge'
export default function Profile({edit}:{edit:(mode:string,zone?:number)=>void}){
 const {user,controls}=b
 const z=b.mine.find(s=>s.room===user.floor)
 return <>
 <small>Bufanda</small><div className="swatches">{['transparent',...controls.tints].map((c,i)=>
 <button key={i} aria-label={i?'Bufanda '+i:'Sin bufanda'} aria-pressed={i===(user.scarf||0)} style={{background:c}} onClick={()=>b.action({type:'profile',style:{scarf:i},look:user.look})}>{!i?'×':''}</button>)}</div>
 {b.mine.map(s=><button key={s.room+'-'+s.zone} onClick={()=>{
   if(s.room===user.floor){edit('own',s.zone);return}
   if(s.door==null){b.toast('No hay una puerta habilitada hacia ese salón.');return}
   if(user.cast||user.racing){b.toast('Salí de la actividad antes de cruzar.');return}
   b.show('');if(s.door===b.model.roomShape.start)b.walkExit();else b.walkTo(...(b.plan.center(s.door,b.model.roomShape) as [number,number]))
   b.toast('Seguí hasta '+s.roomName+' y elegí Decorar mi espacio.')
 }}>{s.room===user.floor?'Decorar mi espacio':'Ir hacia '+s.roomName} · {s.name||'Mi oficina'}</button>)}
 {!z&&!b.mine.length&&<small>Pedile a un administrador que te asigne una oficina.</small>}
 {b.admin&&<button onClick={()=>edit('manage')}>Administrar espacios y roles</button>}
 </>
}
