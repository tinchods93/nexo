import test from 'node:test'
import assert from 'node:assert/strict'
import {cpSync,mkdirSync,mkdtempSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import WebSocket from 'faye-websocket'
import {office} from '../server.mjs'
import {backendSignature,releases} from '../releases.mjs'

const old='a'.repeat(40),next='b'.repeat(40),third='c'.repeat(40)
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'nexo-deploy-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 function create(id){
  const path=id===old?join(dir,'nexo'):join(dir,'nexo-versiones',id.slice(0,7))
  mkdirSync(join(path,'dist/assets'),{recursive:true})
  cpSync(new URL('../public',import.meta.url),join(path,'public'),{recursive:true})
  writeFileSync(join(path,'VERSION'),id)
  writeFileSync(join(path,'server.mjs'),'// server')
  writeFileSync(join(path,'dist/assets/main.js'),id)
  writeFileSync(join(path,'dist/assets/editor-'+id[0]+'.js'),id)
  return path
 }
 const root=create(old),candidate=create(next)
 function swap(path=candidate){
  renameSync(root,join(dir,'old-'+path.slice(-1)))
  renameSync(path,root)
 }
 return {root,candidate,create,swap}
}
test('el proceso compara el contenido completo, incluidos mapa compartido, dependencias, cambios mixtos y borrados',t=>{
 const {root,candidate}=setup(t)
 const write=(name,text)=>writeFileSync(join(candidate,name),text)
 write('public/style.css','body {}')
 mkdirSync(join(candidate,'frontend'))
 write('frontend/main.tsx','// cambio visual')
 const base=backendSignature(root)
 assert.equal(backendSignature(candidate),base)
 for(const name of ['public/plan.js','server.mjs','package-lock.json','nuevo.mjs']){
  cpSync(root,candidate,{recursive:true})
  write(name,'// cambio')
  assert.notEqual(backendSignature(candidate),base,name)
  rmSync(join(candidate,name))
 }
 rmSync(join(candidate,'server.mjs'))
 assert.notEqual(backendSignature(candidate),base)
})
test('control local autenticado, hot update con WebSocket abierto, carga diferida y rechazo de paquete roto',async t=>{
 const {root,create,swap}=setup(t)
 const stopKey='test-only-key'
 const app=await office({root,port:0,stopKey,publicHost:'localhost',invite:'invite-0123456789'})
 t.after(()=>app.close())
 const base='http://127.0.0.1:'+app.port
 const post=(action,id=next,key=stopKey)=>fetch(base+'/deploy/'+action+'/'+id,{method:'POST',headers:{Authorization:'Bearer '+key}})
 const get=async url=>(await fetch(base+url)).text()
 const socket=new WebSocket.Client(base.replace('http','ws')+'/office',[],{headers:{Origin:base}})
 t.after(()=>socket.close())
 await once(socket,'open')
 const message=async()=>JSON.parse((await once(socket,'message'))[0].data)
 socket.send(JSON.stringify({type:'join',name:'Ana',key:'invite-0123456789',look:0,release:old}))
 const welcome=await message()
 assert.equal(welcome.release,old)
 assert.equal((await post('prepare',next,'wrong')).status,404)
 assert.equal(await (await post('prepare')).text(),'frontend')
 assert.match(await get('/'),new RegExp('/v/'+old+'/assets/main.js'))
 swap()
 const update=message()
 assert.equal(await (await post('activate')).text(),'active')
 assert.deepEqual(await update,{type:'update',release:next})
 assert.equal(socket.readyState,1)
 assert.match(await get('/'),new RegExp('data-release="'+next+'"'))
 assert.equal(await get('/v/'+old+'/assets/editor-a.js'),old)
 assert.equal(await get('/v/'+next+'/assets/main.js'),next)
 const broken=create(third)
 rmSync(join(broken,'dist/assets/main.js'))
 assert.equal((await post('prepare',third)).status,409)
 assert.equal(await get('/assets/main.js'),next)
 writeFileSync(join(broken,'server.mjs'),'// nuevo')
 assert.equal(await (await post('prepare',third)).text(),'waiting')
 assert.equal(socket.readyState,1)
})
test('backend espera también durante autenticación y reconexiones, luego cierra el ingreso hasta reiniciar',async t=>{
 const {root,candidate}=setup(t)
 writeFileSync(join(candidate,'server.mjs'),'// cambio')
 let now=0
 const sockets=new Set([{}])
 const client=releases({root,sockets,notify:()=>assert.fail(),now:()=>now})
 assert.equal(client.control('prepare',next),'waiting')
 sockets.clear();client.left({})
 assert.equal(client.control('prepare',next),'waiting')
 assert.equal(client.draining(),false)
 now=16000
 assert.equal(client.control('prepare',next),'restart')
 assert.ok(client.draining())
 now+=61000
 assert.equal(client.draining(),false)
 const app=await office({port:0,root,stopKey:'test'})
 t.after(()=>app.close())
 const base='http://127.0.0.1:'+app.port
 const post=async action=>(await fetch(base+'/deploy/'+action+'/'+next,{method:'POST',headers:{authorization:'Bearer test'}})).text()
 const connect=()=>new WebSocket.Client(base.replace('http','ws')+'/office',[],{headers:{Origin:base}})
 assert.equal(await post('prepare'),'restart')
 const denied=connect()
 await new Promise(resolve=>{denied.onclose=resolve;denied.onerror=()=>{}})
 assert.equal(await post('cancel'),'cancelled')
 const allowed=connect()
 await once(allowed,'open')
 assert.equal(await post('prepare'),'waiting')
 allowed.close()
})
