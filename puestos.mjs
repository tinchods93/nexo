const limits={monitor:5,chair:4,wood:4,plant:4,extra:6,rug:5,tint:6,scarf:9,shirt:9,glasses:9}
function styleOf(input){
 const result={}
 for(const [key,max] of Object.entries(limits)){
  const n=input?.[key]
  if(Number.isInteger(n)&&n>=0&&n<max)result[key]=n
 }
 return result
}

// Las cuentas y las reservas viven más que las conexiones. Solo se envía el nombre visible.
export function puestos({profiles=[],records=[],users,send,room,isDesk,save,notice}){
 const names=new Map(profiles.map(p=>[p.user_id,p.nickname]))
 const seats=new Map(records.map(r=>[r.user_id,{room:r.salon,seat:r.casilla,style:styleOf(r.diseno)}]))
 function data(id){
  const rec=seats.get(id)??{room:null,seat:null,style:{}}
  return {...rec,roomName:room(rec.room)?.name}
 }
 function locate(p){
  const rec=data(p.id)
  p.desk=rec.room===p.floor?rec.seat:null
  p.tint=rec.style.tint??p.tint
  for(const key of ['shirt','scarf','glasses'])p[key]=rec.style[key]??0
 }
 function join(p){
  names.set(p.id,p.name)
  locate(p)
 }
 function stations(floor){
  const list=[]
  for(const [id,r] of seats)if(r.room===floor)list.push({id,name:names.get(id)||'Reservado',seat:r.seat,style:r.style})
  return list
 }
 function state(p){
  return {stations:stations(p.floor),reservation:data(p.id)}
 }
 function directory(){
  return [...names].map(([id,name])=>{
   const {room,seat,roomName}=data(id)
   return {id,name,room,seat,roomName}
  })
 }
 function update(changes){
  for(const [id,r] of changes)seats.set(id,r)
  for(const {person:p} of users.values())locate(p)
  for(const {person:p,ws,editor} of users.values()){
   send(ws,{type:'desks',outfits:Object.fromEntries([...users].filter(([,u])=>u.person.floor===p.floor).map(([id,u])=>[id,{shirt:u.person.shirt,scarf:u.person.scarf,glasses:u.person.glasses}])),...state(p),...(editor?{directory:directory()}:{})})
  }
 }
 // Una zona de escritorio contiene un único anclaje. La asignación viaja con el plano.
 function remap(edit,removed){
  const changes=new Map(),assigned=new Set()
  for(const [id,r] of seats){
   if(removed.has(r.room))throw Error('Liberá los puestos antes de borrar ese salón.')
   if(r.room===edit.id)changes.set(id,{...r,room:null,seat:null})
  }
  for(const [key,space] of Object.entries(edit.spaces)){
   if(!space.owner)continue
   if(!names.has(space.owner))throw Error('Elegí un usuario del equipo.')
   if(space.kind!=='desk')continue
   const id=space.owner,prev=data(id)
   if(assigned.has(id)||prev.room!=null&&prev.room!==edit.id)throw Error('Esa persona ya tiene un puesto. Liberalo antes de trasladarla.')
   const anchors=[]
   for(const [i,v] of edit.areas.entries())if(v===+key&&isDesk(edit,i))anchors.push(i)
   if(anchors.length!==1&&!edit.format)throw Error('Pintá un solo escritorio dentro del espacio asignado, incluida su esquina superior izquierda.')
   assigned.add(id)
   changes.set(id,{room:anchors.length?edit.id:null,seat:anchors[0]??null,style:prev.style})
  }
  return changes
 }
 function change(p,m){
  if(m.desk!==undefined)return notice(p,'Los puestos se asignan desde el constructor por un administrador.')
  const prev=data(p.id)
  const style={...prev.style,...styleOf(m.style),...styleOf({tint:m.tint})}
  const changes=new Map([[p.id,{room:prev.room,seat:prev.seat,style}]])
  if(save)return save(null,changes).then(()=>update(changes))
  update(changes)
 }
 return {join,locate,state,update,remap,change,directory,rename:p=>{names.set(p.id,p.name);update([])}}
}
