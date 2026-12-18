const $=id=>document.getElementById(id)
const headers={'X-Nexo-Local':'1'}
$('office').href='http://127.0.0.1:'+(Number(location.port)-1)+'/'
let timer,attempt=0
function stopped(){
 clearTimeout(timer)
 $('url').hidden=true;$('url').value='';$('copy').disabled=true;$('off').hidden=true
 $('state').textContent='Sin conexión';$('state').classList.add('wait')
 $('info').textContent='El panel se desconectó. Para volver a invitar, abrí Iniciar Internet.cmd.'
}
async function check(){
 try{
  const res=await fetch('/invite',{headers})
  if(!res.ok)throw Error()
  const link=await res.text()
  if(link){
   $('state').textContent='En línea';$('state').classList.remove('wait')
   $('info').textContent='Mandales este enlace completo a tus compañeros. Pueden entrar desde cualquier red con su navegador.'
   $('copy').disabled=false;$('url').hidden=false
   if($('url').value!==link)$('url').value=link
  }else if(++attempt>25)$('info').textContent='Cloudflare está demorando en conectar. Verificá tu conexión y revisá el servidor.'
  timer=setTimeout(check,link?5000:1000)
 }catch{stopped()}
}
$('url').onclick=()=>$('url').select()
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('url').value);$('copy').textContent='¡Copiado!';setTimeout(()=>$('copy').textContent='Copiar invitación',2200)}
 catch{$('url').select();$('copy').textContent='Presioná Ctrl + C'}
}
$('off').onclick=async()=>{
 if(!confirm('¿Desconectar a los invitados de Internet y mantener la oficina local abierta?'))return
 try{
  const r=await fetch('/off',{method:'POST',headers})
  if(!r.ok)throw Error()
  stopped();$('state').textContent='Cerrado';$('info').textContent='Acceso por Internet cerrado. La oficina local sigue disponible.'
 }catch{stopped()}
}
check()
