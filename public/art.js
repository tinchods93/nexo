// Sprites y mobiliario de Nexo. Coordenadas en píxeles del mundo.
const W=576,H=324,scene=document.createElement('canvas')
// ensureBase() prepara la planta fija al entrar en ella.
scene.width=scene.height=0
let g=scene.getContext('2d'), seed=811
const ink='#242243',shade='#21174738',cream='#fff5d5',objects=[],walls=[]
const rand=n=>{ seed=seed*16807%2147483647;return seed%n }
function r(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function box(x,y,w,h,c,o=ink,b=1){r(x+b,y,w-b*2,h,o);r(x,y+b,w,h-b*2,o);r(x+b,y+b,w-b*2,h-b*2,c)}
function oval(x,y,a,b,c){for(let t=-b;t<=b;t++){let w=Math.round(a*Math.sqrt(1-t*t/(b*b))); r(x-w,y+t,2*w+1,1,c)}}
function shine(x,y,w,c){r(x,y,w,1,c);r(x+1,y+1,2,1,c)}
function block(x,y,w,h){walls.push([x,y,x+w,y+h])}
function prop(x,y,w,h,draw,depth=y+h){block(x,y,w,h);objects.push({y:depth,draw})}
function floor(x,y,w,h,p,tiles=false){
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
 r(x,y,w,h,p[0])
 for(let j=0;j<h;j+=tiles?16:10)for(let i=tiles?0:-rand(48);i<w;i+=tiles?16:48){
  let u=x+i,v=y+j
  r(u,v,tiles?15:47,tiles?15:9,p[1+rand(3)])
  r(u,v,tiles?15:47,1,'#ffffff3b')
  if(!tiles){for(let k=0;k<3;k++)r(u+rand(35),v+2+rand(6),3+rand(9),1,rand(2)?'#923a3c18':'#ffffce38');r(u,v+1,1,8,'#ffffff33')}
  else r(u,v,1,15,'#ffffff3b')
 }
 g.restore()
}
function panel(x,y,w,h){
 r(x+1,y+4,w,h,shade);r(x,y,w,h,ink)
 r(x+2,y+2,w-4,h-4,'#484472');r(x+3,y+2,w-6,2,'#938ac1')
 r(x+4,y+5,w-8,h-8,'#605986')
}
function wall(x,y,w,p){
 r(x,y,w,39,p[0]);r(x,y,w,3,shade)
 for(let i=0;i<w;i+=12){r(i+x,y+4,1,30,'#40255018');r(i+x+1,y+4,1,30,'#ffffff27')}
 r(x,y+28,w,10,p[1]);r(x,y+28,w,2,p[2]);r(x,y+37,w,3,ink)
 r(x,y+40,w,5,'#39245935');block(x,y,w,40)
}
function windowArt(x,y,w){
 box(x-2,y-1,w+4,28,'#876288');box(x,y,w,25,'#65c7ff',cream,2)
 r(x+2,y+9,w-4,13,'#98e4ff')
 for(let i=0;i<4;i++){let u=x+rand(w-16)+3,v=y+6+rand(8);r(u,v,11,2,'#e5fbff');r(u+3,v-2,5,2,'#e5fbff')}
 for(let i=2;i<w-6;i+=5){let h=3+rand(7);r(x+i,y+23-h,5,h,rand(2)?'#759cd2':'#81b9e9');r(x+i+1,y+24-h,2,1,cream)}
 for(let i=0;i<9;i++){r(x+10-i,y+2+i,4,1,'#ffffff77');r(x+w-10-i,y+6+i,2,1,'#ffffff70')}
 for(let i=16;i<w-5;i+=16)r(x+i,y,2,24,cream)
 r(x,y+5,w,1,cream);box(x-4,y+24,w+8,5,'#e8bdaa','#704761');r(x-2,y+24,w+4,2,cream)
}
function plant(x,y,s=1,pot='#f19565',flowers=false){
 if(s!==1){
  const layer=document.createElement('canvas'),original=g
  layer.width=28;layer.height=34;g=layer.getContext('2d')
  plant(14,30,1,pot,flowers);g=original;g.imageSmoothingEnabled=false
  g.drawImage(layer,x-Math.round(14*s),y-Math.round(30*s),Math.round(28*s),Math.round(34*s))
  return
 }
 g.save();g.translate(x,y);g.scale(s,s)
 oval(1,0,9,2,shade);box(-6,-9,12,10,pot);r(-4,-7,2,6,'#ffffff6b');r(3,-7,2,7,shade)
 box(-7,-11,14,4,pot);r(-5,-10,8,1,cream)
 for(let [a,b,t] of [[0,-23,1],[-6,-20,0],[6,-19,1],[-8,-15,1],[7,-14,0],[0,-16,1],[-3,-11,0]]){
  r(Math.min(a,0),b,Math.abs(a)+1,2,'#226358')
  oval(a,b,4,5,'#214354');oval(a,b,3,4,t?'#28ad78':'#188769');r(a-2,b-2,2,4,t?'#b5ef77':'#59cf78');r(a-1,b-3,3,2,'#82dc6b')
  if(flowers&&t){oval(a,b,2,2,'#ff729a');r(a,b,2,1,'#fff194')}
 }
 g.restore()
}
function pot(x,y,...args){prop(x-7,y-8,14,9,()=>plant(x,y,...args))}
function shelf(x,y,w){
 box(x,y,w,33,'#a75b45',ink,2);r(x+2,y+2,w-4,2,'#ffd388')
 for(let j of [0,13]){
  r(x+3,y+5+j,w-6,10,'#553049')
  for(let i=4;i<w-5;i+=4){let h=5+rand(5);r(x+i,y+15+j-h,3,h,['#ea6274','#ffd265','#63c2cf','#b488f2','#fcab62','#8bd995'][rand(6)]);r(x+i,y+16+j-h,3,1,cream)}
  r(x+2,y+15+j,w-4,2,'#ed9761')
 }
}
function poster(x,y,c,d){
 box(x,y,18,22,cream);r(x+2,y+2,14,18,c)
 oval(x+11,y+7,3,3,'#fff493')
 for(let i=0;i<10;i++)r(x+2+i,y+18-i,14-i,2,d)
 for(let i=0;i<8;i++)r(x+2,y+11+i,1+i,1,'#344677')
}
function carpet(x,y,w,h,p){
 box(x,y,w,h,p[0],p[1],2);r(x+3,y+3,w-6,h-6,p[2]);r(x+4,y+4,w-8,h-8,p[0])
 for(let i=7;i<w-5;i+=5){r(x+i,y+1,2,2,p[2]);r(x+i,y+h-3,2,2,p[2])}
 for(let i=8;i<w-6;i+=6)for(let j=8;j<h-6;j+=6)r(x+i,y+j,2,1,'#ffffff17')
}
function wood(x,y,w,h){
 r(x+2,y+7,w,h,shade);box(x,y+3,w,h+4,'#985054',ink,2)
 for(let i=4;i<w-4;i+=14)r(x+i,y+h,2,5,'#72384b')
 box(x,y,w,h,'#eda060',ink,2)
 r(x+2,y+2,w-4,2,'#ffda8d');r(x+2,y+h-4,w-4,2,'#ffc075')
 for(let i=5;i<w-15;i+=17)r(x+i,y+6+(i%5),10,1,'#d78554')
}
function mug(x,y,c=cream){box(x+4,y-5,5,5,c);box(x,y-6,7,8,c);r(x+1,y-5,5,2,'#6e3a41');r(x+1,y-3,1,3,'#fffaca')}
function laptop(x,y){
 box(x,y,19,9,'#c3cde3');box(x,y-8,19,13,'#6a83aa');r(x+2,y-6,15,9,'#263356')
 r(x+3,y-5,9,1,'#5eeedb');r(x+6,y-3,8,1,'#fcac86');r(x+3,y,5,1,'#9da8ff')
 r(x+3,y+5,13,2,'#7184a7')
}
function monitor(x,y,c){
 box(x-5,y-6,11,8,'#626287');box(x-15,y-24,31,21,'#444469',ink,2)
 r(x-12,y-21,25,14,'#1a2041');r(x+10,y-6,2,1,c)
 r(x-11,y-20,4,12,'#323860')
 for(let i=0;i<5;i++){let k=x-5+i%2*2;r(k,y-19+i*2,4,1,i%2?'#ff92af':c);r(k+5,y-19+i*2,3+i,1,i%2?'#eec774':'#99baff')}
}
function seat(x,y,c){
 oval(x,y+3,11,4,shade);box(x-8,y-7,17,10,c);box(x-10,y-16,21,15,c,ink,2);r(x-7,y-14,15,2,'#ffffff58');r(x-6,y-5,13,1,shade);r(x-2,y-2,5,5,ink);r(x-7,y+2,15,2,ink)
}
function studio(x,left){
 let a=left?'#ff8261':'#449fe9',b=left?'#bb484b':'#3165b1',c=left?'#ffdf95':'#6cf8e7'
 windowArt(x-24,14,48);poster(x+(left?-56:38),18,a,b)
 shelf(x+(left?52:-82),19,31)
 // illuminated wall emblem
 let t=x+(left?39:-39)
 box(t-11,14,23,23,b,ink,2);box(t-9,15,19,19,a,b)
 if(left){for(let i=-6;i<=6;i++){r(t+i,25,2,2,cream);r(t,25+i,2,2,cream);r(t+Math.round(i*.72),25+Math.round(i*.72),2,2,cream);r(t+Math.round(i*.72),25-Math.round(i*.72),2,2,cream)}}
 else for(let i=0;i<9;i++){r(t-7+Math.abs(i-4),21+i,2,2,cream);r(t+2,29,6,2,cream)}
 carpet(x-55,63,110,71,left?['#e67060','#a64355','#ffb570']:['#388cc7','#2d538e','#72dfeb'])
 prop(x-45,57,90,21,()=>{
  wood(x-45,48,90,24);monitor(x-13,58,c);monitor(x+18,58,c)
  box(x-13,62,26,7,'#b4acc3');for(let i=0;i<7;i++)r(x-11+3*i,64,2,2,cream)
  box(x+16,62,6,6,cream);mug(x+33,64,a);plant(x-36,63,.6,'#e8ebff')
 })
 seat(x,99,b)
 pot(x+(left?-72:72),64,1.25,cream)
 // side cabinets with records
 let u=x+(left?57:-83)
 prop(u,96,26,16,()=>{
  wood(u,83,26,21);box(u+2,94,22,16,'#ca8070');r(u+3,100,20,1,'#84475c');for(let i of [96,103])r(u+10,i,6,2,cream)
  box(u+3,84,10,7,'#8ed6df');r(u+4,85,8,2,cream);plant(u+18,89,.6,'#ffe27d',true)
 })
}
function meeting(){
 let x=288
 windowArt(211,15,32);windowArt(333,15,32)
 box(254,13,68,32,'#91869e',ink,2);r(257,16,62,25,'#fdf4d8')
 for(let j=0;j<3;j++){
  let u=261+j*19;r(u,19,14,2,'#68678d')
  for(let k=0;k<3-j;k++){r(u+k%2*8,24+Math.floor(k/2)*8,6,6,['#ff9872','#66dbb9','#e1a1fd','#fcd564'][j+k%2]);r(u+1+k%2*8,26+Math.floor(k/2)*8,4,1,shade)}
 }
 r(303,40,8,2,'#f76369')
 pot(213,72,1.2);pot(362,72,1.2)
 carpet(227,72,122,69,['#856ac7','#584480','#c7a5ff'])
 for(let i of [259,288,317]){seat(i,78,'#595792');seat(i,132,'#595792')}
 prop(237,86,102,31,()=>{
  wood(237,79,102,32);laptop(247,94);mug(272,93,'#f5ecdd')
  plant(288,99,.68,cream,true);laptop(309,92);mug(301,103,'#80e8c8')
  box(252,101,14,7,'#fff4d8','#b36454');r(254,103,8,1,'#ed6e59')
 })
}
