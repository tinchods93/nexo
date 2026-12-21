import http from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import WebSocket from 'faye-websocket'

const local='127.0.0.1'
const listen=(server,port)=>new Promise((resolve,reject)=>{
 server.once('error',reject)
 server.listen(port,local,()=>resolve(server.address().port))
})
const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const assets=new Map(['index.html','style.css','art.js','rooms.js','plan.js','studio.js','desks.js','media.js','vehicles.js','office.js'].map(name=>[
 name==='index.html'?'/':'/'+name,
 [name.endsWith('.css')?'text/css':name.endsWith('.js')?'text/javascript':'text/html',readFileSync(new URL('public/'+name,import.meta.url))]
]))
function reply(res,status,body='',type='text/plain',policy="default-src 'none'"){
 res.writeHead(status,{...headers,'Content-Type':type+'; charset=utf-8','Content-Security-Policy':policy+"; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
 res.end(body)
}
export async function gateway(port){
 const key=randomBytes(32).toString('base64url')
 const active=new Set()
 let host=''
 const valid=req=>host&&req.headers.host===host&&req.headers['x-forwarded-proto']==='https'
 const guest=http.createServer((req,res)=>{
  const asset=assets.get(req.url)
  if(!valid(req)||req.method!=='GET'||!asset)return reply(res,404)
  reply(res,200,asset[1],asset[0],"default-src 'self'; connect-src 'self' wss://"+host+"; img-src 'self' data:; style-src 'self' 'unsafe-inline'")
 })
 guest.on('upgrade',(req,socket,head)=>{
  if(!valid(req)||req.headers.origin!=='https://'+host||req.url!=='/office'||!WebSocket.isWebSocket(req)||active.size>=30)return socket.destroy()
  const client=new WebSocket(req,socket,head,null,{maxLength:65536})
  active.add(client)
  let upstream,auth=false,count=0,tick=Date.now()
  const timeout=setTimeout(()=>client.close(4000,'Tiempo agotado'),10000)
  client.onclose=()=>{clearTimeout(timeout);active.delete(client);upstream?.close()}
  client.onerror=()=>client.close()
  client.onmessage=e=>{
   if(typeof e.data!=='string'||client.readyState!==1)return
   if(Date.now()-tick>1000){count=0;tick=Date.now()}
   if(++count>80)return client.close(4008,'Demasiados mensajes')
   let m
   try{m=JSON.parse(e.data)}catch{return client.close(4003,'Mensaje inválido')}
   if(!m||typeof m!=='object')return
   if(upstream){
    if(auth&&upstream.readyState===1&&['move','chat','status','reaction','react','signal','floor','profile','media','lock'].includes(m.type))upstream.send(e.data)
    return
   }
   if(m.type!=='join'||m.key!==key){
    client.send(JSON.stringify({type:'denied',error:'Pedile al anfitrión el enlace de Internet completo y vigente.'}))
    return client.close(4003,'Invitación requerida')
   }
   // Única conexión interna permitida. No se reenvían cabeceras HTTP ni la clave de acceso.
   const origin='http://'+local+':'+port
   upstream=new WebSocket.Client('ws://'+local+':'+port+'/office',[],{headers:{Origin:origin}})
   upstream.onopen=()=>{
    if(client.readyState!==1)return upstream.close()
    upstream.send(JSON.stringify({type:'join',remote:true,name:m.name,look:m.look,session:m.session}))
   }
   upstream.onmessage=event=>{
    if(client.readyState!==1)return
    const msg=JSON.parse(event.data)
    if(msg.type==='welcome'){
     clearTimeout(timeout);auth=true
     const {id,session,people,messages,emojis,cells,rev,locks,gates,areas,roomName,exitName,meetings}=msg
     client.send(JSON.stringify({type:'welcome',id,session,people,messages,emojis,cells,rev,locks,gates,areas,roomName,exitName,meetings,editor:false,link:''}))
    }else if(['denied','move','joined','left','status','reaction','react','reset','message','warning','pipe','cut','signal','floor','presence','locks','plan','context','enter'].includes(msg.type)){
     client.send(event.data)
    }
   }
   upstream.onclose=upstream.onerror=()=>client.close(4001,'Oficina desconectada')
  }
 })
 const bridgePort=await listen(guest,0)
 const pulse=setInterval(()=>{
  for(const ws of active){
   if(ws.readyState!==1)continue
   if(ws.pendingPing){ws.close(4001,'Sin respuesta');continue}
   ws.pendingPing=true;ws.ping('ok',()=>{ws.pendingPing=false})
  }
 },20000)
 return {
  bridgePort,
  publish(domain){
   if(!/^[a-z0-9-]+\.trycloudflare\.com$/.test(domain))throw Error('Dominio inesperado')
   host=domain
  },
  get invite(){return host?'https://'+host+'/#'+key:''},
  close(){host='';clearInterval(pulse);for(const ws of active)ws.close();guest.close()}
 }
}
const port=Number(process.env.NEXO_EQUIPO_PORT||4780)
const dashboard='http://'+local+':'+(port+1)
async function main(){
 const args=process.argv
 if(args.includes('--stop')){
  try{await fetch(dashboard+'/off',{method:'POST',headers:{'X-Nexo-Local':'1'},redirect:'error',signal:AbortSignal.timeout(2200)})}catch{}
  return
 }
 const open=()=>{if(args.includes('--open'))spawn('explorer.exe',[dashboard],{windowsHide:true,stdio:'ignore'}).unref()}
 const binary=fileURLToPath(new URL('.bin/cloudflared.exe',import.meta.url))
 if(!existsSync(binary))throw Error('Falta .bin/cloudflared.exe. Revisá README.md.')
 const panel=readFileSync(new URL('invitacion.html',import.meta.url))
 const script=readFileSync(new URL('invitacion.js',import.meta.url))
 let bridge,child,closed=false,watch
 const manager=http.createServer((req,res)=>{
  if('http://'+req.headers.host!==dashboard)return reply(res,404)
  if(req.method==='GET'&&req.url==='/')return reply(res,200,panel,'text/html',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:")
  if(req.method==='GET'&&req.url==='/invitacion.js')return reply(res,200,script,'text/javascript')
  if(req.method==='GET'&&req.url==='/style.css')return reply(res,200,assets.get('/style.css')[1],'text/css')
  if(req.headers['x-nexo-local']!=='1'||(req.headers.origin&&req.headers.origin!==dashboard))return reply(res,404)
  if(req.method==='GET'&&req.url==='/invite')return reply(res,200,bridge?.invite||'')
  if(req.method==='POST'&&req.url==='/off'){reply(res,204);shutdown();return}
  reply(res,404)
 })
 function shutdown(){
  if(closed)return
  closed=true;clearInterval(watch);bridge?.close();manager.close();child?.kill()
 }
 try{await listen(manager,port+1)}catch(e){
  if(e.code==='EADDRINUSE'&&(await fetch(dashboard+'/invitacion.js')).ok){open();return}
  throw e
 }
 try{
  const check=async()=>{
   const resp=await fetch('http://'+local+':'+port+'/',{redirect:'error',signal:AbortSignal.timeout(3000)})
   if(!resp.ok||!(await resp.text()).includes('<title>Nexo Equipo'))throw Error('Oficina no disponible')
  }
  await check()
  bridge=await gateway(port)
  watch=setInterval(()=>check().catch(shutdown),6000)
  process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown)
  child=spawn(binary,['tunnel','--no-autoupdate','--url','http://127.0.0.1:'+bridge.bridgePort],{windowsHide:true,stdio:['ignore','pipe','pipe']})
  child.once('error',()=>{console.error('No se pudo iniciar Cloudflare.');shutdown()})
  child.once('exit',()=>{if(!closed)console.error('Se cerró la conexión con Cloudflare.');shutdown()})
  let buffer='',domain=''
  function read(chunk){
   buffer=(buffer+chunk.toString()).slice(-8192)
   domain||=buffer.match(/https:\/\/([a-z0-9-]+\.trycloudflare\.com)\b/)?.[1]
   if(domain&&!bridge.invite&&buffer.includes('Registered tunnel connection')){
    bridge.publish(domain)
    console.log('Acceso por Internet habilitado. Copiá la invitación en '+dashboard)
   }
   if(/\sERR\s/.test(chunk))console.error(chunk.toString().replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g,'[dominio]'))
  }
  child.stdout.on('data',read);child.stderr.on('data',read)
  console.log('Preparando la invitación. Panel local en '+dashboard)
  open()
 }catch(e){shutdown();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
