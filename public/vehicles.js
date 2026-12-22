let parkedCars=[]
let fleetInfo={total:0,free:0},pendingCar=null
function nearBox(){
 if(!track||!me||me.car||me.sitting!=null)return false
 const {box}=Plan.circuit(roomShape)
 return Math.hypot(box.x-me.x,box.y-me.y)<=46
}
function generateCar(design){
 if(!ready||draft||crossing||!track||me.car||me.sitting!=null)return
 if(fleetInfo.total>=Plan.carLimit)return toast('Ya hay '+Plan.carLimit+' autos. Usá uno libre o eliminá los que estén sin conductor.')
 const {box}=Plan.circuit(roomShape)
 keys={};followPlayer()
 walkTo(box.x,box.y)
 pendingCar=design
}
function finishGenerating(){
 if(!pendingCar||me.path.length)return
 const design=pendingCar
 pendingCar=null
 if(nearBox()&&!crossing)send({type:'generateCar',design})
}

function nearCar(){
 if(!me||me.car||me.sitting!=null)return
 let best,range=46
 for(const car of parkedCars){
  const d=Math.hypot(car.x-me.x,car.y-me.y)
  if(d<=range&&roomOf(me)===roomOf(car)){range=d;best=car.id}
 }
 return best
}
function useCar(){
 if(!ready||draft||crossing)return
 const id=me.car||nearCar()
 if(!id)return
 keys={};pendingSeat=-1;pendingCar=null;target=null;me.path=[]
 followPlayer()
 send({type:'car',id})
}

// Sprites de tamaño nativo. El punto (0, 0) coincide con el apoyo de las ruedas.
const carPaint={
 classic:['#ffdc36','#ffad25','#e76c23','#fff499'],
 formula:['#ff5357','#e52f4e','#a8264b','#ffb175'],
 buggy:['#49e6be','#14af9d','#117480','#cdf881'],
 delorean:['#dce8f3','#acbfd6','#697490','#faffff'],
 batimovil:['#2f3252','#20223b','#15162e','#7b86bd']
}
const steel='#565975',hub='#99a8c7',glass='#69caed',ice='#adf8ff',tireColor='#15162e'
function flightFrame(a,dt,now){
 if(!a.car||a.carDesign!=='delorean'){a.lift=0;return 0}
 // Transición reversible de 350 ms. Los cuadros se reutilizan en la caché de Phaser.
 a.lift=Math.max(0,Math.min(1,(a.lift||0)+(a.hovering?1:-1)*dt/.35))
 return a.lift===1?5+Math.floor(now/95)%12:Math.round(a.lift*5)
}
// Siluetas de una sola pieza: primero el contorno, después el relleno.
function carShape(parts,fill,line=ink){
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const [x,y,w,h] of parts)r(x+dx,y+dy,w,h,line)
 for(const [x,y,w,h] of parts)r(x,y,w,h,fill)
}
// Columnas entre los puntos del perfil superior y una base plana.
function carContour(points,base){
 const parts=[]
 for(let i=1;i<points.length;i++){
  const [a,p]=points[i-1],[b,q]=points[i]
  for(let x=a;x<b;x++){const y=Math.round(p+(q-p)*(x-a)/(b-a));parts.push([x,y,1,base-y])}
 }
 return parts
}
function carEdge(parts,color){for(const [x,y] of parts)r(x,y,1,1,color)}
const batFin=[[-22,-25,2],[-22,-24,3],[-21,-23,4],[-21,-22,5],[-20,-21,5],[-20,-20,6],[-20,-19,7],[-21,-18,9],[-22,-17,11],[-21,-16,11],[-20,-15,12],[-20,-14,13],[-21,-13,15],[-22,-12,16],[-21,-11,15]].map(([x,y,w])=>[x,y,w,1])
function batBadge(x,y){
 const gold='#ffd93b'
 r(x-5,y-4,11,8,tireColor);r(x-6,y-3,13,6,tireColor);r(x-4,y-3,9,6,gold);r(x-5,y-2,11,4,gold)
 for(const [dx,dy,w] of [[-1,-2,1],[1,-2,1],[-4,-1,9],[-4,0,9],[-3,1,1],[0,1,1],[3,1,1]])r(x+dx,y+dy,w,1,tireColor)
}
function batProfile(look,step){
 const [paint,mid,low,shine]=carPaint.batimovil
 // Tobera trasera. La llama aparece al andar.
 box(-23,-10,5,7,steel);r(-23,-8,2,3,'#ff7a2f')
 if(step){r(-24,-8,2,3,'#ffb545');r(-24,-7,3,1,cream)}
 // Aleta de murciélago, cabina y capó largo.
 carShape(batFin,paint,tireColor)
 for(const [x,y,w] of batFin)r(x+w-1,y,1,1,shine)
 r(-18,-19,1,8,low);r(-15,-16,1,5,low)
 if(look==null){
  const dome=carContour([[-9,-12],[-6,-17],[-3,-18],[1,-18],[7,-11],[8,-10]],-8)
  carShape(dome,'#3d6f9c',tireColor);carEdge(dome,ice)
  r(-3,-18,2,9,mid);r(-7,-14,2,1,glass);r(1,-15,3,1,glass)
 }else{
  box(-11,-15,17,11,tireColor);sprite(look,-3,-2,0,'right')
  r(1,-8,5,3,tireColor);r(2,-8,4,2,'#ffbe8e')
  for(let i=0;i<6;i++)r(5+(i>>1),-15+i,2,1,i<2?ice:glass)
 }
 const body=carContour([[-20,-10],[-12,-9],[5,-9],[13,-8],[18,-7],[21,-5]],0)
 carShape(body,mid,tireColor);carEdge(body,shine)
 r(-19,-7,35,2,paint)
 // Turbina frontal, faro y filete rojo.
 box(17,-7,5,6,steel);r(21,-5,1,2,hub);r(12,-6,4,2,'#ffe98a')
 r(-20,-2,41,1,'#e5354b');r(-21,-6,2,3,'#ff4d4d')
 batBadge(0,-4)
 for(const x of [-13,12]){
  // Pasarruedas alto, unido a la carrocería.
  oval(x,-2,6,6,tireColor);wheel(x,step,false);r(x,-1,1,1,'#ffd93b')
 }
}
function batEnd(look,dir,step){
 const [paint,mid,low,shine]=carPaint.batimovil,back=dir==='up'
 for(const x of [-15,10]){box(x,-6,6,10,tireColor);r(x+1,step%3,4,1,steel)}
 // Dos aletas con el borde dentado hacia afuera.
 for(const s of [-1,1]){
  const fin=[[13,-26,1],[13,-25,1],[12,-24,2],[12,-23,2],[11,-22,3],[11,-21,2],[10,-20,3],[10,-19,3],[9,-18,5],[9,-17,6],[9,-16,5],[9,-15,4],[9,-14,4],[9,-13,5]]
  carShape(fin.map(([x,y,w])=>[s>0?x:-x-w+1,y,w,1]),paint,tireColor)
  r(s*12,-23,1,3,shine);r(s*11,-19,1,4,shine)
 }
 const dome=carContour([[-8,-15],[-5,-20],[5,-20],[8,-15],[9,-14]],-7)
 if(look==null){
  carShape(dome,back?mid:'#3d6f9c',tireColor);carEdge(dome,back?shine:ice)
  r(0,-20,1,12,back?low:mid)
  if(!back){r(-5,-16,3,1,glass);r(3,-16,3,1,glass)}
 }else{
  box(-9,-17,19,12,tireColor);sprite(look,0,-5,0,dir)
  if(!back){box(-8,-10,17,3,glass);r(-7,-9,15,1,ice)}
 }
 const body=carContour([[-13,-7],[-9,-10],[0,-11],[1,-11],[10,-10],[14,-7]],1)
 carShape(body,mid,tireColor);carEdge(body,shine);r(-12,-6,25,2,paint)
 r(-13,-1,27,1,'#e5354b')
 if(back){
  oval(0,-4,5,5,tireColor);oval(0,-4,4,4,steel);oval(0,-4,3,3,'#ff7a2f');oval(0,-4,step%2?2:1,step%2?2:1,'#ffec8c')
  for(const x of [-12,9])box(x,-5,4,3,'#ff4d4d',tireColor)
 }else{
  oval(0,-3,4,4,tireColor);oval(0,-3,3,3,steel);r(-3,-3,7,1,hub);r(0,-6,1,7,hub);oval(0,-3,1,1,tireColor)
  for(const s of [-1,1]){r(s<0?-11:7,-5,5,2,'#ffe98a');r(s<0?-11:10,-6,2,1,'#ffe98a')}
 }
}
function wheel(x,step,big){
 const y=big?-2:-1,size=big?5:4
 oval(x,y,size,size,tireColor)
 r(x-size+2,y-size,2*size-3,1,steel)
 oval(x,y,size-2,size-2,steel)
 oval(x,y,2,2,hub)
 const angle=step*Math.PI/4
 r(x+2*Math.cos(angle),y+2*Math.sin(angle),1,1,ink)
 r(x-2*Math.cos(angle),y-2*Math.sin(angle),1,1,ink)
 r(x-1,y-1,3,3,tireColor);r(x,y,1,1,cream)
}
function jet(x,y,flight){
 if(flight<3){
  // La rueda gira hasta dejar el aro horizontal antes de encenderse.
  oval(x,y,4+flight,4-flight,tireColor)
  oval(x,y,2+flight,3-flight,steel)
  r(x-2,y,5,1,flight===1?hub:ice)
  return
 }
 const reach=flight<5?flight:4+flight%3
 const w=5
 box(x-w,y-2,2*w+1,5,tireColor)
 r(x-w+1,y-1,2*w-1,1,steel)
 r(x-w+2,y,2*w-3,2,'#51b7dc')
 r(x-2,y,5,1,ice)
 g.globalAlpha=.35;r(x-3,y+2,7,reach-1,glass)
 g.globalAlpha=.9;r(x-2,y+2,5,reach-2,glass)
 r(x-1,y+2,3,reach,ice);g.globalAlpha=1
}
function carArt(look,dir,step,design='classic',flight=0,outfit){
 const [paint,mid,low,shine]=carPaint[design]
 const delorean=design==='delorean',formula=design==='formula',buggy=design==='buggy'
 const back=dir==='up',side=dir==='left'||dir==='right'
 const rise=flight?Math.min(5,flight)+(flight>=5?Math.round(Math.sin((flight-5)*Math.PI/6)):0):0
 const bounce=step&&(!formula&&step%4===1||buggy&&step%4===2)?1:0
 const stripe=formula?cream:buggy?'#13626c':ink
 function profile(){
  // Capó y chasis. El piloto ocupa el mismo hueco que la butaca.
  box(-17,-15,34,16,mid);box(-18,-12,36,12,low)
  r(-16,-15,30,2,ink);r(-15,-16,27,2,ink)
  r(-16,-13,31,9,paint);r(-14,-15,26,3,shine)
  r(13,-13,3,2,mid);r(15,-11,2,6,paint)
  if(delorean){
   // Reactores traseros, conductos, capó de acero y guía luminosa.
   box(-20,-15,6,11,steel)
   for(const y of [-14,-9]){r(-20,y,1,3,'#ff9e39');r(-18,y,4,1,hub);r(-18,y+2,4,2,tireColor)}
   box(-15,-20,5,9,hub);r(-14,-19,2,7,cream);r(-14,-16,3,1,ink)
   r(-14,-21,3,1,glass)
   box(-15,-12,8,9,steel)
   for(let y=-11;y< -4;y+=2)r(-14,y,7,1,mid)
   r(9,-13,5,8,mid);r(11,-14,1,10,steel);r(10,-10,6,1,steel)
   r(9,-14,4,1,shine);r(14,-12,1,6,shade)
  }else if(formula){
   box(-19,-17,5,14,low);r(-18,-16,3,11,paint)
   r(-16,-16,1,11,cream);r(-14,-12,7,5,stripe)
   r(8,-12,8,5,stripe);r(13,-11,4,3,paint)
   box(15,-12,4,11,low);r(16,-11,1,9,cream)
  }else if(buggy){
   box(-17,-17,7,13,tireColor)
   for(let i=-16;i< -4;i+=3)r(-16,i,5,1,steel)
   box(-11,-19,4,13,steel);r(-10,-18,2,7,hub)
   box(-12,-20,15,4,tireColor)
   for(let i=-11;i<3;i+=4)r(i,-19,2,2,cream)
   r(9,-11,6,3,stripe);r(12,-13,2,7,stripe)
  }else{
   for(const y of [-12,-8]){
    r(-16,y,9,3,stripe);r(8,y,8,3,stripe)
    r(-16,y,9,1,steel);r(8,y,7,1,steel)
   }
  }
  box(-9,-16,18,13,tireColor)
  box(-8,-14,9,10,steel);r(-6,-12,6,7,ink);r(-7,-13,7,1,hub)
  r(4,-11,2,6,steel)
  if(look!=null){
   sprite(look,-3,-2,0,'right',1,outfit)
   if(look===11&&!outfit?.glasses){
    r(-3,-17,7,3,tireColor);r(-2,-17,3,1,glass)
    r(-11,-19,4,5,'#89ce45');r(-10,-18,2,2,'#dcff94')
   }
   r(1,-8,5,3,tireColor);r(2,-8,4,2,'#ffbe8e')
  }
  for(let i=0;i<12;i++){
   const x=6+Math.floor(i/4)
   r(x,-17+i,4,1,ink);r(x+1,-17+i,2,1,i%6<3?ice:glass)
  }
  r(7,-16,2,1,cream)
  // Panel lateral y distintivos.
  r(-16,-5,33,6,tireColor);r(-15,-5,31,4,mid);r(-15,-2,31,1,low)
  r(-15,-5,31,1,shine);box(-7,-6,15,7,mid);r(-6,-5,13,1,shine)
  r(-6,-2,13,2,low);r(-5,-4,4,1,steel)
  if(delorean){
   for(const x of [-14,-11,-8,8,11,14])r(x,-4,2,1,ice)
   r(-5,-4,3,1,ink);r(-7,1,15,1,steel)
  }else if(formula){
   r(-2,-5,6,5,cream);r(0,-5,2,5,ink);r(-1,-4,1,1,ink)
  }else if(buggy){
   for(const x of [-6,-2,2])r(x,-5,2,4,ink)
  }else{
   r(0,-5,2,5,cream);r(-1,-4,4,3,cream);r(-2,-3,6,1,cream);r(1,-2,1,1,glass)
  }
  r(-16,-5,2,3,'#ff5c49');r(15,-5,2,3,'#fff9c1')
  for(const x of [-11,11]){
   if(flight)jet(x,0,flight)
   else wheel(x,step,buggy)
  }
 }
 function end(){
  for(const x of [-12,7]){
   if(!flight)box(x,-18,6,8,tireColor)
   if(!flight){box(x,-5,6,9,tireColor);r(x+1,step%3,4,1,steel)}
  }
  box(-10,-22,21,23,low);box(-11,-19,23,18,mid)
  r(-9,-20,19,17,paint);r(-8,-21,17,1,shine)
  if(!delorean)for(const x of [-5,2])r(x,-21,4,19,stripe)
  box(-9,-18,19,12,tireColor);box(-6,-17,13,10,steel)
  if(look!=null)sprite(look,0,-5,0,dir,1,outfit)
  box(-9,-10,19,5,back?steel:glass);r(-8,-9,17,1,back?hub:ice)
  if(!back){r(-6,-9,2,1,cream);r(-7,-8,2,1,cream)}
  r(-10,-5,21,5,mid);r(-10,-5,21,1,shine)
  if(delorean){
   r(-9,-4,19,1,ice);r(0,-5,1,4,steel)
   if(back)for(const x of [-8,3]){box(x,-9,6,5,ink);r(x+1,-7,4,1,'#ff913f')}
  }
  if(formula)box(-13,back?-9:-2,27,4,paint)
  if(buggy){
   for(const x of [-9,-4,1,6])box(x,-7,4,4,cream)
   if(back)oval(0,-6,5,5,tireColor)
  }
  for(const x of [-10,6])box(x,-5,5,4,back?'#ff5147':cream)
  box(-5,-3,11,4,ink);r(-3,-2,7,1,hub)
  if(flight)for(const x of [-9,9])jet(x,1,flight)
 }
 return bitmap(48,48,()=>{
  g.translate(24,40)
  if(dir==='left')g.scale(-1,1)
  oval(0,3,side?17:12,2,flight?'#25233888':'#252338b0')
  g.translate(0,-rise-bounce)
  if(design==='batimovil')side?batProfile(look,step):batEnd(look,dir,step)
  else if(side)profile()
  else end()
 })
}
function trailArt(dir,step,design){
 return bitmap(48,48,()=>{
  g.translate(24,32)
  g.rotate(['right','down','left','up'].indexOf(dir)*Math.PI/2)
  if(design==='formula'||design==='batimovil'){
   for(const y of [-4,3]){
    const length=6+step%4
    r(8-length,y,length,2,'#ff7245');r(11-length,y,length-3,1,'#ffec8c')
    r(-length,y,2,1,'#ffc361')
   }
   return
  }
  for(let i=0;i<5;i++){
   const age=(step+3*i)%8,x=10-3*age,y=(i%2?1:-1)*(3+age+i)
   g.globalAlpha=(9-age)*.09
   const size=(design==='buggy'?3:1)+(age>>2)
   oval(x,y,size,size,design==='delorean'?'#b4b5d1':'#ffdfac')
   r(x-1,y-1,2,1,cream)
  }
 })
}
function addTrail(actors,a,step){
 const dx=a.dir==='right'?1:a.dir==='left'?-1:0,dy=a.dir==='down'?1:a.dir==='up'?-1:0
 const design=a.carDesign
 actors.push({id:'dust:'+a.id,x:Math.round(a.x)-dx*26,y:Math.round(a.y)-dy*23-2,
  frame:'trail-'+design+a.dir+step,art:()=>trailArt(a.dir,step,design)})
}
const previews=new Map()
function carPreview(design){
 if(!previews.has(design)){
  const art=carArt(null,'right',0,design)
  previews.set(design,bitmap(44,28,()=>g.drawImage(art,-2,-18)).toDataURL())
 }
 return previews.get(design)
}

// En el circuito la cámara mira desde arriba. Phaser rota la carrocería
// alrededor de los ejes y el retrato queda derecho, sin texturas por ángulo.
function rcBody(design,brake,flight){
 const [paint,mid,low,shine]=carPaint[design]
 const formula=design==='formula',buggy=design==='buggy',bat=design==='batimovil',time=design==='delorean'
 return bitmap(48,48,()=>{
  g.translate(24,24)
  box(-14,-7,30,14,low)
  for(const s of [-1,1]){
   g.save();g.scale(1,s)
   for(const x of [-13,7]){
    if(flight){
     oval(x+4,10,5,3,'#52e1ff77');r(x,9,8,2,'#3ecbff');r(x+1,9,6,1,'#fffaff')
    }else{
     box(x,6,8,buggy?7:6,tireColor)
     for(let j=1;j<8;j+=3)r(x+j,8,1,3,steel)
    }
   }
   if(formula){
    box(-9,2,13,8,mid);r(-6,7,8,2,cream);box(14,0,5,11,paint);r(16,3,1,6,cream)
   }else{
    box(-16,1,32,8,mid);r(-14,6,28,2,paint)
    box(3,8,4,3,mid)
   }
   if(bat){box(-18,4,15,6,ink);r(-18,9,9,2,steel);r(-15,5,10,1,'#67daff')}
   if(time){for(let i=-15;i<-8;i+=2)r(i,4,1,5,steel);r(-9,8,15,1,ice)}
   g.restore()
  }
  box(-16,-6,35,12,paint);r(-13,-5,28,1,shine)
  box(-10,-8,17,16,tireColor);box(-7,-6,11,12,steel)
  box(4,-7,5,14,glass);r(5,-5,1,8,ice);r(6,-5,1,3,cream)
  if(formula||bat)box(-19,-10,5,20,bat?ink:mid)
  if(formula)r(-18,-8,2,16,cream)
  for(const s of [-1,1]){
   r(9,s===1?1:-3,9,2,formula?cream:bat?'#57deff':time?hub:ink)
   r(15,s===1?4:-6,3,2,cream)
   r(-17,s===1?4:-7,2,3,brake?'#ffe990':'#ff5f51')
   if(brake){r(-20,s*5-2,3,5,'#ff493bbb');r(-22,s*5-3,3,7,'#ff493b55')}
   if(buggy)box(12,s*5-2,4,4,cream)
  }
  if(time){box(-16,-4,6,8,steel);r(-15,-3,1,6,ice);r(-10,-6,1,12,glass)}
  if(bat)box(-18,-3,4,6,'#ffae56')
 })
}
function addRC(actors,a,flight){
 const id=a.id,design=a.carDesign
 const angle=a.heading??raceMode.bearing(a.dir),x=Math.round(a.x),y=Math.round(a.y)
 const lift=flight?Math.min(5,flight)+(flight>=5?Math.round(Math.sin((flight-5)*Math.PI/6)):0):0
 const body={x,y:y-lift,depth:y,angle}
 actors.push({id:'shadow:'+id,x,y:y+3,depth:y-1,angle,frame:'rc-shadow',art:()=>bitmap(48,48,()=>oval(24,24,19,11,'#14152c88'))})
 actors.push({...body,id,frame:['rc',design,+!!a.braking,+!!flight].join('-'),art:()=>rcBody(design,a.braking,flight)})
 actors.push({id:'driver:'+id,x:Math.round(x-2*Math.cos(angle)),y:Math.round(y-lift-2*Math.sin(angle)),depth:y+.5,angle:0,
  frame:['driver',a.look,a.shirt,a.glasses,a.scarf].join('-'),art:()=>bitmap(48,48,()=>{
   g.beginPath();g.rect(15,14,18,18);g.clip();sprite(a.look,24,38,0,'down',1,a)
  })})
 if(a.walk&&!flight&&(a.slip||design==='formula'||design==='batimovil')){
  const step=1+Math.floor(performance.now()/55)%8
  const effect=a.slip?'buggy':design
  actors.push({id:'exhaust:'+id,x:x-25*Math.cos(angle),y:y-25*Math.sin(angle),angle,depth:y-1,
   frame:'rc-effect-'+effect+step,art:()=>{const trail=trailArt('right',step,effect);return bitmap(48,48,()=>g.drawImage(trail,0,-8))}})
 }
}
