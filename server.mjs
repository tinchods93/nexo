import {social} from './social.mjs'
import {groups,allowed} from './emojis.mjs'
import http from 'node:http'
import os from 'node:os'
import {randomBytes, randomUUID} from 'node:crypto'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import WebSocket from 'faye-websocket'

const secret=()=>randomBytes(24).toString('base64url')
const maxPeople=15
const files=new Map(['index.html','style.css','art.js','rooms.js','plan.js','studio.js','media.js','office.js'].map(name=>[
 name==='index.html'?'/':'/'+name,
 [name.endsWith('.css')?'text/css':name.endsWith('.js')?'text/javascript':'text/html',readFileSync(new URL('public/'+name,import.meta.url))]
]))
const spots=[[288,184],[237,175],[340,175],[140,175],[432,175],[94,112],[483,111],[288,267],[220,113],[356,113],[128,283],[460,263],[245,204],[332,204],[383,174]]
const clean=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n):''
function lanAddress(){
 const nets=Object.entries(os.networkInterfaces()).flatMap(([name,ips])=>ips.map(i=>({...i,name})))
 return nets.filter(i=>!i.internal&&i.family==='IPv4'&&/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(i.address))
  .sort((a,b)=>score(b.name)-score(a.name))[0]?.address
 function score(name){return /wi-?fi|wlan/i.test(name)?3:/virtual|vethernet|docker|vpn/i.test(name)?0:1}
}
export async function office({port=4780,lan=false,invite=secret(),stopKey,planFile}={}){
 const users=new Map(),sessions=new Map(),sockets=new Set(),history=[],servers=[]
 let link='',number=0
 const visible=(entry,id)=>{
  if(!entry.to.includes(id))return false
  const p=users.get(id)?.person
  return entry.msg.channel!=='near'||(p&&entry.floor===p.floor&&entry.zone===space.zone(p))
 }
 function syncChat(p){
  send(users.get(p.id).ws,{type:'context',messages:history.filter(h=>visible(h,p.id)).map(h=>h.msg)})
 }
 const space=social({users,send,syncChat,planFile})
 const roster=()=>[...users.values()].map(u=>u.person)
 function send(ws,data){if(ws.readyState===1)ws.send(JSON.stringify(data))}
 function broadcast(data,except){for(const u of users.values())if(u!==except)send(u.ws,data)}
 function receive(ws,host){
  sockets.add(ws)
  let user,alive=true,budget=80,stamp=Date.now(),lastChat=0,lastReaction=0
  const timeout=setTimeout(()=>ws.close(4000,'Ingreso pendiente'),10000)
  const pulse=setInterval(()=>{
   if(!alive){ws.close(4001,'Sin respuesta');return}
   alive=false
   ws.ping('',()=>{alive=true})
  },15000)
  ws.onerror=()=>{}
  ws.onclose=()=>{
   sockets.delete(ws);clearInterval(pulse);clearTimeout(timeout)
   if(!user||user.ws!==ws)return
   users.delete(user.person.id);space.leave(user.person);space.routes()
   user.expires=Date.now()+15*60*1000
   user.ws=null
   broadcast({type:'left',id:user.person.id})
  }
  function reject(error){send(ws,{type:'denied',error});ws.close(4003,'Ingreso rechazado')}
  ws.onmessage=event=>{
   const now=Date.now()
   budget=Math.min(80,budget+(now-stamp)*0.035);stamp=now
   if(--budget<0){ws.close(4008,'Demasiados mensajes');return}
   if(typeof event.data!=='string')return
   let m
   try{m=JSON.parse(event.data)}catch{return}
   if(!m||typeof m!=='object')return
   if(!user){
    if(m.type!=='join'||(!host&&m.key!==invite))return reject('Pedile al anfitrión un enlace de invitación vigente.')
    for(const [k,u] of sessions)if(!u.ws&&u.expires<now)sessions.delete(k)
    const old=sessions.get(m.session)
    const name=clean(m.name,22).replace(/\s+/g,' ')
    if(!name)return reject('Escribí tu nombre.')
    if(users.size>=maxPeople)return reject('La oficina está completa.')
    if(roster().some(p=>p.name.toLowerCase()===name.toLowerCase()))return reject('Ese nombre está en uso. Probá otro.')
    if(!Number.isInteger(m.look)||m.look<0||m.look>=12)return reject('Elegí un personaje.')
    const [x,y]=spots.find(([x,y])=>!space.locked(x,y)&&!roster().some(p=>!p.floor&&Math.hypot(p.x-x,p.y-y)<28))||spots[0]
    user=old&&!old.ws?old:{token:secret(),person:{id:randomUUID(),x,y,dir:'down',status:0}}
    Object.assign(user.person,{name,look:m.look})
    const layout=space.join(user.person)
    Object.assign(user,{ws,lastMove:now,credit:45,editor:host&&!m.remote})
    sessions.set(user.token,user);users.set(user.person.id,user)
    clearTimeout(timeout)
    send(ws,{type:'welcome',id:user.person.id,session:user.token,people:roster().map(p=>space.view(p,user.person.floor)),link:user.editor?link:'',editor:user.editor,...layout,
     emojis:groups,messages:history.filter(h=>visible(h,user.person.id)).map(h=>h.msg)})
    for(const u of users.values())if(u!==user)send(u.ws,{type:'joined',person:space.view(user.person,u.person.floor)})
    space.routes()
    return
   }
   const p=user.person,id=p.id
   if(m.type==='move'){
    if(!Number.isFinite(m.x)||!Number.isFinite(m.y))return
    const distance=Math.hypot(p.x-m.x,p.y-m.y)
    user.credit=Math.min(60,user.credit+(now-user.lastMove)*.135)
    user.lastMove=now
    if(m.floor!==undefined&&m.floor!==p.floor)return
    if(m.x<18||m.x>558||m.y<54||m.y>296||distance>user.credit||!space.allowed(p,m.x,m.y)){
     send(ws,{type:'reset',x:p.x,y:p.y});return
    }
    user.credit-=distance
    const oldZone=space.zone(p)
    p.x=m.x;p.y=m.y
    if(['up','down','left','right'].includes(m.dir))p.dir=m.dir
    space.local(p,{type:'move',id,x:p.x,y:p.y,dir:p.dir},user);space.moved(p,oldZone)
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
    for(const [uid,u] of users)if(to.includes(uid))send(u.ws,msg)
   }else space.handle(p,m,user.editor)
  }
 }
 async function listen(address){
  const local=address==='127.0.0.1'
  const validHost=req=>[address,...(local?['localhost']:[])].some(h=>req.headers.host===h+':'+port)
  const server=http.createServer((req,res)=>{
   if(local&&validHost(req)&&req.method==='POST'&&req.url==='/stop'&&stopKey&&req.headers.authorization==='Bearer '+stopKey){
    res.writeHead(204);res.end();close();return
   }
   const file=files.get(req.url)
   if(!validHost(req)||req.method!=='GET'||!file){res.writeHead(404);res.end();return}
   res.writeHead(200,{'Content-Type':file[0]+'; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'self'; connect-src 'self' ws://"+req.headers.host+"; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
   res.end(file[1])
  })
  server.on('upgrade',(req,socket,head)=>{
   if(!validHost(req)||req.headers.origin!=='http://'+req.headers.host||req.url!=='/office'||
      !WebSocket.isWebSocket(req)||sockets.size>=40){socket.destroy();return}
   receive(new WebSocket(req,socket,head,null,{maxLength:16384}),local)
  })
  await new Promise((resolve,reject)=>{
   server.once('error',reject)
   server.listen(port,address,()=>{port=server.address().port;servers.push(server);resolve()})
  })
 }
 await listen('127.0.0.1')
 const address=lan&&lanAddress()
 if(address){
  try{await listen(address);link='http://'+address+':'+port+'/#'+invite}
  catch{console.warn('Solo funciona en esta PC. No se pudo abrir la dirección de red local.')}
 }
 function close(){for(const ws of sockets)ws.close();for(const srv of servers)srv.close()}
 return {port,link,close}
}
async function main(){
 const port=Number(process.env.NEXO_EQUIPO_PORT||4780)
 const url='http://127.0.0.1:'+port
 const file=new URL('.control-'+port,import.meta.url)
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
  const app=await office({port,lan:process.argv.includes('--lan'),stopKey,planFile:fileURLToPath(new URL('plano.json',import.meta.url))})
  try{writeFileSync(file,stopKey,{mode:0o600})}catch(e){app.close();throw e}
  process.on('exit',()=>{
   try{if(readFileSync(file,'utf8')===stopKey)unlinkSync(file)}catch{}
  })
  console.log('Nexo Equipo   '+url+'   ·   Ctrl+C para cerrar')
  console.log(app.link?'Invitaciones activas en la red local. Usá Invitar en la oficina.':'Solo en esta PC.')
  process.on('SIGINT',()=>app.close())
 }catch(e){
  if(e.code!=='EADDRINUSE')throw e
  console.log('El puerto ya está en uso. Revisá '+url)
 }
 if(process.argv.includes('--open'))spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref()
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
