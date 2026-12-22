import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {social,demoWorld,expandCircuits} from '../social.mjs'
import {previewData} from '../local.mjs'
import Plan from '../public/plan.js'
import {office} from '../server.mjs'
const fresh=()=>join(mkdtempSync(join(tmpdir(),'nexo-plan-')),'estado.json')
function setup(file=fresh()){
 const state=previewData(file),users=new Map(),events=[]
 const space=social({users,saved:state.world??demoWorld(),persist:state.save,...state.members(),send:(to,data)=>events.push({to,...structuredClone(data)}),syncChat(){}})
 function person(name,editor=false,floor=2,device=randomUUID()){
  const {id}=state.identify({name,device,look:1,member:!editor})
  const p={id,name,floor,x:150,y:184,look:1}
  users.set(id,{person:p,editor,ws:id})
  space.join(p)
  return p
 }
 const last=(type,to)=>events.findLast(e=>e.type===type&&e.to===to.id)
 const run=(p,m)=>space.handle(p,m,users.get(p.id).editor)
 function plan(p){
  const {cells,areas,rev,spaces,meetings,items,details}=space.join(p)
  return structuredClone({type:'plan',format:2,floor:p.floor,rev,cells,areas,spaces,meetings,items:items||cells.map(()=>0),details})
 }
 return {space,person,events,last,run,plan}
}
test('Prueba local restringida a loopback',async()=>{
 for(const extra of [{lan:true},{publicHost:'example.invalid'},{db:{}}])await assert.rejects(office({preview:previewData(fresh()),planFile:fresh(),...extra}),/loopback/)
})
test('Un escritorio vacío conserva titular y estilo al reiniciar. Se rechazan revisiones viejas y huellas ajenas',async()=>{
 const file=fresh(),device=randomUUID()
 const {person,run,last,plan}=setup(file)
 const ana=person('Ana',true),flor=person('Flor',false,2,device),tom=person('Tomi')
 const initial=plan(ana)
 initial.areas[2]=8
 initial.spaces[8]={kind:'desk',name:'Diseño',owner:flor.id}
 await run(ana,initial)
 const uid=plan(flor).spaces[8].uid
 assert.ok(uid)
 const before=plan(tom)
 before.items[0]=Plan.code(2)
 await run(tom,before)
 assert.match(last('warning',tom).error,/reservado/)
 const edit=plan(flor)
 edit.items[2]=Plan.code(1)
 await run(flor,edit)
 assert.equal(last('desks',flor).reservation.seat,2)
 await run(ana,initial)
 assert.match(last('warning',ana).error,/Cambió el plano/)
 const clear=plan(flor)
 clear.items[2]=0
 await run(flor,clear)
 await run(flor,{type:'profile',style:{scarf:4}})
 const again=setup(file)
 const p=again.person('Flor',false,2,device)
 const current=again.space.join(p)
 assert.equal(current.spaces[8].uid,uid)
 assert.equal(current.mine[0].zone,8)
 assert.equal(current.reservation.seat,null)
 assert.equal(current.reservation.style.scarf,4)
})
test('Permisos por rol, excepción, revocación inmediata y bloqueo de piezas',async()=>{
 const {person,run,plan,space,last}=setup()
 const ana=person('Ana',true),flor=person('Flor')
 const grant=(rev,member,rules)=>run(ana,{type:'rights',rev,role:'Miembro',member,rules})
 await grant(0,null,{common:false})
 assert.equal(space.permits(flor,false).rights.common,false)
 await grant(1,flor.id,{common:true})
 const edit=plan(flor)
 edit.items[3]=Plan.code(8)
 await run(flor,edit)
 assert.equal(plan(flor).items[3],Plan.code(8))
 const locked=plan(ana)
 locked.details[3]={locked:true}
 await run(ana,locked)
 const overwrite=plan(flor)
 overwrite.items[3]=0;overwrite.details={}
 await run(flor,overwrite)
 assert.match(last('warning',flor).error,/bloqueado/)
 const pending=plan(flor)
 pending.items[6]=Plan.code(6)
 await grant(2,flor.id,{})
 await run(flor,pending)
 assert.match(last('warning',flor).error,/reservado/)
 assert.equal(plan(flor).items[6],0)
})
test('Silla y taburete admiten un ocupante y se liberan al editar',async()=>{
 const {person,plan,run}=setup()
 const a=person('Ana',true),b=person('Flor')
 for(const key of [6,28]){
  const edit=plan(a)
  edit.items[123]=Plan.code(key)
  await run(a,edit)
  await run(a,{type:'sit',seat:123})
  assert.equal(a.sitting,123)
  await run(b,{type:'sit',seat:123})
  assert.equal(b.sitting,null)
  const clear=plan(a);clear.items[123]=0
  await run(a,clear)
  assert.equal(a.sitting,null)
 }
})
test('30 cruces, sin posiciones del otro salón. Vueltas continuas en orden con espectador',async()=>{
 const {person,run,space,last}=setup()
 const a=person('Ana',true,1),b=person('Tomi',false,1)
 function cross(i,d){
  ;[a.x,a.y]=Plan.center(i,d)
  return run(a,{type:'floor',from:a.floor,tile:i})
 }
 for(let n=0;n<15;n++){
  await cross(115,Plan.base)
  assert.equal(a.floor,2)
  assert.equal(last('floor',b).person.x,undefined)
  await cross(Plan.entry(30,14),Plan.shape(30,14))
  assert.equal(a.floor,1)
 }
 await cross(117,Plan.base)
 const c=person('Flor',false,3)
 const course=Plan.circuit(Plan.trackSize)
 Object.assign(a,course.box)
 await run(a,{type:'generateCar',design:'classic'})
 ;[a.x,a.y]=Plan.circuit(Plan.trackSize).start
 await run(a,{type:'race'})
 assert.equal(last('presence',c).racing,true)
 assert.equal(space.allowed(a,Plan.circuit(Plan.trackSize).box.x,Plan.circuit(Plan.trackSize).box.y),false)
 const id=a.car
 for(const duration of [1000,2000]){
  a.started-=duration
  const start=a.started
  for(const [x,y] of [course.start,...course.targets]){
   if(a.checkpoint===course.targets.length-1){
    a.x=x+30;a.y=y;space.moved(a,0)
    assert.equal(a.started,start)
   }
   assert.equal(a.racing,true);a.x=x;a.y=y;space.moved(a,0)
  }
  assert.equal(a.racing,true)
  assert.equal(a.checkpoint,0)
  assert.equal(a.heading,Math.PI)
  assert.ok(a.lap>=duration)
  assert.equal(a.started,start+a.lap)
  assert.equal(last('presence',c).lap,a.lap)
  assert.equal(last('presence',c).racing,true)
  await run(a,{type:'car',id})
  assert.equal(a.car,id)
  assert.equal(a.racing,true)
 }
 const lastLap=a.lap
 await run(a,{type:'race',on:false})
 assert.equal(a.racing,false)
 assert.equal(a.started,undefined)
 assert.equal(a.lap,lastLap)
 assert.equal(last('presence',c).racing,false)
 assert.equal(last('presence',b),undefined)
})
test('Conversión en copia, revisión de ambigüedades y repetición sin duplicados',async()=>{
 const {reconcile}=await import('../reservas.mjs')
 const base=demoWorld(),rows=[{user_id:'a',salon:1,casilla:56,diseno:{wood:2}},{user_id:'b',salon:1,casilla:1}]
 const report=reconcile(base,rows)
 assert.equal(report.total,2)
 assert.equal(report.mapped.length,1)
 assert.equal(report.review.length,1)
 assert.deepEqual(reconcile(report.world,rows),report)
 assert.equal(base.rooms[1].areas[56],0)
 assert.equal(rows[0].diseno.wood,2)
})
test('Generador vacío, cupo global y solicitudes simultáneas del último auto',async()=>{
 const {space,person,run,last}=setup()
 const drivers=Array.from({length:16},(_,i)=>person('Piloto '+i,false,3))
 const outside=person('Oficina',false,1)
 const [first]=drivers,generate={type:'generateCar',design:'classic'}
 assert.deepEqual(space.join(first).cars,[])
 await run(outside,generate)
 await run(first,generate)
 assert.equal(outside.car,null);assert.equal(first.car,null)
 const {box}=Plan.circuit(Plan.trackSize)
 for(const p of drivers)Object.assign(p,box)
 await run(first,{...generate,design:'__proto__'})
 assert.equal(first.car,null)
 for(const p of drivers.slice(0,14))await run(p,generate)
 await run(first,generate)
 await Promise.all(drivers.slice(14).map(p=>run(p,generate)))
 assert.equal(new Set(drivers.map(p=>p.car).filter(Boolean)).size,15)
 const denied=drivers.find(p=>!p.car)
 assert.match(last('warning',denied).error,/15/)
 assert.deepEqual(last('cars',denied).fleet,{total:15,free:0})
 await run(first,{type:'car',id:first.car})
 await run(denied,generate)
 assert.equal(denied.car,null)
 await run(outside,{type:'clearCars'})
 assert.deepEqual(last('cars',denied).fleet,{total:15,free:1})
 await run(denied,{type:'clearCars'})
 assert.deepEqual(last('cars',denied).fleet,{total:14,free:0})
 await run(denied,generate)
 assert.ok(denied.car)
 assert.equal(last('cars',outside),undefined)
})

test('Limpiar los salones conserva a quien conduce y elimina los estacionados o desconectados',async()=>{
 const {space,person,run,last}=setup()
 const a=person('Ana',false,3),b=person('Flor',false,3)
 const d=Plan.trackSize,{box}=Plan.circuit(d)
 Object.assign(a,box);Object.assign(b,box)
 await run(a,{type:'generateCar',design:'formula'})
 const car=a.car,use={type:'car',id:car}
 await run(b,use)
 assert.equal(b.car,null)
 assert.match(last('warning',b).error,/disponible/)
 await run(a,use)
 await Promise.all([run(a,use),run(b,use)])
 assert.equal(a.car,car);assert.equal(b.car,null)
 await run(a,{type:'sit',seat:123})
 assert.equal(a.sitting,null)
 ;[a.x,a.y]=Plan.center(d.start,d)
 await run(a,{type:'floor',from:3,tile:d.start})
 assert.equal(a.floor,0)
 await run(b,{type:'clearCars'})
 assert.equal(a.car,car)
 await run(a,use)
 assert.equal(last('cars',a).cars[0].id,car)
 assert.deepEqual(last('cars',b).fleet,{total:1,free:1})
 await run(b,{type:'clearCars'})
 assert.deepEqual(last('cars',a).cars,[])
 assert.deepEqual(last('cars',b).fleet,{total:0,free:0})
 await run(b,{type:'generateCar',design:'buggy'})
 assert.notEqual(b.car,car)
 space.disconnect(b)
 assert.equal(b.car,null)
 const c=person('Luis',false,3)
 assert.equal(space.join(c).cars.length,1)
 await run(c,{type:'clearCars'})
 assert.equal(space.join(c).cars.length,1)
 Object.assign(c,box)
 await run(c,{type:'clearCars'})
 assert.deepEqual(last('cars',c).cars,[])
})

test('Ampliar el circuito existente conserva los accesos personalizados y el retorno',()=>{
 const world=demoWorld(),r=world.rooms[3],old=Plan.shape(22,12)
 Object.assign(r,{ancho:22,alto:12,entrada:old.start,cells:Array(old.size).fill(1),areas:Array(old.size).fill(0)})
 const portal={target:3,arrival:5*22+8,roles:['Admin']}
 world.rooms[1].portals=[portal]
 expandCircuits(world)
 const arrival=portal.arrival
 expandCircuits(world)
 assert.equal(portal.arrival,arrival)
 assert.equal(arrival,16*64+24)
 assert.deepEqual(portal.roles,['Admin'])
 assert.deepEqual(Plan.of(r),Plan.trackSize)
 assert.ok(Plan.valid(r.cells,r.areas,undefined,Plan.of(r)))
 assert.equal(r.parent,1)
})
test('La línea de carrera se puede recorrer completa y no se puede cortar por boxes',()=>{
 const d=Plan.trackSize,{line,targets,box}=Plan.circuit(d)
 for(let i=1;i<line.length;i++){
  const [x,y]=line[i-1],[u,v]=line[i]
  for(let j=0;j<=50;j++){
   const a=x+(u-x)*j/50,b=y+(v-y)*j/50
   assert.ok(Plan.inside(a,b,d)&&Plan.road(a,b,d))
  }
 }
 assert.equal(Plan.road(box.x,box.y,d),false)
 assert.equal(Plan.road(18,200,d),false)
 assert.deepEqual(targets.at(-1),line[0])
})
test('Un movimiento redundante no libera la silla. Se puede ocupar al levantarse el titular',async()=>{
 const {space,person,plan,run,last}=setup()
 const a=person('Ana',true),b=person('Flor')
 const edit=plan(a)
 edit.items[123]=Plan.code(6)
 await run(a,edit)
 const sit={type:'sit',seat:123}
 await Promise.all([run(a,sit),run(b,sit)])
 space.moved(a,space.zone(a),false)
 await run(b,sit)
 assert.equal(a.sitting,123)
 assert.equal(b.sitting,null)
 assert.match(last('warning',b).error,/ocupado/)
 await run(a,sit)
 await run(b,sit)
 assert.equal(a.sitting,null)
 assert.equal(b.sitting,123)
})
test('El conductor cambia la apariencia y flota sin reemplazar el auto ni afectar la vuelta',async()=>{
 const {space,person,run,last}=setup()
 const a=person('Ana',false,3),b=person('Luz',false,3)
 Object.assign(a,Plan.circuit(Plan.trackSize).box)
 await run(a,{type:'generateCar',design:'classic'})
 const id=a.car
 const style=(p,design)=>run(p,{type:'carDesign',id,design})
 const hover=p=>run(p,{type:'carHover',id})
 await style(b,'delorean')
 await style(a,'__proto__')
 await hover(a)
 assert.equal(a.carDesign,'classic')
 assert.equal(a.hovering,false)
 ;[a.x,a.y]=Plan.circuit(Plan.trackSize).start
 await run(a,{type:'race'})
 const {started}=a
 await style(a,'delorean')
 await hover(b)
 assert.equal(a.hovering,false)
 await hover(a)
 assert.equal(a.hovering,true)
 assert.equal(a.started,started)
 assert.equal(space.allowed(a,Plan.circuit(Plan.trackSize).box.x,Plan.circuit(Plan.trackSize).box.y),false)
 assert.deepEqual(last('carAppearance',b),{type:'carAppearance',id:a.id,to:b.id,car:id,carDesign:'delorean',hovering:true})
 assert.equal(space.view(a,3).hovering,true)
 assert.equal(space.view(a,1).carDesign,undefined)
 await hover(a)
 assert.equal(a.hovering,false)
 await hover(a)
 await style(a,'buggy')
 assert.equal(a.hovering,false)
 await style(a,'batimovil')
 await hover(a)
 assert.equal(a.carDesign,'batimovil')
 assert.equal(a.hovering,false)
 assert.equal(a.car,id)
 assert.deepEqual([a.x,a.y],Plan.circuit(Plan.trackSize).start)
 assert.equal(last('cars',b).cars.length,0)
 await style(a,'delorean')
 await hover(a)
 await run(a,{type:'race'})
 const d=Plan.trackSize
 ;[a.x,a.y]=Plan.center(d.start,d)
 await run(a,{type:'floor',from:3,tile:d.start})
 assert.equal(a.floor,0)
 assert.equal(a.hovering,true)
 assert.equal(a.carDesign,'delorean')
 await run(a,{type:'car',id})
 assert.equal(a.hovering,false)
 assert.equal(last('cars',a).cars[0].design,'delorean')
 Object.assign(b,Plan.circuit(Plan.trackSize).box)
 await run(b,{type:'clearCars'})
 assert.equal(last('cars',b).fleet.total,0)
})

test('Generadores pintados sin circuito, permisos, proximidad, modelos y decoración independiente',async()=>{
 const file=fresh(),{person,plan,run,space,last}=setup(file)
 const a=person('Ana',true),b=person('Fran'),d=Plan.shape(30,14)
 const area={...Plan.carGenerator([65,66]),roles:['Admin'],designs:['formula']}
 const send=(p,design='formula',anchor=65)=>run(p,{type:'generateCar',design,anchor})
 const edit=plan(a)
 edit.items[65]=Plan.code(38)
 edit.generators=[area,Plan.carGenerator([110])]
 await run(b,edit)
 assert.equal(space.join(a).generators.length,0)
 await run(a,edit)
 assert.equal(space.join(a).track,false)
 assert.equal(space.join(a).generators.length,2,last('warning',a)?.error)
 assert.equal(plan(a).items[65],Plan.code(38))
 const again=setup(file)
 assert.deepEqual(again.space.join(again.person('Otra')).generators,edit.generators)
 ;[a.x,a.y]=Plan.center(120,d)
 await send(a)
 assert.equal(a.car,null)
 ;[a.x,a.y]=Plan.center(67,d)
 Object.assign(b,{x:a.x,y:a.y})
 await send(b);assert.equal(b.car,null)
 await send(a,'classic');assert.equal(a.car,null)
 await send(a,'formula',110);assert.equal(a.car,null)
 await send(a);assert.ok(a.car)
 assert.deepEqual([a.x,a.y],Plan.center(66,d))
 const id=a.car
 await run(a,{...plan(b),generators:[{...area,roles:['Miembro'],enabled:false}]})
 await send(b)
 assert.equal(b.car,null)
 await run(a,{...plan(b),generators:[]})
 assert.equal(space.join(b).generators.length,0)
 assert.equal(a.car,id)
 assert.equal(plan(b).items[65],Plan.code(38))
 await run(a,{type:'car',id})
 await send(b);await run(b,{type:'clearCars'})
 assert.equal(b.car,null);assert.equal(space.join(b).cars.length,1)
})
test('Un generador no puede invadir accesos, muebles, otro generador o una reunión ajena',async()=>{
 const {person,plan,run,space}=setup(),a=person('Ana',true),d=Plan.shape(30,14)
 const gen=Plan.carGenerator([60])
 for(const generators of [[gen,gen],[{...gen,tiles:[d.start]}],[{...gen,roles:['Otro']}],[{...gen,designs:['x']}],[{...gen,tiles:[-1]}]]){
  await run(a,{...plan(a),generators})
  assert.equal(space.join(a).rev,0)
 }
 const edit=plan(a)
 edit.items[60]=Plan.code(1)
 await run(a,{...edit,generators:[gen]})
 assert.equal(space.join(a).rev,0)
 edit.items[60]=0
 edit.areas[60]=8;edit.meetings=[8]
 await run(a,{...edit,generators:[gen]})
 assert.equal(space.join(a).rev,1)
 ;[a.x,a.y]=Plan.center(61,d)
 await run(a,{type:'generateCar',design:'classic'})
 assert.equal(a.car,null)
})
test('Eliminar el generador de la pista es persistente y no permite cambiar la pista',async()=>{
 const file=fresh(),{person,plan,run,space,last}=setup(file)
 const a=person('Ana',true,3),edit=plan(a)
 edit.cells[0]=2
 await run(a,{...edit,generators:[]})
 assert.equal(space.join(a).generators.length,0,last('warning',a)?.error)
 assert.equal(plan(a).cells[0],1)
 const after=setup(file),b=after.person('Luz',false,3)
 assert.deepEqual(after.space.join(b).generators,[])
 Object.assign(b,Plan.circuit(Plan.trackSize).box)
 await after.run(b,{type:'generateCar',design:'classic'})
 assert.equal(b.car,null)
})
