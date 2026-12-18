import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import WebSocket from 'faye-websocket'
import {office,cloudflareTurn} from '../server.mjs'

const publicHost='oficina.ejemplo.com'
const invite='invitacion-de-prueba-123456'
const adminKey='admin-de-prueba-abcdefghij'
const ice=[{urls:['stun:stun.cloudflare.com:3478']},{urls:['turn:turn.cloudflare.com:3478?transport=udp'],username:'u',credential:'c'}]

function get(app,headers){
 return new Promise((resolve,reject)=>http.get({host:'127.0.0.1',port:app.port,path:'/',headers},r=>{
  r.resume();resolve({status:r.statusCode,csp:r.headers['content-security-policy']})
 }).on('error',reject))
}
// faye-websocket arma el Host con la URL: se redirige la conexión TCP al servidor de prueba.
const connect=net.connect
let target=0
net.connect=function(options,...args){
 if(target&&typeof options==='object')options={...options,host:'127.0.0.1',port:target}
 return connect.call(this,options,...args)
}
function join(app,key,{host=publicHost,origin='https://'+publicHost,name='Ana'}={}){
 target=app.port
 const socket=new WebSocket.Client('ws://'+host+'/office',[],{headers:{Origin:origin}})
 return new Promise(resolve=>{
  socket.onopen=()=>socket.send(JSON.stringify({type:'join',name,look:1,key}))
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='welcome'||m.type==='denied')resolve({...m,socket})}
  socket.onclose=()=>resolve({type:'closed'})
  socket.onerror=()=>{}
 })
}

test('modo servidor: host, origin, invitación y admin',async t=>{
 const app=await office({port:0,publicHost,invite,adminKey,turn:async()=>ice})
 t.after(()=>app.close())
 const page=await get(app,{Host:publicHost})
 assert.equal(page.status,200)
 assert.match(page.csp,/connect-src 'self' wss:\/\/oficina\.ejemplo\.com;/)
 assert.equal((await get(app,{Host:'127.0.0.1:'+app.port})).status,404)
 assert.equal((await get(app,{Host:'otro.ejemplo.com'})).status,404)
 assert.equal((await join(app,invite,{origin:'http://'+publicHost})).type,'closed')
 assert.equal((await join(app,invite,{origin:'https://malo.com'})).type,'closed')
 assert.equal((await join(app,invite,{host:'127.0.0.1:'+app.port,origin:'http://127.0.0.1:'+app.port})).type,'closed')
 assert.equal((await join(app,'otra-clave')).type,'denied')
 assert.equal((await join(app,'')).type,'denied')
 assert.equal((await join(app,'admin=incorrecta')).type,'denied')
 const guest=await join(app,invite)
 assert.equal(guest.type,'welcome')
 assert.equal(guest.editor,false)
 assert.equal(guest.link,'')
 assert.deepEqual(guest.iceServers,ice)
 const admin=await join(app,'admin='+adminKey,{name:'Martin'})
 assert.equal(admin.type,'welcome')
 assert.equal(admin.editor,true)
 assert.equal(admin.link,'https://'+publicHost+'/#'+invite)
 assert.equal(app.link,admin.link)
 guest.socket.close();admin.socket.close()
})

test('modo servidor local: localhost usa http y ws y acepta las dos direcciones de la PC',async t=>{
 const app=await office({port:0,publicHost:'localhost:4780',invite,adminKey})
 t.after(()=>app.close())
 const local='127.0.0.1:'+app.port,name='localhost:'+app.port
 const page=await get(app,{Host:local})
 assert.equal(page.status,200)
 assert.match(page.csp,new RegExp("connect-src 'self' ws://127\\.0\\.0\\.1:"+app.port+';'))
 assert.equal((await get(app,{Host:name})).status,200)
 assert.equal((await get(app,{Host:publicHost})).status,404)
 assert.equal((await join(app,invite,{host:local,origin:'https://'+local})).type,'closed')
 const guest=await join(app,invite,{host:name,origin:'http://'+name})
 assert.equal(guest.type,'welcome')
 assert.equal(guest.editor,false)
 const admin=await join(app,'admin='+adminKey,{host:local,origin:'http://'+local,name:'Martin'})
 assert.equal(admin.link,'http://localhost:4780/#'+invite)
 guest.socket.close();admin.socket.close()
})

test('modo servidor: exige invitación y admin distinta',async()=>{
 await assert.rejects(office({port:0,publicHost,invite:''}),/NEXO_INVITE_KEY/)
 await assert.rejects(office({port:0,publicHost,invite,adminKey:invite}),/distinta/)
 await assert.rejects(office({port:0,publicHost:'https://x.com',invite}),/dominio/)
})

test('TURN: se omite sin variables y no expone el token',async t=>{
 assert.equal(cloudflareTurn({}),null)
 assert.equal(cloudflareTurn({CF_TURN_KEY_ID:'k'}),null)
 const calls=[]
 const request=async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>({iceServers:ice})}}
 const turn=cloudflareTurn({CF_TURN_KEY_ID:'clave',CF_TURN_API_TOKEN:'secreto'},{request})
 assert.deepEqual(await turn(),ice)
 assert.equal(calls[0].url,'https://rtc.live.cloudflare.com/v1/turn/keys/clave/credentials/generate-ice-servers')
 assert.equal(calls[0].opts.headers.authorization,'Bearer secreto')
 assert.deepEqual(JSON.parse(calls[0].opts.body),{ttl:86400})
 const app=await office({port:0,publicHost,invite,turn})
 t.after(()=>app.close())
 const guest=await join(app,invite)
 const {socket,...welcome}=guest
 assert.ok(!JSON.stringify(welcome).includes('secreto'))
 guest.socket.close()
 const failing=cloudflareTurn({CF_TURN_KEY_ID:'k',CF_TURN_API_TOKEN:'t'},{request:async()=>({ok:false,status:401})})
 await assert.rejects(failing(),/401/)
})

test('sin TURN el welcome no trae iceServers y el modo local sigue igual',async t=>{
 const app=await office({port:0})
 t.after(()=>app.close())
 const local=await join(app,undefined,{host:'127.0.0.1:'+app.port,origin:'http://127.0.0.1:'+app.port})
 assert.equal(local.type,'welcome')
 assert.equal(local.editor,true)
 assert.equal(local.iceServers,undefined)
 local.socket.close()
})
