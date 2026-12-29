import React,{useEffect,useState,useSyncExternalStore} from 'react'
import {bridge as b,type Draft,type Space,type Portal,type Accessory,type Ghost,type Picture} from './bridge'
import {onTable,verifyArea,resize,anchor,editable,validate,key,wall,check,place,erase,stroke} from './design'
import {groupTiles,selectable,transfer,groupPreview} from './group'
import {wallStroke} from './walls'
import {AccessPanel} from './access'
import {club} from './club'
import {campus,equip} from './campus'
import {ViewControls} from './viewControls'
import {Action,Catalog,Floating,Menu,type Choice} from './decoration'
import {type Drag,scale,uploadFile,initialPosition,hitPicture,position,fits} from './pictureTools'
import {createPortal} from 'react-dom'
import {Tools,Icon} from './navigation'
import {Management} from './management'
import {Roles} from './roles'
import './editor.css'
import './workspace.css'
const P=b.plan
const namingOnly=()=>tab==='build'&&!b.auth.rights.build&&b.auth.rights.rename
const regular=()=>P.modular(d.floor,d.size)
type Tab='build'|'decorate'|'manage'|'roles'
type Tool='pick'|'paint'|'erase'|'zone'|'clear'|'door'|'floor'|'wall'|'kit'|'generator'
let d:Draft,tab:Tab,tool:Tool,part=0,color=0,focus=-1,copy=false,brush=1,kit=0
let past:Draft[]=[],future:Draft[]=[],pending=false,conflict=false,message='',version=0
let group:number[]=[]
let generator=-1,portal=-1,child=-1,spotlight=0
let uploading:AbortController|undefined,drag:Drag|undefined
function clearSelection(){group=[];rug=undefined;drag=undefined;b.pictureEdit=undefined}
function resetPictures(){uploading?.abort();uploading=undefined;clearSelection()}
function removePicture(){
 const id=b.pictureEdit?.id
 if(!id||pending)return
 clearSelection()
 mutate(m=>{m.pictures=m.pictures.filter(a=>a.id!==id)})
}
function updatePicture(a:Picture){
 if(!fits(d,a))return warn('Dejá la imagen dentro de los espacios que podés decorar.')
 mutate(m=>{m.pictures=m.pictures.map(pic=>pic.id===a.id?a:pic)})
}
async function upload(file:File|Picture,duplicate=false){
 if(uploading||pending)return
 if(d.pictures.length>=32)return warn('Máximo de 32 imágenes por salón.')
 const controller=uploading=new AbortController()
 message='';refresh()
 try{
  const meta=await uploadFile(file,controller.signal)
  if(controller.signal.aborted||tab!=='decorate')return
  const bounds=document.getElementById('map')!.getBoundingClientRect()
  const center=point({clientX:bounds.x+bounds.width/2,clientY:bounds.y+bounds.height/2})
  const offset=duplicate&&!(file instanceof File)?{...meta,x:file.x+12,y:file.y+12,w:file.w,h:file.h}:null
  const pic=offset&&fits(d,offset)?offset:initialPosition(d,meta,spotlight,center)
  choose('pick')
  b.pictureEdit={id:pic.id}
  mutate(m=>{m.pictures.push(pic)})
 }catch(e){
  if(!controller.signal.aborted)warn(e instanceof TypeError?'No se pudo subir la imagen. Revisá la conexión.':(e as Error).message)
 }finally{
  if(uploading===controller){uploading=undefined;refresh()}
 }
}
type Rug={start:number;w:number;h:number}
let rug:Rug|undefined
function selectRug(i:number){
 const code=d.tiles[i],cols=d.size.w
 if(!code||!b.auth.rights.finishes||!editable(d,i))return
 const matches=(j:number)=>j>=0&&j<d.size.size&&d.tiles[j]===code&&editable(d,j)&&d.areas[i]===d.areas[j]
 let start=i,w=1,h=1
 while(start%cols&&matches(start-1))start--
 while(start%cols+w<cols&&matches(start+w))w++
 const row=(n:number)=>Array.from({length:w},(_,x)=>n+x).every(matches)
 while(row(start-cols))start-=cols
 while(row(start+cols*h))h++
 rug={start,w,h}
}
function rugTiles({start,w,h}:Rug){
 return Array.from({length:w*h},(_,i)=>start+Math.floor(i/w)*d.size.w+i%w)
}
function editRug(w:number,h:number,code:number){
 if(!rug||!b.auth.rights.finishes||![w,h].every(n=>Number.isInteger(n)&&n>0))return
 const prev=rug,next={start:prev.start,w,h}
 if(next.start%d.size.w+w>d.size.w||Math.floor(next.start/d.size.w)+h>d.size.h)return warn('El revestimiento sale del plano.')
 mutate(m=>{
  for(const i of rugTiles(prev)){check(m,i);m.tiles[i]=0}
  if(code)for(const i of rugTiles(next)){
   if(m.tiles[i])throw Error('Hay otro revestimiento en esa casilla.')
   place(m,i,code)
  }
  rug=code?next:undefined
 })
}
const chosen=()=>generator>=0?d.generators[generator]?.tiles||[]:rug?rugTiles(rug):portal>=0?d.portals[portal]?.tiles||[]:focus>=0&&d.items[focus]?P.span(focus,P.part(d.items[focus],b.library)!,d.size)||[]:[]
const listeners=new Set<()=>void>()
function accessoryGhost(m:Draft,index:number,item:Accessory):Ghost{
 const [x,y]=P.center(index,m.size),pos=P.position(item),flip=m.details[index]?.flip
 const dx=flip?P.part(m.items[index])!.ancho*32-pos.x:pos.x
 return {code:item.code,x:x-16+dx,y:y+pos.y,detail:flip?{parts:[],flip}:undefined}
}
function refresh(){
 const item=child>=0&&d.details[focus]?.parts[child]
 if(item)b.select([],accessoryGhost(d,focus,item))
 else if(group.length)b.select(groupTiles(d,group),undefined,true)
 else b.select(chosen())
 version++;listeners.forEach(f=>f())
}
function subscribe(f:()=>void){listeners.add(f);return ()=>{listeners.delete(f)}}
export function saved(){return structuredClone(d)}
export function recovered(base:Draft){
 past=[base]
 warn(d.rev===base.rev?'Se recuperó tu borrador.':'La versión publicada cambió. Tu borrador sigue disponible.',d.rev!==base.rev)
}
export function dirty(){return !!past.length}
export function warn(text:string,block=false){message=text;pending=false;conflict||=block;refresh()}
function render(){
 if(spotlight!==d.zone)spotlight=0
 document.body.classList.toggle('managing',tab==='manage'||tab==='roles')
 document.body.classList.toggle('constructing',tab==='build')
 document.body.classList.toggle('roleView',tab==='roles')
 document.body.classList.toggle('decorating',tab==='decorate')
 b.toDraft(tab==='build'?d:{...d,zone:-1},spotlight)
 refresh()
}
function initialZone(){
 const z=currentSpace()
 if(tab==='manage')return z===7?namedZones()[0]:z
 return tab==='decorate'||namingOnly()?z:0
}
function currentSpace(){
 const {floor,x,y}=b.user
 return P.locationId(d.areas,{floor,x:Math.round(x),y:Math.round(y)},d.size)
}
export function begin(model:Draft,mode:string){
 resetPictures();model.pictures??=[];model.generators??=[];generator=-1
 d=model;tab=mode==='own'?'decorate':mode as Tab;tool='pick'
 spotlight=mode==='own'?d.zone:initialZone()
 if(spotlight)d.zone=spotlight
 focus=-1;part=color=0;copy=conflict=pending=false;past=[];future=[];message=''
 portal=child=-1
 if(mode==='own')message='Tu espacio está resaltado. Elegí una pieza para empezar.'
 render()
}
export function end(){document.body.classList.remove('decorating','constructing','managing','roleView');resetPictures();past=[];future=[];pending=false;message='';b.hover(-1,true);b.select([])}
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
 clearSelection();copy=false;b.hover(-1,true);dst.push(d);d=src.pop()!;focus=generator=portal=child=-1;tool='pick';message='';render()
}
function choose(t:Tool,code=0){clearSelection();tool=t;part=code;copy=false;focus=generator=portal=child=-1;b.hover(-1,true);message='';refresh()}
function zone(z:number){
 spotlight=z
 if(z)d.zone=z
 choose('pick');render()
}
function ownerName(i:number){
 const s=d.spaces[i]
 if(!s?.owner)return ''
 return b.roster.find(a=>a.id===s.owner)?.name||s.ownerName||'Asignado'
}
function spaceName(i:number){
 return d.spaces[i]?.name||(regular()?i===7?'Resto del salón':P.labels[i]:P.baseNames[i])||'Espacio '+i
}
function spaceLabel(i:number){return [spaceName(i),ownerName(i)].filter(Boolean).join(' · ')}
function namedZones(){
 return regular()?[...new Set([...d.areas.filter(Boolean),7])]:[1,2,3,4,5,6,...new Set(d.areas.filter(i=>i>=8))]
}
function changeSpace(diff:Partial<Space>){
 mutate(m=>{const prev=m.spaces[m.zone]||{name:'',kind:'common',owner:null};m.spaces[m.zone]={...prev,...diff}})
}
function save(){
 const deletion=d.deleteRoom
 if(deletion&&!confirm('¿Eliminar definitivamente “'+deletion.name+'” (#'+deletion.id+') y sus puertas de acceso? Se borrará su contenido. Los demás salones se conservarán.'))return
 d.operation=crypto.randomUUID?.()||undefined
 const {size,zone,lastOperation,portals,...plan}=d
 const back=portals.find(a=>a.target===-1)
 const returnAccess=back?{tile:size.start,enabled:back.enabled,roles:back.roles}:size.start<0?null:undefined
 pending=b.action({...plan,portals:portals.filter(a=>a.target!==-1),returnAccess,type:'plan',format:2,ancho:size.w,alto:size.h,deleteRoom:deletion?{...deletion,confirmed:true}:undefined})
 if(!pending)warn('Sin conexión. Tu borrador sigue abierto.')
 else{refresh();const before=d;setTimeout(()=>{if(b.editing&&before===d&&pending)warn('Sin confirmación. Revisá la conexión antes de reintentar.')},10000)}
}
function point(e:{clientX:number;clientY:number}){
 const rect=document.getElementById('world')!.getBoundingClientRect(),dim=P.pixels(d.size)
 return {x:Math.round((e.clientX-rect.x)*dim.W/rect.width),y:Math.round((e.clientY-rect.y)*dim.H/rect.height)}
}
function tile(e:{clientX:number;clientY:number}){
 const {x,y}=point(e);return P.index(x,y,d.size)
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
function surfaceTool(){
 return tool==='floor'||tool==='paint'&&P.part(part,b.library)?.tipo==='piso'
}
function paintSurface(m:Draft,start:number,end:number){
 for(const n of stroke(m,start,end,true)){
  if(tool==='paint'){place(m,n,part);continue}
  if(n===m.size.start)continue
  if(!brush){
   if(!m.cells[n])continue
   if(m.portals.some(a=>a.tiles.includes(n)))throw Error('Retirá el acceso antes de quitar el piso.')
   if(m.cells[n]>=60)throw Error('Retirá primero la puerta.')
   erase(m,n);m.cells[n]=m.tiles[n]=m.areas[n]=0
  }else{
   if(!b.auth.rights.structure||!b.auth.rights.build)check(m,n)
   m.cells[n]=m.cells[n]-m.cells[n]%10+brush;m.tiles[n]=0
  }
 }
}
function setReturn(m:Draft,i:number){
 if(m.cells[i]!==1||m.areas[i]||anchor(m,i)>=0)throw Error('Elegí piso de madera libre, fuera de las zonas.')
 m.size.start=i
}
function changePortal(patch:Partial<Portal>){
 mutate(m=>{
  const a=m.portals[portal]
  if(patch.target===-1)setReturn(m,a.tiles[0])
  else if(a.target===-1&&patch.target!==undefined)m.size.start=-1
  Object.assign(a,patch)
 })
}
function generatorTiles(start:number,i:number,source:number){
 const w=d.size.w,dx=i%w-start%w,dy=Math.floor(i/w)-Math.floor(start/w)
 const tiles=tool==='generator'?stroke(d,start,i,true):d.generators[source].tiles.map(j=>P.remap(j,d.size,d.size,dx,dy))
 const {blocked,seats}=P.cover(d.items,b.library,d.size)
 const used=new Set([...d.portals.flatMap(a=>a.tiles),...d.generators.flatMap((a,n)=>n===source?[]:a.tiles)])
 for(const j of tiles){
  if(j<0||j===d.size.start||!d.cells[j]||d.cells[j]>=10||blocked.has(j)||seats.has(j)||used.has(j)||!regular()&&!b.openFloor(...P.center(j,d.size)))
   throw Error('Elegí piso transitable, sin asientos, accesos ni otros generadores.')
 }
 return tiles
}
function generatorAt(i:number){
 return tab==='build'&&b.auth.rights.doors&&tool==='pick'?d.generators.findIndex(a=>a.tiles.includes(i)):-1
}
function togglePiece(i:number){
 const src=anchor(d,i)
 if(src<0)return
 const ids=new Set(group.length?group:focus>=0?[focus]:[])
 if(!ids.delete(src))ids.add(src)
 try{for(const n of ids)selectable(d,n)}catch(e){warn((e as Error).message);return}
 choose('pick')
 group=[...ids]
 refresh()
}
function apply(start:number,i:number,point:{x:number;y:number},shift=false){
 if(start<0||i<0||tab==='roles'||tab==='manage')return
 if(group.length){
  if(copy||start!==i&&group.includes(anchor(d,start))){
   mutate(m=>{group=transfer(m,group,copy?group[0]:start,i,copy);copy=false})
   return
  }
  group=[]
 }
 const spawn=generatorAt(start)
 if(tool==='generator'||spawn>=0){
  focus=portal=child=-1
  const index=tool==='generator'?generator:spawn
  if(spawn>=0&&start===i){generator=spawn;message='';refresh();return}
  mutate(m=>{
   const tiles=generatorTiles(start,i,index)
   if(index<0){generator=m.generators.length;m.generators.push(P.carGenerator(tiles))}
   else{generator=index;m.generators[index].tiles=tiles}
   tool='pick'
  })
  return
 }
 generator=-1
 if(b.track){refresh();return}
 if(tool==='wall'){
  const line=wallStroke(d,start,i,part,shift)
  if(!line.apply)return warn(line.error)
  mutate(line.apply)
  return
 }
 if(tool==='pick'){
  const area=tab==='build'&&b.auth.rights.doors?d.portals.findIndex(a=>a.tiles.includes(start)):-1
  if(area>=0){
   focus=child=-1;portal=area
   if(i!==start)mutate(m=>{
    const dx=i%m.size.w-start%m.size.w,dy=Math.floor(i/m.size.w)-Math.floor(start/m.size.w)
    const tiles=m.portals[area].tiles.map(n=>P.remap(n,m.size,m.size,dx,dy))
    verifyArea(m,tiles,area)
    if(m.portals[area].target===-1)setReturn(m,i)
    m.portals[area].tiles=tiles
   })
   refresh();return
  }
  rug=undefined
  const src=anchor(d,start)
  if(child>=0&&anchor(d,i)===focus&&src===focus){
   const {x,y}=onTable(d,focus,point);relocate(x,y);return
  }
  portal=child=-1
  if(src<0&&!copy&&d.cells[start]>=10&&d.cells[start]<60){
   mutate(m=>{focus=convert(m,start);if(i!==start)focus=place(m,i,m.items[start],start)})
   return
  }
  if(src>=0&&i!==start)mutate(m=>{focus=place(m,i,m.items[src],src,false,point)})
  else if(copy&&focus>=0){mutate(m=>{focus=place(m,i,m.items[focus],focus,true)});copy=false}
  else{focus=src;if(src<0&&tab==='decorate')selectRug(start);message='';refresh()}
  return
 }
 mutate(m=>{
  if(surfaceTool())return paintSurface(m,start,i)
  if(tool==='paint'){
   place(m,i,part,-1,false,point)
   focus=child=-1;tool='pick';return
  }
  if(tool==='kit'){
   const [,floor,pieces]=b.kits[kit]
   if(i%m.size.w+5>m.size.w||i+2*m.size.w+4>=m.size.size)throw Error('Necesitás 5 × 3 casillas.')
   for(let y=0;y<3;y++)for(let x=0;x<5;x++){
    const j=i+y*m.size.w+x;check(m,j);m.cells[j]=m.cells[j]-m.cells[j]%10+floor
   }
   for(const [x,y,k,c,t] of pieces){
    const dest=place(m,i+x+y*m.size.w,P.code(k,c,t))
    if(k===2)equip(m,dest,color)
   }
   return
  }
  if(tool==='door'){
   const tiles=stroke(m,start,i,true)
   verifyArea(m,tiles)
   portal=m.portals.length
   m.portals.push({tiles,target:null,arrival:null,mode:'both',roles:['Admin','Miembro','Constructor','Invitado'],enabled:true,w:18,h:8,name:''})
   tool='pick';return
  }
  for(const n of stroke(m,start,i,['zone','clear'].includes(tool))){
   if(n===m.size.start)continue
   if(tool==='zone'||tool==='clear'){
    if(m.cells[n]&&m.cells[n]<60)m.areas[n]=tool==='zone'?m.zone:0
   }else if(tool==='erase')erase(m,n)
  }
 })
}
function Inspector(){
 const code=d.items[focus],det=d.details[focus],piece=P.part(code,b.library)!
 const item=child>=0?det?.parts[child]:undefined
 const can=editable(d,focus)&&(!wall(code)||b.auth.rights.build&&b.auth.rights.structure)
 const locked=!!det?.locked
 return <div className="objectPanel">
 <button onClick={()=>choose('pick')}>← Volver al catálogo</button>
 <div className="selection"><div className="selname"><img src={thumb(item?.code??code)} alt=""/><strong>{item?P.part(item.code)?.nombre:piece.nombre}</strong></div>
 <small>Casilla {focus%d.size.w+1}, {1+Math.floor(focus/d.size.w)} · {piece.ancho} × {piece.alto}</small></div>
 {code<0&&<div className="swatches">{b.controls.palette.map((c,i)=><button key={i} title={'Color '+(i+1)} disabled={locked||!editable(d,focus)} aria-pressed={P.part(item?.code??code)?.color===i} style={{background:c}} onClick={()=>selectColor(i)}/>)}</div>}
 {can&&!locked&&<div className="inline">
 {item?<button onClick={()=>{child=-1;refresh()}}>Seleccionar mesa</button>:<>
 {code<0&&<button onClick={flip}>Girar</button>}<button onClick={duplicate}>Duplicar</button></>}
 <button onClick={remove}>{item?'Quitar accesorio':'Eliminar objeto'}</button></div>}
 {b.auth.rights.lock&&<button onClick={()=>mutate(m=>{const f=m.details[focus]??={parts:[]};f.locked=!f.locked})}>{locked?'Desbloquear':'Bloquear'}</button>}
 {locked&&<p>Objeto bloqueado</p>}
 {!!det?.parts.length&&<><h4>Sobre la mesa</h4><div className="inline">{det.parts.map((v,i)=><button key={v.slot} aria-pressed={i===child} onClick={()=>{child=i;message='Tocá la superficie para reubicar o arrastrá el accesorio.';refresh()}}>{P.part(v.code)?.nombre} · {i+1}</button>)}</div></>}
 {item&&can&&!locked&&<div className="inline">{['←','↑','↓','→'].map((arrow,i)=><button key={i} aria-label={'Mover accesorio '+arrow} onClick={()=>{
  const {x,y}=P.position(item);relocate(x+[-1,0,0,1][i],y+[0,-1,1,0][i],true)
 }}>{arrow}</button>)}</div>}
 <small>Arrastrá para mover. Supr elimina la selección y Esc vuelve al panel anterior.</small>
 </div>
}
function relocate(x:number,y:number,exact=false){
 mutate(m=>{
  check(m,focus)
  const det=m.details[focus]
  if(det.locked)throw Error('Objeto bloqueado.')
  const next=P.accessory(m.items[focus],det.parts.filter((_,i)=>i!==child),det.parts[child].code,x,y)
  if(exact&&(next.x!==x||next.y!==y))throw Error('No hay espacio en esa dirección.')
  det.parts[child]=next
 })
}
function selectColor(c:number){
 color=c
 if((tool==='paint'||tool==='wall')&&part<0)part=P.code(key(part),c)
 if(focus>=0&&d.items[focus]<0)mutate(m=>{
  if(m.details[focus]?.locked)throw Error('Desbloqueá el objeto primero.')
  check(m,focus)
  if(wall(m.items[focus])&&!b.auth.rights.finishes)throw Error('No podés cambiar este acabado.')
  if(child>=0){const a=m.details[focus].parts[child];a.code=P.code(key(a.code),c);return}
  const obj=P.part(m.items[focus])!;m.items[focus]=P.code(obj.key,c,obj.top,obj.accent)
 })
 refresh()
}
function bind(){
 const canvas=document.getElementById('stage')!
 const world=document.getElementById('world')!
 const selection=document.createElement('div')
 selection.className='surfaceSelection';selection.hidden=true
 const label=document.createElement('span')
 selection.append(label);world.append(selection)
 let start=-1,lastTile=-1,hoverTile=-1,shiftHeld=false
 let lastWall='',lastGroup=''
 let toggling=false
 function previewWall(i:number,shift:boolean){
  const from=start<0?i:start
  const id=[from,i,part,shift,version].join()
  if(id===lastWall)return
  lastWall=id
  const {tiles,anchors,error}=wallStroke(d,from,i,part,shift)
  const [first,...repeat]=anchors
  const [x,y]=P.center(first??i,d.size)
  b.hover(i,!error,tiles.length?tiles:[i],first===undefined?undefined:{code:part,x,y,repeat})
 }
 function modifier(e:KeyboardEvent){
  if(e.key==='Control'||e.key==='Meta')document.body.classList.toggle('multiPick',e.ctrlKey||e.metaKey)
  if(e.key!=='Shift'||tool!=='wall')return
  if(start<0&&hoverTile>=0)previewWall(hoverTile,e.shiftKey)
 }
 function previewArea(i:number){
  if(i===lastTile)return
  lastTile=i
  const [x,y]=P.center(start,d.size),[endX,endY]=P.center(i,d.size)
  const width=Math.abs(endX-x)+32,height=Math.abs(endY-y)+32,{W,H}=P.pixels(d.size)
  Object.assign(selection.style,{left:(Math.min(x,endX)-16)*100/W+'%',top:(Math.min(y,endY)-16)*100/H+'%',
   width:width*100/W+'%',height:height*100/H+'%'})
  let valid=true
  // Sólo Vacío puede retirar mobiliario y zonas además del revestimiento.
  const preview=tool==='floor'&&!brush?structuredClone(d):{...d,cells:d.cells.slice(),tiles:d.tiles.slice()}
  try{paintSurface(preview,start,i)}catch{valid=false}
  selection.classList.toggle('invalid',!valid)
  label.textContent=(valid?'':'×  ')+width/32+' × '+height/32
  selection.hidden=false
  const box=selection.getBoundingClientRect(),map=world.parentElement!.getBoundingClientRect()
  const right=endX>=x,bottom=endY>=y
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max))
  label.style.left=clamp(right?box.width:0,map.left+35-box.left,map.right-35-box.left)+'px'
  label.style.top=clamp(bottom?box.height:0,map.top+15-box.top,map.bottom-15-box.top)+'px'
  b.hover(-1,true)
 }
 const down=(e:PointerEvent)=>{
  if(!e.isPrimary)return
  if(!pending&&(e.ctrlKey||e.metaKey)&&(e.button===0||e.ctrlKey&&e.button===2)&&tool==='pick'&&(tab==='decorate'||tab==='build')){
   e.preventDefault();(document.activeElement as HTMLElement)?.blur();start=-1;toggling=true
   const i=tile(e)
   if(i>=0)togglePiece(i)
   return
  }
  toggling=false
  if(e.button!==0)return
  ;(document.activeElement as HTMLElement)?.blur()
  if(tab==='manage'){
   const id=P.locationId(d.areas,{...point(e),floor:d.floor},d.size)
   if(namedZones().includes(id))zone(id)
   return
  }
  if(tab==='decorate'&&!copy&&(tool==='pick'||tool==='erase')){
   const from=point(e),hit=hitPicture(d,from)
   if(hit){
    if(!fits(d,hit.a))return warn('No podés decorar este espacio.')
    clearSelection();focus=portal=child=start=-1;b.hover(-1,true);message=''
    b.pictureEdit={id:hit.a.id}
    if(tool==='erase'){removePicture();return}
    drag={...hit,from}
    canvas.setPointerCapture(e.pointerId);refresh();return
   }
   if(b.pictureEdit){clearSelection();refresh()}
  }
  start=tile(e);canvas.setPointerCapture(e.pointerId)
  if(start>=0&&tool==='wall'){
   shiftHeld=e.shiftKey;hoverTile=start;previewWall(start,shiftHeld)
  }
  if(start>=0&&surfaceTool())previewArea(start)
 }
 const move=(e:PointerEvent|DragEvent)=>{
  e.preventDefault()
  if(tab==='manage'||'isPrimary' in e&&!e.isPrimary)return
  if(drag){
   const preview=position(drag,point(e))
   b.pictureEdit={id:preview.id,preview,valid:fits(d,preview)}
   return
  }
  if(tab==='decorate'&&!copy&&tool==='pick'&&start<0&&hitPicture(d,point(e))){b.hover(-1,true);return}
  const i=tile(e)
  if(i<0){leave();return}
  hoverTile=i
  if(group.length&&(copy||start>=0&&group.includes(anchor(d,start)))){
   const id=[version,start,i,copy].join()
   if(id!==lastGroup)groupPreview(d,group,copy?group[0]:start,i,copy)
   lastGroup=id
   return
  }
  if(tool==='wall'){previewWall(i,start>=0?shiftHeld:e.shiftKey);return}
  if(start>=0&&surfaceTool()){previewArea(i);return}
  const spawn=generatorAt(start)
  if(tool==='generator'||spawn>=0){
   const from=start<0?i:start
   try{b.hover(i,true,generatorTiles(from,i,tool==='generator'?generator:spawn))}
   catch{b.hover(i,false,tool==='generator'?stroke(d,from,i,true):[i])}
   return
  }
  if(tool==='door'&&start>=0){
   const tiles=stroke(d,start,i,true)
   try{verifyArea(d,tiles);b.hover(i,true,tiles)}catch{b.hover(i,false,tiles)}
   return
  }
  const src=tool==='pick'?copy?focus:start>=0?anchor(d,start):-1:-1
  const code=tool==='paint'?part:src>=0?d.items[src]:0
  if(child>=0&&focus>=0&&anchor(d,i)===focus){
   const det=d.details[focus],code=det.parts[child].code
   const at=onTable(d,focus,point(e))
   try{
    const a=P.accessory(d.items[focus],det.parts.filter((_,i)=>i!==child),code,at.x,at.y)
    b.hover(i,!det.locked&&editable(d,focus),[i],accessoryGhost(d,focus,a))
   }catch{b.hover(i,false,[i])}
   return
  }
  if(code&&child<0){
   const obj=P.part(code,b.library)!
   const [x,y]=P.center(i,d.size)
   let ghost:Ghost={x,y,code,detail:src>=0?d.details[src]:undefined},valid=true
   let tiles=P.span(i,obj,d.size)||[i]
   try{
    const m=structuredClone(d)
    const dest=place(m,i,code,src,copy,point(e))
    if(dest!==i||src<0&&m.details[dest]?.parts.length>(d.details[dest]?.parts.length||0)){
     const a=m.details[dest].parts.at(-1)!
     ghost=accessoryGhost(m,dest,a)
     tiles=[i]
    }
   }catch{valid=false}
   b.hover(i,valid,tiles,ghost)
  }else b.hover(i,i!==d.size.start,tool==='pick'?[]:[i])
 }
 const leave=()=>{lastGroup=lastWall='';hoverTile=lastTile=-1;selection.hidden=true;b.hover(-1,true)}
 const cancel=()=>{
  if(drag){b.pictureEdit={id:drag.a.id};drag=undefined}
  start=-1;leave()
 }
 const up=(e:PointerEvent)=>{
  if(toggling){toggling=false;return}
  if(!e.isPrimary||e.button!==0)return
  if(drag){
   const pic=position(drag,point(e))
   cancel();updatePicture(pic);return
  }
  if(start>=0)apply(start,tile(e),point(e),shiftHeld)
  else if(tab==='decorate'&&tool==='pick')choose('pick')
  cancel()
 }
 const drop=(e:DragEvent)=>{e.preventDefault();const i=tile(e);if(e.dataTransfer?.types.includes('application/x-nexo'))apply(i,i,point(e));cancel()}
 const keyboard=(e:KeyboardEvent)=>{
  if(document.querySelector('.nxPop:popover-open'))return
  if((e.target as HTMLElement)?.matches('input,select,textarea')||!b.editing)return
  if(e.key==='Escape'){cancel();choose('pick')}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')history(!e.shiftKey)
  else if(e.ctrlKey&&e.key.toLowerCase()==='y')history(false)
  else if(group.length&&(e.key==='Delete'||e.key==='Backspace')){if(!e.repeat)remove()}
  else if(group.length&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){if(!e.repeat)duplicate()}
  else if(rug&&e.key==='Delete'){if(!e.repeat)editRug(rug.w,rug.h,0)}
  else if(b.pictureEdit&&b.auth.rights.upload&&e.ctrlKey&&e.key.toLowerCase()==='d'){
   const pic=d.pictures.find(a=>a.id===b.pictureEdit?.id)
   if(pic&&!e.repeat)upload(pic,true)
  }
  else if(b.pictureEdit&&e.key==='Delete'){if(!e.repeat)removePicture()}
  else if((focus>=0||portal>=0||generator>=0)&&e.key==='Delete'){if(!e.repeat)remove()}
  else if(focus>=0&&e.key.toLowerCase()==='r')flip()
  else if(focus>=0&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d')duplicate()
  else return
  e.preventDefault()
 }
 const contextmenu=(e:MouseEvent)=>{if(e.ctrlKey||e.metaKey)e.preventDefault()}
 const events={contextmenu,pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,pointerleave:leave,dragover:move,dragleave:leave,drop}
 const handlers=Object.entries(events) as [string,EventListener][]
 handlers.forEach(([name,handler])=>canvas.addEventListener(name,handler))
 window.addEventListener('keydown',modifier)
 window.addEventListener('keyup',modifier)
 window.addEventListener('keydown',keyboard)
 const blur=()=>{document.body.classList.remove('multiPick');cancel()}
 window.addEventListener('blur',blur)
 return ()=>{selection.remove();window.removeEventListener('keydown',modifier);window.removeEventListener('keyup',modifier);window.removeEventListener('blur',blur);document.body.classList.remove('multiPick');handlers.forEach(([name,handler])=>canvas.removeEventListener(name,handler));window.removeEventListener('keydown',keyboard)}
}
function remove(){
 if(group.length){
  mutate(m=>{
   for(const i of group)erase(m,i)
   group=[];copy=false;b.hover(-1,true)
  })
  return
 }
 if(generator>=0){
  if(!b.auth.rights.doors)return warn('Sin permiso para editar generadores.')
  mutate(m=>{m.generators.splice(generator,1);generator=-1;tool='pick';b.hover(-1,true)})
  return
 }
 mutate(m=>{
  if(portal>=0){
   if(!b.auth.rights.doors)throw Error('Sin permiso para editar accesos.')
   if(m.portals[portal].target===-1)m.size.start=-1
   m.portals.splice(portal,1)
  }
  else if(child>=0){check(m,focus);if(m.details[focus].locked)throw Error('Objeto bloqueado.');m.details[focus].parts.splice(child,1)}
  else erase(m,focus)
  if(child<0)focus=-1
  portal=child=-1;copy=false
  b.hover(-1,true)
 })
}
function flip(){mutate(m=>{check(m,focus);if(wall(m.items[focus])||m.items[focus]>0)throw Error('Esa pieza no se puede girar.');const f=m.details[focus]??={parts:[]};if(f.locked)throw Error('Objeto bloqueado.');f.flip=!f.flip})}
function duplicate(){copy=true;child=-1;message='Tocá el destino de la copia.';refresh()}
function toolButton(label:string,t:Tool){return <button aria-pressed={tool===t} onClick={()=>choose(t)}>{label}</button>}
function Floors(){
 return <div className="floors">{['Vacío','Madera','Rosa','Menta','Cielo','Lila'].map((name,i)=>!i&&(!b.auth.rights.build||!b.auth.rights.structure)?null:<button key={i} aria-pressed={tool==='floor'&&brush===i} onClick={()=>{brush=i;choose('floor')}}><i style={{background:b.controls.grounds[i]?.[1]}}/>{name}</button>)}</div>
}
function Measure(){
 const [w,W]=useState(d.size.w),[h,H]=useState(d.size.h)
 return <div className="measure">
 <label>Ancho<input aria-label="Ancho" type="number" min={d.size.w} max="40" value={w||''} onChange={e=>W(+e.target.value)}/></label>
 <label>Alto<input aria-label="Alto" type="number" min={d.size.h} max="24" value={h||''} onChange={e=>H(+e.target.value)}/></label>
 <button onClick={()=>mutate(m=>resize(m,w,h))}>Ampliar</button></div>
}
function Generators(){
 if(!b.auth.rights.doors)return null
 return <details className="block nxSection"><summary><Icon name="center"/><span>Generadores <small>Autos</small></span><Icon name="down"/></summary>
 {toolButton('Generador de autos','generator')}
 <small>Arrastrá para pintar el área. En la oficina se activa con E y la decoración queda a tu gusto.</small>
 </details>
}
function GeneratorPanel(){
 const a=d.generators[generator]
 const change=(patch:Partial<typeof a>)=>mutate(m=>Object.assign(m.generators[generator],patch))
 function options(field:'roles'|'designs',keys:string[]){
  return keys.map(k=><label className="check" key={k}>
   <input type="checkbox" checked={a[field].includes(k)} disabled={a[field].length===1&&a[field][0]===k}
    onChange={e=>change({[field]:e.target.checked?[...a[field],k]:a[field].filter(v=>v!==k)})}/>
   {field==='designs'?P.carDesigns[k]:k==='Admin'?'Administrador':k}
  </label>)
 }
 return <div className="objectPanel">
  <button onClick={()=>choose('pick')}>← Volver a construcción</button>
  <div className="selection"><strong>Generador de autos</strong> · {a.tiles.length} {a.tiles.length===1?'casilla':'casillas'}</div>
  <label>Nombre<input aria-label="Nombre del generador" value={a.name} maxLength={32} onChange={e=>change({name:e.target.value})}/></label>
  <label className="check"><input type="checkbox" checked={a.enabled} onChange={e=>change({enabled:e.target.checked})}/>Habilitado</label>
  <button aria-pressed={tool==='generator'} onClick={()=>{tool=tool==='generator'?'pick':'generator';refresh()}}>{tool==='generator'?'Cancelar trazado':'Modificar área'}</button>
  <small>{tool==='generator'?'Pintá el nuevo rectángulo en el mapa.':'Arrastrá el área para moverla. Supr la elimina sin borrar la decoración.'}</small>
  <h4>Modelos disponibles</h4>{options('designs',Object.keys(P.carDesigns))}
  <h4>Roles autorizados</h4>{options('roles',P.generatorRoles)}
  <button onClick={remove}>Eliminar generador</button>
 </div>
}
function Doors(){
 const [deleting,select]=useState('')
 const rooms=b.destinations.filter(r=>r.id!==d.floor&&r.id>1)
 const target=rooms.find(r=>String(r.id)===deleting)
 return <details className="block nxSection"><summary><Icon name="link"/><span>Accesos <small>Traslados entre salones</small></span><Icon name="down"/></summary>
 {b.auth.rights.doors&&<>{toolButton('Pintar acceso','door')}
 <small>Arrastrá sobre el piso. Seleccioná el área pintada para definir el destino y los permisos.</small></>}
 {b.auth.rights.remove&&<div className="roomRemoval">
 {d.deleteRoom?<p>Se eliminará «{d.deleteRoom.name}» al publicar. Podés deshacerlo.</p>:<>
 <label>Eliminar un salón<select aria-label="Salón a eliminar" value={deleting} onChange={e=>select(e.target.value)}>
 <option value="">Elegí un salón…</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.name} · #{r.id}</option>)}</select></label>
 <button disabled={!target} onClick={()=>{if(target)mutate(m=>{
  m.deleteRoom=target;m.portals=m.portals.filter(a=>a.target!==target.id)
 })}}>Eliminar salón</button></>}
 </div>}
 </details>
}
function Assignment(){
 const z=d.zone,s=d.spaces[z],rights=b.auth.rights
 return <>
 <label>Uso<select aria-label="Uso" disabled={!rights.zones} value={s?.kind||'common'} onChange={e=>changeSpace({kind:e.target.value as Space['kind'],owner:e.target.value==='common'?null:s?.owner||null})}>
 <option value="common">Común</option><option value="office">Oficina personal</option>{regular()&&z!==7&&<option value="desk">Escritorio</option>}</select></label>
 {s&&s.kind!=='common'&&rights.assign&&<label>Titular<select aria-label="Titular" value={s.owner||''} onChange={e=>changeSpace({owner:e.target.value||null,ownerName:undefined})}>
 <option value="">Sin asignar</option>{b.roster.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
 </>
}
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
function SpacePicker({decorating=false}:{decorating?:boolean}){
 const [query,setQuery]=useState<string|null>(null),[cursor,setCursor]=useState(0)
 const open=query!==null
 const label=(i:number)=>!i?'Todo el salón':spaceName(i)+' · '+(ownerName(i)||((d.spaces[i]?.kind||'common')==='common'?'Común':'Sin asignar'))
 const ids=(decorating?[0,...namedZones()]:namedZones()).filter(i=>normalize(label(i)).includes(normalize(query||'')))
 const active=ids[cursor]??ids[0]
 function select(id:number){
  zone(id);setQuery(null)
  document.getElementById('spaceSearch')?.blur()
 }
 useEffect(()=>{
  if(open&&active!=null)document.getElementById('spaceOption'+active)?.scrollIntoView({block:'nearest'})
 },[open,active])
 return <div className="spacePicker">
 {decorating?<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z"/></svg>:<label htmlFor="spaceSearch">Espacio del salón</label>}
 <input aria-label={decorating?"Zona para decorar":undefined} id="spaceSearch" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open} aria-controls="spaceList"
 aria-activedescendant={open&&active!=null?'spaceOption'+active:undefined} placeholder="Buscar espacio o titular…"
 value={query??(decorating?(spotlight?spaceLabel(spotlight):label(0)):spotlight?label(spotlight):'')}
 onFocus={()=>{setQuery('');setCursor(0)}} onBlur={()=>setQuery(null)}
 onChange={e=>{setQuery(e.target.value);setCursor(0)}}
 onKeyDown={e=>{
  if(e.key==='Escape'){e.stopPropagation();e.currentTarget.blur()}
  if(e.key==='Enter'&&active!=null){e.preventDefault();select(active)}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();setCursor(Math.max(0,Math.min(ids.length-1,cursor+(e.key==='ArrowDown'?1:-1))))
  }
 }}/>
 {open&&<div role="listbox" id="spaceList" aria-label="Espacios del salón">
 {ids.map(i=><div key={i} id={'spaceOption'+i} role="option" aria-selected={spotlight===i} data-active={active===i}
 onMouseDown={e=>e.preventDefault()} onClick={()=>select(i)}>{label(i)}</div>)}
 {!ids.length&&<small>Sin coincidencias</small>}
 </div>}
 </div>
}
function Names(){
 return <div className="permissions">
  <label>Nombre del salón<input maxLength={24} value={d.name} onChange={e=>mutate(m=>m.name=e.target.value)}/></label>
  <SpacePicker/>
  <label>Nombre del espacio<input maxLength={32} value={d.spaces[d.zone]?.name??''} placeholder={spaceName(d.zone)} onChange={e=>changeSpace({name:e.target.value})}/></label>
 </div>
}
function WallModels({decorated=false}:{decorated?:boolean}){
 return <>{P.pieces.filter(p=>p&&(decorated?p.panel:wall(P.code(p.key)))).map(p=>{
  const code=P.code(p.key,color)
  return <button key={p.key} aria-pressed={tool==='wall'&&part===code} onClick={()=>choose('wall',code)}>
   <img src={thumb(code)} alt=""/>{p.nombre}
   {p.ancho>1&&<span aria-hidden="true">{p.ancho} casillas</span>}
  </button>
 })}</>
}
function Build(){
 if(b.track)return <Generators/>
 const rights=b.auth.rights
 const z=d.zone,s=d.spaces[z],fixed=z===7||(!regular()&&z<8)
 const ids=[...new Set([1,2,3,4,5,6,...(regular()?[7]:[]),...d.areas.filter(Boolean),...Object.keys(d.spaces).map(Number)])]
 function add(){
  let n=8;while(ids.includes(n))n++
  if(n>32)return warn('Se alcanzó el máximo de espacios.')
  mutate(m=>{m.zone=n;m.spaces[n]={name:'Espacio '+n,kind:'common',owner:null}})
  choose('zone')
 }
 return <>
 <div className="nxTitle"><h2>{d.name}</h2><small>{d.size.w} × {d.size.h}</small></div>
 <details className="block nxSection"><summary><Icon name="layers"/><span>Salón <small>Nombre y tamaño</small></span><Icon name="down"/></summary>
 <input aria-label="Nombre del salón" value={d.name} disabled={!rights.rename} maxLength={24} onChange={e=>mutate(m=>m.name=e.target.value)}/>
 {b.admin&&<button onClick={()=>{
  if(confirm('¿Preparar el campus de 11 puestos? Reemplaza el piso y las zonas del salón. Podés deshacer antes de publicar.')){choose('pick');mutate(club)}
 }}>Preparar campus de 11 puestos</button>}
 {!regular()&&b.admin&&<button onClick={()=>{
  if(confirm('¿Preparar la planta de 15 oficinas en lugar del dibujo fijo? Podés deshacer antes de publicar.')){choose('pick');mutate(campus)}
 }}>Preparar 15 oficinas</button>}
 {regular()&&rights.structure&&<>
 <Measure key={d.size.w+'x'+d.size.h}/>
 <div className="inline">Correr todo {['←','↑','↓','→'].map((a,i)=><button key={a} onClick={()=>mutate(m=>resize(m,m.size.w,m.size.h,[-1,0,0,1][i],[0,-1,1,0][i]))}>{a}</button>)}</div>
 </>}
 </details>
 {regular()&&rights.structure&&<details className="block nxSection"><summary><Icon name="grid"/><span>Estructura <small>Paredes y pisos</small></span><Icon name="down"/></summary>
 <Floors/>
 <div className="inline wallHeading"><strong>Paredes</strong>{toolButton('Borrar','erase')}</div>
 <div className="swatches">{b.controls.palette.map((c,i)=><button key={c} aria-label={'Acabado '+(i+1)} aria-pressed={color===i} style={{background:c}} onClick={()=>selectColor(i)}/>)}</div>
 <div className="gallery">
  <WallModels/>
  {[...b.library.values()].filter(i=>!i.archived&&i.tipo==='pared').map(i=><button key={'custom'+i.codigo} aria-pressed={tool==='wall'&&part===i.codigo} onClick={()=>choose('wall',i.codigo)}><img loading="lazy" src={thumb(i.codigo)} alt=""/>{i.nombre}</button>)}
 </div>
 <details>
  <summary><span>Paredes decoradas<small>Murales, ventanas, plantas y más</small></span><Icon name="down"/></summary>
  <div className="gallery"><WallModels decorated/></div>
 </details>
 {tool!=='wall'&&<small>Elegí un modelo y arrastrá para trazar. Shift + clic reemplaza toda la pared conectada.</small>}
 <button onClick={()=>{if(confirm('¿Vaciar muebles y acabados sin borrar puertas ni zonas?'))mutate(m=>{
  for(let i=0;i<m.size.size;i++)if(m.cells[i]&&m.cells[i]<60&&!m.details[anchor(m,i)]?.locked){m.cells[i]=1;m.tiles[i]=0;m.items[i]=0;delete m.details[i]}
 })}}>Vaciar mobiliario</button></details>}
 <details className="block nxSection" id="limits"><summary><Icon name="map"/><span>Espacios <small>Límites y usos</small></span><Icon name="down"/></summary>
 <div className="inline"><select value={z} aria-label="Espacio" onChange={e=>zone(+e.target.value)}>
 {ids.map(i=><option key={i} value={i}>{spaceLabel(i)}</option>)}</select>
 {rights.zones&&<button onClick={add}>+ Nuevo</button>}</div>
 <label>Nombre del espacio<input value={s?.name||''} placeholder="Ej. Diseño" maxLength={32} disabled={!rights.rename} onChange={e=>changeSpace({name:e.target.value})}/></label>
 <Assignment/>
 {rights.meet&&<label className="check"><input type="checkbox" checked={d.meetings.includes(z)} onChange={()=>mutate(m=>m.meetings=m.meetings.includes(z)?m.meetings.filter(i=>i!==z):[...m.meetings,z])}/>Modo reunión</label>}
 {rights.zones&&<div className="inline">{!fixed&&toolButton('Pintar área','zone')}{toolButton('Borrar área','clear')}
 {z>=8&&<button onClick={()=>mutate(m=>{m.areas=m.areas.map(i=>i===z?0:i);delete m.spaces[z];m.meetings=m.meetings.filter(i=>i!==z);m.zone=1;tool='pick'})}>Quitar</button>}</div>}
 </details>
 {(rights.doors||rights.remove)&&<Doors/>}
 <Generators/>
 </>
}
const images=new Map<number,string>()
function thumb(code:number){
 if(code>0)return b.previewPiece(code)
 if(!images.has(code))images.set(code,b.previewPiece(code))
 return images.get(code)
}
const collection={
 Muebles:[6,1,5,7,68,78,9,10,4,28,2,3,34,37,45,51,59,62,75],
 Tecnología:[91,21,22,23,29,16,32,33,35],
 Cocina:[17,18,19,31,46,54,69],
 Accesos:[38,39,40,41,42,43,44],
 Pisos:[27,72,58,70,79,80,92,95]
}
function options(){
 const all:Choice[]=[]
 function piece(k:number,name:string,category:string){
  const tint=[6,7,37].includes(k)?4:k===68?5:0
  const code=k>0?(tool==='paint'&&key(part)===k?part:P.code(k,tint)):-k
  all.push({id:'p'+k,name,category,image:thumb(code),selected:tool==='paint'&&code===part||focus>=0&&key(d.items[focus])===k&&k>0,pick:()=>{color=P.part(code,b.library)?.color||0;choose('paint',code)}})
 }
 for(const [group,keys] of Object.entries(collection)){
  if(group==='Pisos'){
   if(!b.auth.rights.finishes)continue
   ;['Madera','Rosa','Menta','Cielo','Lila'].forEach((name,i)=>{
    const [,base,light,dark]=b.controls.grounds[i+1]
    all.push({id:'f'+i,name,category:group,floor:'repeating-linear-gradient('+base+' 0 7px,'+light+' 7px 8px,'+dark+' 8px 10px)',selected:tool==='floor'&&brush===i+1,pick:()=>{brush=i+1;choose('floor')}})
   })
  }
  for(const k of keys)piece(k,P.pieces[k].nombre,group)
 }
 const grouped=new Set(Object.values(collection).flat())
 for(const p of P.pieces)if(p&&!grouped.has(p.key)&&!wall(P.code(p.key)))piece(p.key,p.nombre,'Deco')
 for(const it of b.library.values())if(!it.archived&&it.tipo!=='pared'&&(it.tipo!=='piso'||b.auth.rights.finishes))
  piece(-it.codigo,it.nombre,it.tipo==='piso'?'Pisos':'Deco')
 b.kits.forEach(([name],i)=>all.push({id:'k'+i,name,category:'Conjuntos',image:thumb(P.code([2,45,7,46][i]||1)),selected:tool==='kit'&&kit===i,pick:()=>{kit=i;choose('kit')}}))
 return all
}
function emptyZone(){
 if(!spotlight||!confirm('¿Vaciar los muebles y revestimientos de la zona seleccionada?'))return
 choose('pick')
 mutate(m=>{
  for(let i=0;i<m.size.size;i++)if((m.areas[i]||7)===m.zone&&m.cells[i]&&m.cells[i]<60&&i!==m.size.start&&editable(m,i)){
   const a=anchor(m,i)
   if(m.details[a]?.locked||wall(m.items[a]))continue
   if(a>=0||m.cells[i]>=10&&m.cells[i]<50)erase(m,i)
   if(b.auth.rights.finishes){m.tiles[i]=0;m.cells[i]=m.cells[i]-m.cells[i]%10+1}
  }
 })
}
function Swatches({value,select}:{value:number;select:(c:number)=>void}){
 return <div className="dcColors">{b.controls.palette.map((c,i)=><button key={c} title={'Color '+(i+1)} aria-label={'Color '+(i+1)} aria-pressed={value===i} style={{background:c}} onClick={()=>select(i)}/>)}</div>
}
function box(x:number,y:number,w:number,h:number){
 const {W,H}=P.pixels(d.size)
 return {x:x/W,y:y/H,w:w/W,h:h/H}
}
function GroupActions(){
 return <><strong>{group.length} {group.length===1?'objeto':'objetos'}</strong>
 <button onClick={duplicate}>Duplicar grupo</button>
 <button onClick={remove}>Eliminar grupo</button>
 <button onClick={()=>choose('pick')}>Deseleccionar</button></>
}
function Selection(){
 if(group.length)return null
 const pic=d.pictures.find(a=>a.id===b.pictureEdit?.id)
 if(pic){
  const side=Math.max(pic.w,pic.h)
  return <Floating box={box(pic.x,pic.y,pic.w,pic.h)} art>
   <Action label="Achicar imagen" icon="minus" disabled={side<=8} onClick={()=>updatePicture(scale(pic,side-8))}/>
   <output>{pic.w} × {pic.h}</output>
   <Action label="Agrandar imagen" icon="plus" disabled={side>=320} onClick={()=>updatePicture(scale(pic,side+8))}/>
   <i/>{b.auth.rights.upload&&<Action label="Duplicar imagen" icon="copy" disabled={!!uploading} onClick={()=>upload(pic,true)}/>}
   <Action label="Eliminar imagen" icon="trash" className="dcDanger" onClick={removePicture}/>
  </Floating>
 }
 if(rug){
  const {start,w,h}=rug,[x,y]=P.center(start,d.size),code=d.tiles[start]
  return <Floating box={box(x-16,y-16,w*32,h*32)}>
   {code<0&&<Swatches value={P.part(code)!.color} select={c=>editRug(w,h,P.code(key(code),c))}/>}
   <i/><label>Ancho<input type="number" min="1" max={d.size.w} value={w} onChange={e=>editRug(+e.target.value,h,code)}/></label>
   <label>Alto<input type="number" min="1" max={d.size.h} value={h} onChange={e=>editRug(w,+e.target.value,code)}/></label>
   <Action label="Eliminar revestimiento" icon="trash" className="dcDanger" onClick={()=>editRug(w,h,0)}/>
  </Floating>
 }
 const code=d.items[focus]
 if(!code||copy)return null
 const p=P.part(code,b.library)!,det=d.details[focus],a=det?.parts[child],locked=!!det?.locked
 const [x,y]=P.center(focus,d.size),selected=a?P.part(a.code)!:p
 const can=editable(d,focus)&&!locked
 const furniture=can&&!wall(code)
 const extra=det?.parts.length?16:0
 const area=box(x-16,y-16-extra,p.ancho*32,p.alto*32+extra)
 return <Floating box={area}>
  <span className="dcName">{selected.nombre}</span>
  {can&&code<0&&(!wall(code)||b.auth.rights.finishes)&&<Swatches value={selected.color} select={selectColor}/>}
  {locked&&<span>Bloqueado</span>}
  {!editable(d,focus)&&<span>Solo lectura</span>}
  {furniture&&<><i/>
   {a?<Action label="Seleccionar mesa" icon="table" onClick={()=>{child=-1;refresh()}}/>:<>
    {code<0&&<Action label="Girar" icon="rotate" onClick={flip}/>}
    <Action label="Duplicar" icon="copy" onClick={duplicate}/>
   </>}
   <Action label={a?'Quitar accesorio':'Eliminar objeto'} icon="trash" className="dcDanger" onClick={remove}/>
  </>}
  {d.tiles[focus]&&b.auth.rights.finishes&&editable(d,focus)?<Action label="Seleccionar revestimiento" icon="layers" onClick={()=>{selectRug(focus);focus=child=-1;refresh()}}/>:null}
  {b.auth.rights.lock&&<Action label={locked?'Desbloquear':'Bloquear'} icon={locked?'lock':'unlock'} onClick={()=>mutate(m=>{const f=m.details[focus]??={parts:[]};f.locked=!f.locked})}/>}
  {!!det?.parts.length&&<div className="dcParts">
   {det.parts.map((v,i)=><button key={v.slot} aria-pressed={i===child} onClick={()=>{child=i;refresh()}}>{P.part(v.code)?.nombre} · {i+1}</button>)}
   {a&&can&&<div>{['←','↑','↓','→'].map((arrow,i)=><button key={i} aria-label={'Mover accesorio '+arrow} onClick={()=>{
    const {x,y}=P.position(a);relocate(x+[-1,0,0,1][i],y+[0,-1,1,0][i],true)
   }}>{arrow}</button>)}</div>}
  </div>}
 </Floating>
}
function Decoration({allowed,valid,change,reload}:{allowed:boolean;valid:boolean;change:(t:Tab)=>void;reload:()=>void}){
 const {rights}=b.auth
 const status=!allowed?'Ya no tenés acceso a Decoración.':message||(!valid?'Revisá las zonas y los caminos a la salida.':tool==='erase'?'Borrador activo · Esc para salir':surfaceTool()?'Arrastrá para cubrir un área · Esc para salir':'')
 const paint=part<0&&tool==='paint'
 return <div className="dc">
  <div className="dcHead">
   <div className="dcLogo"><img alt="" src="/nexo.svg"/>Nexo</div><b>Decorar</b>
   {group.length?<div className="dcGroup" role="group" aria-label="Selección múltiple">
    <strong>{group.length} {group.length===1?'objeto':'objetos'}</strong>
    <Action label="Duplicar grupo" icon="copy" onClick={duplicate}/>
    <Action label="Eliminar grupo" icon="trash" className="dcDanger" onClick={remove}/>
    <Action label="Deseleccionar" icon="close" onClick={()=>choose('pick')}/>
   </div>:<SpacePicker decorating/>}
   <div className="dcHistory">
    <Action label="Deshacer" icon="undo" disabled={!past.length||pending} onClick={()=>history()}/>
    <Action label="Rehacer" icon="redo" disabled={!future.length||pending} onClick={()=>history(false)}/>
   </div>
   <small>{past.length} {past.length===1?'cambio':'cambios'}</small>
   <button className="primary" id="publish" disabled={!valid||!allowed||pending||!!uploading||conflict||!dirty()} onClick={save}>{pending?'Guardando…':'Guardar cambios'}</button>
   <Menu>
    {toolButton('Seleccionar','pick')}
    {regular()&&toolButton('Borrar','erase')}
    {regular()&&<button disabled={!spotlight} onClick={emptyZone}>Vaciar zona</button>}
    {(rights.build||rights.rename)&&<button onClick={()=>change('build')}>{rights.build?'Construcción':'Renombrar'}</button>}
    {b.admin&&<button onClick={()=>change('manage')}>Administrar</button>}
   </Menu>
   <Action label="Cerrar decoración" icon="close" onClick={()=>b.show('')}/>
  </div>
  {status&&<div className="dcNotice" role="status">{status}
   {conflict?<button onClick={reload}>Recargar plano</button>:<Action icon="close" label="Cerrar aviso" onClick={()=>choose('pick')}/>}
  </div>}
  {allowed&&<>
   <Selection/>
   <Catalog options={regular()?options():[]} fixed={!regular()} busy={!!uploading||pending} upload={upload} reuse={a=>upload(a)}
    clear={()=>choose('pick')} pictures={d.pictures}
    colors={paint?<div className="dcPaint"><Swatches value={color} select={selectColor}/><Action icon="close" label="Cancelar colocación" onClick={()=>choose('pick')}/></div>:undefined}/>
  </>}
 </div>
}
const hints:Record<Tool,string>={generator:'Arrastrá para pintar dónde aparecen los autos.',pick:'Arrastrá para mover · Ctrl o ⌘ + clic para agrupar.',paint:'Soltá la pieza en el mapa o tocá su destino.',zone:'Arrastrá un rectángulo para marcar el espacio.',clear:'Arrastrá sobre el área que quieras borrar.',erase:'Tocá el objeto que querés eliminar.',floor:'Pintá un piso arrastrando sobre el mapa.',door:'Arrastrá para pintar el acceso y elegí su destino.',wall:'Arrastrá para trazar · Shift + clic reemplaza la pared conectada · Esc para salir',kit:'Elegí el origen del conjunto de 5 × 3.'}
export function Editor(){
 useSyncExternalStore(subscribe,()=>version)
 const names=namingOnly()
 const [request,center]=useState(0)
 const refocus=()=>center(n=>n+1)
 useEffect(()=>names||tab==='roles'?undefined:bind(),[names,tab])
 const {rights}=b.auth
 const adminTab=tab==='roles'||tab==='manage'
 const allowed=tab==='build'?rights.build||rights.rename:adminTab?b.admin:rights.own||rights.common||rights.other
 const valid=validate(d)&&d.generators.every(a=>a.name.trim())
 function change(next:Tab,z?:number){
  if(next===tab)return
  const keep=next==='manage'&&spotlight&&namedZones().includes(spotlight)?spotlight:undefined
  resetPictures();tab=next;zone(z??keep??initialZone())
 }
 function limits(){
  change('build',d.zone)
  requestAnimationFrame(()=>{
   const el=document.querySelector<HTMLDetailsElement>('#limits')
   if(el){el.open=true;el.scrollIntoView({block:'nearest'})}
  })
 }
 const reload=()=>{if(confirm('¿Descartar tu borrador y volver al plano vigente?'))begin(b.snapshot(),tab)}
 const view=<ViewControls request={request} zone={spotlight} clear={()=>{if(spotlight)zone(0)}}/>
 if(tab==='decorate')return <>{view}<Decoration allowed={!!allowed} valid={!!valid} change={change} reload={reload}/></>
 const head=createPortal(<div className="nxHead">
  <div className="nxRow"><strong><img src="/nexo.svg" alt=""/>Nexo</strong><Tools current={adminTab?'manage':'build'} change={change}/></div>
  {adminTab&&b.admin&&<div className="nxTabs">
   <button aria-pressed={tab==='manage'} onClick={()=>change('manage')}><Icon name="map"/>Espacios</button>
   <button aria-pressed={tab==='roles'} onClick={()=>change('roles')}><Icon name="people"/>Roles y permisos</button>
  </div>}
  <button className="nxExit" aria-label="Volver a la oficina" onClick={()=>b.show('')}><Icon name="x"/><span>Volver a la oficina</span></button>
 </div>,document.getElementById('workspaceHeader')!)
 if(tab==='roles')return <>{head}{createPortal(<div className="nxBackdrop">
  {message&&<div className="nxWarning" role="alert">{message}</div>}
  {!allowed?'Ya no tenés acceso a esta herramienta.':b.auth.policy&&b.auth.labels?<Roles key={b.auth.policy.rev}/>:'Cargando permisos…'}
 </div>,document.querySelector('main')!)}</>
 const clean=!dirty()&&!future.length&&!message&&!conflict&&!pending&&valid
 return <div className="studio">
 {head}{view}
 <div className="inspector" key={tab+":"+focus+":"+portal}>
 {!allowed?<p>Ya no tenés acceso a esta herramienta.</p>:names?<Names/>:group.length?<div className="objectPanel"><GroupActions/><small>Arrastrá una pieza para mover todo. Ctrl o ⌘ + clic modifica la selección.</small></div>:generator>=0?<GeneratorPanel/>:portal>=0?<AccessPanel d={d} index={portal} close={()=>choose('pick')} remove={remove} change={changePortal}/>:focus>=0&&d.items[focus]?<Inspector/>:tab==='manage'?
 <Management d={d} active={spotlight} ids={namedZones()} select={zone} name={spaceName} owner={ownerName} change={changeSpace}
  refocus={refocus} edit={limits} meeting={()=>mutate(m=>m.meetings=m.meetings.includes(m.zone)?m.meetings.filter(i=>i!==m.zone):[...m.meetings,m.zone])}/>:
 <><Build/>{b.admin&&!b.track&&<div className="nxShortcut"><button onClick={()=>change('manage')}><Icon name="admin"/>Administrar espacios</button></div>}</>}
 </div>
 {clean&&!names&&tool==='pick'?(tab==='manage'&&<div className="nxSaved"><Icon name="ok"/>Sin cambios pendientes</div>):<div className="changes">
 <div className="inline"><button disabled={!past.length} onClick={()=>history()}>↶ Deshacer</button><button disabled={!future.length} onClick={()=>history(false)}>↷ Rehacer</button><small>{past.length} {past.length===1?'cambio':'cambios'}</small></div>
 <div role="status" className={!valid||message?'issue':''}>{message||(!valid?'Revisá las zonas y los caminos a la salida.':tab==='manage'?'Al publicar se guardan todos los cambios del plano.':names?'Podés cambiar el nombre del salón y de los espacios existentes.':surfaceTool()?'Arrastrá para cubrir un área. Esc para salir del pincel.':hints[tool])}</div>
 <button className="primary" id="publish" disabled={!valid||!allowed||pending||!!uploading||conflict||!dirty()} onClick={save}>{pending?'Guardando…':names?'Guardar nombres':tab==='build'?'Publicar plano':'Guardar cambios'}</button>
 {conflict&&<button onClick={reload}>Recargar plano</button>}
 </div>}</div>
}
