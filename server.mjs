import {pictureService} from './pictures.mjs'
import {releases} from './releases.mjs'
import {social} from './social.mjs'
import {supabase} from './supabase.mjs'
import {catalogService,readJson} from './catalog.mjs'
import {groups,allowed} from './emojis.mjs'
import http from 'node:http'
import os from 'node:os'
import {randomBytes, randomUUID, timingSafeEqual} from 'node:crypto'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import WebSocket from 'faye-websocket'

const secret=()=>randomBytes(24).toString('base64url')
const maxPeople=20
const same=(a,b)=>{
 if(typeof a!=='string'||typeof b!=='string'||!b)return false
 const x=Buffer.from(a),y=Buffer.from(b)
 return x.length===y.length&&timingSafeEqual(x,y)
}
// Credenciales TURN temporales de Cloudflare Realtime. El token queda en el servidor.
export function cloudflareTurn(env=process.env,{ttl=86400,request=fetch}={}){
 const id=env.CF_TURN_KEY_ID,token=env.CF_TURN_API_TOKEN
 if(!id||!token)return null
 return async()=>{
  const r=await request('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(id)+'/credentials/generate-ice-servers',{
   method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},
   body:JSON.stringify({ttl}),redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw Error('TURN respondió '+r.status)
  const list=[(await r.json()).iceServers].flat().filter(s=>s&&s.urls)
  if(!list.length)throw Error('TURN sin servidores')
  return list.map(({urls,username,credential})=>({urls,...(username?{username,credential}:{})}))
 }
}
const spots=[[288,184],[237,175],[340,175],[140,175],[432,175],[94,112],[483,111],[288,267],[220,113],[356,113],[128,283],[460,263],[245,204],[332,204],[383,174],[47,174],[527,174],[262,245],[315,245],[288,65]]
const clean=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n):''
function lanAddress(){
 const nets=Object.entries(os.networkInterfaces()).flatMap(([name,ips])=>ips.map(i=>({...i,name})))
 return nets.filter(i=>!i.internal&&i.family==='IPv4'&&/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(i.address))
  .sort((a,b)=>score(b.name)-score(a.name))[0]?.address
 function score(name){return /wi-?fi|wlan/i.test(name)?3:/virtual|vethernet|docker|vpn/i.test(name)?0:1}
}
// NEXO_PUBLIC_HOST=localhost:<puerto> (o 127.0.0.1) es el modo servidor para probar en la PC con Supabase develop:
// igual que en internet pero por http y ws, sin Cloudflare. Acepta las dos formas de escribir la dirección local.
export const isLocal=host=>/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host||'')
export async function office({preview=false,port=4780,lan=false,invite=secret(),stopKey,root=fileURLToPath(new URL('.',import.meta.url)),planFile,publicHost,adminKey,turn,turnEvery=12*3600*1000,db}={}){
 if(preview&&(lan||publicHost||db||!planFile))throw Error('La prueba con perfiles locales solo admite loopback.')
 const users=new Map(),sessions=new Map(),sockets=new Set(),history=[],servers=[]
 const client=releases({root,sockets,notify:broadcast})
 let link='',number=0,ice=null,iceTimer
 if(publicHost){
  publicHost=publicHost.toLowerCase()
  if(!/^[a-z0-9.-]+(:\d+)?$/.test(publicHost))throw Error('NEXO_PUBLIC_HOST debe ser solo el dominio, por ejemplo oficina.ejemplo.com')
  if(db)invite=adminKey=''
  else if(!invite||invite.length<16)throw Error('Falta NEXO_INVITE_KEY (mínimo 16 caracteres) para el modo servidor.')
  if(adminKey&&adminKey===invite)throw Error('NEXO_ADMIN_KEY tiene que ser distinta de NEXO_INVITE_KEY.')
  if(!db)link=(isLocal(publicHost)?'http://':'https://')+publicHost+'/#'+invite
 }
 else db=null
 async function refreshIce(){
  try{ice=await turn();broadcast({type:'ice',iceServers:ice});iceTimer=setTimeout(refreshIce,turnEvery)}
  catch(e){console.warn('No se pudieron renovar las credenciales TURN: '+e.message);iceTimer=setTimeout(refreshIce,5*60*1000)}
  iceTimer.unref?.()
 }
 if(turn)await refreshIce()
 const visible=(entry,id)=>{
  if(!entry.to.includes(id))return false
  const p=users.get(id)?.person
  return entry.msg.channel!=='near'||(p&&entry.floor===p.floor&&entry.zone===space.zone(p))
 }
 function syncChat(p){
  send(users.get(p.id).ws,{type:'context',messages:history.filter(h=>visible(h,p.id)).map(h=>h.msg)})
 }
// Con Supabase, el plano y el chat se cargan de la base y se guardan ahí.
 const warn=what=>e=>console.warn(what+': '+e.message)
 const persist=preview?preview.save:db&&(async(copy,changes,p,salon)=>{
  await db.saveRooms(copy,changes)
  if(copy)db.log(p.id,'editor',{accion:'publicar',salon}).catch(warn('Actividad'))
 })
 // Catálogo de sprites del backoffice (solo con Supabase).
 const saved=preview?preview.world:db&&await db.rooms()
 let space
 const catalog=db&&catalogService({db,inUse:code=>space?space.inUse(code):Object.values(saved?.rooms||{}).some(r=>r.items?.includes(code)||r.tiles?.includes(code)),onChange:items=>broadcast({type:'catalog',items})})
 if(catalog)await catalog.load().catch(e=>console.warn('No se pudo cargar el catálogo: '+e.message))
 const art=pictureService({db,planFile})
 space=social({art,users,send,syncChat,planFile,saved,...(preview?preview.members():db?await db.desks():{}),persist,catalog:()=>catalog?catalog.map():new Map()})
 if(db)for(const r of await db.messages(120))history.push({to:r.destinatarios,floor:r.piso,zone:r.zona,
  msg:{type:'message',n:++number,channel:r.canal,id:r.autor,name:r.nombre,look:r.look,text:r.texto,at:Date.parse(r.creado),recipient:r.para??undefined}})
 const log=(user,tipo,detalle)=>{if(db&&user.account)db.log(user.person.id,tipo,detalle).catch(warn('Actividad'))}
 const saveProfile=user=>{
  const p=user.person
  if(db&&user.account)db.saveProfile({user_id:p.id,email:user.account.email,nickname:p.name,look:p.look,tint:p.tint??0}).catch(warn('Perfil'))
 }
 const validName=n=>clean(n,22).replace(/\s+/g,' ')
 async function authenticate(token){
  const login={login:true}
  if(typeof token!=='string'||!token||token.length>4096)return {error:'Entrá con tu cuenta de Google.',...login}
  const u=await db.user(token)
  if(!u)return {error:'Tu sesión venció. Volvé a entrar con Google.',...login}
  const ok=await db.allowed(u.email)
  if(!ok)return {error:'La cuenta '+u.email+' no está habilitada. Pedile acceso al administrador.',...login}
  return {...u,admin:ok.es_admin===true,profile:await db.profile(u.id)}
 }
 const roster=()=>[...users.values()].map(u=>u.person)
 function send(ws,data){if(ws.readyState===1)ws.send(JSON.stringify(data))}
 function broadcast(data,except){for(const u of users.values())if(u!==except)send(u.ws,data)}
 function receive(ws,host){
  sockets.add(ws)
  let user,pending=false,alive=true,budget=80,stamp=Date.now(),lastChat=0,lastReaction=0
  const timeout=setTimeout(()=>ws.close(4000,'Ingreso pendiente'),10000)
  const pulse=setInterval(()=>{
   if(!alive){ws.close(4001,'Sin respuesta');return}
   alive=false
   ws.ping('',()=>{alive=true})
  },15000)
  ws.onerror=()=>{}
  ws.onclose=()=>{
   sockets.delete(ws);client.left(ws);clearInterval(pulse);clearTimeout(timeout)
   if(!user||user.ws!==ws)return
   users.delete(user.person.id);space.disconnect(user.person);space.routes();log(user,'desconexion')
   user.expires=Date.now()+15*60*1000
   user.ws=null
   broadcast({type:'left',id:user.person.id})
  }
  function reject(error,extra){send(ws,{type:'denied',error,...extra});ws.close(4003,'Ingreso rechazado')}
  function enter(m,account){
   const now=Date.now()
   for(const [k,u] of sessions)if(!u.ws&&u.expires<now)sessions.delete(k)
   if(preview){
    account=preview.identify(m)
    if(!account)return reject('Ingresá un nombre y elegí un personaje.')
   }
   const saved=account.profile
   const name=saved?saved.nickname:validName(m.name),look=saved?saved.look:m.look
   if(db&&!saved&&!name)return reject('',{setup:true})
   if(!name)return reject('Escribí tu nombre.')
   const id=account.id
   let old=id?users.get(id)||[...sessions.values()].find(u=>u.person.id===id):sessions.get(m.session)
   if(old?.ws&&!id)old=null
   if(users.size-(old?.ws?1:0)>=maxPeople)return reject('La oficina está completa.')
   if(roster().some(p=>p.id!==id&&p.name.toLowerCase()===name.toLowerCase()))return reject('Ese nombre está en uso. Probá otro.',{setup:db&&!saved})
   if(!Number.isInteger(look)||look<0||look>=12)return reject('Elegí un personaje.',{setup:db&&!saved})
   if(old?.ws){
    // La misma cuenta entró desde otra pestaña: se cierra la anterior.
    const prev=old.ws;old.ws=null;users.delete(id);space.disconnect(old.person);broadcast({type:'left',id})
    prev.close(4009,'Entraste desde otra pestaña')
   }
   const [x,y]=space.spawn()||spots.find(([x,y])=>!space.locked(x,y)&&!roster().some(p=>!p.floor&&Math.hypot(p.x-x,p.y-y)<28))||spots[0]
   user=old&&!old.ws?old:{token:secret(),person:{id:id||randomUUID(),x,y,dir:'down',status:0,tint:saved?.tint??0,desk:null}}
   Object.assign(user.person,{name,look})
   Object.assign(user,{ws,lastMove:now,credit:45,account:id?account:null,editor:preview?account.admin:db?account.admin:publicHost?account.admin:host&&!m.remote})
   sessions.set(user.token,user);users.set(user.person.id,user)
   const layout=space.join(user.person)
   clearTimeout(timeout)
   client.bind(ws,m.release)
   send(ws,{type:'welcome',release:client.id,id:user.person.id,session:user.token,people:roster().map(p=>space.view(p,user.person.floor)),link:user.editor?link:'',editor:user.editor,...space.permits(user.person,user.editor),...layout,
    emojis:groups,...(ice?{iceServers:ice}:{}),...(catalog?{catalog:catalog.list()}:{}),messages:history.filter(h=>visible(h,user.person.id)).map(h=>h.msg)})
   for(const u of users.values())if(u!==user)send(u.ws,{type:'joined',person:space.view(user.person,u.person.floor)})
   space.routes()
   if(db&&!saved)saveProfile(user)
   log(user,'conexion',{editor:user.editor})
  }
  ws.onmessage=event=>{
   const now=Date.now()
   budget=Math.min(80,budget+(now-stamp)*0.035);stamp=now
   if(--budget<0){ws.close(4008,'Demasiados mensajes');return}
   if(typeof event.data!=='string')return
   let m
   try{m=JSON.parse(event.data)}catch{return}
   if(!m||typeof m!=='object')return
   if(!user){
    if(m.type!=='join'||pending)return
    if(db){
     pending=true
     authenticate(m.token).then(account=>{
      pending=false
      if(ws.readyState!==1)return
      if(account.error)return reject(account.error,{login:account.login})
      enter(m,account)
     },e=>{console.warn('Supabase: '+e.message);reject('No se pudo validar tu cuenta. Probá de nuevo en un momento.')})
     return
    }
    const admin=!!publicHost&&same(m.key,'admin='+adminKey)
    if(!host&&!admin&&!same(m.key,invite))return reject('Pedile al anfitrión un enlace de invitación vigente.')
    return enter(m,{admin})
   }
   const p=user.person,id=p.id
   if(m.type==='editor'){if(user.editor)log(user,'editor',{accion:'abrir',salon:p.floor});return}
   if(preview&&m.type==='profile'&&Number.isInteger(m.look)&&m.look>=0&&m.look<12)preview.look(id,m.look)
   if(m.type==='profile'&&db){
    const before=p.look
    if(m.name!==undefined){
     const name=validName(m.name)
     if(!name)return send(ws,{type:'warning',error:'Escribí un nombre.'})
     if(name!==p.name){
      if(roster().some(q=>q!==p&&q.name.toLowerCase()===name.toLowerCase()))return send(ws,{type:'warning',error:'Ese nombre está en uso. Probá otro.'})
      log(user,'nombre',{antes:p.name,despues:name});p.name=name;space.rename(p)
      broadcast({type:'renamed',id,name});saveProfile(user)
     }
     if(m.look===undefined&&m.tint===undefined&&m.desk===undefined&&!m.style)return
    }
    space.handle(p,m,user.editor)
    if(p.look!==before){
     log(user,'avatar',{look:p.look,tint:p.tint})
     saveProfile(user)
    }
    return
   }
   if(m.type==='move'){

    if(!Number.isFinite(m.x)||!Number.isFinite(m.y))return
    if(m.floor!==undefined&&m.floor!==p.floor)return
    const distance=Math.hypot(p.x-m.x,p.y-m.y)
    const racing=p.car&&p.racing
    const running=!p.car&&p.sitting==null&&m.running===true
    const rate=racing ? .35:p.car ? .30:running ? .20:.135
    // WebSocket puede entregar varios movimientos juntos. Reservar hasta 750 ms
    // de viaje para el auto, sin ampliar el salto permitido por cada mensaje.
    const maxStep=racing?90:60
    const reserve=p.car?750*rate:maxStep
    user.credit=Math.min(reserve,user.credit+Math.max(0,now-user.lastMove)*rate)
    user.lastMove=now
    let clear=distance<=maxStep&&distance<=user.credit&&space.inside(p,m.x,m.y)&&space.allowed(p,m.x,m.y)
    if((p.car||running)&&clear)for(let step=4;step<distance;step+=4){
     if(!space.allowed(p,p.x+(m.x-p.x)*step/distance,p.y+(m.y-p.y)*step/distance)){clear=false;break}
    }
    if(!clear){
     send(ws,{type:'reset',x:p.x,y:p.y});return
    }
    user.credit-=distance
    const oldZone=space.zone(p)
    p.x=m.x;p.y=m.y
    if(['up','down','left','right'].includes(m.dir))p.dir=m.dir
    const rc=p.car&&p.racing&&Number.isInteger(m.yaw)&&Math.abs(m.yaw)<=3142
    if(rc){p.heading=m.yaw/1000;p.slip=m.slip===true;p.braking=m.braking===true}
    space.local(p,{type:'move',id,x:p.x,y:p.y,dir:p.dir,...(rc?{yaw:m.yaw,slip:p.slip,braking:p.braking}:{})},user);space.moved(p,oldZone,distance>0)
   }else if(m.type==='status'&&Number.isInteger(m.status)&&m.status>=0&&m.status<4){
    p.status=m.status;broadcast({type:'status',id,status:p.status})
   }else if(m.type==='reaction'&&Number.isInteger(m.icon)&&m.icon>=0&&m.icon<6&&now-lastReaction>750){
    lastReaction=now;space.local(p,{type:'reaction',id,icon:m.icon})
   }else if(m.type==='react'){
    if(!Number.isSafeInteger(m.n)||!allowed.has(m.emoji))return
    const entry=history.find(h=>h.msg.n===m.n&&visible(h,id))
    if(!entry)return send(ws,{type:'warning',error:'El mensaje ya no está disponible.'})
    const reactions=entry.msg.reactions??=[]
    const i=reactions.findIndex(r=>r.id===id&&r.emoji===m.emoji)
    if(i!==-1)reactions.splice(i,1)
    else{
     if(reactions.length>=90||reactions.filter(r=>r.id===id).length>=6)
      return send(ws,{type:'warning',error:'Límite de reacciones. Quitá una antes de sumar otra.'})
     reactions.push({id,name:p.name,emoji:m.emoji})
    }
    for(const [uid,u] of users)if(visible(entry,uid))send(u.ws,{type:'react',n:m.n,reactions})
   }else if(m.type==='chat'){
    const text=clean(m.text,600)
    if(!text)return
    const fail=error=>send(ws,{type:'warning',error,text,channel:m.channel})
    if(now-lastChat<300)return fail('Esperá un instante antes de enviar otro mensaje.')
    lastChat=now
    const channel=m.channel
    let to=null,recipient
    if(channel==='near'){
     to=roster().filter(q=>space.near(p,q)).map(q=>q.id)
     if(to.length<2)return fail('No hay nadie en tu alcance. Acercate o usá Directos.')
    }else{
     recipient=users.get(channel)?.person
     if(!recipient||recipient.id===id)return fail('Esa persona ya no está en la oficina.')
     to=[id,recipient.id]
    }
    const msg={type:'message',n:++number,channel,id,name:p.name,look:p.look,text,at:now,recipient:recipient?.name}
    history.push({msg,to,floor:p.floor,zone:space.zone(p)});if(history.length>120)history.shift()
    if(db)db.saveMessage({canal:channel,autor:id,nombre:p.name,look:p.look,para:msg.recipient??null,destinatarios:to,
     piso:p.floor,zona:space.zone(p)??null,texto:text,creado:new Date(now).toISOString()}).catch(warn('Mensaje'))
    for(const [uid,u] of users)if(to.includes(uid))send(u.ws,msg)
   }else space.handle(p,m,user.editor)
  }
 }
 function json(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(data===undefined?'':JSON.stringify(data))
 }
 // Backoffice: cada pedido a /api/ valida la sesión de Google y que el correo tenga es_admin.
 async function backoffice(req,res){
  try{
   const sprite=req.method==='GET'&&/^\/sprites\/(\d{1,9})\.png(\?v=\d+)?$/.exec(req.url)
   if(sprite){
    const bytes=await catalog.sprite(Number(sprite[1]))
    if(!bytes)return json(res,404)
    res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff',
     'Content-Security-Policy':"default-src 'none'"})
    return res.end(bytes)
   }
   const route=/^\/api\/catalogo(?:\/([0-9a-f-]{36}))?$/.exec(req.url)
   if(!route)return json(res,404)
   if(req.method!=='GET'&&req.headers.origin!==(isLocal(publicHost)?'http://':'https://')+req.headers.host)return json(res,403,{error:'Origen inválido.'})
   const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1]
   const account=token&&token.length<4096&&await db.user(token)
   const allowed=account&&await db.allowed(account.email)
   if(!allowed?.es_admin)return json(res,account?403:401,{error:account?'Solo el administrador puede usar el backoffice.':'Entrá con tu cuenta de Google.'})
   const id=route[1]
   if(req.method==='GET'&&!id)return json(res,200,await catalog.all())
   if(req.method==='POST'&&!id)return json(res,201,await catalog.create(await readJson(req)))
   if(req.method==='PATCH'&&id){const item=await catalog.update(id,await readJson(req));return item?json(res,200,item):json(res,404,{error:'No existe.'})}
   if(req.method==='DELETE'&&id)return json(res,(await catalog.remove(id))?204:404)
   json(res,405,{error:'Método no permitido.'})
  }catch(e){
   const user=/^(Poné|Tipo|Valor|Solo|Falta|La imagen|El ancho|Máximo|Un piso|Pedido)/.test(e.message)
   if(!user)console.warn('Backoffice: '+e.message)
   json(res,user?400:502,{error:user?e.message:'No se pudo completar. Revisá la conexión con Supabase.'})
  }
 }
 async function pictures(req,res){
  const token=/^Bearer (.+)$/.exec(req.headers.authorization||'')?.[1]
  const u=token&&sessions.get(token)
  if(!u?.ws||users.get(u.person.id)!==u)return json(res,401,{error:'Volvé a conectarte a la oficina.'})
  const p=u.person,room=space.pictureRoom(p)
  const file=/^\/api\/pictures\/([0-9a-f-]{36})$/.exec(req.url)
  if(!file&&req.url==='/api/pictures'&&req.method==='GET')return json(res,200,space.myPictures(p))
  const library=file&&!room.pictures?.some(a=>a.id===file[1])?{pictures:space.myPictures(p)}:room
  if(file&&req.method==='GET'){
   try{
    const data=await art.read(file[1],p,library)
    if(!data||p.floor!==room.id)return json(res,404)
    res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})
    return res.end(data)
   }catch{return json(res,503)}
  }
  if(req.method!=='POST'||!file&&req.url!=='/api/pictures')return json(res,404)
  const rights=space.permits(p,u.editor).rights
  if(room.track||!rights.upload||!(rights.own||rights.common||rights.other))return json(res,403,{error:'No tenés permiso para subir imágenes.'})
  try{return json(res,201,await art.upload(req,p,file?.[1],library))}
  catch(e){return json(res,400,{error:e.message})}
 }
 async function listen(address){
  const local=address==='127.0.0.1'
  const localHost=req=>[address,...(local?['localhost']:[])].some(h=>req.headers.host===h+':'+port)
  const plain=!publicHost||isLocal(publicHost)
  const validHost=!publicHost?localHost:plain?req=>local&&localHost(req):req=>req.headers.host===publicHost
  const scheme=plain?'http://':'https://'
  const server=http.createServer((req,res)=>{
   if(local&&localHost(req)&&req.method==='POST'&&req.url==='/stop'&&stopKey&&req.headers.authorization==='Bearer '+stopKey){
    res.writeHead(204);res.end();close();return
   }
   if(req.url==='/config.json'&&req.method==='GET'&&validHost(req)){
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(JSON.stringify(db?db.config:preview?{preview:true}:{}));return
   }
   if(req.url.startsWith('/api/pictures')&&validHost(req)&&(!req.headers.origin||req.headers.origin===scheme+req.headers.host))return pictures(req,res)
   if(catalog&&validHost(req)&&(req.url.startsWith('/api/')||req.url.startsWith('/sprites/')))return backoffice(req,res)
   const deploy=local&&localHost(req)&&req.method==='POST'&&stopKey&&same(req.headers.authorization,'Bearer '+stopKey)
    &&/^\/deploy\/(prepare|activate|cancel)\/([a-f0-9]{40})$/.exec(req.url)
   if(deploy){
    try{const result=client.control(deploy[1],deploy[2]);res.writeHead(200,{'Cache-Control':'no-store'});res.end(result)}
    catch(e){console.error('Actualización rechazada:',e.message);json(res,409)}
    return
   }
   const file=client.file(req.url)
   if(!validHost(req)||req.method!=='GET'||!file||!catalog&&/^\/(?:v\/[a-f0-9]{40}\/)?admin/.test(req.url)){res.writeHead(404);res.end();return}
   res.writeHead(200,{'Content-Type':file[0].startsWith('image/')?file[0]:file[0]+'; charset=utf-8',
    'Cache-Control':req.url.startsWith('/v/')?'public, max-age=31536000, immutable':file[0].startsWith('image/')?'public, max-age=3600':req.url.startsWith('/assets/')&&!req.url.includes('/main.')?'public, max-age=31536000, immutable':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; connect-src 'self' "+(plain?'ws://':'wss://')+req.headers.host+(db?' '+db.origin:'')+"; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
   res.end(file[1])
  })
  server.on('upgrade',(req,socket,head)=>{
   if(!validHost(req)||req.headers.origin!==scheme+req.headers.host||req.url!=='/office'||
      client.draining()||!WebSocket.isWebSocket(req)||sockets.size>=40){socket.destroy();return}
   receive(new WebSocket(req,socket,head,null,{maxLength:262144}),local&&!publicHost)
  })
  await new Promise((resolve,reject)=>{
   server.once('error',reject)
   server.listen(port,address,()=>{port=server.address().port;servers.push(server);resolve()})
  })
 }
 await listen('127.0.0.1')
 const address=lan&&!publicHost&&lanAddress()
 if(address){
  try{await listen(address);link='http://'+address+':'+port+'/#'+invite}
  catch{console.warn('Solo funciona en esta PC. No se pudo abrir la dirección de red local.')}
 }
 function close(){clearTimeout(iceTimer);for(const ws of sockets)ws.close();for(const srv of servers)srv.close()}
 return {port,link,close}
}
async function main(){
 const env=process.env
 const port=Number(env.NEXO_EQUIPO_PORT||4780)
 const url='http://127.0.0.1:'+port
 const dir=env.NEXO_DATA_DIR||fileURLToPath(new URL('.',import.meta.url))
 const file=join(dir,'.control-'+port)
 if(process.argv.includes('--stop')){
  try{
   const response=await fetch(url+'/stop',{method:'POST',headers:{authorization:'Bearer '+readFileSync(file,'utf8')},redirect:'error',signal:AbortSignal.timeout(2500)})
   if(response.status!==204)throw new Error()
   console.log('Nexo Equipo se cerró.')
  }catch{console.log('No se encontró una instancia activa de Nexo Equipo en esta carpeta.')}
  return
 }
 const stopKey=secret()
 try{
  const publicHost=env.NEXO_PUBLIC_HOST
  const db=publicHost&&env.SUPABASE_URL?supabase({url:env.SUPABASE_URL,anonKey:env.SUPABASE_ANON_KEY,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY}):null
  if(db&&(!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)){console.error('Faltan SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY.');process.exit(1)}
  if(env.SUPABASE_URL&&!publicHost)console.warn('SUPABASE_URL se usa solo en modo servidor (NEXO_PUBLIC_HOST). Se ignora.')
  if(publicHost&&!db&&!env.NEXO_INVITE_KEY){console.error('Modo servidor: falta NEXO_INVITE_KEY. Generá una con: openssl rand -base64 24 | tr "+/" "-_"');process.exit(1)}
  if(publicHost&&!db&&!env.NEXO_ADMIN_KEY)console.warn('Sin NEXO_ADMIN_KEY nadie podrá usar el constructor ni ver la invitación.')
  const app=await office({port,lan:process.argv.includes('--lan'),stopKey,planFile:join(dir,'plano.json'),
   ...(publicHost?{publicHost,invite:env.NEXO_INVITE_KEY,adminKey:env.NEXO_ADMIN_KEY}:{}),turn:cloudflareTurn(env),db})
  try{writeFileSync(file,stopKey,{mode:0o600})}catch(e){app.close();throw e}
  process.on('exit',()=>{
   try{if(readFileSync(file,'utf8')===stopKey)unlinkSync(file)}catch{}
  })
  console.log('Nexo Equipo   '+url+'   ·   Ctrl+C para cerrar')
  console.log(publicHost?'Modo servidor en '+(isLocal(publicHost)?'http://':'https://')+publicHost+'   ·   '+(db?'Supabase':'Invitación fija')+'   ·   TURN '+(cloudflareTurn(env)?'activo':'desactivado'):
   app.link?'Invitaciones activas en la red local. Usá Invitar en la oficina.':'Solo en esta PC.')
  process.on('SIGINT',()=>app.close())
  process.on('SIGTERM',()=>app.close())
 }catch(e){
  if(e.code!=='EADDRINUSE')throw e
  console.log('El puerto ya está en uso. Revisá '+url)
 }
 if(process.argv.includes('--open'))spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref()
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
