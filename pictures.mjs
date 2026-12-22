import {randomUUID} from 'node:crypto'
import {dirname,join} from 'node:path'
import {mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import Plan from './public/plan.js'

const limit=5*1024*1024
class Invalid extends Error {}
export async function encodePicture(input){
 if(!input.length||input.length>limit)throw new Invalid('Elegí un archivo de hasta 5 MB.')
 const head=input.subarray(0,12).toString('hex')
 if(!/^(89504e470d0a1a0a|ffd8ff|47494638(37|39)61|52494646........57454250)/.test(head))
  throw new Invalid('Usá PNG, JPG, WebP o GIF.')
 const {default:sharp}=await import('sharp')
 const source=sharp(input,{animated:true,limitInputPixels:32000000,failOn:'error'})
 const {pages=1,delay,width,height,pageHeight}=await source.metadata()
 if(pages>120||width*(pageHeight||height)*pages>32000000)throw new Invalid('Reducí la resolución o usá hasta 120 cuadros.')
 const cols=Math.ceil(Math.sqrt(pages)),rows=Math.ceil(pages/cols)
 const side=pages===1?768:Math.min(384,Math.floor(1536/cols))
 if(pages===1)source.rotate()
 source.resize({width:side,height:side,fit:'inside',withoutEnlargement:true})
 const meta={id:randomUUID(),cols,delays:[]}
 if(pages===1){
  const {data,info}=await source.webp({quality:90}).toBuffer({resolveWithObject:true})
  return {meta:{...meta,width:info.width,height:info.height},data}
 }
 // Phaser usa una sola textura y cambia de cuadro sin volver a decodificar el GIF.
 const {data,info}=await source.toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const w=info.width,h=info.height/pages
 if(!Number.isInteger(h)||info.channels!==4)throw new Invalid('No se pudo leer la animación.')
 const atlas=Buffer.alloc(w*h*cols*rows*4)
 for(let i=0;i<pages;i++){
  meta.delays.push(Math.max(40,delay?.[i]||100))
  for(let y=0;y<h;y++){
   const start=(i*h+y)*w*4
   data.copy(atlas,((Math.floor(i/cols)*h+y)*cols+i%cols)*w*4,start,start+w*4)
  }
 }
 const bytes=await sharp(atlas,{raw:{width:w*cols,height:h*rows,channels:4}}).webp({quality:90}).toBuffer()
 if(bytes.length>limit)throw new Invalid('La animación es demasiado grande.')
 return {meta:{...meta,width:w,height:h},data:bytes}
}

const ids=world=>new Set(Object.values(world.rooms).flatMap(r=>(r.pictures||[]).map(a=>a.id)))
const shifted=(a,s)=>({...a,x:a.x+s.dx*32,y:a.y+s.dy*32})
export function validatePictures(room,edit,input,s,user,rights,art){
 const before=room.pictures||[]
 const list=input===undefined?before.map(a=>shifted(a,s)):input
 if(!Array.isArray(list)||list.length>32)throw Error('Máximo de 32 imágenes por salón.')
 const keep=new Set(),out=[]
 let pixels=0
 const check=(a,r,d,perm)=>{
  if(!Plan.pictureFits(a,d,r.id,r.cells,r.areas,r.spaces,perm,user))
   throw Error('La imagen sale del plano o toca un espacio que no podés decorar.')
 }
 for(const item of list){
  const id=item?.id,old=before.find(a=>a.id===id)
  const meta=old||art?.staged(id,user,room.id)?.meta
  if(!meta||keep.has(id))throw Error('Volvé a subir la imagen. El borrador venció o no es válido.')
  if(!old&&!rights.upload)throw Error('No tenés permiso para subir imágenes.')
  keep.add(id)
  const {x,y,w,h}=item,a={...meta,x,y,w,h}
  const prev=old&&shifted(old,s)
  const changed=!prev||['x','y','w','h'].some(k=>a[k]!==prev[k])
  if(old&&changed)check(old,room,s.from,rights)
  check(a,edit,s.to,changed?rights:null)
  pixels+=meta.width*meta.height*meta.cols*Math.ceil((meta.delays.length||1)/meta.cols)
  if(pixels>12582912)throw Error('El salón tiene demasiadas animaciones grandes. Reducí alguna.')
  out.push(a)
 }
 for(const a of before)if(!keep.has(a.id))check(a,room,s.from,rights)
 // No se puede tapar una pieza ajena reordenando la lista enviada.
 const order=new Map(before.map((a,i)=>[a.id,i]))
 return out.sort((a,b)=>(order.get(a.id)??32)-(order.get(b.id)??32))
}

export function pictureService({db,planFile}){
 const dir=planFile&&join(dirname(planFile),'decoraciones')
 const path=id=>join(dir,id+'.webp')
 const memory=new Map(),drafts=new Map(),busy=new Set()
 const staged=(id,user,floor)=>{
  const a=drafts.get(id)
  return a?.user===user&&a.floor===floor?a:null
 }
 const forget=id=>{clearTimeout(drafts.get(id)?.timer);drafts.delete(id)}
 const remove=keys=>{
  if(!keys.length)return
  if(db)return db.removePictures(keys).catch(()=>console.warn('No se pudieron limpiar imágenes de Storage.'))
  for(const id of keys)if(dir){try{unlinkSync(path(id))}catch{}}else memory.delete(id)
 }
 return {
  staged,
  async upload(req,p,source,library){
   if(busy.size>=2||busy.has(p.id))throw new Invalid('Esperá a que termine la otra subida.')
   if(Number(req.headers['content-length'])>limit)throw new Invalid('Máximo de 5 MB por archivo.')
   const user=p.id,floor=p.floor
   busy.add(user)
   try{
    const read=async()=>{
     if(source){
      const original=staged(source,user,floor)?.meta||library.pictures?.find(a=>a.id===source)
      if(!original)throw new Invalid('La imagen ya no está disponible.')
      const {width,height,cols,delays}=original
      return {meta:{id:randomUUID(),width,height,cols,delays},data:await this.read(source,p,library)}
     }
     const parts=[]
     let size=0
     for await(const chunk of req.iterator({destroyOnReturn:false})){
      size+=chunk.length
      if(size>limit)throw new Invalid('Máximo de 5 MB por archivo.')
      parts.push(chunk)
     }
     return encodePicture(Buffer.concat(parts))
    }
    const {data,meta}=await read()
    meta.author=user
    const all=[...drafts.values()]
    if(all.filter(a=>a.user===user).length>=32||all.reduce((n,a)=>n+a.data.length,data.length)>48*1024*1024)
     throw new Invalid('Guardá los cambios antes de subir más imágenes.')
    drafts.set(meta.id,{user,floor,data,meta,timer:setTimeout(()=>forget(meta.id),30*60000).unref()})
    return meta
   }catch(e){throw Error(e instanceof Invalid?e.message:'No se pudo leer la imagen. Revisá el formato y la resolución.')}
   finally{busy.delete(user)}
  },
  read(id,p,room){
   const draft=staged(id,p.id,p.floor)
   if(draft)return draft.data
   if(!room.pictures?.some(a=>a.id===id))return null
   return db?db.getPicture(id):dir?readFileSync(path(id)):memory.get(id)
  },
  // Los borradores descartados nunca llegan al disco ni al bucket privado.
  commit(world,copy,save){
   const prev=ids(world),next=ids(copy)
   const added=[...next].filter(k=>!prev.has(k)),gone=[...prev].filter(k=>!next.has(k))
   const done=()=>{added.forEach(forget);remove(gone)}
   if(db)return (async()=>{
    const written=[]
    try{
     for(const id of added){
      await db.putPicture(id,drafts.get(id).data)
      written.push(id)
     }
    }catch(e){await remove(written);throw e}
    await save()
    done()
   })()
   if(added.length&&dir)mkdirSync(dir,{recursive:true})
   for(const id of added){
    const bytes=drafts.get(id).data
    if(dir)writeFileSync(path(id),bytes)
    else memory.set(id,bytes)
   }
   try{
    const result=save()
    if(result?.then)return result.then(done,e=>{remove(added);throw e})
    done()
   }catch(e){remove(added);throw e}
  }
 }
}
