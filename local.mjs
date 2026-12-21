// Servidor de ensayo sin túneles, cuentas reales ni llamadas a servicios externos.
import {demoWorld} from './social.mjs'
import {office} from './server.mjs'
import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
export function previewData(file){
 const state=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{accounts:[],records:[],world:null}
 function commit(next){
  writeFileSync(file+'.tmp',JSON.stringify(next))
  renameSync(file+'.tmp',file)
  Object.assign(state,next)
 }
 return {
  world:state.world,
  members:()=>({profiles:state.accounts,records:state.records}),
  identify(m){
   const key=m.device
   const name=typeof m.name==='string'?m.name.trim().replace(/[\u0000-\u001f]/g,'').slice(0,22):''
   if(!name||typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key)||!Number.isInteger(m.look)||m.look<0||m.look>=12)return null
   let a=state.accounts.find(a=>a.key===key)
   if(!a){
    a={key,user_id:randomUUID(),nickname:name,look:m.look,admin:!m.member}
    commit({...state,accounts:[...state.accounts,a]})
   }
   return {id:a.user_id,admin:a.admin,profile:a}
  },
  look(id,look){commit({...state,accounts:state.accounts.map(a=>a.user_id===id?{...a,look}:a)})},
  async save(world,changes){
   const records=new Map(state.records.map(r=>[r.user_id,r]))
   for(const [user_id,r] of changes)records.set(user_id,{user_id,salon:r.room,casilla:r.seat,diseno:r.style})
   commit({...state,world:world??state.world,records:[...records.values()]})
  }
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const dir=fileURLToPath(new URL('./.preview/',import.meta.url))
 mkdirSync(dir,{recursive:true})
 const file=join(dir,'oficina.json')
 if(!existsSync(new URL('./dist/assets/main.js',import.meta.url)))throw Error('Ejecutá npm run build primero.')
 const preview=previewData(file)
 preview.world??=demoWorld()
 const app=await office({port:4794,planFile:file,preview})
 console.log('Nexo · Phaser 4 · prueba local http://127.0.0.1:'+app.port)
}
