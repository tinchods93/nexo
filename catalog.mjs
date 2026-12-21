// Catálogo de sprites: API del backoffice (/api/catalogo) y entrega de imágenes (/sprites/<código>.png).
// Las imágenes viven en un bucket privado de Supabase Storage y solo el servidor las lee y las escribe.
import {randomUUID} from 'node:crypto'

export const cell=32,maxCells=4,maxBytes=512*1024
const types=['piso','pared','mueble','objeto']
const PNG=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])

// Valida un PNG y devuelve su tamaño en celdas.
export function checkSprite(bytes,tipo){
 if(!bytes?.length)throw Error('Falta la imagen.')
 if(bytes.length>maxBytes)throw Error('La imagen supera los 512 KB.')
 if(bytes.length<33||!bytes.subarray(0,8).equals(PNG)||bytes.toString('latin1',12,16)!=='IHDR')throw Error('La imagen tiene que ser PNG.')
 const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20)
 if(!w||!h||w%cell||h%cell)throw Error('El ancho y el alto tienen que ser múltiplos de '+cell+' px.')
 const ancho=w/cell,alto=h/cell
 if(ancho>maxCells||alto>maxCells)throw Error('Máximo '+maxCells+' × '+maxCells+' casillas ('+maxCells*cell+' px).')
 if(tipo==='piso'&&(ancho!==1||alto!==1))throw Error('Un piso ocupa una casilla: '+cell+' × '+cell+' px.')
 return {ancho,alto}
}
const clean=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,40):''
// Lo que reciben los navegadores: solo lo necesario para dibujar y construir.
const publicView=({codigo,nombre,tipo,ancho,alto,caminable,escritorio,actualizado})=>
 ({codigo,nombre,tipo,ancho,alto,caminable,escritorio,v:Date.parse(actualizado)||0})

export function catalogService({db,inUse=()=>false,onChange=()=>{}}){
 let all=[],active=[],map=new Map()
 const images=new Map()
 async function load(){
  all=await db.catalog()
  active=all.filter(i=>i.activo||inUse(i.codigo))
  map=new Map(active.map(i=>[i.codigo,i.activo?publicView(i):{...publicView(i),archived:true}]))
 }
 async function changed(){await load();onChange(list())}
 const list=()=>[...map.values()]
 async function sprite(codigo){
  const item=all.find(i=>i.codigo===codigo)
  if(!item)return null
  const hit=images.get(codigo)
  if(hit?.archivo===item.archivo)return hit.bytes
  const bytes=await db.download(item.archivo)
  images.set(codigo,{archivo:item.archivo,bytes})
  return bytes
 }
 function fields(body,old={}){
  const row={}
  if(body.nombre!==undefined||!old.nombre){row.nombre=clean(body.nombre);if(!row.nombre)throw Error('Poné un nombre.')}
  if(body.tipo!==undefined||!old.tipo){if(!types.includes(body.tipo))throw Error('Tipo inválido.');row.tipo=body.tipo}
  for(const k of ['caminable','escritorio','activo'])if(body[k]!==undefined){
   if(typeof body[k]!=='boolean')throw Error('Valor inválido en '+k+'.')
   row[k]=body[k]
  }
  const tipo=row.tipo||old.tipo
  if(tipo==='piso')Object.assign(row,{caminable:true,escritorio:false})
  if(tipo!=='mueble'&&row.escritorio)throw Error('Solo un mueble puede ser escritorio.')
  return row
 }
 // body: {nombre,tipo,caminable,escritorio,activo,png: base64}
 async function create(body){
  const row=fields(body)
  const bytes=Buffer.from(String(body.png||''),'base64')
  Object.assign(row,checkSprite(bytes,row.tipo),{archivo:randomUUID()+'.png'})
  await db.upload(row.archivo,bytes)
  try{const item=await db.addItem({caminable:false,escritorio:false,activo:true,...row});await changed();return item}
  catch(e){await db.remove([row.archivo]).catch(()=>{});throw e}
 }
 async function update(id,body){
  const old=(await db.catalog()).find(i=>i.id===id)
  if(!old)return null
  if(inUse(old.codigo)&&['png','tipo','caminable','escritorio'].some(k=>body[k]!==undefined&&body[k]!==old[k]))throw Error('Solo se puede cambiar el nombre de una pieza en uso. Publicá una variante.')
  const row=fields(body,old)
  let bytes
  if(body.png!==undefined){
   bytes=Buffer.from(String(body.png),'base64')
   Object.assign(row,checkSprite(bytes,row.tipo||old.tipo),{archivo:randomUUID()+'.png'})
  }else if(row.tipo==='piso'&&(old.ancho!==1||old.alto!==1))throw Error('Un piso ocupa una casilla: subí una imagen de '+cell+' × '+cell+' px.')
  if(bytes)await db.upload(row.archivo,bytes)
  const item=await db.updateItem(id,row)
  if(bytes)await db.remove([old.archivo]).catch(()=>{})
  await changed();return item
 }
 async function remove(id){
  const old=(await db.catalog()).find(i=>i.id===id)
  if(!old)return false
  if(inUse(old.codigo))throw Error('Solo se pueden quitar piezas sin uso en los planos.')
  await db.deleteItem(id)
  await db.remove([old.archivo]).catch(()=>{})
  images.delete(old.codigo)
  await changed();return true
 }
 return {load,list,map:()=>map,sprite,create,update,remove,all:()=>db.catalog()}
}

// Lee un cuerpo JSON con límite de tamaño.
export function readJson(req,limit=800*1024){
 return new Promise((resolve,reject)=>{
  let size=0;const chunks=[]
  req.on('data',c=>{size+=c.length;if(size>limit){reject(Error('La imagen supera los 512 KB.'));req.destroy()}else chunks.push(c)})
  req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}'))}catch{reject(Error('Pedido inválido.'))}})
  req.on('error',reject)
 })
}
