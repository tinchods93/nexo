import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import WebSocket from 'faye-websocket'
import {office} from '../server.mjs'
import {supabase} from '../supabase.mjs'

const publicHost='oficina.ejemplo.com'
const anonKey='anon-publica',serviceKey='sb_secret_servicio'
const ids={martin:'00000000-0000-0000-0000-000000000001',ana:'00000000-0000-0000-0000-000000000002',intruso:'00000000-0000-0000-0000-000000000003'}

// Supabase falso: /auth/v1/user y las tablas de /rest/v1 en memoria.
async function fakeSupabase(){
 const tokens={'t-martin':{id:ids.martin,email:'Martin@Gmail.com'},'t-ana':{id:ids.ana,email:'ana@gmail.com'},'t-intruso':{id:ids.intruso,email:'otro@gmail.com'}}
 const db={usuarios_habilitados:[{email:'martin@gmail.com',es_admin:true},{email:'ana@gmail.com',es_admin:false}],perfiles:[],mensajes:[],actividad:[],salones:[]}
 const keys={perfiles:'user_id',salones:'id'}
 let seq=0
 const server=http.createServer(async(req,res)=>{
  let body='';for await(const c of req)body+=c
  const url=new URL(req.url,'http://x'),json=(status,data)=>{res.writeHead(status,{'content-type':'application/json'});res.end(data===undefined?'':JSON.stringify(data))}
  if(url.pathname==='/auth/v1/user'){
   const u=req.headers.apikey===anonKey&&tokens[req.headers.authorization?.replace('Bearer ','')]
   return u?json(200,u):json(401,{msg:'invalid'})
  }
  if(req.headers.apikey!==serviceKey||req.headers.authorization)return json(401,{})
  const table=url.pathname.replace('/rest/v1/','')
  if(!db[table])return json(404,{})
  let rows=db[table]
  for(const [k,v] of url.searchParams){
   if(v.startsWith('eq.'))rows=rows.filter(r=>String(r[k])===v.slice(3))
   if(v.startsWith('not.in.')){const out=v.slice(8,-1).split(',');rows=rows.filter(r=>!out.includes(String(r[k])))}
  }
  if(req.method==='GET'){
   const order=url.searchParams.get('order'),limit=Number(url.searchParams.get('limit')||1e9)
   if(order==='id.desc')rows=[...rows].sort((a,b)=>b.id-a.id)
   return json(200,rows.slice(0,limit))
  }
  if(req.method==='DELETE'){db[table]=db[table].filter(r=>!rows.includes(r));return json(204)}
  for(const row of [JSON.parse(body)].flat()){
   const key=keys[table],old=key&&db[table].find(r=>r[key]===row[key])
   if(old)Object.assign(old,row);else db[table].push({id:++seq,creado:new Date().toISOString(),...row})
  }
  json(201)
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 return {db,url:'http://127.0.0.1:'+server.address().port,close:()=>server.close()}
}

const connect=net.connect
let target=0
net.connect=function(options,...args){
 if(target&&typeof options==='object'&&options.host===publicHost)options={...options,host:'127.0.0.1',port:target}
 return connect.call(this,options,...args)
}
function client(app,token,extra={}){
 target=app.port
 const socket=new WebSocket.Client('ws://'+publicHost+'/office',[],{headers:{Origin:'https://'+publicHost}})
 const log=[]
 socket.onopen=()=>socket.send(JSON.stringify({type:'join',token,...extra}))
 socket.onmessage=e=>log.push(JSON.parse(e.data))
 socket.onerror=()=>{}
 const send=data=>socket.send(JSON.stringify(data))
 async function wait(check){
  for(let i=0;i<300;i++){const f=log.find(check);if(f)return f;await new Promise(r=>setTimeout(r,10))}
  assert.fail('Sin respuesta '+check)
 }
 return wait(m=>m.type==='welcome'||m.type==='denied').then(first=>({...first,socket,log,send,wait}))
}
const until=async check=>{for(let i=0;i<300&&!check();i++)await new Promise(r=>setTimeout(r,10));assert.ok(check())}

test('login con Supabase: lista habilitada, primer ingreso, admin, perfil, chat y actividad',{timeout:15000},async t=>{
 const fake=await fakeSupabase()
 const db=supabase({url:fake.url,anonKey,serviceKey})
 let app=await office({port:0,publicHost,db})
 t.after(()=>{app.close();fake.close()})

 const page=await new Promise(r=>http.get({host:'127.0.0.1',port:app.port,path:'/config.json',headers:{Host:publicHost}},res=>{
  let b='';res.on('data',c=>b+=c);res.on('end',()=>r({status:res.statusCode,body:b,csp:res.headers['content-security-policy']}))}))
 assert.equal(page.status,200)
 assert.deepEqual(JSON.parse(page.body),{supabaseUrl:fake.url,anonKey})
 assert.ok(!page.body.includes(serviceKey))
 const index=await new Promise(r=>http.get({host:'127.0.0.1',port:app.port,path:'/',headers:{Host:publicHost}},res=>{res.resume();r(res.headers['content-security-policy'])}))
 assert.ok(index.includes('connect-src \'self\' wss://'+publicHost+' '+fake.url))

 for(const token of [undefined,'falso','t-intruso']){
  const no=await client(app,token,{key:'cualquiera',name:'X',look:1})
  assert.equal(no.type,'denied');assert.equal(no.login,true)
 }
 const first=await client(app,'t-martin')
 assert.equal(first.type,'denied');assert.equal(first.setup,true)
 const martin=await client(app,'t-martin',{name:'Martín',look:3})
 assert.equal(martin.type,'welcome')
 assert.equal(martin.id,ids.martin)
 assert.equal(martin.editor,true)
 assert.equal(martin.link,'')
 await until(()=>fake.db.perfiles.length===1)
 assert.deepEqual({...fake.db.perfiles[0],actualizado:undefined},{id:fake.db.perfiles[0].id,creado:fake.db.perfiles[0].creado,user_id:ids.martin,email:'martin@gmail.com',nickname:'Martín',look:3,tint:0,desk:null,actualizado:undefined})

 await client(app,'t-ana',{name:'martín',look:1}).then(r=>{assert.equal(r.type,'denied');assert.equal(r.setup,true)})
 const ana=await client(app,'t-ana',{name:'Ana',look:1})
 assert.equal(ana.editor,false)
 martin.send({type:'editor'});ana.send({type:'editor'})
 martin.send({type:'profile',look:5,tint:2})
 await ana.wait(m=>m.type==='presence'&&m.look===5)
 martin.send({type:'profile',name:'Tincho'})
 await ana.wait(m=>m.type==='renamed'&&m.name==='Tincho')
 ana.send({type:'profile',name:'tincho'})
 await ana.wait(m=>m.type==='warning'&&/en uso/.test(m.error))
 ana.send({type:'chat',channel:ids.martin,text:'hola directo'})
 await martin.wait(m=>m.text==='hola directo')
 await until(()=>fake.db.mensajes.length===1)
 assert.deepEqual(fake.db.mensajes[0].destinatarios,[ids.ana,ids.martin])
 await until(()=>fake.db.perfiles.find(p=>p.user_id===ids.martin)?.nickname==='Tincho')
 assert.equal(fake.db.perfiles.find(p=>p.user_id===ids.martin).look,5)

 // Otra pestaña con la misma cuenta reemplaza a la anterior.
 const again=await client(app,'t-martin')
 assert.equal(again.id,ids.martin)
 await martin.wait(()=>martin.socket.readyState===3)
 again.socket.close();ana.socket.close()
 await until(()=>fake.db.actividad.filter(a=>a.tipo==='desconexion').length>=2)
 const kinds=fake.db.actividad.map(a=>a.user_id===ids.martin?a.tipo:'ana:'+a.tipo)
 for(const k of ['conexion','editor','avatar','nombre','desconexion','ana:conexion'])assert.ok(kinds.includes(k),k)
 assert.ok(!kinds.includes('ana:editor'))

 // Al reiniciar, el perfil y el historial vuelven desde la base.
 app.close()
 app=await office({port:0,publicHost,db})
 const back=await client(app,'t-martin')
 assert.equal(back.type,'welcome')
 assert.equal(back.people.find(p=>p.id===ids.martin).name,'Tincho')
 assert.equal(back.people.find(p=>p.id===ids.martin).look,5)
 assert.deepEqual(back.messages.map(m=>[m.text,m.name,m.recipient]),[['hola directo','Ana','Tincho']])
 const other=await client(app,'t-ana')
 assert.deepEqual(other.messages.map(m=>m.text),['hola directo'])
 back.socket.close();other.socket.close()
})

test('salones: se cargan y se guardan en Supabase',async t=>{
 const fake=await fakeSupabase()
 const db=supabase({url:fake.url,anonKey,serviceKey})
 assert.equal(await db.rooms(),null)
 const world={next:3,rooms:{0:{id:0,name:'Planta baja'},1:{id:1,name:'Taller'},2:{id:2,name:'Sala'}}}
 await db.saveRooms(world)
 assert.deepEqual(fake.db.salones.map(r=>r.id),[0,1,2])
 delete world.rooms[2]
 await db.saveRooms(world)
 assert.deepEqual(fake.db.salones.map(r=>r.id),[0,1])
 assert.deepEqual(await db.rooms(),{next:2,rooms:{0:{id:0,name:'Planta baja'},1:{id:1,name:'Taller'}}})
 fake.close()
})
