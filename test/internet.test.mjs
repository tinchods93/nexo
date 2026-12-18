import {test} from 'node:test'
import assert from 'node:assert/strict'
import {office} from '../server.mjs'
import {gateway} from '../internet.mjs'
import WebSocket from 'faye-websocket'
import net from 'node:net'
import http from 'node:http'

test('acceso remoto limitado a la sala compartida', {timeout:8000},async t=>{
 const app=await office({port:0,lan:true})
 const bridge=await gateway(app.port)
 t.after(()=>{bridge.close();app.close()})
 const host='prueba.trycloudflare.com'
 bridge.publish(host)
 const headers={Host:host,'X-Forwarded-Proto':'https',Origin:'https://'+host}
 function get(path,values=headers){
  return new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port:bridge.bridgePort,headers:values,path},r=>{r.resume();resolve(r.statusCode)}).on('error',reject))
 }
 assert.equal(await get('/'),200)
 for(const path of ['/invite','/off','/stop','/.control-4780','/invitacion.js'])assert.equal(await get(path),404)
 assert.equal(await get('/',{...headers,Host:'localhost'}),404)
 const original=net.connect
 t.mock.method(net,'connect',function(options,...args){
  if(options.host===host)options={...options,host:'127.0.0.1',port:bridge.bridgePort}
  return original.call(this,options,...args)
 })
 function connect(remote,key){
  const port=remote?bridge.bridgePort:app.port
  const opts=remote?headers:{Origin:'http://127.0.0.1:'+port}
  const socket=new WebSocket.Client('ws://'+(remote?host:'127.0.0.1:'+port)+'/office',[],{headers:opts})
  const list=[]
  socket.onopen=()=>socket.send(JSON.stringify({type:'join',name:remote?'Invitada':'Anfitrión',look:2,key}))
  socket.onmessage=e=>list.push(JSON.parse(e.data))
  socket.onerror=()=>{}
  async function wait(type){
   for(let i=0;i<180;i++){
    const item=list.find(m=>m.type===type)
    if(item)return item
    await new Promise(resolve=>setTimeout(resolve,10))
   }
   throw Error('Sin respuesta '+type)
  }
  return {socket,wait}
 }
 const local=connect(false)
 await local.wait('welcome')
 const bad=connect(true,'incorrecta')
 await bad.wait('denied')
 const good=connect(true,new URL(bridge.invite).hash.slice(1))
 const msg=await good.wait('welcome')
 assert.equal(msg.link,'')
 assert.equal(msg.editor,false)
 assert.equal(msg.cells.length,144)
 assert.equal(msg.areas.length,144)
 assert.ok(!msg.rooms)
 assert.equal(msg.people.length,2)
 assert.equal((await local.wait('joined')).person.id,msg.id)
 good.socket.send(JSON.stringify({type:'chat',channel:'near',text:'hola'}))
 const received=await local.wait('message')
 assert.equal(received.text,'hola')
 assert.ok(msg.emojis.Frecuentes.includes('🚀'))
 good.socket.send(JSON.stringify({type:'react',n:received.n,emoji:'🚀'}))
 assert.equal((await local.wait('react')).reactions[0].id,msg.id)
 assert.equal((await good.wait('react')).reactions[0].emoji,'🚀')
 good.socket.close()
 await local.wait('left')
 local.socket.close()
})
