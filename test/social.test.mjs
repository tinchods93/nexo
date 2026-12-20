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
 assert.equal(log.at(-1).type,'warning')
 space.handle(a,plan,true)
 assert.ok(log.find(m=>m.type==='plan').gates[98])
 assert.equal(Object.keys(JSON.parse(readFileSync(file)).rooms).length,3)
 space.handle(b,{type:'floor',tile:98,from:0})
 assert.equal(b.floor,0)
 const [x,y]=Plan.center(98)
 Object.assign(b,{x,y})
 space.handle(b,{type:'floor',tile:98,from:0})
 assert.equal(b.floor,2)
 const remove={...plan,rev:1,cells:Array(144).fill(1),deleteRoom:{id:2,rev:0,confirmed:true}}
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

test('salón de 8 × 6, puerta interior, ampliación y movimiento conjunto',()=>{
 const {space,log,player}=setup()
 const a=player('a',...Plan.center(98))
 const gate={type:'plan',floor:0,meetings:[],rev:0,cells:Array(144).fill(1),areas:Plan.initialAreas(0)}
 gate.cells[98]=61
 for(const size of [[5,6],[40,25],[6.5,7]]){
  space.handle(a,{...gate,puertas:{98:size}},true)
  assert.equal(log.at(-1).type,'warning')
 }
 space.handle(a,{...gate,ancho:20},true)
 assert.equal(log.at(-1).type,'warning')
 space.handle(a,{...gate,puertas:{98:[8,6]}},true)
 space.handle(a,{type:'floor',from:0,tile:98})
 const small=Plan.shape(8,6),large=Plan.shape(30,14)
 assert.equal(a.floor,2)
 assert.deepEqual([a.x,a.y],Plan.center(small.start,small))
 assert.equal(space.inside(a,240,100),false)
 const cells=Array(48).fill(1),areas=Array(48).fill(0)
 cells[2]=61;cells[4]=11;areas[12]=2;areas[4]=8
 const plan={type:'plan',floor:2,cells,areas,spaces:{8:{kind:"desk",name:"",owner:a.id}},meetings:[2],rev:0,puertas:{2:[6,4]}}
 space.handle(a,plan,true)
 assert.equal(a.desk,4)
 const resize=list=>Plan.reshape(list,small,large,1,1,list===cells?1:0)
 space.handle(a,{...plan,cells:resize(cells),areas:resize(areas),rev:1,ancho:30,alto:14,mover:{dx:1,dy:1}},true)
 assert.equal(a.desk,35)
 assert.deepEqual([a.x,a.y],Plan.center(184,large))
 assert.equal(space.inside(a,941,487),true)
 assert.equal(space.inside(a,944,487),false)
 assert.equal(space.zone({...a,x:176,y:124}),2)
 const latest=log.filter(m=>m.type==='plan').at(-1)
 assert.equal(latest.gates[33],'Salón 3')
 assert.equal(latest.size.start,184)
 const [x,y]=Plan.center(33,large)
 Object.assign(a,{x,y})
 space.handle(a,{type:'floor',tile:33,from:2})
 assert.equal(a.floor,3)
 assert.equal(log.findLast(m=>m.type==='enter').cells.length,24)
 space.handle(a,{type:'floor',tile:Plan.entry(6,4),from:3})
 assert.deepEqual([a.floor,a.x,a.y],[2,x,y])
})

test('catálogo, colisiones y caminos en un plano de 40 × 24',()=>{
 const d=Plan.shape(40,24),item={tipo:'mueble',ancho:2,alto:2,caminable:false,escritorio:true}
 const catalog=new Map([[1,item]]),cells=Array(d.size).fill(1),items=Array(d.size).fill(0)
 items[918]=1
 assert.ok(Plan.cleanLayers(cells,null,items,catalog,d))
 const {blocked}=Plan.cover(items,catalog,d)
 assert.deepEqual([...blocked],[918,919,958,959])
 assert.ok(Plan.valid(cells,undefined,blocked,d))
 items[919]=1
 assert.equal(Plan.cleanLayers(cells,null,items,catalog,d),null)
 for(let i=0;i<d.size;i++)assert.equal(Plan.index(...Plan.center(i,d),d),i)
})

test('el admin asigna una oficina y cambia la reunión sin modificar los muebles',()=>{
 const {space,player,log}=setup()
 const a=player('a',...Plan.center(73)),b=player('b',...Plan.center(77)),c=player('c',...Plan.center(78))
 const areas=Plan.initialAreas(0);areas.fill(8,73,78)
 const plan={type:'plan',floor:0,rev:0,meetings:[8],areas,cells:Array(144).fill(1),
  spaces:{8:{kind:'office',owner:b.id,name:'Producto'}}}
 space.handle(b,plan,false)
 assert.equal(space.zone(a),0)
 space.handle(a,plan,true)
 assert.equal(log.find(m=>m.type==='plan').spaces[8].owner,b.id)
 assert.equal(space.zone(a),8)
 assert.equal(space.near(a,b),true)
 assert.equal(space.near(b,c),false)
 space.handle(a,{...plan,rev:1,meetings:[]},true)
 assert.equal(space.zone(a),0)
 assert.equal(space.near(a,b),false)
 assert.equal(space.near(b,c),true)
 assert.equal(log.findLast(m=>m.type==='plan').spaces[8].owner,b.id)
})
test('deshabilitar, quitar y reconectar conservan el salón, sus objetos y sus conexiones',t=>{
 const dir=mkdtempSync(join(tmpdir(),'nexo-doors-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const file=join(dir,'plano.json')
 const {space,log,player}=setup(file)
 const a=player('a',...Plan.center(98)),b=player('b',...Plan.center(98))
 const state=()=>JSON.parse(readFileSync(file,'utf8')).rooms
 const plan=(p,options={})=>space.handle(p,{...space.join(p),type:'plan',floor:p.floor,format:2,...options},true)
 const cells=Array(144).fill(1);cells[98]=61
 plan(a,{cells})
 space.handle(b,{type:'floor',tile:98,from:0})
 const interior=Array(144).fill(1);interior[48]=61;interior[9]=21
 plan(b,{cells:interior,name:'Equipo'})
 const original=state()[2]
 plan(a,{closedDoors:[98]})
 assert.deepEqual(state()[0].closedDoors,[98])
 space.handle(a,{type:'floor',tile:98,from:0})
 assert.equal(a.floor,0)
 assert.match(log.at(-1).error,/deshabilitada/)
 plan(a,{closedDoors:[]})
 space.handle(a,{type:'floor',tile:98,from:0})
 assert.equal(a.floor,2)
 space.handle(a,{type:'floor',tile:134,from:2})
 plan(a,{cells:Array(144).fill(1),closedDoors:[],confirmRemoval:true})
 assert.deepEqual(state()[2],original)
 assert.ok(state()[3])
 space.handle(b,{type:'floor',tile:134,from:2})
 assert.equal(b.floor,0)
 const reload=setup(file),c=reload.player('c',...Plan.center(100))
 assert.equal(reload.space.permits(c,true).destinations.find(r=>r.id===2).name,'Equipo')
 const links=Array(144).fill(1);links[100]=links[102]=61
 reload.space.handle(c,{...reload.space.join(c),type:'plan',floor:0,format:2,cells:links,doorTargets:{100:2,102:2}},true)
 assert.equal(Object.keys(state()).length,4)
 const d=reload.player('d',...Plan.center(102))
 for(const [who,tile] of [[c,100],[d,102]])reload.space.handle(who,{type:'floor',tile,from:0})
 for(const [who,tile] of [[c,100],[d,102]]){
  assert.equal(who.floor,2)
  reload.space.handle(who,{type:'floor',tile:134,from:2})
  assert.deepEqual([who.x,who.y],Plan.center(tile))
 }
 const deletion={type:'plan',floor:0,...reload.space.join(c),format:2,deleteRoom:{id:2,rev:1,confirmed:true}}
 reload.space.handle(c,deletion,false)
 assert.equal(state()[2].name,'Equipo')
 reload.space.handle(c,deletion,true)
 assert.equal(state()[2],undefined)
 assert.ok(state()[3])
 assert.deepEqual(state()[0].gates,{})
 assert.equal(state()[0].cells[100],1)
})
test('sin permisos, sin confirmación o con destino inválido no se modifica el plano',()=>{
 const {space,log,player}=setup(),p=player('p')
 const cells=Array(144).fill(1);cells[98]=61
 const draft={type:'plan',format:2,floor:0,cells,areas:Plan.initialAreas(0),meetings:Plan.defaults(0),rev:0}
 for(const target of [0,9,-1,'1']){
  space.handle(p,{...draft,doorTargets:{98:target}},true)
  assert.equal(log.at(-1).type,'warning')
 }
 space.handle(p,draft,true)
 for(const [host,opts] of [[false,{closedDoors:[98]}],[true,{deleteRoom:{id:2,rev:0}}],[true,{deleteRoom:{id:1,rev:0,confirmed:true}}]]){
  space.handle(p,{...draft,rev:1,...opts},host)
  assert.equal(log.at(-1).type,'warning')
 }
 assert.equal(space.join(p).gates[98],'Salón 2')
})
