import {useLayoutEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import {bridge as b} from './bridge'

const limit=6
const toolbar=()=>document.body.classList.contains('decorating')?0:56
const clamp=(n:number,max:number)=>Math.max(0,Math.min(n,max))
const paths={
 hand:'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7c-3 0-4-1-6-4l-3-5c-1-2 1-3 2-2l2 2Z',
 minus:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6M7 10h6',
 plus:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6M7 10h6M10 7v6',
 fit:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M7 8h10v8H7Z'
}
function Icon({name}:{name:keyof typeof paths}){
 return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

// El centro se guarda como fracción del plano. Phaser sigue dibujando sólo la parte visible.
class View {
 zoom=1
 baseWidth=1
 baseHeight=1
 x=.5
 y=.5
 hand=false
 space=false
 drag?:{id:number;x:number;y:number}
 constructor(readonly map:HTMLElement,readonly update:()=>void){}
 layout=(w:number,mapHeight:number,width:number,height:number)=>{
  const h=Math.max(1,mapHeight-toolbar())
  const fit=Math.max(.01,Math.min((w-36)/width,(h-16)/height))
  this.baseWidth=width*fit;this.baseHeight=height*fit
  const sc=fit*this.zoom
  const offset=(size:number,span:number,center:number)=>size<=span?(span-size)/2:-clamp(center*size-span/2,size-span)
  const left=offset(width*sc,w,this.x),top=offset(height*sc,h,this.y)
  this.x=(w/2-left)/(width*sc)
  this.y=(h/2-top)/(height*sc)
  return {sc,left:Math.round(left),top:Math.round(top),h}
 }
 focus(){
  const a=b.focusArea
  this.hand=false
  this.x=a?.x??.5;this.y=a?.y??.5
  this.zoom=a?Math.max(1,Math.min(toolbar()?2.25:3.6,.83/a.w,.82/a.h)):1
  this.sync()
 }
 scale(factor:number,e?:WheelEvent){
  const next=Math.max(1,Math.min(limit,this.zoom*factor))
  if(next===this.zoom&&factor)return
  if(e){
   const r=this.map.getBoundingClientRect()
   const delta=1/this.zoom-1/next
   this.x+=(e.clientX-r.left-r.width/2)*delta/this.baseWidth
   this.y+=(e.clientY-r.top-(r.height-toolbar())/2)*delta/this.baseHeight
  }
  this.zoom=next
  if(next===1){this.x=this.y=.5;this.hand=false}
  this.sync()
 }
 sync(){
  this.map.classList.toggle('panReady',this.hand||this.space)
  this.map.classList.toggle('panning',!!this.drag)
  b.hover(-1,true)
  this.update()
 }
 bind(){
  const map=this.map,abort=new AbortController(),opts={capture:true,signal:abort.signal}
  const stage=document.getElementById('stage')!
  const onCanvas=(e:Event)=>e.target===stage||e.target===map||e.target===stage.parentElement
  map.addEventListener('wheel',e=>{
   if(!onCanvas(e)||this.drag||e.buttons||!e.deltaY)return
   e.preventDefault()
   const delta=e.deltaMode?Math.sign(e.deltaY)*100:e.deltaY
   this.scale(Math.pow(1.25,-Math.max(-100,Math.min(100,delta))/100),e)
  },{...opts,passive:false})
  map.addEventListener('pointerdown',e=>{
   if(!onCanvas(e))return
   if(this.drag){e.stopPropagation();return}
   if(e.button!==1&&!(e.button===0&&(this.hand||this.space)))return
   e.preventDefault();e.stopPropagation()
   map.setPointerCapture(e.pointerId)
   this.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
   this.sync()
  },opts)
  map.addEventListener('pointermove',e=>{
   const start=this.drag
   if(start?.id===e.pointerId){
    this.x-=(e.clientX-start.x)/(this.baseWidth*this.zoom)
    this.y-=(e.clientY-start.y)/(this.baseHeight*this.zoom)
    start.x=e.clientX;start.y=e.clientY
    e.stopPropagation()
   }else if((this.hand||this.space)&&!e.buttons&&onCanvas(e))e.stopPropagation()
  },opts)
  const finish=(e:PointerEvent)=>{
   if(this.drag?.id!==e.pointerId)return
   this.drag=undefined;this.sync()
  }
  map.addEventListener('pointerup',finish,opts)
  map.addEventListener('pointercancel',finish,opts)
  map.addEventListener('lostpointercapture',finish,opts)
  const reset=()=>{this.hand=this.space=false;this.drag=undefined;this.sync()}
  window.addEventListener('keydown',e=>{
   if(document.querySelector('.nxPop:popover-open'))return
   if((e.target as HTMLElement).matches('input,textarea,select,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey)return
   if(e.key==='Escape'&&(this.hand||this.space||this.drag)){reset();e.stopImmediatePropagation()}
   else if(e.code==='Space'&&(map.matches(':hover')||!(e.target as HTMLElement).matches('button'))){
    e.preventDefault()
    if(!e.repeat){this.space=true;this.sync()}
   }
  },opts)
  window.addEventListener('keyup',e=>{if(e.code==='Space'&&this.space){this.space=false;this.sync()}},opts)
  window.addEventListener('blur',reset,opts)
  document.getElementById('builder')!.addEventListener('pointerdown',()=>{if(this.hand)reset()},opts)
  b.editorLayout=this.layout
  return ()=>{
   abort.abort();delete b.editorLayout
   map.classList.remove('panReady','panning')
  }
 }
}
export function ViewControls({zone,clear,request}:{zone:number;request?:number;clear:()=>void}){
 const [,refresh]=useState(0)
 const [view]=useState(()=>new View(document.getElementById('map')!,()=>refresh(n=>n+1)))
 useLayoutEffect(()=>view.bind(),[view])
 useLayoutEffect(()=>view.focus(),[view,zone,request])
 return createPortal(<div className="mapTools" onMouseDown={e=>e.preventDefault()} role="group" aria-label="Vista del plano">
  <button aria-label="Mover plano" title="Mover plano · También podés mantener Espacio y arrastrar" aria-pressed={view.hand||view.space} onClick={()=>{view.hand=!view.hand;view.sync()}}><Icon name="hand"/></button>
  <span/>
  <button aria-label="Alejar plano" title="Alejar" disabled={view.zoom===1} onClick={()=>view.scale(.8)}><Icon name="minus"/></button>
  <output>{Math.round(view.zoom*100)}%</output>
  <button aria-label="Acercar plano" title="Acercar" disabled={view.zoom===limit} onClick={()=>view.scale(1.25)}><Icon name="plus"/></button>
  <span/>
  <button aria-label="Ver plano completo" title="Ver plano completo" onClick={()=>{view.scale(0);clear()}}><Icon name="fit"/></button>
 </div>,view.map)
}
