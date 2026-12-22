import type * as Phaser from 'phaser'
import {bridge as ui,type Picture} from './bridge'

type Entry={controller:AbortController,image?:Phaser.GameObjects.Image,seen:number,retry?:number}
export class PictureLayer{
 private entries=new Map<string,Entry>()
 private async load(scene:Phaser.Scene,a:Picture,entry:Entry){
  const {signal}=entry.controller
  try{
   const response=await fetch('/api/pictures/'+a.id,{signal,headers:{Authorization:'Bearer '+sessionStorage.getItem('session')}})
   if(!response.ok)throw Error()
   const img=new Image(),url=URL.createObjectURL(await response.blob())
   try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
   if(signal.aborted)return
   const texture=scene.textures.addImage(a.id,img)!
   for(let i=0;i<a.delays.length;i++)
    texture.add(String(i),0,i%a.cols*a.width,Math.floor(i/a.cols)*a.height,a.width,a.height)
   entry.image=scene.add.image(a.x,a.y,a.id).setOrigin(0).setVisible(false)
  }catch{
   if(!signal.aborted)entry.retry=performance.now()+15000
  }
 }
 private release(scene:Phaser.Scene,id:string,entry:Entry){
  entry.controller.abort()
  entry.image?.destroy()
  if(scene.textures.exists(id))scene.textures.remove(id)
  this.entries.delete(id)
 }
 clear(scene:Phaser.Scene){
  for(const [id,e] of this.entries)this.release(scene,id,e)
 }
 draw(scene:Phaser.Scene,list:Picture[],x:number,y:number,w:number,h:number,time:number,c:Phaser.GameObjects.Graphics){
  const edit=ui.pictureEdit
  for(const [id,e] of this.entries){
   if(!list.some(a=>a.id===id)||time-e.seen>15000)this.release(scene,id,e)
   else e.image?.setVisible(false)
  }
  for(let i=0;i<list.length;i++){
   const selected=edit?.id===list[i].id
   const a=selected&&edit.preview||list[i]
   if(a.x>x+w||a.y>y+h||a.x+a.w<x||a.y+a.h<y)continue
   let e=this.entries.get(a.id)
   if(!e||e.retry&&performance.now()>e.retry){
    e={controller:new AbortController(),seen:time}
    this.entries.set(a.id,e)
    void this.load(scene,a,e)
   }
   e.seen=time
   if(e.image){
    if(a.delays.length){
     let t=time%a.delays.reduce((n,v)=>n+v,0),frame=0
     while(t>=a.delays[frame])t-=a.delays[frame++]
     e.image.setFrame(String(frame))
    }
    e.image.setPosition(a.x,a.y).setDisplaySize(a.w,a.h).setDepth(i/100).setVisible(true)
   }else if(e.retry)c.lineStyle(1,0xff7777).strokeRect(a.x,a.y,a.w,a.h)
   if(selected){
    const color=edit.valid===false?0xff657a:0x65ffe2
    c.lineStyle(2,0x232040).strokeRect(a.x-1,a.y-1,a.w+2,a.h+2)
     .lineStyle(1,color).strokeRect(a.x-1,a.y-1,a.w+2,a.h+2)
     .fillStyle(color).fillRect(a.x+a.w-3,a.y+a.h-3,7,7)
     .lineStyle(1,0x232040).strokeRect(a.x+a.w-3,a.y+a.h-3,7,7)
   }
  }
 }
}
