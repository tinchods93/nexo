import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'

const sha=/^[a-f0-9]{40}$/
const version=root=>readFileSync(join(root,'VERSION'),'utf8').trim()

// Comparar la versión preparada con el proceso que está realmente en memoria.
// Cualquier archivo de ejecución desconocido implica reinicio. El mapa es compartido.
export function backendSignature(root){
 const hash=createHash('sha256')
 function visit(dir){
  for(const item of readdirSync(join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   const name=dir+item.name
   if(!dir&&(/^(node_modules|dist|frontend|test|VERSION|\.preparado|\.git|\.gitignore)$/.test(name)||
    /^(smoke[^/]*\.cjs|.*\.md)$/.test(name)))continue
   if(dir==='public/'&&name!=='public/plan.js')continue
   if(item.isDirectory())visit(name+'/')
   else{
    if(!item.isFile())throw Error('Archivo inesperado en la versión')
    const bytes=readFileSync(join(root,name))
    hash.update(JSON.stringify([name,bytes.length])).update(bytes)
   }
  }
 }
 visit('')
 return hash.digest('hex')
}

const types={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',png:'image/png'}
const pages=['index.html','style.css','welcome.css','art.js','rooms.js','plan.js','studio.js','desks.js','media.js','media-controls.js','session.js','vehicles.js','office.js','admin.html','admin.js','nexo.svg','atardecer.png']
function load(root,id,prior){
 const files=new Map()
 function add(path,url,name){
  const ext=name.split('.').pop()
  let data=readFileSync(join(root,path,name))
  if(!data.length)throw Error('Recurso vacío: '+name)
  if(id&&ext==='html'){
   data=Buffer.from(data.toString('utf8').replace('<html ','<html data-release="'+id+'" ')
    .replace(/(src|href)="\/(?!")/g,'$1="/v/'+id+'/'))
  }
  // Phaser y otros archivos iguales entre versiones comparten el mismo búfer.
  const existing=prior?.files.get(url)
  files.set(url,existing&&existing[1].equals(data)?existing:[types[ext],data])
 }
 for(const name of pages)add('public',name==='index.html'?'/':name==='admin.html'?'/admin':'/'+name,name)
 const assets=join(root,'dist/assets')
 if(existsSync(assets))for(const name of readdirSync(assets)){
  if(/^[\w.-]+\.(js|css)$/.test(name))add('dist/assets','/assets/'+name,name)
 }
 if(id&&!files.has('/assets/main.js'))throw Error('Falta la compilación del cliente')
 return {id,files}
}

export function releases({root,sockets,notify,now=Date.now}){
 const enabled=existsSync(join(root,'VERSION'))
 const backend=enabled&&backendSignature(root)
 let current=load(root,enabled?version(root):'')
 if(enabled&&!sha.test(current.id))throw Error('VERSION inválida')
 const previous=new Map()
 const grace=120000
 let until=0,lastExit=-Infinity
 function collect(){
  const active=new Set(Array.from(sockets,ws=>ws.release))
  for(const [id,old] of previous)if(!active.has(id)&&now()>old.expires)previous.delete(id)
 }
 function retain(bundle){
  // Dar margen a pestañas que están cargando y a reconexiones de la misma versión.
  bundle.expires=now()+grace
  previous.set(bundle.id,bundle)
  setTimeout(collect,grace+100).unref()
 }
 // El actualizador local prepara el directorio antes de intercambiarlo con /opt/nexo.
 function control(action,id){
  if(!enabled||!sha.test(id))throw Error('Versión inválida')
  if(action==='cancel'){until=0;return 'cancelled'}
  if(action==='prepare'){
   const candidate=join(root,'..','nexo-versiones',id.slice(0,7))
   if(version(candidate)!==id)throw Error('Versión preparada incorrecta')
   if(backendSignature(candidate)===backend){
    load(candidate,id) // Validar el paquete entero antes de tocar la versión publicada.
    return 'frontend'
   }
   // También cuentan los sockets en autenticación. Dar tiempo a reconexiones breves.
   if(sockets.size||now()-lastExit<15000)return 'waiting'
   until=now()+60000
   return 'restart'
  }
  if(action!=='activate'||version(root)!==id||backendSignature(root)!==backend)throw Error('Versión incompatible')
  if(id!==current.id){
   const next=load(root,id,current)
   retain(current)
   current=next
   previous.delete(id)
   collect()
   notify({type:'update',release:id})
  }
  return 'active'
 }
 function file(url){
  const match=/^\/v\/([a-f0-9]{40})(\/.+)$/.exec(url)
  if(!match)return current.files.get(url)
  const bundle=match[1]===current.id?current:previous.get(match[1])
  const result=bundle?.files.get(match[2])
  if(result&&result[0]!=='text/html')return result
 }
 return {file,control,get id(){return current.id},draining:()=>now()<until,
  left(ws){
   lastExit=now()
   const old=previous.get(ws.release)
   if(old)retain(old)
   collect()
  },
  bind(ws,id){ws.release=previous.has(id)?id:current.id}}
}
