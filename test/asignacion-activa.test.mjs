import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'
import {demoWorld,social} from '../social.mjs'

test('asignar durante una reunión mantiene el cierre, el asiento y los medios, sin cambiar reuniones ni accesos',async()=>{
 const saved=demoWorld(),r=saved.rooms[4],d=Plan.of(r)
 r.areas[10]=8;r.meetings=[8];r.spaces={8:{name:'Estudio',kind:'office',owner:null}}
 r.items=Array(d.size).fill(0);r.items[10]=Plan.code(6)
 const users=new Map(),events=[],writes=[]
 const space=social({users,saved,send:(id,m)=>events.push(m),syncChat(){},persist:async w=>writes.push(w)})
 function join(id,i,editor){
  const [x,y]=Plan.center(i,d),person={id,name:id,x,y,floor:4}
  users.set(id,{person,ws:id,editor})
  return [person,space.join(person)]
 }
 const [person]=join('user',10,false),[admin,layout]=join('admin',18,true)
 const assign={...layout,type:'plan',floor:4,format:2,portals:[],spaces:{8:{...r.spaces[8],owner:person.id}}}
 space.handle(person,{type:'sit',seat:10})
 space.handle(person,{type:'media',kind:'mic',on:true})
 space.handle(person,{type:'media',kind:'cast',zone:8,on:true})
 space.handle(person,{type:'lock'})
 events.length=0
 await space.handle(person,assign,false)
 assert.equal(writes.length,0)
 await space.handle(admin,{...assign,meetings:[]},true)
 assert.equal(writes.length,0)
 await space.handle(admin,{...assign,returnAccess:null},true)
 assert.equal(writes.length,0)
 await space.handle(admin,assign,true)
 assert.equal(writes.length,1,events.at(-1)?.error)
 assert.equal(writes[0].rooms[4].spaces[8].owner,person.id)
 assert.equal(events.at(-1).locks[8],person.id)
 assert.equal(events.at(-1).onlySpaces,true)
 assert.equal(events.at(-1).keepPath,true)
 assert.deepEqual([person.mic,person.cast,person.sitting],[true,true,10])
 assert.ok(!events.some(m=>m.type==='floor'||m.type==='leave'))
})

test('decorar con voz y pantalla conserva a los ocupantes y valida las colisiones mientras se guarda',async()=>{
 const saved=demoWorld(),r=saved.rooms[4],d=Plan.of(r)
 r.items=Array(d.size).fill(0)
 r.items[10]=Plan.code(6)
 r.items[20]=Plan.code(8)
 r.areas[10]=r.areas[11]=8;r.meetings=[8]
 const users=new Map(),events=[]
 let done,start
 const writing=new Promise(resolve=>{start=resolve})
 const space=social({users,saved,send:(_,m)=>events.push(m),syncChat(){},persist:w=>{
  start(w)
  return new Promise(resolve=>{done=resolve})
 }})
 function join(id,i,editor=false){
  const [x,y]=Plan.center(i,d),person={id,x,y,floor:4}
  users.set(id,{person,ws:id,editor})
  return [person,space.join(person)]
 }
 const [speaker]=join('Ana',10),[listener]=join('Leo',11),[admin,layout]=join('Sol',18,true)
 space.handle(speaker,{type:'sit',seat:10})
 space.handle(speaker,{type:'media',kind:'mic',on:true})
 space.handle(speaker,{type:'media',kind:'cast',zone:8,on:true})
 space.handle(speaker,{type:'lock'})
 space.handle(admin,{type:'media',kind:'mic',on:true})
 assert.ok(events.some(m=>m.type==='pipe'&&m.to===listener.id&&m.kind==='cast'))
 const publish=items=>space.handle(admin,{...layout,items,type:'plan',floor:4,format:2,portals:[],
  cells:layout.cells.with(24,3)},true)
 const items=layout.items.with(10,Plan.code(6,3)).with(20,0).with(21,Plan.code(8)).with(22,Plan.code(12))
 await publish(items.with(10,0))
 assert.match(events.at(-1).error,/sentado/)
 await publish(items.with(11,Plan.code(12)))
 assert.match(events.at(-1).error,/casilla/)
 events.length=0
 const pending=publish(items)
 const savedPlan=await writing
 assert.equal(space.allowed(admin,...Plan.center(21,d)),false)
 assert.equal(space.allowed(admin,...Plan.center(20,d)),false)
 done();await pending
 assert.equal(space.allowed(admin,...Plan.center(20,d)),true)
 assert.equal(space.allowed(admin,...Plan.center(22,d)),false)
 assert.deepEqual(savedPlan.rooms[4].items,items)
 assert.equal(savedPlan.rooms[4].cells[24],3)
 assert.equal(events.at(-1).locks[8],speaker.id)
 assert.equal(events.at(-1).keepPath,false)
 assert.deepEqual([speaker.sitting,speaker.mic,speaker.cast,admin.mic],[10,true,true,true])
 assert.ok(events.every(m=>['plan','mine','desks'].includes(m.type)))
})
