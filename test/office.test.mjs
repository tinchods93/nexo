import test from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'faye-websocket'
import {office} from '../server.mjs'

async function client(app,name,look,session,invite) {
 const origin=invite?.origin||'http://127.0.0.1:'+app.port
 const socket=new WebSocket.Client(origin.replace('http:', 'ws:')+'/office',[],{headers:{Origin:origin}})
 const log=[]
 const send=data=>socket.send(JSON.stringify(data))
 socket.onmessage=e=>log.push(JSON.parse(e.data))
 socket.onopen=()=>send({type:'join',name,look,session,key:invite?.hash.slice(1)})
 async function wait(check){
  const until=Date.now()+3000
  while(Date.now()<until){
   const found=log.find(check)
   if(found)return found
   await new Promise(resolve=>setTimeout(resolve,8))
  }
  assert.fail('Sin respuesta para '+name+' '+check)
 }
 const first=await wait(m=>m.type==='welcome'||m.type==='denied')
 return {socket,log,send,wait,...first}
}

test('11 participantes, movimiento, chat por cercanía, directos y reconexión',async t=>{
 const app=await office({port:0})
 t.after(()=>app.close())
 assert.equal(app.link,'')
 const group=[]
 for(let i=0;i<11;i++)group.push(await client(app,'Persona '+i,i))
 const [a,b,,far]=group
 assert.equal(group.at(-1).people.length,11)
 assert.equal(new Set(group.map(c=>c.id)).size,11)
 assert.equal((await client(app,'persona 0',0)).type,'denied')
 assert.equal((await client(app,'Otra',100)).type,'denied')
 a.send({type:'move',x:290,y:185,dir:'down'})
 await far.wait(m=>m.type==='move'&&m.id===a.id&&m.x===290)
 a.send({type:'move',x:490,y:200})
 await a.wait(m=>m.type==='reset'&&m.x===290)
 a.send({type:'chat',channel:'near',text:'vecinos'})
 await b.wait(m=>m.text==='vecinos')
 b.send({type:'chat',channel:a.id,text:'privado'})
 await a.wait(m=>m.text==='privado')
 far.send({type:'chat',channel:'all',text:'equipo'})
 await far.wait(m=>m.type==='warning')
 assert.deepEqual(far.log.filter(m=>m.type==='message'),[])
 const newcomer=await client(app,'Invitado',11)
 assert.deepEqual(newcomer.messages.map(m=>m.text),[])
 a.socket.close()
 await b.wait(m=>m.type==='left'&&m.id===a.id)
 const again=await client(app,'Persona 0',0,a.session)
 assert.equal(again.id,a.id)
 assert.equal(again.people.find(p=>p.id===a.id).x,290)
 assert.deepEqual(again.messages.map(m=>m.text),['vecinos','privado'])
})

test('la invitación es obligatoria en LAN y solo se entrega al anfitrión',{skip:!process.env.LAN_TEST},async t=>{
 const app=await office({port:0,lan:true})
 t.after(()=>app.close())
 assert.ok(app.link)
 const url=new URL(app.link)
 const bad=await client(app,'Invitado',1,null,new URL(url.origin))
 assert.equal(bad.type,'denied')
 const good=await client(app,'Invitado',1,null,url)
 assert.equal(good.type,'welcome')
 assert.equal(good.link,'')
 assert.equal((await client(app,'Local',0)).link,app.link)
})

test('reacciones por audiencia, recuento, autor, recuperación y validación',async t=>{
 const app=await office({port:0})
 t.after(()=>app.close())
 const a=await client(app,'Luz',0),b=await client(app,'Marcos',1)
 const c=await client(app,'Ana',2),far=await client(app,'Fede',3)
 a.send({type:'chat',channel:'near',text:'cerca'})
 const near=await b.wait(m=>m.type==='message')
 b.send({type:'react',n:near.n,emoji:'🚀',id:far.id,name:'Fede'})
 const first=await c.wait(m=>m.type==='react')
 assert.deepEqual(first.reactions,[{id:b.id,name:'Marcos',emoji:'🚀'}])
 a.send({type:'react',n:near.n,emoji:'🚀'})
 await b.wait(m=>m.type==='react'&&m.reactions.length===2)
 b.send({type:'react',n:near.n,emoji:'🚀'})
 await a.wait(m=>m.type==='react'&&m.reactions.length===1&&m.reactions[0].id===a.id)
 far.send({type:'react',n:near.n,emoji:'🛸'})
 await far.wait(m=>m.type==='warning')
 assert.equal(far.log.some(m=>m.type==='react'),false)
 b.send({type:'chat',channel:a.id,text:'entre dos'})
 const direct=await a.wait(m=>m.text==='entre dos')
 a.send({type:'react',n:direct.n,emoji:'abc'})
 a.send({type:'react',n:direct.n,emoji:'🛸'})
 assert.deepEqual((await b.wait(m=>m.type==='react'&&m.n===direct.n)).reactions,[{id:a.id,name:'Luz',emoji:'🛸'}])
 b.socket.close()
 await c.wait(m=>m.type==='left'&&m.id===b.id)
 assert.equal(c.log.some(m=>m.type==='react'&&m.n===direct.n),false)
 const back=await client(app,'Marcos',1,b.session)
 assert.deepEqual(back.messages.map(m=>m.reactions.map(r=>r.emoji)),[['🚀'],['🛸']])
 const later=await client(app,'Nacho',4)
 assert.deepEqual(later.messages,[])
})

test('salir de la reunión retira el chat de sala, conserva los directos y corta el movimiento',async t=>{
 const app=await office({port:0})
 t.after(()=>app.close())
 const a=await client(app,'Luz',0),b=await client(app,'Marcos',1)
 const step=async(c,x,y)=>{
  await new Promise(r=>setTimeout(r,340))
  c.send({type:'move',x,y})
 }
 await step(a,288,137)
 await step(b,237,137)
 await b.wait(m=>m.type==='context')
 a.send({type:'chat',channel:'near',text:'reunión'})
 await b.wait(m=>m.text==='reunión')
 b.send({type:'chat',channel:a.id,text:'privado'})
 await a.wait(m=>m.text==='privado')
 await step(b,237,182)
 await b.wait(m=>m.type==='context'&&m.messages.some(x=>x.text==='privado'))
 assert.deepEqual(b.log.filter(m=>m.type==='context').at(-1).messages.map(m=>m.text),['privado'])
 b.socket.close()
 await a.wait(m=>m.type==='left')
 const back=await client(app,'Marcos',1,b.session)
 assert.deepEqual(back.messages.map(m=>m.text),['privado'])
 for(const [x,y] of [[255,222],[273,261],[288,296]])await step(back,x,y)
 back.send({type:'floor',from:0,tile:134})
 await back.wait(m=>m.type==='enter')
 back.send({type:'move',x:272,y:275,floor:1})
 back.send({type:'chat',channel:a.id,text:'otro salón'})
 await a.wait(m=>m.text==='otro salón')
 assert.ok(!a.log.some(m=>m.type==='move'&&m.y===275))
})
