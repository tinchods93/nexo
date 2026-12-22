import Plan from './public/plan.js'
import {isDeepStrictEqual as same} from 'node:util'

export const labels={
 build:'Abrir Construcción',structure:'Pisos, paredes y tamaño',doors:'Gestionar accesos y generadores',remove:'Eliminar salones',
 rename:'Renombrar espacios y salones',zones:'Editar espacios',assign:'Asignar titulares',meet:'Configurar reuniones',
 own:'Decorar mi espacio',common:'Decorar espacios comunes',other:'Decorar espacios ajenos',
 upload:'Subir imágenes y GIF',finishes:'Cambiar revestimientos',lock:'Bloquear muebles'
}
const roles=['Miembro','Constructor','Invitado']
const bools=(fn)=>Object.fromEntries(Object.keys(labels).map(k=>[k,fn(k)]))
export const initial=()=>({rev:0,members:{},roles:{
 Miembro:bools(k=>['own','common','finishes','upload'].includes(k)),
 Constructor:bools(k=>!['remove','other','assign'].includes(k)),
 Invitado:bools(()=>false)
}})
export function effective(policy,id,admin){
 if(admin)return bools(()=>true)
 const m=policy.members[id]
 return {...policy.roles[m?.role||'Miembro'],...m?.rules}
}
export function updateRights(policy,m,known){
 if(m.rev!==policy.rev||!roles.includes(m.role))throw Error('Actualizá los permisos antes de guardar.')
 const next=structuredClone(policy)
 const rules=Object.fromEntries(Object.keys(labels).filter(k=>typeof m.rules?.[k]==='boolean').map(k=>[k,m.rules[k]]))
 if(m.member){
  if(!known.has(m.member))throw Error('Cuenta desconocida.')
  next.members[m.member]={role:m.role,rules}
 }else next.roles[m.role]={...next.roles[m.role],...rules}
 next.rev++
 return next
}
export function metadata(raw,edit,catalog){
 const out={}
 if(!raw)return out
 for(const [key,value] of Object.entries(raw)){
  const i=Number(key),code=edit.items?.[i],item=Plan.part(code,catalog)
  if(!Number.isInteger(i)||i<0||String(i)!==key||!item||!code)throw Error('Hay accesorios sin soporte.')
  const parts=value?.parts||[]
  if(!Array.isArray(parts)||parts.length>32||parts.length&&![1,2,3,4,5,45,46].includes(item.key))throw Error('Revisá la superficie de la mesa.')
  const slots=new Set(),valid=[]
  for(const child of parts){
   const {slot,code:piece,x,y}=child
   if(!Number.isInteger(slot)||slot<0||slot>=32||slots.has(slot)||!Number.isSafeInteger(piece)||!Plan.support(piece))throw Error('Revisá los accesorios de la mesa.')
   slots.add(slot)
   if(x==null&&y==null&&slot<item.ancho*2)valid.push({slot,code:piece})
   else if(Plan.fitsTop(code,valid,piece,x,y))valid.push({slot,code:piece,x,y})
   else throw Error('Un accesorio se superpone o no entra en la mesa.')
  }
  if(valid.length||value?.locked||value?.flip)out[i]={parts:valid,locked:!!value.locked,flip:!!value.flip}
 }
 return out
}
function area(r,i){
 return r.spaces?.[r.areas[i]||7]
}
function check(ok,msg='No tenés permiso para editar esa parte del plano.'){
 if(!ok)throw Error(msg)
}
export function authorize(r,e,shape,id,rights,catalog,removed){
 const can=k=>rights.build&&rights[k]
 const {from,to,dx,dy}=shape
 const shifted=dx||dy||from.w!==to.w||from.h!==to.h
 if(shifted)check(can('structure'))
 if(r.name!==e.name)check(rights.rename)
 if(removed.size)check(can('remove'))
 if(!same([...e.meetings].sort(),[...r.meetings].sort()))check(can('meet'))
 const before=key=>shifted?Plan.reshape(r[key]||[],from,to,dx,dy,key==='cells'?1:0):r[key]
 const cells=before('cells'),areas=before('areas'),items=before('items'),tiles=before('tiles')
 if(!same(e.areas,areas))check(can('zones'))
 for(const key of new Set([...Object.keys(r.spaces||{}),...Object.keys(e.spaces)])){
  const a=r.spaces?.[key],b=e.spaces[key]
  // Un espacio pintado puede usar el nombre predeterminado sin tener aún metadatos.
  const implicit=areas.includes(+key)||(Plan.modular(r.id,to)?+key===7:+key<=6)
  if(a&&b){
   if(a.name!==b.name)check(rights.rename)
   if(a.kind!==b.kind)check(can('zones'))
  }else if(!a&&b&&implicit){
   if(b.name)check(rights.rename)
   if(b.kind!=='common')check(can('zones'))
  }else check(can('zones'))
  if((a?.owner||null)!==(b?.owner||null))check(can('assign'))
 }
 const prior={}
 for(let i=0;i<from.size;i++){
  const j=Plan.remap(i,from,to,dx,dy)
  if(j<0)check(r.cells[i]<=1&&!r.areas[i]&&!r.items?.[i]&&!r.tiles?.[i],'El desplazamiento recorta contenido.')
  else if(r.details?.[i])prior[j]=r.details[i]
 }
 const original={...r,areas}
 function decorate(i){
  for(const s of [area(original,i),area(e,i)])check(!s?.owner?rights.common:s.owner===id?rights.own:rights.other,'Este espacio está reservado. Revisá también el borde del objeto.')
 }
 for(let i=0;i<to.size;i++){
  const a=cells[i],b=e.cells[i],old=items?.[i]||0,now=e.items?.[i]||0
  if(a!==b){
   if(b>=60&&a<60)check(can('doors'))
   if(a>=60&&b<60)check(can('doors')||removed.size&&can('remove'))
   if(!a||!b)check(can('structure'))
   if(a%10!==b%10&&a&&b){check(rights.finishes);decorate(i)}
   if(Math.floor(a/10)!==Math.floor(b/10)&&[a,b].some(n=>n>=10&&n<60)){
    if([a,b].some(n=>n>=50&&n<60))check(can('structure'))
    else decorate(i)
   }
  }
  if((tiles?.[i]||0)!==(e.tiles?.[i]||0)){check(rights.finishes);decorate(i)}
  const was=prior[i],detail=e.details[i]
  if(old===now&&same(was,detail))continue
  if(was?.locked||detail?.locked)check(rights.lock,'El mueble está bloqueado.')
  for(const code of [old,now]){
   if(!code)continue
   const piece=Plan.part(code,catalog)
   check(piece,'Falta una pieza del catálogo.')
   const structural=[12,13].includes(piece.key)||piece.tipo==='pared'
   if(structural&&old!==now){
    const prev=Plan.part(old,catalog),next=Plan.part(now,catalog)
    if(prev?.key&&prev.key===next?.key)check(rights.finishes)
    else check(can('structure'))
   }
   for(const j of Plan.span(i,piece,to)||[])decorate(j)
  }
 }
}
