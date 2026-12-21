import type {Member,Plan} from './bridge'
let speed=0,angle=Math.PI
export function reset(){speed=0;angle=Math.PI}
export function drive(a:Member&{dir:string},dt:number,k:Record<string,boolean>,free:(x:number,y:number)=>boolean){
 const accel=Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown))
 const turn=Number(!!(k.d||k.arrowright))-Number(!!(k.a||k.arrowleft))
 angle+=turn*dt*3.6
 speed=Math.max(-110,Math.min(245,speed*Math.pow(accel ? .27:.006,dt)+accel*450*dt))
 const x=a.x+Math.cos(angle)*speed*dt,y=a.y+Math.sin(angle)*speed*dt
 if(free(x,y)){a.x=x;a.y=y}else speed=0
 a.dir=['right','down','left','up'][(Math.round(angle/(Math.PI/2))%4+4)%4]
}
export function paint(g:CanvasRenderingContext2D,w:number,h:number,n:number,garage:Plan["garage"]){
 const rect=(x:number,y:number,width:number,height:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,width,height)}
 rect(8,44,w-16,h-68,'#77c688')
 for(const [margin,c] of [[22,'#fff0ca'],[27,'#454463'],[105,'#fdf0c8'],[110,'#559768']] as const)
  rect(margin,margin+40,w-margin*2,h-64-margin*2,c)
 for(let i=40;i<w-40;i+=20){rect(i,105,10,2,'#acaac4');rect(i,h-91,10,2,'#acaac4')}
 for(let i=0;i<10;i++)for(let j=0;j<2;j++)rect(w/2+j*8,h-130+i*8,8,8,(i+j)%2?'#151831':'#fff')
 // Boxes abiertos al césped, con una plaza por auto.
 const left=garage[0].x-31,width=garage.length*62
 rect(left,154,width,60,'#24223f')
 rect(left+2,161,width-4,51,'#565572')
 for(const {x,y} of garage){
  rect(x-30,y-32,2,46,'#f5d883')
  rect(x-30,y+14,9,2,'#f5d883')
  rect(x+22,y+14,9,2,'#f5d883')
  rect(x-17,y-31,34,3,'#302e49')
  rect(x-15,y-31,30,1,'#9ea2bc')
 }
 rect(left+width-2,163,2,46,'#f5d883')
 for(let x=left+2;x<left+width-4;x+=8){
  rect(x,155,8,5,'#ed7059');rect(x,155,4,5,'#fff3d4')
 }
 rect(left+width/2-35,149,70,15,'#24223f')
 g.font='bold 10px monospace';g.textAlign='center';g.fillStyle='#ffde73';g.fillText('COCHERA',left+width/2,160)
 g.font='bold 18px monospace';g.textAlign='center';g.fillStyle='#fef4cb';g.fillText('N E X O   •   GP',w/2,h/2+41)
 const targets=[[65,h-91],[65,106],[w-65,106],[w-65,h-91],[w/2,h-91]]
 targets.forEach(([x,y],i)=>{rect(x-14,y-14,28,28,i===n?'#ffbd55':'#7363c6');g.fillStyle='#17182e';g.fillText(i===4?'⚑':String(i+1),x,y+6)})
 rect(w/2-38,h-51,76,26,'#302648');g.font='bold 10px monospace';g.fillStyle='white';g.fillText('↑ VOLVER',w/2,h-35)
}
