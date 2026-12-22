// Acceso a Supabase solo con fetch. La clave de servicio queda en el servidor: nunca se envía al navegador.
const jwt=k=>/^eyJ/.test(k)
export function supabase({url,anonKey,serviceKey,request=fetch}){
 url=String(url).replace(/\/+$/,'')
 const auth=key=>({apikey:key,...(jwt(key)?{authorization:'Bearer '+key}:{})})
 async function call(path,{method='GET',body,prefer,key=serviceKey,headers={}}={}){
  const r=await request(url+path,{method,redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{...auth(key),...headers,...(body?{'content-type':'application/json'}:{}),...(prefer?{prefer}:{})},
   body:body&&JSON.stringify(body)})
  if(!r.ok)throw Error('Supabase '+method+' '+path.split('?')[0]+' respondió '+r.status)
  return r.status===204||prefer?.includes('return=minimal')?null:r.json()
 }
 const eq=v=>'eq.'+encodeURIComponent(v)
 const minimal='return=minimal'
 const bucket='nexo-decoraciones',storage='/storage/v1/object/'+bucket
 let ready=false
 async function ensureBucket(){
  if(ready)return
  const info=()=>call('/storage/v1/bucket/'+bucket)
  let status
  try{status=await info()}catch{
   await call('/storage/v1/bucket',{method:'POST',body:{id:bucket,name:bucket,public:false,allowed_mime_types:['image/webp'],file_size_limit:5242880}})
   status=await info()
  }
  if(status.public!==false)throw Error('El bucket de decoraciones debe ser privado.')
  ready=true
 }
 return {
  async putPicture(id,bytes){
   await ensureBucket()
   const r=await request(url+storage+'/'+id+'.webp',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{...auth(serviceKey),'content-type':'image/webp','x-upsert':'true'},body:bytes})
   if(!r.ok)throw Error('Storage respondió '+r.status)
  },
  async getPicture(id){
   const r=await request(url+storage+'/'+id+'.webp',{headers:auth(serviceKey),redirect:'error',signal:AbortSignal.timeout(20000)})
   if(!r.ok)throw Error('Storage respondió '+r.status)
   return Buffer.from(await r.arrayBuffer())
  },
  removePictures(ids){
   return call(storage,{method:'DELETE',body:{prefixes:ids.map(id=>id+'.webp')}})
  },
  config:{supabaseUrl:url,anonKey},
  origin:new URL(url).origin,
  // Valida el access_token del navegador con Supabase Auth.
  async user(token){
   const r=await request(url+'/auth/v1/user',{headers:{apikey:anonKey,authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(10000)})
   if(r.status===401||r.status===403)return null
   if(!r.ok)throw Error('Supabase Auth respondió '+r.status)
   const u=await r.json()
   return u?.id&&u.email?{id:u.id,email:String(u.email).toLowerCase()}:null
  },
  async allowed(email){
   return (await call('/rest/v1/usuarios_habilitados?select=email,es_admin&email='+eq(email.toLowerCase())))[0]||null
  },
  async profile(id){
   return (await call('/rest/v1/perfiles?select=nickname,look,tint,desk&user_id='+eq(id)))[0]||null
  },
  saveProfile(row){
   return call('/rest/v1/perfiles?on_conflict=user_id',{method:'POST',prefer:'resolution=merge-duplicates,'+minimal,
    body:{...row,actualizado:new Date().toISOString()}})
  },
  log(user_id,tipo,detalle={}){
   return call('/rest/v1/actividad',{method:'POST',prefer:minimal,body:{user_id,tipo,detalle}})
  },
  saveMessage(row){
   return call('/rest/v1/mensajes',{method:'POST',prefer:minimal,body:row})
  },
  async messages(limit=120){
   return (await call('/rest/v1/mensajes?select=*&order=id.desc&limit='+limit)).reverse()
  },
  async rooms(){
   const rows=await call('/rest/v1/salones?select=id,datos&order=id')
   if(!rows.length)return null
   const rooms=Object.fromEntries(rows.map(r=>[r.id,r.datos]))
   return {next:Math.max(1,...rows.map(r=>r.id))+1,rooms}
  },
  // Catálogo de sprites. activos=true trae solo lo que se ofrece en el constructor.
  catalog(activos){
   return call('/rest/v1/catalogo?select=*&order=codigo'+(activos?'&activo=is.true':''))
  },
  async addItem(row){
   return (await call('/rest/v1/catalogo',{method:'POST',prefer:'return=representation',body:row}))[0]
  },
  async updateItem(id,row){
   return (await call('/rest/v1/catalogo?id='+eq(id),{method:'PATCH',prefer:'return=representation',body:{...row,actualizado:new Date().toISOString()}}))[0]||null
  },
  deleteItem(id){
   return call('/rest/v1/catalogo?id='+eq(id),{method:'DELETE',prefer:minimal})
  },
  // Storage: bucket privado "sprites". Solo el servidor sube, lee y borra.
  async upload(path,bytes){
   const r=await request(url+'/storage/v1/object/sprites/'+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{...auth(serviceKey),'content-type':'image/png','x-upsert':'true','cache-control':'31536000'},body:bytes})
   if(!r.ok)throw Error('Storage respondió '+r.status)
  },
  async download(path){
   const r=await request(url+'/storage/v1/object/sprites/'+path,{headers:auth(serviceKey),redirect:'error',signal:AbortSignal.timeout(20000)})
   if(!r.ok)throw Error('Storage respondió '+r.status)
   return Buffer.from(await r.arrayBuffer())
  },
  remove(paths){
   return call('/storage/v1/object/sprites',{method:'DELETE',body:{prefixes:paths}})
  },
  async desks(){
   const [profiles,records]=await Promise.all([
    call('/rest/v1/perfiles?select=user_id,nickname'),
    call('/rest/v1/puestos?select=user_id,salon,casilla,diseno')
   ])
   return {profiles,records}
  },
  saveRooms(world,changes=new Map()){
   const reservas=Array.from(changes,([user_id,r])=>({user_id,salon:r.room,casilla:r.seat,diseno:r.style}))
   return call('/rest/v1/rpc/guardar_oficina',{method:'POST',prefer:minimal,body:{planos:world?.rooms??null,reservas}})
  }
 }
}
