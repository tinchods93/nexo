'use strict'
// Backoffice del catálogo. Usa la misma sesión de Google que la oficina; el servidor verifica es_admin en cada pedido.
const $=id=>document.getElementById(id)
let config=null,items=[],editing=null,png=null
const back=new URLSearchParams(location.hash.slice(1))
if(back.get('access_token'))sessionStorage.setItem('auth',JSON.stringify({token:back.get('access_token'),
 refresh:back.get('refresh_token'),expires:Date.now()+Number(back.get('expires_in')||3600)*1000}))
if(location.hash)history.replaceState(null,'',location.pathname)
const notice=text=>$('notice').textContent=text
async function token(){
 const s=JSON.parse(sessionStorage.getItem('auth')||'null')
 if(!s)return ''
 if(s.expires-Date.now()>120000||!s.refresh)return s.token
 const r=await fetch(config.supabaseUrl+'/auth/v1/token?grant_type=refresh_token',{method:'POST',
  headers:{apikey:config.anonKey,'content-type':'application/json'},body:JSON.stringify({refresh_token:s.refresh})}).catch(()=>null)
 if(!r?.ok)return s.token
 const n=await r.json()
 sessionStorage.setItem('auth',JSON.stringify({token:n.access_token,refresh:n.refresh_token,expires:Date.now()+n.expires_in*1000}))
 return n.access_token
}
async function api(path,method='GET',body){
 const r=await fetch('/api/catalogo'+path,{method,headers:{authorization:'Bearer '+await token(),...(body?{'content-type':'application/json'}:{})},body:body&&JSON.stringify(body)})
 const data=r.status===204?null:await r.json().catch(()=>({}))
 if(r.status===401){sessionStorage.removeItem('auth');login()}
 if(!r.ok)throw Error(data?.error||'Error '+r.status)
 return data
}
function login(){$('google').hidden=false;$('editor').hidden=$('list').hidden=$('logout').hidden=true}
$('google').onclick=()=>location.href=config.supabaseUrl+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(location.origin+'/admin')
$('logout').onclick=()=>{sessionStorage.removeItem('auth');notice('');login()}
function row(item){
 const tr=document.createElement('tr')
 if(!item.activo)tr.className='off'
 const img=new Image();img.className='sprite';img.alt='';img.loading='lazy';img.src='/sprites/'+item.codigo+'.png?v='+Date.parse(item.actualizado)
 img.title='Versión '+new Date(item.actualizado).toLocaleString('es-AR')
 const cells=[img,item.nombre+' · #'+item.codigo,item.tipo,item.ancho+' × '+item.alto,
  [item.caminable&&'caminable',item.escritorio&&'escritorio',item.activo?'activo':'inactivo'].filter(Boolean).join(' · ')]
 for(const c of cells){const td=document.createElement('td');td.append(c);tr.append(td)}
 const actions=document.createElement('td')
 for(const [label,fn] of [['Editar',()=>edit(item)],['Crear variante',()=>{
   edit(item);editing=null;$('archivo').required=true;$('nombre').value=(item.nombre+' · variante').slice(0,40)
   $('formTitle').textContent='Nueva variante · elegí otro PNG'
   $('preview').hidden=true;notice('Se creará una pieza independiente. Los planos mantienen la original.')
  }],[item.activo?'Desactivar':'Activar',()=>change(item,{activo:!item.activo})],['Borrar',()=>drop(item)]]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;actions.append(b)
 }
 tr.append(actions);return tr
}
async function load(){
 try{
  items=await api('')
  $('google').hidden=true;$('editor').hidden=$('list').hidden=$('logout').hidden=false
  $('list').tBodies[0].replaceChildren(...items.map(row))
  if(!items.length)notice('Todavía no hay elementos. Subí el primero.')
 }catch(e){notice(e.message)}
}
function reset(){
 editing=null;png=null;$('editor').reset();$('activo').checked=true
 $('preview').hidden=true;$('size').textContent='';$('formTitle').textContent='Nuevo elemento';$('archivo').required=true
}
function edit(item){
 reset();editing=item;$('archivo').required=false
 $('formTitle').textContent='Editar '+item.nombre
 for(const k of ['nombre','tipo'])$(k).value=item[k]
 for(const k of ['caminable','escritorio','activo'])$(k).checked=item[k]
 $('preview').src='/sprites/'+item.codigo+'.png?v='+Date.parse(item.actualizado);$('preview').hidden=false
 $('size').textContent=item.ancho+' × '+item.alto+' casillas';scrollTo(0,0)
}
async function change(item,body){try{await api('/'+item.id,'PATCH',body);notice('Guardado.');load()}catch(e){notice(e.message)}}
async function drop(item){
 if(!confirm('¿Borrar '+item.nombre+'? Solo se puede eliminar si ningún salón lo usa.'))return
 try{await api('/'+item.id,'DELETE');notice('Borrado.');if(editing?.id===item.id)reset();load()}catch(e){notice(e.message)}
}
$('archivo').onchange=()=>{
 const file=$('archivo').files[0];png=null
 if(!file)return
 if(file.type!=='image/png'){notice('Tiene que ser PNG.');return}
 if(file.size>512*1024){notice('La imagen supera los 512 KB.');return}
 const reader=new FileReader()
 reader.onload=()=>{
  const img=$('preview');img.src=reader.result;img.hidden=false
  img.onload=()=>{
   const w=img.naturalWidth,h=img.naturalHeight
   if(w%32||h%32||w>128||h>128){notice('Usá múltiplos de 32 px, hasta 128 × 128.');return}
   $('size').textContent=w/32+' × '+h/32+' casillas';notice('')
   png=String(reader.result).split(',')[1]
  }
 }
 reader.readAsDataURL(file)
}
$('cancel').onclick=reset
$('editor').onsubmit=async e=>{
 e.preventDefault()
 const body={nombre:$('nombre').value,tipo:$('tipo').value,caminable:$('caminable').checked,escritorio:$('escritorio').checked,activo:$('activo').checked}
 if(png)body.png=png
 else if(!editing){notice('Elegí una imagen PNG válida.');return}
 $('save').disabled=true
 try{await api(editing?'/'+editing.id:'',editing?'PATCH':'POST',body);notice('Guardado.');reset();load()}
 catch(e){notice(e.message)}
 finally{$('save').disabled=false}
}
fetch('/config.json').then(r=>r.json()).then(c=>{
 config=c
 if(sessionStorage.getItem('auth'))load();else login()
}).catch(()=>notice('El backoffice necesita el modo servidor con Supabase.'))
