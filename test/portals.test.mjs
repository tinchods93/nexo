import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'
import {demoWorld,social} from '../social.mjs'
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

test('el retorno heredado se puede mover, restringir y quitar sin perder el salón ni reservar su casilla',async()=>{
 const users=new Map(),events=[],saved=demoWorld()
 let stored
 const open=world=>social({users,saved:world,send:(_,message)=>events.push(message),syncChat(){},persist:async w=>{stored=structuredClone(w)}})
 const space=open(saved),d=Plan.of(saved.rooms[4])
 const join=(id,editor)=>{
  const [x,y]=Plan.center(17,d),p={id,x,y,floor:4}
  users.set(id,{ws:id,person:p,editor});space.join(p);return p
 }
 const admin=join('admin',true),member=join('member',false)
 const publish=(p,returnAccess,patch={})=>space.handle(p,{...space.join(p),type:'plan',floor:4,format:2,portals:[],returnAccess,...patch},p===admin)
 const cross=p=>space.handle(p,{type:'floor',from:4,tile:17})
 assert.ok(space.join(member).exitName)
 await publish(member,null)
 assert.match(events.at(-1).error,/retorno/)
 assert.equal(stored,undefined)
 const restricted={tile:17,enabled:true,roles:['Admin']}
 await publish(admin,restricted)
 assert.equal(space.join(admin).size.start,17,events.at(-1).error)
 assert.equal(space.join(member).exitName,'')
 cross(member)
 assert.equal(member.floor,4)
 await publish(admin,{...restricted,enabled:false})
 assert.equal(space.join(admin).exitName,'')
 cross(admin)
 assert.equal(admin.floor,4)
 const items=Array(d.size).fill(0)
 items[17]=items[d.start]=Plan.code(8)
 await publish(admin,null,{items})
 assert.equal(stored.rooms[4].returnAccess,null,events.at(-1).error)
 const reopened=open(stored),layout=reopened.join(admin)
 assert.equal(layout.exitName,'')
 assert.equal(layout.returnSettings,null)
 assert.deepEqual(layout.items,items)
 assert.equal(items[layout.size.start],0)
 ;[admin.x,admin.y]=Plan.center(layout.size.start,d)
 reopened.handle(admin,{type:'floor',from:4,tile:layout.size.start})
 assert.equal(admin.floor,4)
 // El piso liberado también puede tener un destino explícito.
 items[17]=0
 await reopened.handle(admin,{...layout,items,type:'plan',floor:4,format:2,returnAccess:null,
  portals:[{...link,tiles:[17],target:2,mode:'out',roles:['Admin']}]},true)
 ;[admin.x,admin.y]=Plan.center(17,d)
 reopened.handle(admin,{type:'floor',from:4,tile:17})
 assert.equal(admin.floor,2,events.at(-1).error)
})
