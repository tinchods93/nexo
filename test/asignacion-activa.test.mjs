import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'
import {demoWorld,social} from '../social.mjs'

test('asignar durante una reunión mantiene el cierre, el asiento y los medios, sin permitir obras',async()=>{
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
 assert.deepEqual([person.mic,person.cast,person.sitting],[true,true,10])
 assert.ok(!events.some(m=>m.type==='floor'||m.type==='leave'))
})
