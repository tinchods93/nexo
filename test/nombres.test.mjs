import test from 'node:test'
import assert from 'node:assert/strict'
import {social,demoWorld} from '../social.mjs'
import {initial,effective,updateRights} from '../permissions.mjs'
import Plan from '../public/plan.js'

test('Renombrar se puede conceder por rol o por usuario sin dar acceso a Construcción',()=>{
 const role=updateRights(initial(),{role:'Invitado',rev:0,rules:{rename:true}},new Set())
 const policy=updateRights(role,{role:'Invitado',rev:1,member:'sol',rules:{}},new Set(['sol']))
 assert.deepEqual(Object.entries(effective(policy,'sol',false)).filter(([,on])=>on).map(([k])=>k),['rename'])
 assert.equal(effective(policy,'otro',false).rename,false)
})
test('Solo nombres acepta cambios en vivo, sin permitir modificar zonas, asignaciones ni el plano',async()=>{
 const saved=demoWorld(),users=new Map(),events=[]
 saved.rooms[0].policy=updateRights(initial(),{role:'Invitado',rev:0,member:'sol',rules:{rename:true}},new Set(['sol']))
 const p={id:'sol',floor:2,x:160,y:155,mic:true}
 users.set(p.id,{person:p,ws:p.id})
 const room=saved.rooms[2]
 room.spaces[1]={name:'Estudio',kind:'office',owner:'alguien'}
 const space=social({users,saved,persist:async()=>{},profiles:[{user_id:'alguien',nickname:'Luz'},{user_id:p.id,nickname:'Sol'}],send:(_,m)=>events.push(m),syncChat(){}})
 const plan=()=>{
  const {rev,cells,areas,spaces,meetings,items,details}=space.join(p)
  return structuredClone({type:'plan',format:2,floor:2,rev,cells,areas,spaces,meetings,items,details})
 }
 const ok=plan()
 p.mic=true
 ok.name='Anexo'
 ok.spaces[1].name='Estudio sur'
 ok.spaces[7]={kind:'common',name:'Pasillo',owner:null}
 await space.handle(p,ok,false)
 assert.equal(events.findLast(m=>m.type==='plan')?.roomName,'Anexo',events.at(-1)?.error)
 assert.ok(p.mic)
 const next=plan()
 assert.equal(next.spaces[1].name,'Estudio sur')
 assert.equal(next.spaces[1].owner,'alguien')
 assert.equal(next.spaces[7].name,'Pasillo')
 for(const change of [
  m=>m.spaces[1].owner='sol',
  m=>m.spaces[1].kind='desk',
  m=>delete m.spaces[2],
  m=>m.spaces[12]={kind:'common',name:'Zona',owner:null},
  m=>m.areas[0]=3,
  m=>m.meetings=[],
  m=>m.items=m.cells.map((_,i)=>i===1?Plan.code(6):0)
 ]){
  const draft=structuredClone(next)
  change(draft)
  events.length=0
  await space.handle(p,draft,false)
  assert.equal(events.at(-1)?.type,'warning',String(change))
  assert.equal(plan().rev,next.rev)
 }
})
test('Poder construir y editar zonas no alcanza para cambiar nombres con el permiso denegado',()=>{
 const saved=demoWorld(),users=new Map(),events=[]
 saved.rooms[0].policy=updateRights(initial(),{role:'Constructor',rev:0,member:'sol',rules:{rename:false}},new Set(['sol']))
 const p={id:'sol',floor:2,x:160,y:155}
 users.set(p.id,{person:p,ws:p.id})
 const space=social({users,saved,send:(_,m)=>events.push(m),syncChat(){}})
 const {rev,cells,areas,spaces,meetings}=space.join(p)
 const plan={type:'plan',format:2,floor:2,rev,cells,areas,spaces,meetings}
 for(const edit of [{name:'Nuevo salón'},{spaces:{...spaces,1:{...spaces[1],name:'Nuevo espacio'}}}]){
  events.length=0
  space.handle(p,{...plan,...edit},false)
  assert.match(events.at(-1)?.error,/permiso/)
 }
})
