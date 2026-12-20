import Plan from './public/plan.js'
import {randomUUID} from 'node:crypto'

// Ensayo repetible. Solo altera la copia, que se persiste al confirmar un plano.
export function reconcile(world,records=[],library=new Map()){
 const copy=structuredClone(world),review=[],mapped=[]
 const rows=records.filter(p=>p.salon!=null||p.casilla!=null)
 const claimed=new Set()
 for(const p of rows){
  const r=copy.rooms[p.salon],i=p.casilla,id=p.user_id
  const skip=reason=>review.push({id,room:p.salon,seat:i,reason})
  if(!r||!Number.isInteger(i)||i<0||i>=r.cells.length||!id){skip('Puesto inexistente');continue}
  const already=Object.entries(r.spaces||{}).find(([,s])=>s.owner===id&&s.kind==='desk')
  const anchors=Plan.cover(r.items,library,Plan.of(r)).desks
  const desk=j=>Plan.desk(r.cells[j])||anchors.has(j)
  if(claimed.has(id)||!desk(i)){skip('Reserva repetida o sin escritorio');continue}
  let z=r.areas[i]
  if(already&&+already[0]!==z){skip('El titular está asignado a otra zona');continue}
  if(!z){
   // No convertir un área común completa en un puesto personal.
   if(r.spaces?.[7]?.owner){skip('Oficina ya asignada');continue}
   z=8
   while(z<=32&&(r.spaces?.[z]||r.areas.includes(z)||r.meetings?.includes(z)))z++
   if(z>32){skip('Sin zonas disponibles');continue}
  }
  const s=r.spaces?.[z]
  if(s&&(s.kind!=='desk'||s.owner&&s.owner!==id)){skip('El espacio no es un puesto libre');continue}
  if(!already&&r.areas.some((a,j)=>a===z&&i!==j&&desk(j))){skip('Hay varios escritorios posibles');continue}
  r.spaces??={}
  r.spaces[z]={name:'',...s,kind:'desk',owner:id,uid:s?.uid||randomUUID()}
  r.areas[i]=z
  claimed.add(id);mapped.push({id,room:r.id,seat:i,zone:z})
 }
 return {world:copy,review,mapped,total:rows.length}
}
