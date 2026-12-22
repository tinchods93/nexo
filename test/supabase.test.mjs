import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import WebSocket from 'faye-websocket'
import {office} from '../server.mjs'
import {supabase} from '../supabase.mjs'
import crypto from 'node:crypto'
import {social} from '../social.mjs'
import Plan from '../public/plan.js'

const publicHost='oficina.ejemplo.com'
const anonKey='anon-publica',serviceKey='sb_secret_servicio'
const ids={martin:'00000000-0000-0000-0000-000000000001',ana:'00000000-0000-0000-0000-000000000002',intruso:'00000000-0000-0000-0000-000000000003'}

// Supabase falso: /auth/v1/user y las tablas de /rest/v1 en memoria.
async function fakeSupabase(){
 const tokens={'t-martin':{id:ids.martin,email:'Martin@Gmail.com'},'t-ana':{id:ids.ana,email:'ana@gmail.com'},'t-intruso':{id:ids.intruso,email:'otro@gmail.com'}}
 const db={usuarios_habilitados:[{email:'martin@gmail.com',es_admin:true},{email:'ana@gmail.com',es_admin:false}],perfiles:[],puestos:[],mensajes:[],actividad:[],salones:[],catalogo:[]}
 const keys={perfiles:'user_id',salones:'id'},storage=new Map()
 let seq=0,codigo=0
 const server=http.createServer(async(req,res)=>{
  const parts=[];for await(const c of req)parts.push(c)
  const raw=Buffer.concat(parts),body=raw.toString('utf8')
  const url=new URL(req.url,'http://x'),json=(status,data)=>{res.writeHead(status,{'content-type':'application/json'});res.end(data===undefined?'':JSON.stringify(data))}
  if(url.pathname==='/auth/v1/user'){
   const u=req.headers.apikey===anonKey&&tokens[req.headers.authorization?.replace('Bearer ','')]
   return u?json(200,u):json(401,{msg:'invalid'})
  }
  if(req.headers.apikey!==serviceKey||req.headers.authorization)return json(401,{})
  if(url.pathname.startsWith('/storage/v1/object/sprites')){
   const path=url.pathname.slice('/storage/v1/object/sprites/'.length)
   if(req.method==='POST'){storage.set(path,raw);return json(200,{Key:path})}
   if(req.method==='GET'){if(!storage.has(path))return json(404,{});res.writeHead(200,{'content-type':'image/png'});return res.end(storage.get(path))}
   if(req.method==='DELETE'){for(const p of JSON.parse(body).prefixes)storage.delete(p);return json(200,[])}
  }
  const table=url.pathname.replace('/rest/v1/','')
  if(table==='rpc/guardar_oficina'){
   const {planos,reservas}=JSON.parse(body)
   if(db.rejectWrite)return json(409,{})
   if(planos)db.salones=Object.entries(planos).map(([id,datos])=>({id:Number(id),datos}))
   for(const r of reservas)db.puestos=[...db.puestos.filter(a=>a.user_id!==r.user_id),r]
   return json(204)
  }
  if(!db[table])return json(404,{})
  let rows=db[table]
  for(const [k,v] of url.searchParams){
   if(v.startsWith('eq.'))rows=rows.filter(r=>String(r[k])===v.slice(3))
   if(v==='is.true')rows=rows.filter(r=>r[k]===true)
   if(v.startsWith('not.in.')){const out=v.slice(8,-1).split(',');rows=rows.filter(r=>!out.includes(String(r[k])))}
  }
  if(req.method==='GET'){
   const order=url.searchParams.get('order'),limit=Number(url.searchParams.get('limit')||1e9)
   if(order==='id.desc')rows=[...rows].sort((a,b)=>b.id-a.id)
   return json(200,rows.slice(0,limit))
  }
  if(req.method==='DELETE'){db[table]=db[table].filter(r=>!rows.includes(r));return json(204)}
  const now=new Date().toISOString()
  if(req.method==='PATCH'){for(const r of rows)Object.assign(r,JSON.parse(body));return json(200,rows)}
  for(const row of [JSON.parse(body)].flat()){
   const key=keys[table],old=key&&db[table].find(r=>r[key]===row[key])
   if(old)Object.assign(old,row)
   else db[table].push(table==='catalogo'?{id:crypto.randomUUID(),codigo:++codigo,creado:now,actualizado:now,...row}:{id:++seq,creado:now,...row})
  }
  json(201,(req.headers.prefer||'').includes('representation')?db[table].slice(-1):undefined)
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 return {db,storage,url:'http://127.0.0.1:'+server.address().port,close:()=>server.close()}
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
 let app
 t.after(()=>{app?.close();fake.close()})
 app=await office({port:0,publicHost,db})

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
 assert.deepEqual({...fake.db.perfiles[0],actualizado:undefined},{id:fake.db.perfiles[0].id,creado:fake.db.perfiles[0].creado,user_id:ids.martin,email:'martin@gmail.com',nickname:'Martín',look:3,tint:0,actualizado:undefined})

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

// PNG mínimo: alcanza con la firma y el encabezado IHDR para validar tamaño.
function png(w,h,extra=0){
 const b=Buffer.alloc(33+extra)
 Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]).copy(b)
 b.writeUInt32BE(13,8);b.write('IHDR',12,'latin1');b.writeUInt32BE(w,16);b.writeUInt32BE(h,20)
 return b
}
function call(app,method,path,{token,body,origin='https://'+publicHost}={}){
 return new Promise((resolve,reject)=>{
  const data=body&&JSON.stringify(body)
  const req=http.request({host:'127.0.0.1',port:app.port,path,method,headers:{Host:publicHost,Origin:origin,
   ...(token?{authorization:'Bearer '+token}:{}),...(data?{'content-type':'application/json'}:{})}},res=>{
   const parts=[];res.on('data',c=>parts.push(c))
   res.on('end',()=>{const raw=Buffer.concat(parts);let json=null;try{json=JSON.parse(raw)}catch{}resolve({status:res.statusCode,json,raw,type:res.headers['content-type']})})
  })
  req.on('error',reject);req.end(data)
 })
}

test('backoffice: solo admin, validaciones, Storage y catálogo en los clientes',{timeout:15000},async t=>{
 const fake=await fakeSupabase()
 fake.db.perfiles.push({user_id:ids.ana,email:'ana@gmail.com',nickname:'Ana',look:1,tint:0,desk:null})
 const db=supabase({url:fake.url,anonKey,serviceKey})
 let app
 t.after(()=>{app?.close();fake.close()})
 app=await office({port:0,publicHost,db})
 assert.equal((await call(app,'GET','/admin')).status,200)
 const desk={nombre:'Escritorio largo',tipo:'mueble',caminable:false,escritorio:true,activo:true,png:png(64,32).toString('base64')}
 assert.equal((await call(app,'GET','/api/catalogo')).status,401)
 assert.equal((await call(app,'GET','/api/catalogo',{token:'t-ana'})).status,403)
 assert.equal((await call(app,'POST','/api/catalogo',{token:'t-ana',body:desk})).status,403)
 assert.equal((await call(app,'POST','/api/catalogo',{token:'t-martin',body:desk,origin:'https://malo.com'})).status,403)
 for(const [bad,why] of [[{png:Buffer.from('GIF89a').toString('base64')},/PNG/],[{png:png(33,32).toString('base64')},/múltiplos/],
  [{png:png(160,32).toString('base64')},/Máximo/],[{png:png(32,32,520*1024).toString('base64')},/512 KB/],
  [{tipo:'piso',png:png(64,32).toString('base64')},/casilla/],[{tipo:'ventana'},/Tipo/],[{nombre:' '},/nombre/],[{tipo:'objeto'},/escritorio/]]){
  const r=await call(app,'POST','/api/catalogo',{token:'t-martin',body:{...desk,...bad}})
  assert.equal(r.status,400,JSON.stringify(r.json));assert.match(r.json.error,why)
 }
 assert.equal(fake.storage.size,0)
 const ana=await client(app,'t-ana')
 assert.deepEqual(ana.catalog,[])
 const made=await call(app,'POST','/api/catalogo',{token:'t-martin',body:desk})
 assert.equal(made.status,201)
 assert.equal(made.json.ancho,2);assert.equal(made.json.alto,1)
 assert.equal(fake.storage.size,1)
 const got=await ana.wait(m=>m.type==='catalog'&&m.items.length===1)
 assert.deepEqual({...got.items[0],v:0},{codigo:made.json.codigo,nombre:'Escritorio largo',tipo:'mueble',ancho:2,alto:1,caminable:false,escritorio:true,v:0})
 assert.ok(!JSON.stringify(got).includes('.png'))
 const image=await call(app,'GET','/sprites/'+made.json.codigo+'.png')
 assert.equal(image.status,200);assert.equal(image.type,'image/png');assert.ok(image.raw.equals(png(64,32)))
 assert.equal((await call(app,'GET','/sprites/999.png')).status,404)
 const tile=await call(app,'POST','/api/catalogo',{token:'t-martin',body:{nombre:'Baldosa',tipo:'piso',png:png(32,32).toString('base64')}})
 assert.equal(tile.json.caminable,true)
 const list=await call(app,'GET','/api/catalogo',{token:'t-martin'})
 assert.equal(list.json.length,2)
 const off=await call(app,'PATCH','/api/catalogo/'+made.json.id,{token:'t-martin',body:{activo:false,nombre:'Escritorio viejo'}})
 assert.equal(off.json.activo,false);assert.equal(off.json.nombre,'Escritorio viejo')
 await ana.wait(m=>m.type==='catalog'&&m.items.length===1&&m.items[0].tipo==='piso')
 const before=fake.db.catalogo.find(i=>i.id===made.json.id).archivo
 await call(app,'PATCH','/api/catalogo/'+made.json.id,{token:'t-martin',body:{png:png(32,64).toString('base64')}})
 const after=fake.db.catalogo.find(i=>i.id===made.json.id)
 assert.notEqual(after.archivo,before);assert.equal(after.alto,2)
 assert.ok(!fake.storage.has(before))
 assert.equal((await call(app,'DELETE','/api/catalogo/'+made.json.id,{token:'t-ana'})).status,403)
 assert.equal((await call(app,'DELETE','/api/catalogo/'+made.json.id,{token:'t-martin'})).status,204)
 assert.equal(fake.db.catalogo.length,1);assert.equal(fake.storage.size,1)
 assert.equal((await call(app,'DELETE','/api/catalogo/'+made.json.id,{token:'t-martin'})).status,404)
 ana.socket.close()
})

test('asignación solo por admin, diseño personal, publicación y reinicio con la cuenta desconectada',async t=>{
 const fake=await fakeSupabase()
 t.after(()=>fake.close())
 const db=supabase({url:fake.url,anonKey,serviceKey})
 const users=new Map(),log=[]
 const load=async()=>social({
  users,send:(ws,m)=>log.push({ws,...m}),syncChat:()=>{},
  saved:await db.rooms(),...await db.desks(),persist:(world,changes)=>db.saveRooms(world,changes)
 })
 const ana={id:ids.ana,name:'Ana',x:272,y:284,floor:1}
 const admin={id:ids.martin,name:'Martín',x:272,y:284,floor:1}
 fake.db.perfiles.push({user_id:ana.id,nickname:ana.name},{user_id:admin.id,nickname:admin.name})
 let s=await load()
 const join=p=>{
  const layout=s.join(p)
  users.set(p.id,{person:p,ws:p.id,editor:p===admin})
  return layout
 }
 join(ana)
 const layout=join(admin)
 assert.equal(layout.cells.filter(Plan.desk).length,20)
 const plan={...layout,type:'plan',floor:1,spaces:{8:{name:'Soporte',kind:'desk',owner:ana.id}},meetings:[8]}
 plan.areas=[...layout.areas];plan.areas[1]=8;plan.areas[19]=8
 await s.handle(ana,plan,false)
 await s.handle(ana,{type:'profile',desk:1},false)
 assert.equal(ana.desk,null)
 assert.equal(fake.db.puestos.length,0)
 await s.handle(admin,plan,true)
 assert.equal(ana.desk,1)
 await s.handle(ana,{type:'profile',style:{monitor:2,chair:3,shirt:8,scarf:2,glasses:1,rug:999,owner:'x'}},false)
 assert.deepEqual(fake.db.puestos[0].diseno,{monitor:2,chair:3,shirt:8,scarf:2,glasses:1})
 await s.handle(ana,{type:'profile',style:{shirt:9,scarf:-1,glasses:2.2}},false)
 assert.deepEqual([ana.shirt,ana.scarf,ana.glasses],[8,2,1])
 s.handle(ana,{type:'floor',from:1,tile:134},false)
 assert.equal(ana.floor,0);assert.equal(ana.desk,null)
 assert.equal(log.findLast(m=>m.type==='enter').reservation.seat,1)
 users.delete(ana.id);s.leave(ana)
 const from=Plan.base,to=Plan.shape(30,14)
 const shift={...plan,rev:1,ancho:30,alto:14,mover:{dx:1,dy:1},
  cells:Plan.reshape(plan.cells,from,to,1,1,1),areas:Plan.reshape(plan.areas,from,to,1,1)}
 fake.db.rejectWrite=true
 await s.handle(admin,shift,true)
 assert.equal(log.at(-1).reservation.room,null)
 assert.equal(fake.db.puestos[0].casilla,1)
 fake.db.rejectWrite=false
 await s.handle(admin,shift,true)
 assert.equal(fake.db.puestos[0].casilla,32)
 users.clear();s=await load()
 const back=join({...ana,floor:1,x:80,y:124})
 assert.equal(back.stations[0].name,'Ana')
 assert.equal(back.reservation.seat,32)
 assert.equal(back.reservation.style.monitor,2)
 assert.deepEqual(back.reservation.style,{monitor:2,chair:3,shirt:8,scarf:2,glasses:1})
 assert.equal(s.zone(users.get(ana.id).person),8)
 join(admin)
 const invalid={...shift,rev:2,mover:{},cells:[...shift.cells]}
 invalid.cells[32]=1
 await s.handle(admin,invalid,true)
 assert.match(log.at(-1).error,/solo escritorio/)
 await s.handle(admin,{...invalid,spaces:{}},true)
 assert.equal(fake.db.puestos[0].salon,null)
 assert.equal(fake.db.puestos[0].diseno.monitor,2)
})
