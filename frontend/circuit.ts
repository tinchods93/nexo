import type {Plan} from './bridge'
import {chassis} from './rc'
export {bearing} from './rc'
export const {drive,reset,ahead}=chassis()
type Circuit=ReturnType<Plan['circuit']>
export function paint(g:CanvasRenderingContext2D,course:Circuit){
 const {W,H,line,radius,targets,box}=course
 const ink='#22213d',cream='#fff3cb',red='#ff5958',mint='#75ffda'
 const rect=(x:number,y:number,w:number,h:number,c:string)=>{
  g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
 }
 const oval=(x:number,y:number,w:number,h:number,c:string)=>{
  for(let j=-h;j<=h;j++){
   const r=Math.round(w*Math.sqrt(1-j*j/(h*h)))
   rect(x-r,y+j,r*2+1,1,c)
  }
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
 for(let i=0;i<5000;i++){
  const x=rnd(W),y=rnd(H)
  rect(x,y,3,1,'#369d64');rect(x+3,y-1,2,1,'#99d97a')
 }
 // Curva del lago, sobre el lado oeste.
 for(let y=0;y<674;y+=2){
  const w=310+Math.sin(y/36)*18+Math.cos(y/87)*29-Math.max(0,y-442)*1.36
  if(w<1)break
  rect(0,y,w+28,2,'#359767');rect(0,y,w+21,2,'#efb973')
  rect(0,y,w+16,2,'#ffe298');rect(0,y,w+5,2,'#99f9e4')
  rect(0,y,w,2,'#3ac8cb');rect(0,y,w-17,2,'#299dc3')
  rect(0,y,w-58,2,'#2e8ec1')
  if(rnd(3)===0)rect(rnd(w-15),y,6+rnd(20),1,'#adedde')
 }
 for(const [x,y] of [[115,294],[194,178],[72,477]]){
  rect(x-20,y,42,5,ink);rect(x-15,y+5,30,4,cream);rect(x-1,y-42,2,44,ink)
  for(let i=0;i<16;i++){
   rect(x-3-i,y-38+i*2,i+2,2,'#fff5d8')
   rect(x+2,y-29+i*1.6,2+i,2,i>10?cream:red)
  }
  rect(x-26,y+12,50,2,'#73e6ed')
 }
 function grove(x:number,y:number,w:number,h:number,count:number){
  const pts=Array.from({length:count},()=>[x+rnd(w),y+rnd(h)])
  for(const [u,v] of pts.sort((a,b)=>a[1]-b[1])){
   g.save();g.translate(u,v)
   const size=1+rnd(3)*.5;g.scale(size,size);tree(0,0);g.restore()
  }
 }
 grove(355,27,257,43,30);grove(1658,27,360,42,39)
 grove(392,75,134,335,63);grove(325,412,119,122,18)
 grove(8,651,119,148,21)
 grove(1890,63,152,161,36);grove(1927,532,118,366,56)
 grove(12,1096,211,110,28);grove(1784,1082,258,121,31)
 grove(1670,617,140,35,13)
 for(let x=0;x<W;x+=15)if(Math.abs(x-W/2)>95)tree(x,H-rnd(18))
 function barrier(x:number,y:number,len:number){
  rect(x,y,len,15,ink);rect(x,y+14,len,4,'#317251')
  for(let i=0;i<len-15;i+=16){
   const c=i%64<32?red:cream
   rect(x+i+1,y+1,15,10,c);rect(x+i+1,y+1,15,2,'#ffffff88')
  }
 }
 function tribune(x:number,y:number,units:number){
  g.save();g.translate(x,y);g.scale(2,2)
  for(let i=0;i<units;i++)stand(127*i,0,121)
  g.restore()
  barrier(x-4,y+87,254*units)
 }
 tribune(634,21,4)
 tribune(351,H-138,2);tribune(1192,H-138,2)
 g.save();g.translate(W/2,33);g.scale(2,2)
 rect(-78,0,156,32,ink);rect(-76,2,152,2,'#6c5eb1')
 label('NEXO',-25,24,21,cream);label('GP',30,24,21,mint)
 flag(-67,29);flag(55,29);g.restore()
 // Interior del circuito. Calle de boxes y neumáticos junto a los pianos.
 function tires(x:number,y:number,count:number){
  for(let i=0;i<count;i++){
   const cx=x+i*17
   oval(cx,y+5,9,7,'#203750');oval(cx,y,9,7,i%6<3?red:cream)
   oval(cx,y,5,4,'#643042');oval(cx,y+1,4,3,ink)
  }
 }
 grove(710,392,533,80,71)
 grove(532,694,182,111,36);grove(1205,695,50,49,9)
 grove(1373,830,224,66,24)
 tires(695,336,33);tires(490,870,20);tires(1190,870,21)
 for(const x of [753,1120]){
  rect(x,518,74,180,'#358666');rect(x+3,515,68,180,'#48485d')
  for(let j=0;j<4;j++){
   const y=519+j*44
   rect(x+7,y,60,40,ink);rect(x+9,y+2,56,34,j%2?cream:'#73e7d1')
   rect(x+9,y+2,56,4,'#ffffff99');rect(x+9,y+29,56,6,'#13153444')
   rect(x+33,y+1,8,35,red)
  }
 }
 rect(box.x-83,box.y,166,333,'#7b7a85')
 for(const x of [box.x-80,box.x+78]){
  rect(x,box.y,2,331,cream)
  for(let i=0;i<12;i++)rect(x,box.y+i*28,2,14,red)
 }
 for(let y=box.y+200;y<900;y+=25)rect(box.x,y,2,14,cream)
 // Las bandas del pavimento siguen la misma polilínea que las colisiones.
 const path=new Path2D()
 path.moveTo(...line[0] as [number,number])
 for(const [x,y] of line.slice(1))path.lineTo(x,y)
 path.closePath()
 g.lineJoin='round'
 function band(extra:number,color:string,dash:number[]=[]){
  g.lineWidth=2*(radius+extra);g.strokeStyle=color;g.setLineDash(dash);g.stroke(path)
 }
 band(15,'#226853');band(12,'#34374c');band(11,cream);band(11,red,[18,18])
 band(2,'#252438');band(1,'#e4e1ce');band(0,'#45445f');band(-5,'#504f69')
 g.strokeStyle='#abaac4';g.lineWidth=2;g.setLineDash([15,16]);g.stroke(path);g.setLineDash([])
 // Flechas de sentido pintadas sobre el asfalto.
 let gap=0
 for(let i=1;i<line.length;i++){
  const [x,y]=line[i],[x0,y0]=line[i-1],dx=x-x0,dy=y-y0
  const length=Math.hypot(dx,dy)
  for(let dist=144-gap;dist<=length;dist+=144){
   const px=x0+dx*dist/length,py=y0+dy*dist/length
   if(targets.some(([u,v])=>Math.hypot(u-px,v-py)<55))continue
   g.save();g.translate(px,py);g.rotate(Math.atan2(dy,dx));g.scale(1.6,1.6)
   for(const j of [-5,1]){
    g.beginPath();g.moveTo(j-3,-7);g.lineTo(j+2,0);g.lineTo(j-3,7)
    g.lineWidth=3;g.strokeStyle='#ffda72';g.stroke()
   }
   g.restore()
  }
  gap=(gap+length)%144
 }
 const [sx,sy]=course.start
 for(let j=0;j<3;j++)for(let i=0;i<18;i++)rect(sx-12+j*8,sy-72+i*8,8,8,(i+j)%2?ink:cream)
 for(let i=0;i<8;i++){
  const x=sx+58+i*48,y=sy+(i%2?20:-46)
  rect(x,y,29,2,cream);rect(x,y+25,29,2,cream);rect(x,y,2,25,cream)
 }
 flag(sx-57,sy-89)
 // Taller, portón abierto, elevador y herramientas.
 g.save();g.translate(box.x,box.y);g.scale(1.55,1.55)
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
 const exit=W/2-16
 rect(exit-63,H-60,126,38,ink);rect(exit-60,H-58,120,3,mint)
 label('↑ VOLVER',exit,H-34,17,cream)
 g.restore()
}

// Los indicadores cambian durante la vuelta, sin volver a subir al GPU el mapa de 2048 × 1220.
export function markers(course:Circuit,current:number){
 const {targets,start}=course
 return targets.map(([x,y],i)=>{
  const goal=i===targets.length-1,on=i===current,done=current>i
  const text=goal?(on?'META':'SALIDA'):done?'✓':String(i+1)
  return {id:'gate-'+i,x:Math.round(x),y:Math.round(goal?start[1]-103:y),angle:0,depth:0,
   frame:'gate-'+text+'-'+on,art:()=>{
    const canvas=document.createElement('canvas')
    canvas.width=goal?104:44;canvas.height=goal?28:44
    const g=canvas.getContext('2d')!
    const ink='#22213d',mint='#75ffda',cream='#fff3cb'
    g.translate(canvas.width/2,canvas.height/2)
    g.fillStyle=on&&!goal?'#ffcf57':ink
    if(goal)g.fillRect(-52,-14,104,28)
    else{
     g.beginPath();g.arc(0,0,19,0,Math.PI*2);g.fill()
     g.lineWidth=2;g.strokeStyle=done?mint:on?cream:'#a8a5cb';g.stroke()
    }
    g.font='900 20px monospace';g.textAlign='center'
    g.fillStyle=done||goal&&on?mint:on?ink:cream;g.fillText(text,0,7)
    return canvas
   }}
 })
}
