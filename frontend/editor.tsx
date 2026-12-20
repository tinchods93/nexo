import React,{useEffect,useState,useSyncExternalStore} from 'react'
import {bridge as b,type Draft,type Space} from './bridge'
import {resize,anchor,editable,validate,key,wall,check,place,erase,stroke} from './design'
import './editor.css'
const P=b.plan
type Tab='build'|'decorate'|'roles'
type Tool='pick'|'paint'|'erase'|'zone'|'clear'|'door'|'floor'|'wall'|'kit'
let d:Draft,tab:Tab,tool:Tool,part=0,color=0,focus=-1,copy=false,brush=1,kit=0
let past:Draft[]=[],future:Draft[]=[],pending=false,conflict=false,message='',version=0
let gate={w:18,h:8,name:'',track:false,target:-1}
const listeners=new Set<()=>void>()
function refresh(){version++;listeners.forEach(f=>f())}
function subscribe(f:()=>void){listeners.add(f);return ()=>{listeners.delete(f)}}
export function saved(){return structuredClone(d)}
export function recovered(base:Draft){
 past=[base]
 warn(d.rev===base.rev?'Se recuperó tu borrador.':'La versión publicada cambió. Tu borrador sigue disponible.',d.rev!==base.rev)
}
export function dirty(){return !!past.length}
export function warn(text:string,block=false){message=text;pending=false;conflict||=block;refresh()}
function render(){b.toDraft(d);refresh()}
export function begin(model:Draft,mode:string){
 d=model;tab=mode==='own'?'decorate':mode as Tab;tool='pick'
 focus=-1;part=color=0;copy=conflict=pending=false;past=[];future=[];message=''
 gate={w:18,h:8,name:'',track:false,target:-1}
 if(mode==='own')message='Tu espacio está resaltado. Elegí una pieza para empezar.'
 render()
}
export function end(){past=[];future=[];pending=false;message='';b.hover(-1,true)}
function mutate(fn:(m:Draft)=>void){
 if(pending)return
 const next=structuredClone(d)
 delete next.operation
 try{fn(next)}catch(e){warn((e as Error).message);return}
 if(JSON.stringify(d)===JSON.stringify(next))return
 past.push(d);if(past.length>60)past.shift()
 d=next;future=[];message='';render()
}
function history(back=true){
 if(pending)return
 const src=back?past:future,dst=back?future:past
 if(!src.length)return
 dst.push(d);d=src.pop()!;focus=-1;tool='pick';message='';render()
}
function choose(t:Tool,code=0){tool=t;part=code;copy=false;focus=-1;message='';refresh()}
function zone(z:number){d.zone=z;choose('pick');render()}
function changeSpace(diff:Partial<Space>){
 mutate(m=>{const prev=m.spaces[m.zone]||{name:'',kind:'common',owner:null};m.spaces[m.zone]={...prev,...diff}})
}
function save(){
 const deletion=d.deleteRoom
 if(deletion&&!confirm('¿Eliminar definitivamente “'+deletion.name+'” (#'+deletion.id+') y sus puertas de acceso? Se borrará su contenido. Los demás salones se conservarán.'))return
 d.operation=crypto.randomUUID?.()||undefined
 const {size,zone,lastOperation,...plan}=d
 pending=b.action({...plan,type:'plan',format:2,ancho:size.w,alto:size.h,deleteRoom:deletion?{...deletion,confirmed:true}:undefined})
 if(!pending)warn('Sin conexión. Tu borrador sigue abierto.')
 else{refresh();const before=d;setTimeout(()=>{if(b.editing&&before===d&&pending)warn('Sin confirmación. Revisá la conexión antes de reintentar.')},10000)}
}
function tile(e:{clientX:number;clientY:number}){
 const rect=document.getElementById('world')!.getBoundingClientRect(),dim=P.pixels(d.size)
 return P.index((e.clientX-rect.x)*dim.W/rect.width,(e.clientY-rect.y)*dim.H/rect.height,d.size)
}
function convert(m:Draft,i:number){
 check(m,i)
 const kind=Math.floor(m.cells[i]/10)
 const prev=b.stations.find(a=>a.seat===i)?.style||{}
 const k=[0,1,8,7,10,12][kind]
 if(kind===5&&!b.auth.rights.structure)throw Error('Esta pared requiere permiso de construcción.')
 m.cells[i]%=10
 // El sofá original mide una celda. Evitar invadir el casillero de al lado.
 const key=kind===3?34:k
 place(m,i,P.code(key,prev.tint??i%6))
 if(kind===1){
  const parts=[{slot:0,code:P.code([23,21,22,32,33][prev.monitor||0],prev.tint||0)}]
  if(prev.extra||prev.plant)parts.push({slot:1,code:P.code([25,24,31,23,30,20][prev.extra||0],prev.tint||0)})
  m.details[i]={parts}
 }
 return i
}
function apply(start:number,i:number){
 if(start<0||i<0||tab==='roles')return
 if(tool==='pick'){
  const src=anchor(d,start)
  if(src<0&&!copy&&d.cells[start]>=10&&d.cells[start]<60){
   mutate(m=>{focus=convert(m,start);if(i!==start)focus=place(m,i,m.items[start],start)})
   return
  }
  if(src>=0&&i!==start)mutate(m=>{focus=place(m,i,m.items[src],src)})
  else if(copy&&focus>=0){mutate(m=>{focus=place(m,i,m.items[focus],focus,true)});copy=false}
  else{focus=src;message='';refresh()}
  return
 }
 mutate(m=>{
  if(tool==='paint'){
   focus=place(m,i,part)
   tool='pick';return
  }
  if(tool==='kit'){
   const [,floor,pieces]=b.kits[kit]
   if(i%m.size.w+5>m.size.w||i+2*m.size.w+4>=m.size.size)throw Error('Necesitás 5 × 3 casillas.')
   for(let y=0;y<3;y++)for(let x=0;x<5;x++){
    const j=i+y*m.size.w+x;check(m,j);m.cells[j]=m.cells[j]-m.cells[j]%10+floor
   }
   for(const [x,y,k,c,t] of pieces)place(m,i+x+y*m.size.w,P.code(k,c,t))
   return
  }
  for(const n of stroke(m,start,i,['zone','clear','floor'].includes(tool))){
   if(n===m.size.start)continue
   if(tool==='zone'||tool==='clear'){
    if(m.cells[n]&&m.cells[n]<60)m.areas[n]=tool==='zone'?m.zone:0
   }else if(tool==='wall'){
    if(key(m.items[n])!==12)place(m,n,P.code(12,color))
   }else if(tool==='erase')erase(m,n)
   else if(tool==='floor'){
    if(!brush){
     if(!m.cells[n])continue
     if(m.cells[n]>=60)throw Error('Retirá primero la puerta.')
     erase(m,n);m.cells[n]=m.tiles[n]=m.areas[n]=0
    }else{
     if(!b.auth.rights.structure||!b.auth.rights.build)check(m,n)
     m.cells[n]=m.cells[n]-m.cells[n]%10+brush;m.tiles[n]=0
    }
   }else if(tool==='door'){
    if(gate.target<0&&!gate.track&&!P.fits(gate.w,gate.h))throw Error('Revisá las dimensiones del salón.')
    if(!m.cells[i]||m.cells[i]>=10||anchor(m,i)>=0)throw Error('Elegí un piso libre.')
    m.cells[i]+=60;m.areas[i]=0;m.puertas[i]=[gate.w,gate.h];m.doorNames[i]=gate.name
    if(gate.target>=0){
     if(m.deleteRoom?.id===gate.target||!b.destinations.some(r=>r.id===gate.target))throw Error('Seleccioná un salón disponible.')
     m.doorTargets[i]=gate.target
    }else if(gate.track)m.trackDoors.push(i)
    break
   }
  }
 })
}
function selectColor(c:number){
 color=c
 if(tool==='paint'&&part<0)part=P.code(key(part),c)
 if(focus>=0&&d.items[focus]<0)mutate(m=>{
  if(m.details[focus]?.locked)throw Error('Desbloqueá el objeto primero.')
  check(m,focus)
  if(wall(m.items[focus])&&!b.auth.rights.finishes)throw Error('No podés cambiar este acabado.')
  const obj=P.part(m.items[focus])!;m.items[focus]=P.code(obj.key,c,obj.top,obj.accent)
 })
 refresh()
}
function bind(){
 const canvas=document.getElementById('stage')!
 let start=-1
 const down=(e:PointerEvent)=>{if(e.button!==0)return;start=tile(e);canvas.setPointerCapture(e.pointerId)}
 const move=(e:PointerEvent|DragEvent)=>{
  e.preventDefault()
  const i=tile(e)
  let valid=i>=0&&i!==d.size.start
  if(tool==='paint'||(tool==='pick'&&start>=0&&anchor(d,start)>=0)){
   try{
    const src=tool==='paint'?-1:anchor(d,start)
    place(structuredClone(d),i,src<0?part:d.items[src],src)
   }catch{valid=false}
  }
  b.hover(i,valid)
 }
 const up=(e:PointerEvent)=>{if(start>=0)apply(start,tile(e));start=-1}
 const leave=()=>b.hover(-1,true)
 const cancel=()=>{start=-1;leave()}
 const drop=(e:DragEvent)=>{e.preventDefault();const i=tile(e);if(e.dataTransfer?.types.includes('application/x-nexo'))apply(i,i);cancel()}
 const keyboard=(e:KeyboardEvent)=>{
  if((e.target as HTMLElement)?.matches('input,select,textarea')||!b.editing)return
  if(e.key==='Escape'){if(tool==='pick'&&focus<0)b.show('');else choose('pick')}
  else if(e.ctrlKey&&e.key.toLowerCase()==='z')history(!e.shiftKey)
  else if(e.ctrlKey&&e.key.toLowerCase()==='y')history(false)
  else if(focus>=0&&e.key==='Delete')remove()
  else if(focus>=0&&e.key.toLowerCase()==='r')flip()
  else if(focus>=0&&e.ctrlKey&&e.key.toLowerCase()==='d')duplicate()
  else return
  e.preventDefault()
 }
 const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,pointerleave:leave,dragover:move,dragleave:leave,drop}
 const handlers=Object.entries(events) as [string,EventListener][]
 handlers.forEach(([name,handler])=>canvas.addEventListener(name,handler))
 window.addEventListener('keydown',keyboard)
 return ()=>{handlers.forEach(([name,handler])=>canvas.removeEventListener(name,handler));window.removeEventListener('keydown',keyboard)}
}
function remove(){mutate(m=>erase(m,focus));focus=-1;refresh()}
function flip(){mutate(m=>{const f=m.details[focus]??={parts:[]};if(f.locked)throw Error('Objeto bloqueado.');f.flip=!f.flip})}
function duplicate(){copy=true;message='Tocá el destino de la copia.';refresh()}
function toolButton(label:string,t:Tool){return <button aria-pressed={tool===t} onClick={()=>choose(t)}>{label}</button>}
function Floors(){
 return <div className="floors">{['Vacío','Madera','Rosa','Menta','Cielo','Lila'].map((name,i)=>!i&&(!b.auth.rights.build||!b.auth.rights.structure)?null:<button key={i} aria-pressed={tool==='floor'&&brush===i} onClick={()=>{brush=i;choose('floor')}}><i style={{background:b.controls.grounds[i]?.[1]}}/>{name}</button>)}</div>
}
function Measure({door=false}){
 const [w,W]=useState(door?gate.w:d.size.w),[h,H]=useState(door?gate.h:d.size.h)
 return <div className="measure">
 <label>Ancho<input aria-label={door?'Ancho nuevo':'Ancho'} type="number" min={door?6:d.size.w} max="40" value={w||''} onChange={e=>{W(+e.target.value);if(door)gate.w=+e.target.value}}/></label>
 <label>Alto<input aria-label={door?'Alto nuevo':'Alto'} type="number" min={door?4:d.size.h} max="24" value={h||''} onChange={e=>{H(+e.target.value);if(door)gate.h=+e.target.value}}/></label>
 {door?toolButton('Nueva puerta','door'):<button onClick={()=>mutate(m=>resize(m,w,h))}>Ampliar</button>}</div>
}
function unlink(m:Draft,i:number){
 m.cells[i]%=10
 delete m.doorTargets[i];delete m.puertas[i];delete m.doorNames[i]
 m.trackDoors=m.trackDoors.filter(n=>n!==i);m.closedDoors=m.closedDoors.filter(n=>n!==i)
}
function Doors(){
 const {rights}=b.auth
 const [deleting,select]=useState('')
 const rooms=b.destinations.filter(r=>r.id!==d.floor)
 const target=rooms.find(r=>String(r.id)===deleting&&r.id>1)
 const options=rooms.filter(r=>r.id!==d.deleteRoom?.id)
 const links=d.cells.flatMap((v,i)=>v>=60?[i]:[])
 const label=(r:{id:number;name:string})=>r.name+' · #'+r.id
 return <details className="inner"><summary>Puertas y conexiones</summary>
 {rights.doors&&<>
 <label>Destino de la puerta<select value={gate.target} aria-label="Destino de la puerta"
 onChange={e=>{gate.target=+e.target.value;gate.track=false;choose('pick')}}>
 <option value={-1}>Crear un salón nuevo</option>
 <optgroup label="Conectar a un salón existente">{options.map(r=><option key={r.id} value={r.id}>{label(r)}</option>)}</optgroup>
 </select></label>
 {gate.target<0?<><input placeholder="Nombre del nuevo salón" defaultValue={gate.name} onChange={e=>gate.name=e.target.value}/>
 <Measure door/><button aria-pressed={tool==='door'&&gate.track} onClick={()=>{gate.track=!gate.track;choose('door')}}>{gate.track?'✓ Pista · volver a salón':'Destino especial · Circuito GP'}</button>
 </>:toolButton('Nueva puerta','door')}
 <small>Elegí Nueva puerta y tocá un piso libre.</small>
 {!!links.length&&<><h4>Puertas de este salón</h4>
 {links.map(i=>{
  const off=d.closedDoors.includes(i)
  const name=rooms.find(r=>r.id===d.doorTargets[i])?.name||d.doorNames[i]||(d.trackDoors.includes(i)?'Circuito':'Salón nuevo')
  return <div className="accessDoor" key={i}><strong>{name}</strong> · {i%d.size.w+1}, {Math.floor(i/d.size.w)+1}
   <div className="inline">
   <button onClick={()=>mutate(m=>{m.closedDoors=off?m.closedDoors.filter(j=>j!==i):[...m.closedDoors,i]})}>{off?'Habilitar':'Deshabilitar'}</button>
   <button onClick={()=>mutate(m=>unlink(m,i))}>Eliminar puerta</button>
   </div></div>
 })}
 <small>Eliminar una puerta conserva el salón y su contenido.</small></>}
 </>}
 {rights.remove&&<div className="roomRemoval">
 {d.deleteRoom?<><p>Se eliminará «{d.deleteRoom.name}» al publicar.</p><small>Usá Deshacer para cancelar este cambio.</small></>:<>
 <label>Eliminar un salón<select aria-label="Salón a eliminar" value={deleting} onChange={e=>select(e.target.value)}>
 <option value="">Elegí un salón…</option>{rooms.filter(r=>r.id>1).map(r=><option key={r.id} value={r.id}>{label(r)}</option>)}</select></label>
 <button disabled={!target} onClick={()=>{if(target)mutate(m=>{
  m.deleteRoom=target
  for(const [i,id] of Object.entries(m.doorTargets))if(id===target.id)unlink(m,+i)
  if(gate.target===target.id)gate.target=-1
  choose('pick')
 })}}>Eliminar salón</button>
 <small>Se borrarán sus muebles y accesos al confirmar la publicación.</small>
 </>}
 </div>}
 </details>
}
function Build(){
 const rights=b.auth.rights
 const z=d.zone,s=d.spaces[z],fixed=z===7||(!d.floor&&z<8)
 const ids=[...new Set([1,2,3,4,5,6,...(d.floor?[7]:[]),...d.areas.filter(Boolean),...Object.keys(d.spaces).map(Number)])]
 function add(){
  let n=8;while(ids.includes(n))n++
  if(n>32)return warn('Se alcanzó el máximo de espacios.')
  mutate(m=>{m.zone=n;m.spaces[n]={name:'Espacio '+n,kind:'common',owner:null}})
  choose('zone')
 }
 return <>
 <details open className="block"><summary>Salón <small>{d.size.w} × {d.size.h}</small></summary>
 <input aria-label="Nombre del salón" value={d.name} disabled={!rights.structure} maxLength={24} onChange={e=>mutate(m=>m.name=e.target.value)}/>
 {!!d.floor&&rights.structure&&<>
 <Measure key={d.size.w+'x'+d.size.h}/>
 <div className="inline">Correr todo {['←','↑','↓','→'].map((a,i)=><button key={a} onClick={()=>mutate(m=>resize(m,m.size.w,m.size.h,[-1,0,0,1][i],[0,-1,1,0][i]))}>{a}</button>)}</div>
 </>}
 </details>
 {!!d.floor&&rights.structure&&<details className="block"><summary>Estructura y pisos</summary>
 <Floors/><div className="inline">{toolButton('Trazar pared','wall')}<button aria-pressed={tool==='paint'&&key(part)===13} onClick={()=>choose('paint',P.code(13,color))}>Mampara</button>{toolButton('Borrar','erase')}</div>
 <div className="swatches">{b.controls.palette.map((c,i)=><button key={c} aria-label={'Acabado '+(i+1)} aria-pressed={color===i} style={{background:c}} onClick={()=>selectColor(i)}/>)}</div>
 <div className="gallery">{[...b.library.values()].filter(i=>!i.archived&&i.tipo==='pared').map(i=><button key={i.codigo} onClick={()=>choose('paint',i.codigo)}><img loading="lazy" src={thumb(i.codigo)} alt=""/>{i.nombre}</button>)}</div>
 <small>Arrastrá entre dos casillas. Las paredes se unen automáticamente.</small>
 <button onClick={()=>{if(confirm('¿Vaciar muebles y acabados sin borrar puertas ni zonas?'))mutate(m=>{
  for(let i=0;i<m.size.size;i++)if(m.cells[i]&&m.cells[i]<60&&!m.details[anchor(m,i)]?.locked){m.cells[i]=1;m.tiles[i]=0;m.items[i]=0;delete m.details[i]}
 })}}>Vaciar mobiliario</button></details>}
 <details open className="block"><summary>Espacios y asignaciones</summary>
 <div className="inline"><select value={z} aria-label="Espacio" onChange={e=>zone(+e.target.value)}>
 {ids.map(i=><option key={i} value={i}>{d.spaces[i]?.name||(d.floor?i===7?'Resto del salón':P.labels[i]:P.baseNames[i])||'Espacio '+i}</option>)}</select>
 {rights.zones&&<button onClick={add}>+ Nuevo</button>}</div>
 <label>Nombre del espacio<input value={s?.name||''} placeholder="Ej. Diseño" maxLength={32} disabled={!rights.zones} onChange={e=>changeSpace({name:e.target.value})}/></label>
 <label>Uso<select aria-label="Uso" disabled={!rights.zones} value={s?.kind||'common'} onChange={e=>changeSpace({kind:e.target.value as Space['kind'],owner:e.target.value==='common'?null:s?.owner||null})}>
 <option value="common">Común</option><option value="office">Oficina personal</option>{!!d.floor&&z!==7&&<option value="desk">Escritorio</option>}</select></label>
 {s&&s.kind!=='common'&&rights.assign&&<label>Titular<select aria-label="Titular" value={s.owner||''} onChange={e=>changeSpace({owner:e.target.value||null})}><option value="">Sin asignar</option>{b.roster.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
 {rights.meet&&<label className="check"><input type="checkbox" checked={d.meetings.includes(z)} onChange={()=>mutate(m=>m.meetings=m.meetings.includes(z)?m.meetings.filter(i=>i!==z):[...m.meetings,z])}/>Modo reunión</label>}
 {rights.zones&&<div className="inline">{!fixed&&toolButton('Pintar área','zone')}{toolButton('Borrar área','clear')}
 {z>=8&&<button onClick={()=>mutate(m=>{m.areas=m.areas.map(i=>i===z?0:i);delete m.spaces[z];m.meetings=m.meetings.filter(i=>i!==z);m.zone=1;tool='pick'})}>Quitar</button>}</div>}
 {(rights.doors||rights.remove)&&<Doors/>}
 </details>
 </>
}
const groups:Record<string,number[]>={'Todo':[],'Muebles':[1,2,3,4,5,6,7,9,10,28,34],'Tecnología':[21,22,23,29,16,32,33],'Deco':[8,11,14,15,20,24,25,26,27,30],'Cocina':[17,18,19,31],'Pisos':[],'Conjuntos':[]}
const images=new Map<number,string>()
function thumb(code:number){
 if(code>0)return b.previewPiece(code)
 if(!images.has(code))images.set(code,b.previewPiece(code))
 return images.get(code)
}
function Decorate(){
 const [query,search]=useState(''),[group,category]=useState('Todo')
 const current=d.items[focus],det=d.details[focus],rights=b.auth.rights
 const options=[...P.pieces.slice(1).filter(p=>!!p&&![12,13].includes(p.key)).map(p=>({code:P.code(p.key,color),name:p.nombre})),
 ...[...b.library.values()].filter(i=>!i.archived&&i.tipo!=='pared').map(i=>({code:i.codigo,name:i.nombre}))]
 const list=options.filter(o=>o.name.toLowerCase().includes(query.toLowerCase())&&(group==='Todo'||groups[group]?.includes(key(o.code))))
 if(!d.floor)return <div className="tip">La planta baja conserva su dibujo original. Bajá al Taller por la escalera para decorar o crear un salón.</div>
 return <>
 <div className="inline">{toolButton('Seleccionar','pick')}{toolButton('Borrar','erase')}
 <button onClick={()=>{if(confirm('¿Vaciar la zona seleccionada?'))mutate(m=>{
  for(let i=0;i<m.size.size;i++)if((m.areas[i]||7)===m.zone&&m.cells[i]&&m.cells[i]<60&&i!==m.size.start&&editable(m,i)){
   const a=anchor(m,i)
   if(m.details[a]?.locked||wall(m.items[a]))continue
   if(a>=0||m.cells[i]>=10&&m.cells[i]<50)erase(m,i)
   if(rights.finishes){m.tiles[i]=0;m.cells[i]=m.cells[i]-m.cells[i]%10+1}
  }
 })}}>Vaciar zona</button></div>
 <select aria-label="Zona para decorar" value={d.zone} onChange={e=>zone(+e.target.value)}>{[...new Set([d.zone,7,...d.areas.filter(Boolean)])].map(i=><option key={i} value={i}>{d.spaces[i]?.name||(i===7?'Resto del salón':P.labels[i])||'Espacio '+i}</option>)}</select>
 <div className="swatches">{b.controls.palette.map((c,i)=><button key={c} title={'Color '+(i+1)} aria-pressed={color===i} style={{background:c}} onClick={()=>selectColor(i)}/>)}</div>
 {current?<div className="selection"><div className="selname"><img src={thumb(current)}/>{P.part(current,b.library)?.nombre}</div>
 <div className="inline">{current<0&&<button onClick={flip}>Girar</button>}<button onClick={duplicate}>Duplicar</button><button onClick={remove}>Quitar</button>
 {rights.lock&&<button onClick={()=>mutate(m=>{const f=m.details[focus]??={parts:[]};f.locked=!f.locked})}>{det?.locked?'Desbloquear':'Bloquear'}</button>}</div>
 {det?.parts.map((v,i)=><button key={v.slot} disabled={det.locked} onClick={()=>mutate(m=>m.details[focus].parts.splice(i,1))}>{P.part(v.code)?.nombre} ×</button>)}</div>:null}
 <input placeholder="Buscar objetos…" value={query} onChange={e=>{search(e.target.value);category('Todo')}}/>
 <div className="filters">{Object.keys(groups).map(g=><button key={g} aria-pressed={g===group} onClick={()=>{category(g);search('')}}>{g}</button>)}</div>
 {group==='Pisos'?<Floors/>:group==='Conjuntos'?<div className="gallery">{b.kits.map(([name],i)=><button key={i} aria-pressed={tool==='kit'&&kit===i} onClick={()=>{kit=i;choose('kit')}}>{name}</button>)}</div>:
 <div className="gallery">{list.map(({code,name})=><button draggable key={code} onDragStart={e=>{e.dataTransfer.setData('application/x-nexo',String(code));choose('paint',code)}} aria-pressed={part===code&&tool==='paint'} onClick={()=>choose('paint',code)}>
 <img draggable={false} loading="lazy" src={thumb(code)} alt=""/><span>{name}</span></button>)}</div>}
 {!list.length&&query&&<small>No encontramos ese objeto.</small>}
 </>
}
function Roles(){
 const pol=b.auth.policy!,labels=b.auth.labels!
 const [member,select]=useState(''),[role,chooseRole]=useState('Miembro')
 const [rules,setRules]=useState<Record<string,boolean>>({...pol.roles.Miembro})
 function setMember(id:string){
  select(id);chooseRole(pol.members[id]?.role||'Miembro');setRules(id?{...pol.members[id]?.rules}:{...pol.roles.Miembro})
 }
 return <div className="permissions">
 <label>Editar permisos de<select aria-label="Editar permisos de" value={member} onChange={e=>setMember(e.target.value)}>
 <option value="">Un rol completo</option>{b.roster.filter(a=>a.id!==b.user.id).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 <label>Rol<select aria-label="Rol" value={role} onChange={e=>{chooseRole(e.target.value);if(!member)setRules({...pol.roles[e.target.value]})}}>{Object.keys(pol.roles).map(r=><option key={r}>{r}</option>)}</select></label>
 <small>Los administradores conservan sus permisos. El rol Constructor necesita acceso a Construcción.</small>
 {Object.entries(labels).map(([k,l])=><label className="rule" key={k}>{l}
 {member?<select value={rules[k]===undefined?'':String(rules[k])} onChange={e=>{
  const next={...rules};if(!e.target.value)delete next[k];else next[k]=e.target.value==='true';setRules(next)
 }}><option value="">Heredar · {pol.roles[role][k]?'Sí':'No'}</option><option value="true">Permitir</option><option value="false">Denegar</option></select>:
 <input type="checkbox" role="switch" checked={!!rules[k]} onChange={e=>setRules({...rules,[k]:e.target.checked})}/>}</label>)}
 <button className="primary" onClick={()=>b.action({type:'rights',member,role,rules,rev:pol.rev})}>Guardar permisos</button>
 <details className="block"><summary>Historial de permisos</summary>
 {(pol.audit||[]).map((a,i)=><details key={i}><summary>{a.actor} → {a.target} · {new Date(a.at).toLocaleString('es-AR')}</summary>
 <p>Rol {a.role}</p>{Object.entries(a.rules).map(([k,v])=><p key={k}>{labels[k]} · {v?'Sí':'No'}</p>)}</details>)}
 {!pol.audit?.length&&<small>Sin cambios anteriores.</small>}</details>
 </div>
}
const hints:Record<Tool,string>={pick:'Arrastrá un mueble para moverlo.',paint:'Soltá la pieza en el mapa o tocá su destino.',zone:'Arrastrá un rectángulo para marcar el espacio.',clear:'Arrastrá sobre el área que quieras borrar.',erase:'Tocá el objeto que querés eliminar.',floor:'Pintá un piso arrastrando sobre el mapa.',door:'Tocá una casilla para crear la puerta.',wall:'Arrastrá una línea sobre el piso.',kit:'Elegí el origen del conjunto de 5 × 3.'}
export function Editor(){
 useSyncExternalStore(subscribe,()=>version)
 useEffect(bind,[])
 const {rights}=b.auth
 const allowed=tab==='build'?rights.build:tab==='roles'?b.admin:rights.own||rights.common||rights.other
 const valid=validate(d)
 function change(next:Tab){tab=next;choose('pick')}
 return <div className="studio">
 <div className="modes">{rights.build&&<button aria-pressed={tab==='build'} onClick={()=>change('build')}>Construcción</button>}
 <button aria-pressed={tab==='decorate'} onClick={()=>change('decorate')}>Decoración</button>
 {b.admin&&<button title="Permisos" aria-label="Permisos" aria-pressed={tab==='roles'} onClick={()=>change('roles')}>⚙</button>}</div>
 <div className="inspector" key={tab}>
 {!allowed?<p>Ya no tenés acceso a esta herramienta.</p>:tab==='roles'?<Roles key={b.auth.policy?.rev}/>:tab==='build'?<Build/>:<Decorate/>}
 </div>
 <div className="changes">
 {tab!=='roles'&&<div className="inline"><button disabled={!past.length} onClick={()=>history()}>↶ Deshacer</button><button disabled={!future.length} onClick={()=>history(false)}>↷ Rehacer</button><small>{past.length} cambios</small></div>}
 <div role="status" className={!valid||message?'issue':''}>{message||(!valid?'Revisá las zonas y los caminos a la salida.':tab==='roles'?'Los cambios de acceso se aplican al guardar.':hints[tool])}</div>
 {tab!=='roles'&&<button className="primary" id="publish" disabled={!valid||!allowed||pending||conflict||!dirty()} onClick={save}>{pending?'Guardando…':tab==='build'?'Publicar plano':'Guardar cambios'}</button>}
 {conflict&&<button onClick={()=>{if(confirm('¿Descartar tu borrador y volver al plano vigente?'))begin(b.snapshot(),tab)}}>Recargar plano</button>}
 </div></div>
}
