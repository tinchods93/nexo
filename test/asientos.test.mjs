import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'
import {demoWorld,social} from '../social.mjs'

test('la silla permite pasar y cada plaza del sofá se ocupa de forma independiente',()=>{
 const saved=demoWorld(),room=saved.rooms[4],shape=Plan.of(room)
 room.items=Array(shape.size).fill(0)
 room.items[10]=Plan.code(6)
 room.items[18]=Plan.code(37)
 const users=new Map()
 const space=social({users,saved,send(){},syncChat(){}})
 const [x,y]=Plan.center(10,shape)
 const a={id:'a',floor:4,x,y},b={...a,id:'b'}
 for(const person of [a,b]){
  users.set(person.id,{person,ws:person.id})
  space.join(person)
 }
 assert.ok(space.allowed(a,x,y))
 assert.ok(!space.allowed(a,...Plan.center(18,shape)))
 const sit=(p,seat)=>space.handle(p,{type:'sit',seat})
 b.x=x+20
 sit(a,10)
 assert.equal(space.allowed(b,x,y),false)
 assert.ok(space.allowed(b,x,y+12))
 sit(a,10)
 assert.ok(space.allowed(b,x,y))
 b.x=x
 sit(a,18);sit(b,18)
 assert.equal(a.sitting,18)
 assert.equal(b.sitting,null)
 sit(b,19)
 assert.equal(b.sitting,19)
 sit(b,19)
 assert.equal(b.sitting,null)
 space.moved(a,space.zone(a))
 assert.equal(a.sitting,null)
})
