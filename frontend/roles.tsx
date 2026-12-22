import React,{useState} from 'react'
import {bridge as b} from './bridge'
import {Icon} from './navigation'

export const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
export function Face({id}:{id:string}){
 const person=b.team.find(a=>a.id===id)
 const name=b.roster.find(a=>a.id===id)?.name
 return person?<img className="nxFace" src={b.avatar(person)} alt=""/>:<span className="nxFace">{name?.slice(0,1).toUpperCase()||'·'}</span>
}
export function Search({label,query,onChange}:{label:string;query:string;onChange:(value:string)=>void}){
 return <div className="nxField"><Icon name="search"/><input type="search" placeholder={label} aria-label={label} value={query} onChange={e=>onChange(e.target.value)}/></div>
}
export function Switch({label,on,change}:{label:string;on:boolean;change:()=>void}){
 return <input className="nxSwitch" type="checkbox" role="switch" aria-label={label} checked={on} onChange={change}/>
}

const groups=[
 ['Construcción',['build','rename','structure','doors','remove']],
 ['Espacios',['zones','assign','meet']],
 ['Decoración',['common','own','other','finishes','upload','lock']]
] as const
export function Roles(){
 const pol=b.auth.policy!,labels=b.auth.labels!
 const [query,search]=useState('')
 const [member,select]=useState(''),[role,choose]=useState('Miembro')
 const [rules,setRules]=useState<Record<string,boolean>>({...pol.roles.Miembro})
 const user=b.roster.find(a=>a.id===member)
 const matches=(s:string)=>normalize(s).includes(normalize(query))
 const members=b.roster.filter(a=>a.id!==b.user.id&&matches(a.name))
 const roles=Object.keys(pol.roles).filter(matches)
 const custom=member&&Object.keys(rules).length>0
 function open(id:string,r:string){
  select(id);choose(r);setRules({...(!id?pol.roles[r]:pol.members[id]?.rules)})
 }
 function override(key:string,value?:boolean){
  const next={...rules}
  if(value===undefined)delete next[key];else next[key]=value
  setRules(next)
 }
 const known=new Set<string>(groups.flatMap(([,keys])=>[...keys]))
 const extra=Object.keys(labels).filter(k=>!known.has(k))
 return <div className="nxRoles">
  <div className="nxDirectory">
   <Search label="Buscar miembro o rol" query={query} onChange={search}/>
   {!!roles.length&&<h3>Roles</h3>}
   {roles.map(r=><button key={r} aria-pressed={!member&&r===role} onClick={()=>open('',r)}><Icon name="people"/>{r}</button>)}
   {!!members.length&&<h3>Personas</h3>}
   {members.map(a=><button key={a.id} aria-pressed={member===a.id} onClick={()=>open(a.id,pol.members[a.id]?.role||'Miembro')}><Face id={a.id}/>{a.name}</button>)}
   {!roles.length&&!members.length&&<small>Sin coincidencias</small>}
  </div>
  <div className="nxRoleBody">
   <div className="nxRow">
    {member?<Face id={member}/>:<div className="nxBadge"><Icon name="people"/></div>}
    <div className="nxGrow"><h1>{member?user?.name:role}</h1>
     <small>{!member?'Permisos para todo el rol':custom?'Permisos personalizados':'Hereda los permisos de su rol'}</small></div>
    {member&&<select aria-label="Rol" value={role} onChange={e=>choose(e.target.value)}>
     {Object.keys(pol.roles).map(r=><option key={r}>{r}</option>)}
    </select>}
   </div>
   <div className="nxRuleList" key={member||role}>
    {[...groups,['Otros',extra] as const].map(([title,keys])=>keys.length>0&&
     <section key={title}><h3>{title}</h3>
      {keys.filter(k=>labels[k]).map(k=>{
       const inherited=!!pol.roles[role][k],on=rules[k]??inherited
       return <div key={k} className="nxRule nxRow">
        <label className="nxGrow">{labels[k]}
         {member&&<small>{rules[k]===undefined?'Heredado de '+role:'Personalizado'}</small>}
         <Switch on={on} label={labels[k]} change={()=>override(k,!on)}/>
        </label>
        {member&&rules[k]!==undefined&&<button className="nxInherit" title={'Heredar '+labels[k]} onClick={()=>override(k)}>Heredar</button>}
       </div>
      })}
     </section>)}
    <details><summary>Historial de permisos</summary>
     {(pol.audit||[]).map((a,i)=><details key={i}><summary>{a.actor} → {a.target} · {new Date(a.at).toLocaleString('es-AR')}</summary>
      <p>Rol {a.role}</p>{Object.entries(a.rules).map(([k,v])=><p key={k}>{labels[k]} · {v?'Sí':'No'}</p>)}</details>)}
     {!pol.audit?.length&&<small>Sin cambios anteriores.</small>}
    </details>
   </div>
   <div className="nxRow nxRoleSave">
    {custom?<button onClick={()=>setRules({})}><Icon name="undo"/>Heredar del rol</button>:<small>Los administradores conservan sus permisos.</small>}
    <button className="primary" onClick={()=>{if(!b.action({type:'rights',member,role,rules,rev:pol.rev}))b.toast('Sin conexión. Volvé a intentar.')}}>
     <Icon name="ok"/>Guardar permisos
    </button>
   </div>
  </div>
 </div>
}
