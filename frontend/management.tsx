import React,{useMemo,useState} from 'react'
import {createPortal} from 'react-dom'
import {bridge as b,type Draft,type Space} from './bridge'
import {Icon,Popup,Rooms} from './navigation'
import {Face,normalize,Search,Switch} from './roles'

function geometry({size,areas,floor}:Draft){
 const {W,H}=b.plan.pixels(size)
 const groups=new Map<number,{x:number;y:number;path:string}>()
 const zones=areas.map((_,i)=>{
  const [x,y]=b.plan.center(i,size)
  return b.plan.locationId(areas,{x,y,floor},size)
 })
 for(const z of new Set(zones)){
  const cells=zones.flatMap((id,i)=>id===z?[i]:[])
  let path='',sum=0
  for(const i of cells){
   const [x,y]=b.plan.center(i,size)
   sum+=x
   if(zones[i-size.w]!==z)path+='M'+(x-16)+' '+(y-16)+'h32'
   if(zones[i+size.w]!==z)path+='M'+(x-16)+' '+(y+16)+'h32'
   if(!(i%size.w)||zones[i-1]!==z)path+='M'+(x-16)+' '+(y-16)+'v32'
   if((i+1)%size.w===0||zones[i+1]!==z)path+='M'+(x+16)+' '+(y-16)+'v32'
  }
  // Anclar la etiqueta dentro del área aunque tenga forma de L.
  const bottom=b.plan.center(cells.at(-1)!,size)[1],middle=sum/cells.length
  const score=([x,y]:number[])=>Math.abs(x-middle)+Math.abs(y-bottom)*2
  const [x,y]=cells.map(i=>b.plan.center(i,size)).sort((a,c)=>score(a)-score(c))[0]
  groups.set(z,{x:x/W*100,y:y/H*100,path})
 }
 return {groups,W,H}
}

function Owner({space,change}:{space:Space;change:(diff:Partial<Space>)=>void}){
 const [query,search]=useState('')
 const name=b.roster.find(a=>a.id===space.owner)?.name||space.ownerName||'Asignado'
 const set=(id:string|null)=>{change({owner:id,ownerName:undefined});search('')}
 return <div className="nxOwner">Titular
  <Popup title="Titular" id="owners" trigger={<>{space.owner?<><Face id={space.owner}/>{name}</>:'Sin asignar'}<Icon name="down"/></>}>
   <Search label="Buscar titular" query={query} onChange={search}/>
   <button onClick={()=>set(null)}>Sin asignar</button>
   {b.roster.filter(a=>normalize(a.name).includes(normalize(query))).map(a=>
    <button key={a.id} onClick={()=>set(a.id)}><Face id={a.id}/>{a.name}{a.id===space.owner&&<Icon name="ok"/>}</button>)}
  </Popup>
 </div>
}

interface Props{
 d:Draft;active:number;ids:number[];select:(id:number)=>void;name:(id:number)=>string;owner:(id:number)=>string
 change:(diff:Partial<Space>)=>void;meeting:()=>void;edit:()=>void;refocus:()=>void
}
export function Management({d,active,ids,select,name,owner,change,meeting,edit,refocus}:Props){
 const {groups,W,H}=useMemo(()=>geometry(d),[d.size,d.areas,d.floor])
 const [free,filter]=useState(false),[query,search]=useState<string|null>(null)
 const [editing,rename]=useState(0),[cursor,highlight]=useState(0)
 const available=(z:number)=>!!d.spaces[z]&&d.spaces[z].kind!=='common'&&!d.spaces[z].owner
 React.useEffect(()=>{if(active&&!available(active))filter(false)},[active,d.spaces])
 const caption=(z:number)=>owner(z)||(available(z)?'Sin asignar':'Común')
 const list=ids.filter(z=>(!free||available(z))&&normalize(name(z)+' '+caption(z)).includes(normalize(query||'')))
 function pick(z:number){
  if(!available(z))filter(false)
  search(null);rename(0);select(z);refocus()
  document.getElementById('spaceSearch')?.blur()
 }
 const s=d.spaces[active],rights=b.auth.rights,common=!s||s.kind==='common',isMeeting=d.meetings.includes(active)
 const fixed=active===7||(!b.plan.modular(d.floor,d.size)&&active<8)
 return <>
 {createPortal(<div className="nxFind">
  <Popup id="managedRooms" title="Accesos del salón" className="nxLevel" trigger={<><Icon name="layers"/><span>{d.name}</span><Icon name="down"/></>}><Rooms/></Popup>
  <div className="nxField"><Icon name="search"/>
   <input id="spaceSearch" role="combobox" aria-label="Espacio del salón" placeholder="Buscar espacio o titular" autoComplete="off"
    value={query??''} aria-expanded={query!==null} aria-controls="spaceList" aria-activedescendant={query!==null&&list[cursor]?'zone'+list[cursor]:undefined}
    onFocus={()=>{search('');highlight(0)}} onBlur={()=>search(null)} onChange={e=>{search(e.target.value);highlight(0)}}
    onKeyDown={e=>{
     if(e.key==='Escape')e.currentTarget.blur()
     if(e.key==='Enter'&&list[cursor])pick(list[cursor])
     if(['ArrowDown','ArrowUp'].includes(e.key)&&list.length){
      e.preventDefault()
      const n=(cursor+(e.key==='ArrowDown'?1:-1)+list.length)%list.length
      highlight(n);document.getElementById('zone'+list[n])?.scrollIntoView({block:'nearest'})
     }
    }}/>
  </div>
  <button aria-pressed={free} onClick={()=>{filter(!free);if(!free){select(0);refocus()}}}><Icon name="filter"/>Libres</button>
  {query!==null&&<div id="spaceList" role="listbox" onMouseDown={e=>e.preventDefault()}>
   {list.map((z,i)=><button key={z} role="option" id={'zone'+z} aria-selected={cursor===i} onClick={()=>pick(z)}>{name(z)}<small>{caption(z)}</small></button>)}
   {!list.length&&<small>Sin coincidencias</small>}
  </div>}
 </div>,document.getElementById('map')!)}
 {createPortal(<div className="nxLabels">
  <svg viewBox={'0 0 '+W+' '+H}>
   {ids.filter(z=>free?available(z):z===active).map(z=><path key={z} d={groups.get(z)?.path} vectorEffect="non-scaling-stroke"/>)}
  </svg>
  {ids.filter(z=>z!==7&&groups.has(z)&&(!free||available(z))).map(z=>{
   const pos=groups.get(z)!,id=d.spaces[z]?.owner
   return <button key={z} className={available(z)?'vacant':''} aria-pressed={active===z} title={name(z)+' · '+caption(z)}
    style={{left:pos.x+'%',top:pos.y+'%'}} onClick={()=>pick(z)}>
    {id?<Face id={id}/>:available(z)?'＋':<Icon name="people"/>}<span>{id||available(z)?caption(z):name(z)}</span>
   </button>
  })}
 </div>,document.getElementById('world')!)}
 {!active?<div className="nxEmpty"><Icon name="map"/>{free?'Espacios libres · '+ids.filter(available).length:'Elegí un espacio en el plano o buscalo por nombre o titular.'}</div>:
 <div className="nxDetails" key={active}>
  <div className="nxRow">
   <div className="nxBadge"><Icon name={common?'people':'desk'}/></div>
   <div className="nxGrow">{editing===active?<input autoFocus aria-label="Nombre del espacio" maxLength={32} value={s?.name??''} placeholder={name(active)}
    onChange={e=>change({name:e.target.value})} onBlur={()=>rename(0)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>:<h2>{name(active)}</h2>}
    <small>{d.name}</small></div>
   {rights.rename&&editing!==active&&<button aria-label="Renombrar espacio" onClick={()=>rename(active)}><Icon name="edit"/></button>}
  </div>
  <section>
   <label>Uso del espacio<select aria-label="Uso" disabled={!rights.zones} value={s?.kind||'common'} onChange={e=>change({kind:e.target.value as Space['kind'],owner:e.target.value==='common'?null:s?.owner||null})}>
    <option value="common">Común</option><option value="office">Oficina personal</option>
    {b.plan.modular(d.floor,d.size)&&active!==7&&<option value="desk">Escritorio</option>}
   </select></label>
   {!common&&rights.assign&&<Owner space={s} change={change}/>}
  </section>
  {rights.meet&&<section>
   <label className="nxRow"><Icon name="meeting"/>Modo reunión<Switch label="Modo reunión" on={isMeeting} change={meeting}/></label>
   <small>{isMeeting?'La voz, el chat y la pantalla se comparten solo dentro de este espacio.':'La voz y el chat funcionan por proximidad.'}</small>
  </section>}
  <section>
   <button onClick={refocus}><Icon name="center"/>Centrar en el mapa</button>
   {rights.build&&rights.zones&&!fixed&&<button onClick={edit}><Icon name="hammer"/>Editar límites<Icon name="right"/></button>}
  </section>
 </div>}
 </>
}
