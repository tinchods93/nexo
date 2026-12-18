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
 return {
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
  async saveRooms(world){
   const ids=Object.keys(world.rooms).map(Number)
   const now=new Date().toISOString()
   await call('/rest/v1/salones?on_conflict=id',{method:'POST',prefer:'resolution=merge-duplicates,'+minimal,
    body:ids.map(id=>({id,datos:world.rooms[id],actualizado:now}))})
   await call('/rest/v1/salones?id=not.in.('+ids.join(',')+')',{method:'DELETE',prefer:minimal})
  }
 }
}
