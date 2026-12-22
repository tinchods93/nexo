import React from 'react'
import {bridge as b,type Draft,type Portal} from './bridge'

type Props={d:Draft;index:number;close:()=>void;remove:()=>void;change:(patch:Partial<Portal>)=>void}
export function AccessPanel({d,index,close,change,remove}:Props){
 const a=d.portals[index]
 const back=a.target===-1
 const dest=b.destinations.find(room=>room.id===a.target)
 const w=dest?.w??a.w??18,h=dest?.h??a.h??8
 const pos=a.arrival??0
 const rooms=b.destinations.filter(r=>r.id!==d.floor&&r.id!==d.deleteRoom?.id)
 return <div className="objectPanel">
 <button onClick={close}>← Volver a construcción</button>
 <div className="selection"><strong>{back?'Retorno automático':'Área de traslado'}</strong> · {a.tiles.length} {a.tiles.length===1?'casilla':'casillas'}</div>
 <label className="check"><input type="checkbox" checked={a.enabled} onChange={e=>change({enabled:e.target.checked})}/>Habilitada</label>
 <label>Destino<select aria-label="Destino" value={a.target??(a.track?'track':'new')} onChange={e=>{
  const id=e.target.value
  if(id==='-1'){change({target:-1,arrival:null,mode:'out',track:false});return}
  change({target:id==='new'||id==='track'?null:+id,track:id==='track',arrival:null,mode:a.mode==='in'?'both':a.mode,name:'',w:id==='track'?b.plan.trackSize.w:18,h:id==='track'?b.plan.trackSize.h:8})
 }}>
 {b.plan.modular(d.floor,d.size)&&a.tiles.length===1&&(back||d.size.start<0)&&<option value="-1">Retorno automático</option>}
 <option value="new">Crear un salón nuevo</option>
 <optgroup label="Salones existentes">{rooms.map(r=><option key={r.id} value={r.id}>{r.name} · #{r.id}</option>)}</optgroup>
 <option value="track">Circuito GP</option></select></label>
 {a.target===null&&<><input aria-label="Nombre del salón nuevo" placeholder="Nombre del salón nuevo" value={a.name||''} onChange={e=>change({name:e.target.value})} maxLength={24}/>
 {!a.track&&<div className="coord"><label>Ancho<input type="number" min={6} max={40} value={w||''} onChange={e=>change({w:+e.target.value,arrival:null})}/></label>
 <label>Alto<input type="number" min={4} max={24} value={h||''} onChange={e=>change({h:+e.target.value,arrival:null})}/></label></div>}</>}
 {back?<small>Vuelve al salón de origen. Al eliminarlo se libera la casilla y se conserva el salón. Revisá que haya otra salida.</small>:<>
 <label>Dirección<select aria-label="Dirección" value={a.mode} onChange={e=>{
  const mode=e.target.value as Portal['mode']
  change({mode,arrival:mode==='in'?pos:a.arrival})
 }}>
 <option value="both">Bidireccional</option><option value="out">Salida hacia el destino</option><option value="in">Entrada desde el destino</option>
 </select></label>
 <label className="check"><input type="checkbox" checked={a.arrival!==null} disabled={a.mode==='in'} onChange={e=>change({arrival:e.target.checked?0:null})}/>Elegir casilla en el otro salón</label>
 {a.arrival!==null?<><small>{dest?.name||'Salón nuevo'} · {w} × {h}. El origen de las coordenadas es la esquina superior izquierda.</small>
 <div className="coord"><label>Columna<input type="number" min="1" max={w} value={pos%w+1} onChange={e=>change({arrival:Math.floor(pos/w)*w+Math.min(w,Math.max(1,+e.target.value))-1})}/></label>
 <label>Fila<input type="number" min="1" max={h} value={Math.floor(pos/w)+1} onChange={e=>change({arrival:(Math.min(h,Math.max(1,+e.target.value))-1)*w+pos%w})}/></label></div></>:<small>Llegada en la entrada principal del salón.</small>}
 </>}
 <fieldset><legend>Quién puede cruzar</legend>
 {['Admin','Constructor','Miembro','Invitado'].map(role=><label className="check" key={role}>
 <input type="checkbox" checked={a.roles.includes(role)} onChange={e=>change({roles:e.target.checked?[...a.roles,role]:a.roles.filter(r=>r!==role)})}/>{role==='Admin'?'Administrador':role}
 </label>)}</fieldset>
 <button className="danger" onClick={remove}>Eliminar acceso</button><small>El salón y la decoración se conservan.</small>
 </div>
}
