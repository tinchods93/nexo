import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'
import {social} from '../social.mjs'
import {exits,verifyPortals} from '../portals.mjs'

const link={tiles:[98,99],target:null,arrival:10,mode:'both',roles:['Miembro'],enabled:true,w:8,h:6}
test('el servidor controla toda el área, la llegada y los permisos al cruzar',()=>{
 const users=new Map(),messages=[]
 const space=social({users,send:(ws,data)=>messages.push(data),syncChat(){}})
 const user=(id,editor=false)=>{
  const [x,y]=Plan.center(99),person={id,x,y,floor:0}
  users.set(id,{person,editor,ws:id});space.join(person);return person
 }
 const admin=user('admin',true),member=user('member')
 const publish=portals=>space.handle(admin,{...space.join(admin),type:'plan',floor:0,format:2,portals},true)
 const cross=(p,tile)=>space.handle(p,{type:'floor',tile,from:p.floor})
 publish([link])
 assert.equal(space.join(member).triggers[98].open,true)
 cross(admin,99)
 assert.equal(admin.floor,0)
 assert.match(messages.at(-1).error,/rol/)
 cross(member,99)
 assert.equal(member.floor,2)
 assert.deepEqual([member.x,member.y],Plan.center(10,Plan.shape(8,6)))
 cross(member,10)
 assert.equal(member.floor,0)
 assert.deepEqual([member.x,member.y],Plan.center(98))
 publish([{...link,target:2,enabled:false}])
 cross(member,98)
 assert.equal(member.floor,0)
 assert.match(messages.at(-1).error,/deshabilitada/)
 const layout=space.join(member)
 space.handle(member,{...layout,type:'plan',floor:0,format:2,portals:[]},false)
 assert.match(messages.at(-1).error,/accesos/)
})
test('los dos sentidos son independientes y solo se decora con piezas transitables',()=>{
 const blank=id=>({id,cells:Array(144).fill(1),items:Array(144).fill(0),gates:{}})
 const src=blank(1),dst=blank(2),world={rooms:{1:src,2:dst}}
 src.portals=[{...link,target:2,mode:'out'}]
 src.items[98]=Plan.code(43)
 const validate=()=>verifyPortals(world,src,{from:Plan.base,to:Plan.base,dx:0,dy:0},new Map(),new Set())
 validate()
 assert.equal(exits(world,1,'Miembro')[99].target,2)
 assert.equal(exits(world,2,'Miembro')[10],undefined)
 src.portals[0].mode='in'
 assert.equal(exits(world,1,'Miembro')[99],undefined)
 assert.equal(exits(world,2,'Miembro')[10].target,1)
 src.items[98]=Plan.code(2)
 assert.throws(validate,/transitable/)
 src.items[98]=0;dst.items[10]=Plan.code(1)
 assert.throws(validate,/transitable/)
})
test('dos monitores de tamaño completo y accesorios independientes caben en el escritorio largo',()=>{
 const desk=Plan.code(2),parts=[]
 for(const [key,x,y] of [[21,32,-5],[21,64,-5],[29,46,5],[35,65,5],[24,86,2],[36,9,0]]){
  const a=Plan.accessory(desk,parts,Plan.code(key),x,y)
  assert.deepEqual([a.x,a.y],[x,y]);parts.push(a)
 }
 assert.equal(Plan.fitsTop(desk,parts,Plan.code(21),31,-5),false)
 assert.equal(Plan.fitsTop(desk,parts,Plan.code(35),95,0),false)
 const one=Plan.code(1),screen=Plan.code(21)
 assert.throws(()=>Plan.accessory(one,[Plan.accessory(one,[],screen,16,0)],screen,16,0),/lugar/)
})
