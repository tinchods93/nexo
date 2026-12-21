let parkedCars=[]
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
 keys={};pendingSeat=-1;target=null;me.path=[]
 followPlayer()
 send({type:'car',id})
}

function carArt(look,dir,step){
const dk='#303049',steel='#565975',chrome='#a7bcd4',gold='#ffb121',tangerine='#eb7422',sun='#ffdb37',light='#fff486',rubber='#292940',blue='#59b3d5'
function tire(x,f){
 oval(x,26,5,5,ink);r(x-3,23,7,8,ink)
 oval(x,26,4,4,rubber);r(x-2,22,5,1,steel)
 oval(x,26,3,3,ink);oval(x,26,2,2,chrome)
 for(let i=0;i<3;i++){let a=f+i*2*Math.PI/3;r(x+Math.cos(a)*2,y0(a),1,1,steel)}
 function y0(a){return 26+Math.sin(a)*2}
 r(x-1,25,3,3,steel);r(x,26,1,1,light)
}
function side(x,y,driver,frame,run){
 g.save();g.translate(x,y)
 oval(25,29,26,3,'#2c2a46');r(8,28,37,3,'#25243d')
 tire(10,frame*.43);tire(41,frame*.43)
 let bounce=run&&frame%8<3?-1:0
 g.translate(0,bounce)
 // carrocería y borde superior
 box(3,4,43,21,ink);r(5,3,37,2,ink);r(2,7,46,17,ink);r(1,9,49,16,ink)
 r(2,10,47,13,sun);r(3,7,44,12,sun);r(4,6,41,1,light);r(5,4,37,2,light)
 r(7,3,6,1,ink);r(36,3,10,1,ink)
 r(0,12,2,10,ink);r(0,14,1,6,steel)
 // doble franja
 for(const yy of [8,14]){
  r(3,yy,11,4,dk);r(2,yy+1,2,3,dk);r(3,yy,10,1,steel)
  r(35,yy,12,4,dk);r(46,yy+1,2,3,dk);r(36,yy,10,1,steel)
 }
 // interior y butaca
 box(12,4,24,18,'#383750');r(14,6,19,14,ink)
 box(15,6,11,13,steel);r(17,8,7,9,dk);r(18,7,5,1,chrome)
 r(16,10,1,6,'#80869a');r(23,10,1,6,'#80869a')
 box(13,8,5,10,rubber);r(14,9,2,7,steel)
 r(32,8,2,10,steel);r(30,11,3,2,chrome)
 // volante
 for(let j=0;j<8;j++){const sx=30-Math.floor(j/3);r(sx,11+j,3,1,ink);r(sx+1,11+j,1,1,steel)}
 if(driver){
  sprite(look,22,21,0,'right')
  if(look===11){
  r(23,6,6,2,ink);r(24,6,2,1,'#83d9ee')
  r(16,4,3,4,'#8ed445');r(16,5,2,2,'#dbff95')
  box(20,12,8,6,'#639734');r(21,13,5,1,'#b1f578')
  }
  r(24,15,6,3,ink);r(25,15,4,2,'#ed9562');r(27,14,3,2,'#ffcf91')
 }
 // parabrisas
 for(let j=0;j<17;j++){
  const xx=32+Math.floor(j/4)
  r(xx,2+j,5,1,ink);r(xx+1,2+j,3,1,j<2?chrome:blue)
  if(j%7<3)r(xx+1,2+j,2,1,'#c5f4f1')
 }
 r(33,3,2,1,cream);box(34,16,5,4,dk);r(35,17,3,1,chrome)
 // perfil
 r(2,19,47,6,gold);r(3,18,10,2,light);r(38,18,10,2,light)
 r(13,18,22,1,ink);r(14,19,21,1,tangerine)
 r(4,23,44,5,ink);r(4,22,44,4,tangerine);r(16,20,19,4,gold)
 r(17,20,1,5,tangerine);r(34,20,1,5,tangerine)
 r(19,20,4,1,dk);r(17,26,18,1,steel)
 for(const xx of [10,41]){
  r(xx-5,20,11,2,tangerine);r(xx-4,20,9,1,light)
  r(xx-4,21,9,2,ink);r(xx-5,22,11,2,ink);r(xx-6,24,13,4,ink)
  oval(xx,26-bounce,5,5,ink)
 }
 box(1,19,4,5,'#ff5147');r(2,20,2,1,'#ffb079')
 box(46,18,5,6,cream);r(47,22,3,1,light)
 box(47,24,5,3,chrome);box(0,24,5,3,steel)
 // rombo de Nexo
 r(25,20,2,5,cream);r(23,22,6,1,cream);r(24,21,4,3,cream)
 r(24,22,1,1,'#ff6647');r(26,23,1,1,blue);r(27,21,1,1,'#56ca83')
 g.translate(0,-bounce)
 tire(10,frame*.43);tire(41,frame*.43)
 g.restore()
}
 function nose(){
  const back=dir==='up'
  oval(0,3,18,4,'#2c2a46')
  for(const x of [-17,11]){
   box(x,-28,7,11,rubber);box(x,-5,7,11,rubber)
   r(x+1,step%3,5,1,steel)
  }
  g.translate(0,step&&step%8<3?-1:0)
  box(-15,-33,31,35,gold)
  box(-16,-30,33,28,sun)
  r(-13,-32,27,2,light)
  for(const x of [-7,3])r(x,-32,5,31,dk)
  box(-12,-27,25,17,dk);box(-8,-25,17,13,steel)
  if(look!=null)sprite(look,0,-11,0,dir)
  box(-13,-16,27,7,back?steel:blue)
  r(-11,-15,23,1,back?dk:cream)
  if(!back)for(let i=0;i<4;i++)r(-7-i,-15+i,4,1,'#a6eeff')
  r(-14,-4,29,5,tangerine)
  for(const x of [-14,8])box(x,-7,7,5,back?'#ff5147':cream)
  box(-7,-4,15,5,ink);r(-4,-3,9,2,chrome)
  r(-13,1,27,2,steel)
 }
 return bitmap(64,48,()=>{
  g.translate(32,40)
  if(dir==='left')g.scale(-1,1)
  if(dir==='left'||dir==='right')side(-26,-26,look!=null,step,step>0)
  else nose()
 })
}
function dustArt(dir,step){
 return bitmap(48,48,()=>{
  g.translate(24,32)
  g.rotate(['right','down','left','up'].indexOf(dir)*Math.PI/2)
  for(let i=0;i<5;i++){
   const age=(step+3*i)%8,x=15-4*age,y=(i%2?1:-1)*(5+age+i)
   g.globalAlpha=(9-age)*.09
   oval(x,y,2+(age>>1),2+(age>>2),'#ffdfac')
   r(x-2,y-2,3,1,cream)
  }
 })
}
function addDust(actors,a,step){
 const dx=a.dir==='right'?1:a.dir==='left'?-1:0,dy=a.dir==='down'?1:a.dir==='up'?-1:0
 actors.push({id:'dust:'+a.id,x:Math.round(a.x)-dx*39,y:Math.round(a.y)-dy*35-4,
  frame:'dust-'+a.dir+step,art:()=>dustArt(a.dir,step)})
}
