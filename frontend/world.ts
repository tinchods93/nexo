import * as Phaser from 'phaser'
import {PictureLayer} from './pictureLayer'
import {bridge as ui,type Picture,type Ghost} from './bridge'

type Art = () => HTMLCanvasElement
type Actor = {id:string,x:number,y:number,frame:string,art:Art,angle?:number,depth?:number}
type Frame = {pictures:Picture[],width:number,height:number,left:number,top:number,sc:number,w:number,h:number,
 editing:boolean,highlight?:Ghost,multi:boolean,selected:number[],footprint:number[],ghost?:Ghost,stamp:number,zone:number,actors:Actor[],hover:number,valid:boolean,background:Art,shade:Art,aiming:number[]|null}

// La máscara conserva los huecos y el contorno del sprite, incluso sobre mesas giradas.
function selectionArt(item:Ghost){
 const sprite=ui.ghost(item)
 const art=document.createElement('canvas')
 art.width=sprite.width;art.height=sprite.height
 const ctx=art.getContext('2d')!
 for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2],[-1,-1],[1,1],[-1,1],[1,-1]])ctx.drawImage(sprite,x,y)
 ctx.globalCompositeOperation='source-in'
 ctx.fillStyle='#75ffff'
 ctx.fillRect(0,0,art.width,art.height)
 const tint=sprite.getContext('2d')!
 tint.globalCompositeOperation='source-atop'
 tint.fillStyle='rgba(0,222,255,.52)'
 tint.fillRect(0,0,art.width,art.height)
 ctx.globalCompositeOperation='source-over'
 ctx.drawImage(sprite,0,0)
 return art
}

class Office extends Phaser.Scene {
 private actors=new Map<string,Phaser.GameObjects.Image>()
 private images=new Map<string,number>()
 private ground?: Phaser.GameObjects.Image
 private shade?: Phaser.GameObjects.Image
 private pictures=new PictureLayer()
 private cursor!:Phaser.GameObjects.Graphics
 private preview?:Phaser.GameObjects.Image
 private copies:Phaser.GameObjects.Image[]=[]
 private previewKey=''
 private selection?:Phaser.GameObjects.Image
 private selectionKey=''
 private stamp=-1
 private zone=-1
 private layout=''
 private sweep=0
 create(){
  this.cursor=this.add.graphics().setDepth(2000)
  this.cameras.main.roundPixels=true
  document.getElementById('world')!.style.backgroundImage='none'
  this.game.canvas.dataset.engine='Phaser '+Phaser.VERSION
  this.events.once('shutdown',()=>{this.pictures.clear(this);this.actors.clear();this.images.clear()})
 }
 private layer(key:string,make:Art,depth:number,old?:Phaser.GameObjects.Image){
  old?.destroy()
  if(this.textures.exists(key))this.textures.remove(key)
  this.textures.addCanvas(key,make())
  return this.add.image(0,0,key).setOrigin(0).setDepth(depth)
 }
 update(time:number){
  if(!ui.user){this.pictures.clear(this);return}
  const f:Frame=ui.frame(time)
  const {width,height,left,top,sc,w,h}=f
  const sw=Math.min(width,Math.max(1,Math.ceil(w/sc))),sh=Math.min(height,Math.max(1,Math.ceil(h/sc)))
  const x=Math.min(width-sw,Math.max(0,Math.round(-left/sc))),y=Math.min(height-sh,Math.max(0,Math.round(-top/sc)))
  const key=[x,y,sw,sh,sc].join()
  if(this.layout!==key){
   this.layout=key
   if(this.scale.width!==sw||this.scale.height!==sh)this.scale.resize(sw,sh)
   this.cameras.main.setViewport(0,0,sw,sh).setScroll(x,y)
   Object.assign(this.game.canvas.style,{position:'absolute',left:x*sc+'px',top:y*sc+'px',width:sw*sc+'px',height:sh*sc+'px'})
  }
  if(f.stamp!==this.stamp){
   this.ground=this.layer('room',f.background,-1,this.ground)
   this.stamp=f.stamp;this.zone=-1
  }
  if(!f.editing&&this.zone!==f.zone){
   this.shade=this.layer('mask',f.shade,1500,this.shade)
   this.zone=f.zone
  }
  this.shade?.setVisible(!f.editing)
  const visible=new Set<string>()
  for(const a of f.actors){
   if(a.x<x-30||a.x>x+sw+30||a.y<y-12||a.y>y+sh+44)continue
   visible.add(a.id)
   if(!this.textures.exists(a.frame))this.textures.addCanvas(a.frame,a.art())
   this.images.set(a.frame,time)
   let actor=this.actors.get(a.id)
   if(!actor){
    actor=this.add.image(a.x,a.y,a.frame).setOrigin(.5,40/48)
    this.actors.set(a.id,actor)
   }
   if(actor.texture.key!==a.frame)actor.setTexture(a.frame)
   actor.setOrigin(.5,a.angle===undefined?40/48:.5).setRotation(a.angle??0)
   actor.setPosition(a.x,a.y).setDepth(a.depth??a.y)
  }
  for(const [id,a] of this.actors)if(!visible.has(id)){a.destroy();this.actors.delete(id)}
  if(time>this.sweep){
   this.sweep=time+10000
   for(const [id,stamp] of this.images)if(time-stamp>30000){this.textures.remove(id);this.images.delete(id)}
  }
  const c=this.cursor.clear()
  this.pictures.draw(this,f.pictures,x,y,sw,sh,time,c)
  if(f.aiming&&!f.editing)c.lineStyle(2,0xfff5d5).strokeCircle(f.aiming[0],f.aiming[1],5)
  if(f.editing){
   const mark=(i:number,color:number,alpha:number)=>{
    const hx=i%(width/32)*32,hy=44+Math.floor(i/(width/32))*32
    c.fillStyle(color,alpha).fillRect(hx,hy,32,32).lineStyle(2,color).strokeRect(hx+1,hy+1,30,30)
   }
   if(f.multi||!document.body.classList.contains('decorating'))for(const i of f.selected)mark(i,f.multi?0x52ffdd:0xffdc74,f.multi ? .23 : .13)
   if(f.ghost?.repeat&&f.valid){
    for(const [x,y,w,h,color] of f.ghost.joins||[])c.fillStyle(color,.8).fillRect(x,y,w,h)
    // El contorno marca el tramo sin teñir el acabado elegido.
    const cells=new Set(f.footprint),cols=width/32
    c.lineStyle(1,0x72ffda)
    for(const i of cells){
     const x=i%cols*32,y=44+Math.floor(i/cols)*32
     if(!cells.has(i-cols))c.lineBetween(x,y,x+32,y)
     if(!cells.has(i+cols))c.lineBetween(x,y+32,x+32,y+32)
     if(i%cols===0||!cells.has(i-1))c.lineBetween(x,y,x,y+32)
     if(i%cols===cols-1||!cells.has(i+1))c.lineBetween(x+32,y,x+32,y+32)
    }
   }else for(const i of f.footprint)mark(i,f.valid?0x55ffbb:0xff637c,.2)
  }
  const item=f.editing&&f.highlight
  if(item){
   const id=item.code+':'+!!item.detail?.flip
   if(this.selectionKey!==id){
    this.selection=this.layer('accessory',()=>selectionArt(item),1998,this.selection)
    this.selectionKey=id
   }
   this.selection?.setPosition(item.x-32,item.y-48)
  }else if(this.selection){
   this.selection.destroy();this.selection=undefined;this.selectionKey=''
   this.textures.remove('accessory')
  }
  const v=f.editing&&f.ghost
  if(v){
   const id=JSON.stringify([v.code,v.detail,v.group,v.code>0?f.stamp:0])
   const repeat=v.repeat||[]
   const count=id===this.previewKey?repeat.length:0
   while(this.copies.length>count)this.copies.pop()!.destroy()
   if(id!==this.previewKey){
    this.preview=this.layer('placement',()=>ui.ghost(v),1999,this.preview)
    this.previewKey=id
   }
   // El trazo entero comparte la textura de la pieza elegida.
   const preview=(image:Phaser.GameObjects.Image,x:number,y:number)=>{
    image.setPosition(x-32,y-48).setAlpha(.8)
    if(f.valid)image.clearTint()
    else image.setTint(0xff8888)
   }
   if(this.preview)preview(this.preview,v.x,v.y)
   for(const [n,i] of repeat.entries()){
    const image=this.copies[n]??=this.add.image(0,0,'placement').setOrigin(0).setDepth(1999)
    preview(image,16+i%(width/32)*32,60+Math.floor(i/(width/32))*32)
   }
  }else if(this.preview){
   for(const image of this.copies.splice(0))image.destroy()
   this.preview.destroy();this.preview=undefined;this.previewKey='';this.textures.remove('placement')
  }
 }
}
export function start(canvas:HTMLCanvasElement){
 return new Phaser.Game({type:canvas.getContext('webgl',{alpha:true,antialias:false})?Phaser.WEBGL:Phaser.CANVAS,canvas,width:576,height:324,parent:'world',transparent:true,
  pixelArt:true,roundPixels:true,autoFocus:false,banner:false,input:{keyboard:false,mouse:false,touch:false,gamepad:false},
  scale:{mode:Phaser.Scale.NONE},scene:Office,disableContextMenu:false,
  fps:{target:60,limit:60}})
}
