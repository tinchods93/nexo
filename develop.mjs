// Levanta la oficina en esta PC contra el Supabase de develop, con login de Google, sin Cloudflare ni TURN.
// Lee .env.develop (no se sube a git): SUPABASE_PROYECTO y SUPABASE_ACCESS_TOKEN, el token personal de Supabase.
// Con el token pide las claves del proyecto y arranca server.mjs en modo servidor local: http://127.0.0.1:4780.
// En Supabase develop, el login tiene que volver a http://127.0.0.1:4780/ (lo configura nexo-backend).
import {existsSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('.',import.meta.url))
const archivo=dir+'.env.develop'
if(!existsSync(archivo)){console.error('Falta .env.develop con SUPABASE_PROYECTO y SUPABASE_ACCESS_TOKEN.');process.exit(1)}
const env={}
for(const linea of readFileSync(archivo,'utf8').split(/\r?\n/)){
 const m=linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
 if(m)env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2')
}
const {SUPABASE_PROYECTO:proyecto,SUPABASE_ACCESS_TOKEN:token}=env
if(!proyecto||!token){console.error('En .env.develop faltan SUPABASE_PROYECTO o SUPABASE_ACCESS_TOKEN.');process.exit(1)}
const r=await fetch('https://api.supabase.com/v1/projects/'+proyecto+'/api-keys?reveal=true',
 {headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)})
if(!r.ok){console.error('Supabase no devolvió las claves ('+r.status+'). Revisá el token de .env.develop.');process.exit(1)}
const claves=await r.json(),clave=n=>claves.find(k=>k.name===n)?.api_key
const port=env.NEXO_EQUIPO_PORT||'4780'
const hijo=spawn(process.execPath,['server.mjs'],{cwd:dir,stdio:'inherit',env:{...process.env,
 NEXO_PUBLIC_HOST:'localhost:'+port,NEXO_EQUIPO_PORT:port,
 SUPABASE_URL:'https://'+proyecto+'.supabase.co',SUPABASE_ANON_KEY:clave('anon'),SUPABASE_SERVICE_ROLE_KEY:clave('service_role')}})
console.log('Abrí http://127.0.0.1:'+port+' y entrá con Google (Supabase develop).')
for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>hijo.kill(s))
hijo.on('exit',code=>process.exit(code??0))
