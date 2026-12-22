import React,{useRef} from 'react'
import {bridge as b,type Picture,type Draft} from './bridge'

type Point={x:number;y:number}
const P=b.plan
export const fits=(d:Draft,a:Picture)=>P.pictureFits(a,d.size,d.floor,d.cells,d.areas,d.spaces,b.auth.rights,b.user.id)
export function scale(a:Picture,length:number){
 const side=Math.max(8,Math.min(320,Math.round(length))),factor=side/Math.max(a.width,a.height)
 return {...a,w:Math.max(1,Math.round(a.width*factor)),h:Math.max(1,Math.round(a.height*factor))}
}
export function initialPosition(d:Draft,a:Picture,zone:number,center:Point){
 const candidates:Point[]=[center]
 for(let i=0;i<d.size.size;i++){
  const [x,y]=P.center(i,d.size)
  if(!zone||zone===P.locationId(d.areas,{x,y,floor:d.floor},d.size))candidates.push({x,y})
 }
 candidates.sort((a,b)=>Math.hypot(a.x-center.x,a.y-center.y)-Math.hypot(b.x-center.x,b.y-center.y))
 for(const size of [80,48,28,12]){
  const pic=scale(a,size)
  for(const p of candidates){
   const at={...pic,x:Math.round(p.x-pic.w/2),y:Math.round(p.y-pic.h/2)}
   if(zone&&zone!==P.locationId(d.areas,{...p,floor:d.floor},d.size))continue
   if(fits(d,at))return at
  }
 }
 throw Error('Elegí una zona donde puedas decorar.')
}
export function hitPicture(d:Draft,p:Point){
 for(let i=d.pictures.length-1;i>=0;i--){
  const a=d.pictures[i]
  if(a.id===b.pictureEdit?.id&&Math.abs(p.x-a.x-a.w)<=5&&Math.abs(p.y-a.y-a.h)<=5)return {a,resize:true}
  if(p.x>=a.x&&p.y>=a.y&&p.x<a.x+a.w&&p.y<a.y+a.h)return {a,resize:false}
 }
}
export type Drag={a:Picture;resize:boolean;from:Point}
export function position({a,resize,from}:Drag,p:Point){
 const dx=p.x-from.x,dy=p.y-from.y
 if(!resize)return {...a,x:a.x+dx,y:a.y+dy}
 const factor=1+(dx*a.w+dy*a.h)/(a.w*a.w+a.h*a.h)
 return scale(a,Math.max(a.w,a.h)*factor)
}
export async function uploadFile(file:File,signal:AbortSignal):Promise<Picture>{
 if(file.size>5242880)throw Error('El archivo supera los 5 MB.')
 const response=await fetch('/api/pictures',{method:'POST',signal,headers:{Authorization:'Bearer '+sessionStorage.getItem('session')},body:file})
 const data=await response.json()
 if(!response.ok)throw Error(data.error||'No se pudo subir la imagen.')
 return data
}
export function Upload({busy,send}:{busy:boolean;send:(file:File)=>void}){
 const input=useRef<HTMLInputElement>(null)
 if(!b.auth.rights.upload)return null
 return <div className="artUpload">
  <input ref={input} aria-label="Archivo de imagen" type="file" accept="image/png,image/jpeg,image/webp,image/gif"
   onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)send(file)}}/>
  <button disabled={busy} onClick={()=>input.current?.click()}>
   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5"/></svg>
   {busy?'Subiendo…':'Subir imagen o GIF'}
  </button>
  <small>PNG, JPG, WebP o GIF · hasta 5 MB</small>
 </div>
}
export function PicturePanel({a,close,remove,change}:{a:Picture;close:()=>void;remove:()=>void;change:(pic:Picture)=>void}){
 const side=Math.max(a.w,a.h)
 return <div className="artPanel">
  <button onClick={close}>← Volver al catálogo</button>
  <div className="selection"><strong>{a.delays.length?'Imagen animada':'Imagen'}</strong><span>{a.w} × {a.h} px</span></div>
  <div className="inline"><span>Tamaño</span>
   <button aria-label="Achicar imagen" disabled={side<=8} onClick={()=>change(scale(a,side-8))}>−</button>
   <button aria-label="Agrandar imagen" disabled={side>=320} onClick={()=>change(scale(a,side+8))}>+</button>
  </div>
  <p>Arrastrá la imagen para moverla o tirá de la esquina inferior derecha para cambiar el tamaño.</p>
  <button onClick={remove}>Eliminar imagen</button>
 </div>
}
