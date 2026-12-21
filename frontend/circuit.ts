import type {Member} from './bridge'
let speed=0,angle=Math.PI
export function reset(){speed=0;angle=Math.PI}
export function drive(a:Member&{dir:string},dt:number,k:Record<string,boolean>,free:(x:number,y:number)=>boolean){
 const accel=Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown))
 const turn=Number(!!(k.d||k.arrowright))-Number(!!(k.a||k.arrowleft))
 angle+=turn*dt*3.6
 speed=Math.max(-68,Math.min(125,speed*Math.pow(.27,dt)+accel*240*dt))
 const x=a.x+Math.cos(angle)*speed*dt,y=a.y+Math.sin(angle)*speed*dt
 if(free(x,y)){a.x=x;a.y=y}else speed=0
 a.dir=['right','down','left','up'][(Math.round(angle/(Math.PI/2))%4+4)%4]
}
export function paint(g:CanvasRenderingContext2D,w:number,h:number,n=0){
 const rect=(x:number,y:number,width:number,height:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,width,height)}
 rect(8,44,w-16,h-68,'#77c688')
 for(const [margin,c] of [[22,'#fff0ca'],[27,'#454463'],[105,'#fdf0c8'],[110,'#559768']] as const)
  rect(margin,margin+40,w-margin*2,h-64-margin*2,c)
 for(let i=40;i<w-40;i+=20){rect(i,105,10,2,'#acaac4');rect(i,h-91,10,2,'#acaac4')}
 for(let i=0;i<10;i++)for(let j=0;j<2;j++)rect(w/2+j*8,h-130+i*8,8,8,(i+j)%2?'#151831':'#fff')
 g.font='bold 18px monospace';g.textAlign='center';g.fillStyle='#fef4cb';g.fillText('N E X O   •   GP',w/2,h/2)
 const targets=[[65,h-91],[65,106],[w-65,106],[w-65,h-91],[w/2,h-91]]
 targets.forEach(([x,y],i)=>{rect(x-14,y-14,28,28,i===n?'#ffbd55':'#7363c6');g.fillStyle='#17182e';g.fillText(i===4?'⚑':String(i+1),x,y+6)})
 rect(w/2-38,h-51,76,26,'#302648');g.font='bold 10px monospace';g.fillStyle='white';g.fillText('↑ VOLVER',w/2,h-35)
}
export function car(g:CanvasRenderingContext2D,dir:string,color:string){
 g.translate(24,33);g.rotate(['right','down','left','up'].indexOf(dir)*Math.PI/2)
 g.fillStyle='#181836';g.fillRect(-13,-9,26,18);g.fillStyle=color;g.fillRect(-12,-6,24,12)
 g.fillStyle='#16152d';g.fillRect(-5,-5,11,10);g.fillStyle='#b7efff';g.fillRect(2,-4,3,8)
 g.fillStyle='#fff3a7';g.fillRect(10,-5,2,3);g.fillRect(10,2,2,3)
}
