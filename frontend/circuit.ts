import type {Member,Plan} from './bridge'
let speed=0,angle=Math.PI
export function reset(){speed=0;angle=Math.PI}
export function drive(a:Member&{dir:string},dt:number,k:Record<string,boolean>,free:(x:number,y:number)=>boolean){
 const accel=Number(!!(k.w||k.arrowup))-Number(!!(k.s||k.arrowdown))
 const turn=Number(!!(k.d||k.arrowright))-Number(!!(k.a||k.arrowleft))
 angle+=turn*dt*3.6
 speed=Math.max(-110,Math.min(245,speed*Math.pow(accel ? .27:.006,dt)+accel*450*dt))
 // Al doblar baja la velocidad para poder cerrar las curvas más cortas.
 if(turn&&speed>138)speed=Math.max(138,speed-650*dt)
 const steps=Math.max(1,Math.ceil(Math.abs(speed*dt)/3))
 for(let i=0;i<steps;i++){
  const dx=Math.cos(angle)*speed*dt/steps,dy=Math.sin(angle)*speed*dt/steps
  if(free(a.x+dx,a.y+dy)){a.x+=dx;a.y+=dy}
  else{speed=0;break}
 }
 a.dir=['right','down','left','up'][(Math.round(angle/(Math.PI/2))%4+4)%4]
}
type Circuit=ReturnType<Plan['circuit']>
export function paint(g:CanvasRenderingContext2D,course:Circuit,current:number){
 const {W,H,line,radius,targets,box}=course
 const ink='#22213d',cream='#fff3cb',red='#ff5958',mint='#75ffda'
 const rect=(x:number,y:number,w:number,h:number,c:string)=>{
  g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
 }
 const label=(s:string,x:number,y:number,size:number,color:string)=>{
  g.fillStyle=color;g.font='900 '+size+'px monospace';g.textAlign='center';g.fillText(s,x,y)
 }
 let seed=81
 const rnd=(max:number)=>{seed=(seed*16807)%2147483647;return Math.floor(seed/2147483647*max)}
 function tree(x:number,y:number){
  rect(x-8,y-2,19,4,'#267863');rect(x-2,y-10,5,11,ink);rect(x-1,y-6,2,5,'#c47d51')
  for(let i=0;i<3;i++){
   const w=10-i*2,b=y-6-i*6
   rect(x-w,b+1,2*w,2,'#164959')
   for(let j=0;j<w;j+=2){
    const n=w-j
    rect(x-n,b-j,2*n,2,'#144859')
    rect(x-n+1,b-j,2*n-2,2,i===0?'#126453':'#168872')
    rect(x-n+1,b-j,n,2,i===2?'#9ce678':'#46c679')
    if(n>3)rect(x+1,b-j,n-2,1,'#23a374')
   }
  }
 }
 function flag(x:number,y:number){
  rect(x-1,y-22,2,22,ink)
  for(let j=0;j<3;j++)for(let i=0;i<5;i++)rect(x+i*3,y-22+j*3+(i>2?1:0),3,3,(i+j)%2?cream:ink)
 }
 function stand(x:number,y:number,w:number){
  rect(x-3,y+5,w+7,36,'#22544e');rect(x-2,y,w+4,38,ink)
  const colors=['#ff765f','#7beddb','#9775fd','#ffdb54','#fff4d7','#77a9ff']
  for(let j=0;j<3;j++){
   const top=y+6+9*j
   rect(x,top,w,9,'#514b79');rect(x,top,w,2,'#9993bb')
   for(let i=4;i<w-3;i+=7){
    if(!rnd(7))continue
    const py=top+rnd(3)
    rect(x+i-1,py,4,4,rnd(2)?'#ffcc9b':'#b96d49')
    rect(x+i-1,py-1,4,2,ink)
    rect(x+i-2,py+3,6,4,colors[rnd(colors.length)])
   }
  }
  rect(x,y,w,3,'#fb5365');rect(x,y+3,w,1,cream);rect(x,y+33,w,4,'#a6a3be')
  for(let j=0;j<w;j+=19)rect(x+j,y+33,3,4,ink)
 }
 g.save()
 rect(0,0,W,H,'#55b673')
 for(let x=0;x<W;x+=44)rect(x,0,22,H,'#5dbd76')
 for(let i=0;i<850;i++){
  const x=rnd(W),y=rnd(H)
  rect(x,y,3,1,'#369d64');rect(x+3,y-1,2,1,'#99d97a')
 }
 // Costa de la curva oeste.
 for(let y=0;y<222;y+=2){
  const w=110+Math.sin(y/20)*12-Math.max(0,y-151)*1.3
  rect(0,y,w+10,2,'#2a9469');rect(0,y,w+5,2,'#fdd788')
  rect(0,y,w,2,'#96f4d6');rect(0,y,w-4,2,'#38c3c8');rect(0,y,w-15,2,'#299dc3')
  if(rnd(3)===0)rect(rnd(w-15),y,4+rnd(10),1,'#adedde')
 }
 for(let i=0;i<W;i+=15)tree(i,24+rnd(18))
 for(let x=0;x<W;x+=13)if(Math.abs(x-W/2)>60)tree(x,H-rnd(15))
 for(let i=0;i<11;i++)tree(78+rnd(54),85+rnd(98))
 for(let i=0;i<23;i++)tree(W-8-rnd(40),147+rnd(101))
 for(const x of [158,289,420])stand(x,15,121)
 rect(271,19,157,32,ink);rect(273,21,153,2,'#6c5eb1')
 label('NEXO',324,43,21,cream);label('GP',379,43,21,mint)
 flag(282,48);flag(404,48)
 for(const x of [15,38,77,117,158,196,648,672,691])tree(x,390+rnd(25))
 for(const x of [212,229,245,422,438,453])tree(x,190+rnd(20))
 // Las bandas del pavimento siguen la misma polilínea que las colisiones.
 const path=new Path2D()
 path.moveTo(...line[0] as [number,number])
 for(const [x,y] of line.slice(1))path.lineTo(x,y)
 path.closePath()
 g.lineJoin='round'
 function band(extra:number,color:string,dash:number[]=[]){
  g.lineWidth=2*(radius+extra);g.strokeStyle=color;g.setLineDash(dash);g.stroke(path)
 }
 band(10,'#226853');band(8,'#34374c');band(7,cream);band(7,red,[10,10])
 band(2,'#252438');band(1,'#e4e1ce');band(0,'#45445f');band(-5,'#504f69')
 g.strokeStyle='#abaac4';g.lineWidth=1.5;g.setLineDash([8,9]);g.stroke(path);g.setLineDash([])
 // Flechas de sentido pintadas sobre el asfalto.
 let gap=0
 for(let i=1;i<line.length;i++){
  const [x,y]=line[i],[x0,y0]=line[i-1],dx=x-x0,dy=y-y0
  const length=Math.hypot(dx,dy)
  for(let dist=80-gap;dist<=length;dist+=80){
   const px=x0+dx*dist/length,py=y0+dy*dist/length
   if(targets.some(([u,v])=>Math.hypot(u-px,v-py)<37))continue
   g.save();g.translate(px,py);g.rotate(Math.atan2(dy,dx))
   for(const j of [-5,1]){
    g.beginPath();g.moveTo(j-3,-7);g.lineTo(j+2,0);g.lineTo(j-3,7)
    g.lineWidth=3;g.strokeStyle='#ffda72';g.stroke()
   }
   g.restore()
  }
  gap=(gap+length)%80
 }
 const [sx,sy]=course.start
 for(let j=0;j<3;j++)for(let i=0;i<12;i++)rect(sx-8+j*5,sy-30+i*5,5,5,(i+j)%2?ink:cream)
 for(let i=0;i<4;i++){
  const x=sx+26+i*22,y=sy+(i%2?9:-20)
  rect(x,y,12,1,cream);rect(x,y+11,12,1,cream);rect(x,y,1,11,cream)
 }
 targets.slice(0,-1).forEach(([x,y],i)=>{
  const on=i===current,done=current>i
  g.beginPath();g.arc(x,y,11,0,Math.PI*2);g.fillStyle=on?'#ffcf57':ink;g.fill()
  g.lineWidth=2;g.strokeStyle=done?mint:on?cream:'#a8a5cb';g.stroke()
  label(done?'✓':String(i+1),x,y+4,12,on?ink:done?mint:cream)
 })
 rect(sx-24,sy-46,48,13,ink);label(current===targets.length-1?'META':'SALIDA',sx,sy-36,10,current===targets.length-1?mint:cream)
 flag(sx-28,sy-31)
 // Taller, portón abierto, elevador y herramientas.
 g.save();g.translate(box.x,box.y)
 rect(-81,-53,166,72,'#2b835f');rect(-80,-60,160,75,ink);rect(-78,-54,156,67,'#72708b')
 rect(-76,-44,152,45,'#423e63');rect(-41,-44,82,46,'#14182e')
 for(let i=0;i<4;i++)rect(-39,-44+i*4,78,3,'#686783')
 for(const x of [-47,41]){
  rect(x,-43,6,45,'#24253e');rect(x+1,-39,4,31,mint);rect(x+1,-6,4,7,'#ffb74a')
 }
 for(let i=0;i<20;i++)rect(-80+8*i,-58,8,7,i%2?cream:'#fc6359')
 for(const x of [-76,49]){
  rect(x,-52,27,6,ink)
  for(const bulb of [0,1,2])rect(x+2+bulb*9,-51,5,3,['#ff5260','#ffcc57',mint][bulb])
 }
 rect(-34,-68,68,18,ink);rect(-32,-67,64,1,'#b69cfd')
 label('BOXES',0,-54,14,mint)
 for(let i=0;i<3;i++){
  rect(-72,-10-i*9,22,9,ink);rect(-70,-9-i*9,18,3,'#66658b')
  rect(51,-10-i*7,20,7,ink);rect(52,-9-i*7,18,5,'#ef535d');rect(58,-9-i*7,6,1,cream)
 }
 rect(50,-33,22,10,ink);rect(52,-31,18,6,'#45cee1')
 rect(-36,-13,72,24,'#33344e')
 for(const x of [-30,28])rect(x,-12,2,22,'#ffd961')
 for(let x=-36;x<36;x+=8)rect(x,10,4,3,'#ffd961')
 label('+',0,4,16,mint)
 g.restore()
 for(const x of [18,39,58])tree(x,213+rnd(24))
 for(const x of [644,666,691])tree(x,69+rnd(20))
 rect(sx-44,H-50,88,27,ink);rect(sx-42,H-49,84,2,mint)
 label('↑ VOLVER',sx,H-32,12,cream)
 g.restore()
}
