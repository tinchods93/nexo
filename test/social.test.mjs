import test from 'node:test'
import assert from 'node:assert/strict'
import {social} from '../social.mjs'
import Plan from '../public/plan.js'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

function setup(file){
 const users=new Map(),log=[]
 const space=social({users,send:(id,data)=>log.push({id,...data}),planFile:file,syncChat:p=>log.push({type:'chatSync',id:p.id})})
 function player(id,x=288,y=184){
  const p={id,x,y,floor:0}
  space.join(p)
  users.set(id,{person:p,ws:id})
  return p
 }
 return {space,log,player}
}
test('solo la reunión admite pantalla, la voz respeta distancia y salón',()=>{
 const {space,log,player}=setup()
 const a=player('a'),b=player('b',369,184)
 for(const kind of ['mic','cast'])space.handle(a,{type:'media',kind,on:true})
 const forB=type=>log.filter(m=>m.id==='b'&&m.type===type).length
 assert.equal(forB('pipe'),1);assert.equal(a.cast,false)
 b.x=438;space.routes();assert.equal(forB('cut'),1)
 Object.assign(a,{x:215,y:100});Object.assign(b,{x:355,y:90})
 space.handle(a,{type:'media',kind:'cast',on:true,zone:6});assert.equal(forB('pipe'),3)
 b.y=154;space.routes();assert.equal(forB('cut'),3)
 Object.assign(a,{x:288,y:296});space.handle(a,{type:'floor',tile:134,from:0})
 assert.equal(a.floor,1)
 assert.equal(log.find(m=>m.type==='floor'&&m.id==='b').person.x,undefined)
 space.local(a,{type:'move'});assert.equal(forB('move'),0)
 assert.equal(forB('enter'),0)
 assert.equal(log.filter(m=>m.type==='enter').length,1)
})

test('edición local, habitaciones conectadas, protección de ocupantes y recuperación del plano',t=>{
 const dir=mkdtempSync(join(tmpdir(),'nexo-layout-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const file=join(dir,'plano.json')
 const {space,log,player}=setup(file)
 const a=player('a'),b=player('b')
 const plan={type:'plan',floor:0,meetings:Plan.defaults(0),rev:0,cells:Array(144).fill(1),areas:Plan.initialAreas(0)}
 plan.cells[98]=61
 space.handle(a,plan,false)
 assert.equal(log.length,0)
 space.handle(a,plan,true)
 assert.ok(log.find(m=>m.type==='plan').gates[98])
 assert.equal(Object.keys(JSON.parse(readFileSync(file)).rooms).length,3)
 space.handle(b,{type:'floor',tile:98,from:0})
 assert.equal(b.floor,0)
 const [x,y]=Plan.center(98)
 Object.assign(b,{x,y})
 space.handle(b,{type:'floor',tile:98,from:0})
 assert.equal(b.floor,2)
 const remove={...plan,rev:1,cells:Array(144).fill(1),confirmRemoval:true}
 space.handle(a,remove,true)
 assert.match(log.at(-1).error,/personas/)
 const recovered=setup(file)
 const p=recovered.player('test',x,y)
 recovered.space.handle(p,{type:'floor',tile:98,from:0})
 assert.equal(p.floor,2)
 space.handle(b,{type:'floor',tile:134,from:2})
 assert.equal(b.floor,0)
 space.handle(a,remove,true)
 assert.equal(Object.keys(JSON.parse(readFileSync(file)).rooms).length,2)
})
test('el mismo identificador del pin convierte todo el Living en una reunión',()=>{
 const {space,player}=setup()
 const a=player('a',32,268),b=player('b',174,274),c=player('c',194,269)
 assert.equal(Plan.baseNames[Plan.locationId([],a)],'Living')
 assert.equal(space.near(a,b),false)
 assert.equal(space.near(b,c),true)
 space.handle(a,{type:'plan',floor:0,rev:0,meetings:[1,6],cells:Array(144).fill(1),areas:Plan.initialAreas(0)},true)
 assert.equal(space.near(a,b),true)
 assert.equal(space.near(b,c),false)
 space.handle(a,{type:'media',kind:'cast',on:true,zone:1})
 assert.equal(a.cast,true)
 a.y=188;space.moved(a,1)
 assert.equal(a.cast,false)
})
