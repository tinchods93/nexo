import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {bridge as b,type Picture} from './bridge'
import {Upload} from './pictureTools'
import './decoration.css'

const icons={
 undo:'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v1',
 redo:'m15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6v1',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 close:'m6 6 12 12M18 6 6 18',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 fav:'m12 3 2.9 6 6.6 1-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 10l6.6-1Z',
 rotate:'M19 10a8 8 0 1 0 0 6m0-12v6h-6',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 more:'M4 12h.1M12 12h.1M20 12h.1',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
 unlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0',
 layers:'m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 table:'M2 6h20v5H2zM5 11v9m14-9v9'
}
export function Action({icon,label,...rest}:{icon:keyof typeof icons;label:string}&React.ButtonHTMLAttributes<HTMLButtonElement>){
 return <button type="button" title={label} aria-label={label} {...rest}><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill={icon==='fav'&&rest['aria-pressed']?'currentColor':'none'} strokeWidth={icon==='more'?3.8:1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[icon]}/></svg></button>
}
export function Menu({children,title}:{children:React.ReactNode;title?:string}){
 const [open,set]=useState(false)
 const ref=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  if(!open)return
  const hide=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))set(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')set(false)}
  document.addEventListener('pointerdown',hide)
  document.addEventListener('keydown',key)
  return ()=>{document.removeEventListener('pointerdown',hide);document.removeEventListener('keydown',key)}
 },[open])
 return <div ref={ref} className="dcMenu">
  {title?<button aria-label="Más categorías" aria-expanded={open} onClick={()=>set(!open)}>{title}<span>⌄</span></button>:<Action icon="more" label="Más opciones" aria-expanded={open} onClick={()=>set(!open)}/>}
  {open&&<div className="dcOptions" onClick={()=>set(false)}>{children}</div>}
 </div>
}

// Coordenadas del plano, independientes del zoom y del desplazamiento de la cámara.
export function Floating({box,children,art=false}:{box:{x:number;y:number;w:number;h:number};children:React.ReactNode;art?:boolean}){
 const ref=useRef<HTMLDivElement>(null),map=document.getElementById('map')!
 const {x,y,w,h}=box
 useLayoutEffect(()=>{
  const root=ref.current!,world=document.getElementById('world')!
  const align=()=>{
   const r=world.getBoundingClientRect(),m=map.getBoundingClientRect()
   const center=r.left-m.left+(x+w/2)*r.width,top=r.top-m.top+y*r.height,bottom=top+h*r.height
   const width=root.offsetWidth,height=root.offsetHeight
   const above=bottom+height+30>m.height&&top>height+24
   const left=Math.max(8,Math.min(center-width/2,m.width-width-8))
   const tx=Math.max(18,Math.min(width-18,center-left))
   root.style.visibility=center+w*r.width/2<0||center-w*r.width/2>m.width||bottom<0||top>m.height?'hidden':'visible'
   root.style.left=left+'px'
   root.style.top=Math.max(6,Math.min(m.height-height-8,above?top-height-17:bottom+17))+'px'
   root.style.setProperty('--tip',tx+'px')
   root.classList.toggle('above',above)
  }
  const mo=new MutationObserver(align),ro=new ResizeObserver(align)
  mo.observe(world,{attributes:true,attributeFilter:['style']})
  ro.observe(root);ro.observe(map);align()
  return ()=>{mo.disconnect();ro.disconnect()}
 },[x,y,w,h,map])
 return <>
 {!art&&createPortal(<div className="dcOutline" style={{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'}}><i/><i/><i/><i/></div>,document.getElementById('world')!)}
 {createPortal(<div ref={ref} className={'dcFloat'+(art?' artPanel':'')} role="group" aria-label="Objeto seleccionado">{children}</div>,map)}</>
}

export type Choice={id:string;name:string;category:string;image?:string;floor?:string;selected?:boolean;pick:()=>void;photo?:Picture}
const normalize=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
const categories=['Muebles','Tecnología','Deco','Pisos','Cocina','Accesos','Conjuntos']
const headers=()=>({Authorization:'Bearer '+sessionStorage.getItem('session')})
function Photo({a}:{a:Picture}){
 const el=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const canvas=el.current!,controller=new AbortController()
  const observer=new IntersectionObserver(entries=>{
   if(!entries[0].isIntersecting)return
   observer.disconnect()
   void fetch('/api/pictures/'+a.id,{headers:headers(),signal:controller.signal})
    .then(async res=>{
     if(!res.ok)return
     const img=await createImageBitmap(await res.blob())
     canvas.getContext('2d')?.drawImage(img,0,0,a.width,a.height,0,0,canvas.width,canvas.height)
     img.close()
    }).catch(()=>{})
  })
  observer.observe(canvas)
  return ()=>{observer.disconnect();controller.abort()}
 },[a.id])
 return <canvas ref={el} width={a.width} height={a.height}/>
}
function favorites(key:string):string[]{
 try{const list=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(list)?list:[]}catch{return []}
}
type CatalogProps={
 options:Choice[];fixed:boolean;busy:boolean;upload:(file:File)=>void;reuse:(a:Picture)=>void
 pictures:Picture[];clear:()=>void;colors?:React.ReactNode
}
export function Catalog({options,fixed,busy,upload,reuse,pictures,clear,colors}:CatalogProps){
 const [mode,show]=useState<'small'|'row'|'large'>('row')
 const [query,search]=useState(''),[group,select]=useState(fixed?'Mis imágenes':'Muebles')
 const [photos,setPhotos]=useState<Picture[]>([]),[issue,error]=useState('')
 const key='nexo:favoritos:'+b.user.id
 const [stars,setStars]=useState(()=>favorites(key))
 const [scroll,setScroll]=useState({left:false,right:false})
 const gallery=useRef<HTMLDivElement>(null)
 const other=[...categories.slice(4),'Todo']
 const canUpload=b.auth.rights.upload
 const showMedia=canUpload&&(group==='Mis imágenes'||group==='Favoritos')
 useEffect(()=>{
  if(!showMedia)return
  const controller=new AbortController()
  error('Cargando imágenes…')
  fetch('/api/pictures',{headers:headers(),signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error()
   const result=await r.json()
   if(!controller.signal.aborted){setPhotos(result);error('')}
  }).catch(()=>{if(!controller.signal.aborted)error('No se pudieron cargar tus imágenes.')})
  return ()=>controller.abort()
 },[showMedia])
 const media=new Map(photos.map(a=>[a.id,a]))
 for(const a of pictures)if(a.author===b.user.id)media.set(a.id,a)
 const mine:Choice[]=showMedia?[...media.values()].reverse().map((a,i)=>({
  id:a.id,category:'Mis imágenes',name:(a.delays.length?'GIF ':'Imagen ')+(media.size-i),photo:a,pick:()=>reuse(a)
 })):[]
 const list=[...options,...mine].filter(o=>query?normalize(o.name).includes(normalize(query)):
  group==='Favoritos'?stars.includes(o.id):group===o.category||group==='Todo')
 function star(id:string){
  const next=stars.includes(id)?stars.filter(v=>v!==id):stars.concat(id)
  setStars(next)
  try{localStorage.setItem(key,JSON.stringify(next))}catch{b.toast('Favoritos disponibles durante esta sesión.')}
 }
 function switchTo(g:string){clear();select(g);search('');if(mode==='small')show('row')}
 const edges=()=>{
  const el=gallery.current
  if(!el)return
  const left=el.scrollLeft>1,right=el.scrollLeft+el.clientWidth<el.scrollWidth-1
  setScroll(old=>old.left===left&&old.right===right?old:{left,right})
 }
 useLayoutEffect(()=>{
  const el=gallery.current
  if(!el)return
  el.scrollLeft=el.scrollTop=0
  const observer=new ResizeObserver(edges);observer.observe(el);edges()
  const wheel=(e:WheelEvent)=>{
   if(mode==='row'&&e.deltaY&&!e.ctrlKey&&el.scrollWidth>el.clientWidth){e.preventDefault();el.scrollLeft+=e.deltaY}
  }
  el.addEventListener('wheel',wheel,{passive:false})
  return ()=>{observer.disconnect();el.removeEventListener('wheel',wheel)}
 },[group,query,mode,list.length])
 const slide=(n:number)=>gallery.current?.scrollBy({left:n*gallery.current.clientWidth*.8,behavior:'smooth'})
 return <div className={'dcCatalog dc-'+mode}>
  <div className="dcNav">
   {!fixed&&<div className="dcSearch"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={icons.search}/></svg>
    <input type="search" aria-label="Buscar objetos" placeholder="Buscar objetos…" value={query} onChange={e=>{search(e.target.value);if(mode==='small')show('row')}}/></div>}
   <div className="dcTabs">
    {!fixed&&<Action icon="fav" label="Favoritos" aria-pressed={!query&&group==='Favoritos'} onClick={()=>switchTo('Favoritos')}/>}
    {(!fixed?[...categories.slice(0,4),...canUpload?['Mis imágenes']:[]]:['Mis imágenes']).map(g=>
     <button key={g} aria-pressed={!query&&group===g} onClick={e=>{switchTo(g);e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})}}>{g}</button>)}
   </div>
   {!fixed&&<Menu title={other.includes(group)&&!query?group:'Más'}>
    {other.map(g=><button key={g} aria-pressed={!query&&group===g} onClick={()=>switchTo(g)}>{g}</button>)}
   </Menu>}
   <Upload busy={busy} send={upload}/>
   {mode!=='small'&&<Action label={mode==='row'?'Expandir catálogo':'Ver una fila'} icon={mode==='row'?'grid':'down'} onClick={()=>show(mode==='row'?'large':'row')}/>}
   <Action label={mode==='small'?'Mostrar catálogo':'Minimizar catálogo'} icon={mode==='small'?'up':'down'} onClick={()=>show(mode==='small'?'row':'small')}/>
  </div>
  {mode!=='small'&&<div className="dcShelf">
   {mode==='row'&&scroll.left&&<Action icon="left" label="Objetos anteriores" onClick={()=>slide(-1)}/>}
   <div className="gallery" ref={gallery} onScroll={edges}>
    {list.map(o=><div key={o.id} className="dcTile">
     <button aria-label={o.name} title={o.name} disabled={!!o.photo&&busy} aria-pressed={!!o.selected} draggable={!o.photo}
      onDragStart={e=>{e.dataTransfer.setData('application/x-nexo',o.id);o.pick()}}
      onClick={()=>{o.pick();if(mode==='large')show('row')}}>
      {o.photo?<Photo a={o.photo}/>:o.floor?<i style={{background:o.floor}}/>:<img src={o.image} draggable={false} loading="lazy" alt=""/>}
      <span>{o.name}</span>
     </button>
     {!fixed&&<Action icon="fav" label={(stars.includes(o.id)?'Quitar de favoritos · ':'Guardar en favoritos · ')+o.name} aria-pressed={stars.includes(o.id)} onClick={()=>star(o.id)}/>}
    </div>)}
    {!list.length&&<p>{query?'No encontramos ese objeto.':fixed&&!canUpload?'La planta original solo admite imágenes.':showMedia&&issue?issue:group==='Favoritos'?'Marcá la estrella de un objeto para guardarlo acá.':'Subí una imagen o un GIF para usarlo en el mapa.'}</p>}
   </div>
   {mode==='row'&&scroll.right&&<Action icon="right" label="Más objetos" onClick={()=>slide(1)}/>}
  </div>}
  {colors}
 </div>
}
