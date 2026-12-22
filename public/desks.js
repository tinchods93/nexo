'use strict'
let stations=[],reservation=null,directory=[],spaces={},draftSpaces={},selectedZone=1,pieceColor=0
const deskOptions={
 monitor:['Notebook','Monitor','Doble','Ultrapanorámico','Triple'],
 wood:['Roble','Nogal','Blanco','Grafito'],
 chair:['Clásica','Gamer','Butaca','Taburete'],
 plant:['Sin planta','Helecho','Flores','Cactus'],
 extra:['Nada','Café','Mate','Consola','Libros','Lámpara'],
 rug:['Sin alfombra','Violeta','Rosa','Turquesa','Azul']
}
function deskArt(x,y,style={},owner='',factor=1){
 const {monitor:screen=0,chair=0,wood:top=0,tint=0,plant:pot=0,extra=0,rug=0}=style
 const color=tints[tint]
 g.save();g.translate(x,y);g.scale(factor,factor)
 if(rug)carpet(-21,-9,42,29,[
  [],['#7d60aa','#533478','#b997ef'],['#ea7695','#ad425c','#ffbdba'],['#52bba9','#308d87','#92eac8'],['#398acc','#225a9c','#98dbff']
 ][rug])
 oval(0,8,17,5,shade)
 const surface=['#efad6e','#af6953','#f0e1d7','#525771'][top]
 for(const n of [-15,13])box(n,3,4,9,'#644555')
 box(-18,-5,37,15,'#664359');box(-18,-7,37,14,surface);r(-16,-6,33,1,'#ffffff65')
 function screenAt(cx,w){
  box(cx-3,-9,7,6,'#656881');box(cx-Math.floor(w/2),-17,w,12,'#424164')
  const l=cx-Math.floor(w/2)+2
  r(l,-15,w-4,8,'#141732')
  for(let j=0;j<3;j++){
   r(l+1,-14+2*j,2,1,'#ff9487');r(l+4,-14+2*j,Math.max(1,w-10-j%2*2),1,['#68e6ec','#b7a2ff','#fdf8cc'][j])
  }
 }
 if(screen===0){g.save();g.scale(.8,.8);laptop(-9,-6);g.restore()}
 if(screen===1)screenAt(0,20)
 if(screen===2){screenAt(-8,16);screenAt(8,16)}
 if(screen===3)screenAt(0,30)
 if(screen===4)for(const n of [-11,0,11])screenAt(n,11)
 box(-7,0,14,4,'#dadbea');for(let i=0;i<5;i++)r(-5+i*2,1,1,1,cream)
 box(8,0,3,4,cream)
 if(pot===1||pot===2)plant(-13,2,.48,cream,pot===2)
 if(pot===3){box(-16,-3,6,6,'#f49572');box(-15,-10,4,8,'#49ba78');r(-17,-7,7,2,'#2c985b')}
 if(extra===1||extra===2){g.save();g.translate(12,1);g.scale(.6,.6);mug(0,0,extra===1?color:'#78ca61');if(extra===2)r(5,-11,2,7,cream);g.restore()}
 if(extra===3){box(11,-3,6,5,'#343968');r(12,-2,1,2,'#f3868e');r(15,-2,1,1,'#84ffff')}
 if(extra===4)for(let j=0;j<3;j++)box(11,-j*2,6,3,[color,'#ffa158','#77d7e6'][j])
 if(extra===5){box(12,0,5,2,ink);r(14,-7,1,7,ink);box(10,-10,8,6,'#ffc164');r(11,-6,6,2,cream)}
 g.save();g.translate(0,16);g.scale(.72,.72)
 if(chair===3){box(-2,-5,5,11,ink);oval(0,-5,9,5,ink);oval(0,-6,8,4,color)}
 else{
  seat(0,0,color)
  if(chair===1){box(-7,-19,15,8,color);r(-5,-17,10,2,ink);r(-3,-9,6,3,cream)}
  if(chair===2)for(const n of [-12,8])box(n,-9,5,10,color)
 }
 g.restore()
 if(owner){
  const label=Array.from(owner).slice(0,4).join('')
  box(-11,-26,23,9,ink);r(-9,-25,19,1,color);g.fillStyle=cream;g.font='bold 6px monospace';g.textAlign='center'
  g.fillText(label,0,-18,18)
 }
 g.restore()
}
function deskMenu(){window.Nexo?.profile()}
const palette=['#eda060',...tints]
const zoneColor=i=>Plan.colors[i]||Plan.colors[1+(i-1)%6]
function titleOf(i,list=spaces){
 const s=list[i],owner=people.get(s?.owner)?.name||directory.find(a=>a.id===s?.owner)?.name||s?.ownerName
 const title=owner&&s.kind!=='common'?(s.kind==='desk'?'Escritorio de ':'Oficina de ')+owner:''
 return [title,s?.name].filter(Boolean).join(' · ')||(modular()?(i===7?roomName:'Sala '+(Plan.labels[i]||i)):Plan.baseNames[i]||'Espacio '+i)
}
function deskEvent(m){
 if(m.directory)directory=m.directory
 if(m.stations)stations=m.stations
 if(m.reservation)reservation=m.reservation
 if(m.spaces)spaces=m.spaces
 if(m.type==='directory'&&draft)ownerOptions()
 if(m.type==='desks'){
  for(const a of people.values())if(a.floor===me.floor)a.desk=stations.find(s=>s.id===a.id)?.seat??null
  if(draft)ownerOptions()
 }
}
function ownerOptions(){window.Nexo?.update()}
function drawPiece(item,x,y){
 const {key:k,color,top,accent}=item,w=32*item.ancho,c=palette[color]
 g.save();g.translate(x+w/2-16,y)
 if([2,3,4,7,9,10,16,19,34,37,45,46,51,67,75,78].includes(k)){
  r(-w/2+3,10,w-2,8,'#582f433f');r(-w/2+4,15,w-5,5,'#82362719')
 }
 if(k<=4||k===45){
  wood(-w/2+1,-14,w-2,24)
  if(color){r(3-w/2,-12,w-6,20,c);r(3-w/2,-12,w-6,2,'#ffffff66')}
 }else if(k===5){oval(0,13,12,4,shade);box(-4,0,9,14,'#864253');oval(0,1,16,11,ink);oval(0,0,15,10,'#b75749');oval(0,-3,16,10,ink);oval(0,-3,15,9,color?c:'#ffbc69');oval(0,-5,13,6,'#ffffff33')}
 else if(k===6)seat(0,7,c)
 else if(k===7){g.scale(.8,.8);sofa(-38,-10,c,'#773757','#ffceb2')}
 else if(k===8)plant(0,12,1.35,c,true)
 else if(k===9){box(-13,-12,26,25,c);for(let j=-8;j<10;j+=8){r(-12,j+4,24,1,ink);r(-4,j,8,2,cream)}}
 else if(k===10){shelf(-15,-18,30);r(-13,-17,26,3,c)}
 else if(k===11){box(-31,-14,62,28,c,ink,2);r(-28,-11,56,22,cream);for(let j=0;j<4;j++){r(-24+j*13,-8,10,2,ink);r(-24+j*13,-4,7,6,tints[j])}}
 else if(k===12||k===13){box(-16,-18,32,34,c,ink,2);r(-14,-16,28,3,cream);if(k===13){r(-14,-12,28,21,'#8acdf2');r(-11,-10,8,4,cream);r(-1,-12,2,21,ink)}}
 else if(k===14){windowArt(-24,-16,48);r(-26,11,52,2,c)}
 else if(k===15)poster(-9,-13,c,ink)
 else if(k===16){
  g.translate(-164,-224)
  box(150,186,28,52,'#8e407a',ink,2);box(148,184,32,11,'#fe5687',ink,2)
  for(let i=151;i<177;i+=5)r(i,188,3,3,'#ffe681')
  box(152,195,24,20,'#2a2251');r(155,198,18,13,'#20426a')
  r(160,203,9,4,'#78fbaa');r(162,201,5,2,'#78fbaa');r(162,204,1,2,ink);r(166,204,1,2,ink)
  box(147,215,34,10,c,ink,2);r(154,214,2,7,ink);oval(155,214,2,2,'#fa5147')
  r(164,218,4,2,'#55faf7');r(170,217,4,2,'#ffe46a');box(159,227,10,7,'#3b2355');r(162,229,4,1,'#ff9152')
 }else if(k===17){
  g.translate(-429,-191)
  box(415,171,28,28,c,ink,2);box(417,167,24,9,'#a16259')
  r(419,169,20,2,'#efbe88');r(418,177,22,3,'#b5afb3');r(419,184,20,11,ink);mug(425,194)
  r(435,178,3,2,'#62f9b5')
 }
 else if(k===18){box(-31,-12,62,26,c,ink,2);box(-32,-15,64,14,cream);box(-10,-13,20,9,'#68a7c6');r(-1,-18,3,9,ink);for(let j=-23;j<30;j+=21)r(j,3,6,2,cream)}
 else if(k===19){
  g.translate(-541,-212)
  box(526,169,30,56,c,ink,2);r(528,171,25,50,'#d3e5e4');r(528,190,26,2,'#4f5681')
  r(531,179,2,8,'#515579');r(531,195,2,10,'#515579');r(540,176,7,8,'#ff8f6a');r(542,178,4,1,cream);r(545,198,6,6,'#ffcb5c')
 }
 else if(k===20){oval(0,10,9,4,ink);r(-1,-9,3,20,ink);box(-9,-17,19,12,c);r(-7,-8,15,2,cream)}
 else if(k===21)monitor(0,0,c)
 else if(k===22){g.scale(.49,.6);monitor(-16,4,c);monitor(16,4,c)}
 else if(k===23){laptop(-10,0);r(-8,6,15,2,c)}
 else if(k===24)mug(-4,1,c)
 else if(k===25)plant(0,5,.65,c,true)
 else if(k===26){box(-31,0,62,13,c);for(let j=-22;j<=22;j+=11)plant(j,1,.6,c,true)}
 else if(k===27)carpet(-16,-16,32,32,[c,ink,cream])
 else if(k===28){
  oval(1,12,10,4,shade);box(-2,-3,5,16,ink)
  oval(0,0,11,7,ink);oval(0,-1,10,6,'#b1523c')
  oval(0,-4,10,5,c);oval(-1,-5,8,3,'#ffffff33')
 }
 else if(k===29){box(-13,-3,26,7,color?c:'#b4acc3');for(let i=0;i<7;i++)r(-11+i*3,-1,2,2,cream)}
 else if(k===34){box(-15,-9,30,22,c,ink,2);r(-12,-6,24,10,'#ffffff55');r(-10,-5,8,7,cream);r(-12,5,24,4,'#16133755')}
 else if(k===31){box(-6,-4,13,13,ink);box(-5,-3,11,10,c);r(-5,-4,11,3,'#b4ea81');r(2,-11,2,9,cream);r(4,-13,4,2,cream)}
 else if(k===32){box(-3,2,6,8,ink);box(-15,-13,30,17,ink);r(-12,-10,24,11,c);r(-9,-8,9,2,cream)}
 else if(k===33){g.scale(.33,.58);for(const x of [-30,0,30])monitor(x,5,c)}
 else if(k===30)for(let j=0;j<3;j++)box(-10+j,3-6*j,21,6,j===1?cream:c)
 else if(k>=59)drawCampusPiece(k,c,color,w)
 else if(k>=35)drawExtra(k,c,color,w)
 if(top){g.translate(0,-4);if(w>32&&top===2){monitor(-16,0,palette[accent]);monitor(16,0,palette[accent])}else drawPiece({...Plan.pieces[20+top],color:accent},0,0)}
 g.restore()
}


const panelLights=['#ffb078','#b59afc','#76caba','#83c2ff','#ff9d99','#ffcd78','#b8dd81']
function drawExtra(k,c,color,w){
 const light=panelLights[color]
 if(k===35){box(-3,-3,6,6,color?c:cream);r(0,-2,1,2,shade)}
 if(k===36)plant(0,3,.6,color?c:'#ececff')
 if(k===37)sofa(-38,-18,color===5?'#ffbd45':color?c:'#f479a2',color===5?'#b15b38':'#903c6c',color===5?'#ffe993':'#ffb8b6')
 if(k>=38&&k<=42){
  const l=-w/2+2
  r(l+2,9,w-2,7,shade);box(l,-26,w-4,40,ink,ink,2)
  r(l+2,-24,w-8,36,c);r(l+2,-24,w-8,2,light);r(l+4,-21,w-12,33,ink)
  const n=k<40?1:2,a=(w-14)/n
  for(let j=0;j<n;j++){
   let x=l+5+j*a
   box(x,-20,a,32,k===42?'#91a2bd':c)
   r(x+2,-18,a-4,1,light)
   if(k===38||k===40){
    box(x+2,-16,a-4,12,light);box(x+2,1,a-4,8,c)
   }else{
    box(x+2,-16,a-4,k===42?8:23,'#6194bd')
    r(x+3,-15,a-6,5,'#95deed')
    for(let i=0;i<5;i++)r(x+4+i,-10-i,2,1,cream)
   }
   if(k!==42)box(x+(j?2:a-5),-2,3,5,'#ffcc64')
  }
  if(k===42){box(-10,-29,20,7,ink);for(let j=-2;j<=2;j++)r(j-5,-27+Math.abs(j),1,1,'#71ffc7');r(4,-27,4,3,cream)}
  box(l-2,11,w,5,'#9791b2');r(l,12,w-4,1,cream)
 }
 if(k===43||k===44){
  for(let i=0;i<4;i++){
   const x=24+(k===43?i:3-i)*2,y=i*7-13
   box(-x,y,2*x,9,'#544f78');r(1-x,y+1,2*x-2,4,k===43?'#aea7c8':'#817aa8');r(2-x,y+1,2*x-4,1,cream)
   for(const s of [-1,1])box(x*s-2,y-4,5,10,c)
  }
 }
 if(k===46){
  for(let i=-64;i<64;i+=32){box(i,6,32,11,c);r(i+1,7,30,2,light);r(i+18,10,8,2,cream)}
  box(-64,-14,128,23,'#ffedbf',ink,2);r(-62,4,124,3,'#eaad84')
  box(5,-10,30,11,'#86acc1');r(8,-8,23,6,'#526b85');r(17,-17,4,12,'#82789d');r(17,-17,8,3,'#bacadb')
 }
 if([47,48,49,52,55].includes(k)){
  r(-w/2,-22,w,38,light);r(-w/2,-22,w,4,ink);r(-w/2,-21,w,1,'#746d9b')
  for(let i=-w/2;i<w/2;i+=12)r(i,-18,1,28,'#ffffff26')
  r(-w/2,8,w,7,c);r(-w/2,14,w,2,ink)
  if(k===52)windowArt(-37,-16,74)
  if(k===55){
   g.translate(-288,-28)
   box(257,13,62,32,'#91869e',ink,2);r(260,16,56,25,'#fdf4d8')
 for(let j=0;j<3;j++){
  let u=262+j*18;r(u,19,14,2,'#68678d')
  for(let k=0;k<3-j;k++){r(u+k%2*8,24+Math.floor(k/2)*8,6,6,['#ff9872','#66dbb9','#e1a1fd','#fcd564'][j+k%2]);r(u+1+k%2*8,26+Math.floor(k/2)*8,4,1,shade)}
 }
 r(303,40,8,2,'#f76369')

  }
  if(k===48||k===49){
   box(-12,-15,24,24,c,ink,2);r(-9,-12,18,1,light)
   if(k===48)for(let j=-6;j<=6;j++){r(j,-4,2,2,cream);r(0,-4+j,2,2,cream);r(j,-4+j,1,2,cream);r(j,-4-j,1,2,cream)}
   else for(let i=0;i<9;i++){r(-8+Math.abs(i-4),-8+i,2,2,cream);r(2,0,6,2,cream)}
  }
 }
 if(k===50){
  r(-15,10,33,9,shade)
  box(-16,-8,32,24,'#535577',ink,1)
  r(-15,-7,30,16,'#74a9c1');r(-14,-6,28,13,'#b4dbdf')
  for(let j=0;j<11;j++){r(-12+j,-4+j,3,1,'#e2fff4');r(-6+j,-4+j,1,1,cream)}
  r(-15,-7,30,2,cream);r(-15,6,30,2,'#78aec5')
  r(-15,9,30,4,color?c:'#636384');r(-15,9,30,1,'#ffffff55')
 }
 if(k===51){
  wood(-13,-11,26,21);box(-11,0,22,16,color?c:'#ca8070');r(-10,6,20,1,'#84475c')
  for(let i of [2,9])r(-3,i,6,2,cream)
  box(-10,-10,10,7,'#8ed6df');r(-9,-9,8,2,cream);plant(5,-5,.6,'#ffe27d',true)
 }
 if(k===53)plant(0,11,1.23,color?c:cream)
 if(k===54){box(-12,-4,24,9,c);mug(-10,1,'#ff886f');mug(1,0,'#89dbe3')}
 if(k===56){r(-7,-16,20,34,shade);r(-8,-18,16,34,ink);r(-6,-18,12,33,color?c:'#5b5471');r(-4,-18,2,33,'#ffffff44');r(3,-18,3,33,shade)}
 if(k===58){
  r(-16,-16,32,32,'#bc816d')
  for(const x of [-16,0])for(const y of [-16,0]){
   r(x+1,y+1,15,15,color?c:'#ffe2aa');r(x+1,y+1,15,1,'#ffffff99');r(x+1,y+1,1,15,'#ffffff55')
  }
 }
 if(k===57){box(-7,-4,14,9,c);r(-6,-3,12,2,cream)}
}
function drawRug(x,y,i,d,tiles,tile){
 const color=Plan.part(tile).color
 if(Plan.part(tile).key===72){
  const bg=['#ddb585','#9183b3','#7fb6a4','#81aac4','#dc9682','#e5b261','#a8ba88'][color]
  r(x-16,y-16,32,32,bg)
  for(let j=-14;j<16;j+=4)for(let n=-14;n<16;n+=8){
   r(x+n,y+j,2,1,'#fff5d455');r(x+n+3,y+j+2,2,1,'#46264822')
  }
  g.save();g.translate(x,y)
  for(const n of [i-d.w,i%d.w===d.w-1?-1:i+1,i+d.w,i%d.w?i-1:-1]){
   if(tiles[n]!==tile){
    r(-16,-16,32,1,shade);r(-16,-15,32,1,'#ffedc3')
    r(-16,-13,32,1,'#ffedc390')
    for(let t=-12;t<16;t+=8)r(t,-11,3,1,'#ffedc3')
   }
   g.rotate(Math.PI/2)
  }
  g.restore();return
 }
 const c=['#dc8665','#876ac7','#3fa69a','#388cc7','#e67060','#ed9543','#79ad5e'][color]
 r(x-16,y-16,32,32,c)
 for(let j=-12;j<16;j+=6)for(let n=-12;n<16;n+=6)r(x+n,y+j,2,1,'#ffffff25')
 g.save();g.translate(x,y)
 for(const [side,n] of [[0,i-d.w],[1,i%d.w===d.w-1?-1:i+1],[2,i+d.w],[3,i%d.w?i-1:-1]]){
  if(tiles[n]!==tile){r(-16,-16,32,2,'#20173966');r(-14,-14,28,1,'#fff1bd99');for(let j=-12;j<14;j+=5)r(j,-13,2,1,'#fff1bd99')}
  g.rotate(Math.PI/2)
 }
 g.restore()
}
// Las plantillas solo colocan piezas comunes. Cada anclaje queda editable.
const kits=[
 ['Estudio',3,[[0,0,8],[1,0,2],[4,0,10],[2,1,6,3],[4,1,9],[0,2,13],[4,2,13]]],
 ['Reunión',5,[[0,0,8],[1,0,6,1],[2,0,6,1],[3,0,6,1],[4,0,8],[1,1,3,0,3],[1,2,6,1],[2,2,6,1],[3,2,6,1]]],
 ['Living',2,[[0,0,8],[1,0,7,4],[4,0,16,1],[1,2,4,0,4],[4,2,25]]],
 ['Cafetería',1,[[0,0,17],[1,0,18,2],[3,0,25],[4,0,19,3],[0,2,28],[1,2,5,0,4],[3,2,5,0,5],[4,2,28]]]
]

const pop=['#ef795d','#8d7bd2','#21af91','#388bea','#e65355','#ffc43e','#64af52']
const dots=['#488bf4','#ef554a','#ffbe35','#45b979']
function foliage(x,y,w,h){
 for(let k=0;k<w*h/7;k++){
  const a=x+rand(w),b=y+rand(h)
  r(a,b,3+rand(3),2+rand(3),['#13545a','#228867','#29a866','#5eb858','#a4ce52','#30674e'][rand(6)])
 }
}
function oak(){
 // La copa, las ramas y el banco están dentro de la huella del objeto.
 oval(4,60,60,21,shade);oval(0,56,56,22,ink);oval(0,55,54,21,'#734352')
 oval(0,50,55,22,ink);oval(0,50,53,20,'#efaa59')
 for(let j=-48;j<=48;j+=8){
  const h=Math.round(18*Math.sqrt(1-(j/51)**2))
  r(j,50-h,1,h*2,'#b96240');r(j+1,51-h,1,h*2-1,'#ffda8a')
 }
 oval(0,48,38,15,ink);oval(0,48,36,13,'#287960')
 for(let i=0;i<55;i++){
  const x=rand(65)-32,y=rand(15)+39
  oval(x,y,3,3,['#46a358','#86be43','#2e864e','#bcd954'][rand(4)])
  if(i%6===0)r(x,y,3,2,cream)
 }
 for(let i=0;i<29;i++){
  const w=i>23?8+i-23:8
  r(1-w,21+i,w*2,1,ink);r(2-w,21+i,2*w-3,1,'#925038')
  r(4-w,21+i,3,1,'#ce7740')
  if(i<12)for(let s of [-1,1])r(s*(17-i)-3,20+i,7,3,'#753f3e')
 }
 const tufts=[[-22,7,17],[20,6,18],[0,-5,19],[-33,15,15],[33,17,14],[-12,18,21],[14,19,19],[0,10,22]]
 for(const [x,y,a] of tufts)oval(x,y,a+2,a-1,'#203849')
 for(const [x,y,a] of tufts){
  oval(x,y,a,a-3,'#175b50');oval(x-2,y-4,a-1,a-6,'#269962')
  for(let n=0;n<29;n++){
   const dx=rand(a*2)-a,dy=rand(a*2)-a
   if(dx*dx+dy*dy>a*a*.77)continue
   const color=dy+dx*.25>6?'#186856':dy<-5?'#85c94d':rand(2)?'#33ac57':'#54bd52'
   oval(x+dx,y+dy,3+rand(4),2+rand(3),color)
   if(dy<1)r(x+dx-2,y+dy-2,4,2,rand(2)?'#abdd56':'#8bd65b')
  }
 }
}
const campusFaces=['#fff0cf','#e0d8f4','#c1ebe0','#c5e5f2','#ffd4bd','#ffe3aa','#dfedc7']
function drawCampusPiece(k,c,color,w){
 const accent=pop[color],l=-w/2
 const face=campusFaces[color]
 if(k===59){oak();return}
 if([60,61,62,63,64,65,66,69,74,76,77].includes(k)){
  r(l+3,14,w,6,'#542d3e44');r(l,-23,w,39,face)
  r(l,-23,w,5,ink);r(l,-22,w,2,'#787595')
  r(l,-18,w,2,'#7c4c471f')
  r(l,9,w,7,'#52435a');r(l,9,w,2,'#ab7160');r(l,14,w,2,ink)
 }
 if(k===60||k===61){
  r(l,-18,w,28,'#ad6245')
  for(let i=l+1;i<w/2;i+=5){r(i,-18,3,28,'#d68950');r(i,-18,1,28,'#f5b866')}
  if(k===60){
   box(l+10,-19,w-20,31,'#155849',ink,2)
   foliage(l+12,-17,w-28,24)
   box(-34,-17,68,27,'#fef2d6',ink,2)
   // Letras de madera esmaltada.
   const glyphs=[['10001','11001','10101','10011','10001'],['11111','10000','11110','10000','11111'],['10001','01010','00100','01010','10001'],['01110','10001','10001','10001','01110']]
   glyphs.forEach((a,i)=>a.forEach((row,j)=>[...row].forEach((bit,n)=>{
    if(bit==='1'){r(-28+i*15+n*2,-9+j*3,3,4,'#664957');r(-28+i*15+n*2,-10+j*3,3,3,dots[i])}
   })))
  }else{
   r(-14,-17,28,5,'#254349')
   for(let i=-12;i<14;i+=5){
    const h=rand(13)+6
    for(let j=0;j<h;j+=3){r(i,-16+j,2,5,'#1b6b58');r(i+(j%2?1:-2),-16+j,4,3,j<5?'#acd955':'#42b65b')}
   }
  }
 }
 if(k===62)shelf(-16,-18,32)
 if(k===63){
  oval(0,-4,10,10,ink);oval(0,-4,9,9,accent);oval(0,-4,7,7,cream)
  r(-1,-10,2,7,ink);r(0,-4,5,2,ink);r(-1,-5,2,2,'#e6584d')
 }
 if(k===64||k===76||k===77){
  const a=k===76?11:41
  box(-a,-15,a*2,24,cream,'#43334d',2)
  if(k===64){
   r(-38,-12,76,18,'#ffcc81')
   oval(17,-5,6,6,'#ffeec3')
   for(let x=-38;x<38;x++){
    const y=Math.round(-2+4*Math.sin(x/7))
    r(x,y,1,6-y,'#e58558')
    const z=Math.round(1+3*Math.cos(x/8))
    r(x,z,1,6-z,color?accent:'#357e80')
   }
  }else if(k===76){
   for(let i=0;i<4;i++){r(0,-8,1,12,ink);r(i%2?-4:1,-8+i*3,4,3,i%2?'#229876':'#7bb447')}
   r(-3,1,7,4,accent)
  }else{
   for(let j=0;j<5;j++){
    const x=-31+15*j
    oval(x,-3,8,8,dots[(j+color)%4])
    if(j%2)r(x-8,-11,16,8,cream)
    else r(x,-11,8,16,dots[(j+color)%4])
   }
  }
 }
 if(k===65)windowArt(-25,-16,50)
 if(k===66){
  r(-1,-20,2,10,ink);oval(0,0,12,10,'#ffda7966')
  oval(0,-1,4,5,'#ffffd7');oval(0,-6,8,5,ink);oval(0,-6,7,4,accent)
  r(-9,-5,18,3,ink);r(-7,-4,14,2,'#fff8bd')
 }
 if(k===67){
  r(-29,11,62,8,shade);box(-31,-2,62,17,'#964f40',ink,2)
  for(let i=-28;i<29;i+=7){r(i,1,5,12,'#cb7f48');r(i,1,1,12,'#f5b366')}
  r(-29,0,58,3,'#ffd27a')
  for(let i=-24;i<=24;i+=8){
   oval(i,-4,7,7,'#174950');oval(i,-6,6,5,'#22815b')
   foliage(i-5,-11,8,6)
   if(i%16===0){oval(i,-9,3,2,accent);r(i+1,-9,2,2,cream)}
  }
 }
 if(k===68){
  oval(1,9,16,7,shade);oval(0,2,15,13,ink);oval(0,2,14,12,accent)
  oval(0,4,13,9,shade);oval(-1,-1,12,9,accent);oval(-1,-4,10,5,'#fff1b844')
  r(-6,-8,8,1,cream);r(4,6,4,1,shade)
 }
 if(k===69){
  box(-41,-16,82,25,'#22484d','#91513f',2)
  for(let a of [-35,18]){
   r(a,-11,13,2,'#ffd56b')
   for(let i=0;i<3;i++){r(a,-6+i*4,10,1,cream);r(a+12,-6+i*4,2,1,'#98d8ae')}
  }
  box(-7,-5,15,9,cream);box(6,-4,5,6,'#22484d',cream);r(-5,-4,10,2,'#7a3e3d')
  for(const i of [-4,1]){r(i,-11,1,4,cream);r(i+1,-13,1,2,cream)}
 }
 if(k===70)for(let j=0;j<4;j++)oval(j*7-11,0,2,2,dots[(j+color)%4])
 if(k===71){
  r(-6,-16,17,33,shade);r(-6,-18,12,34,ink);r(-4,-18,8,34,'#78a9c0')
  r(-3,-18,6,34,'#addfe2')
  if(color)r(-4,-18,8,34,c+'88')
  for(const y of [-13,3]){r(-3,y,6,2,cream);r(-3,y+3,6,1,'#80a5bb')}
 }
 if(k===72)carpet(-16,-16,32,32,[face,c,cream])
 if(k===73){
  oval(0,10,9,4,shade);oval(0,8,7,3,ink);r(-1,-15,3,24,ink)
  box(-10,-19,20,13,accent);r(-8,-17,4,8,'#fff1ba77');r(-9,-8,18,2,cream)
  oval(0,-5,6,2,'#ffffb9')
 }
 if(k===74){
  box(-24,-15,48,24,'#b66c49',ink,2)
  for(let j=0;j<6;j++){const x=-20+14*(j%3),y=j>=3?-2:-11;r(x,y,10,8,[cream,'#77d9c4','#ffdb62'][j%3]);r(x+3,y+1,3,1,ink);r(x+1,y+4,7,1,shade)}
 }
 if(k===75){
  box(-31,-18,62,32,ink,ink,2);box(-29,-16,58,28,accent)
  box(-26,-11,52,21,'#61485a');box(-24,-9,48,13,face)
  box(-26,0,52,10,accent);r(-24,1,48,2,cream)
  for(const x of [-22,10]){box(x,-8,12,11,cream);r(x+2,-6,8,2,'#ffca69')}
 }
 if(k===79){
  const base=color?c:'#295168'
  carpet(-58,-9,116,50,[base,'#252941','#f9db9f'])
  for(const x of [-53,52])for(let y=-4;y<38;y+=4)r(x,y,2,2,'#ffffff66')
  for(const j of [-1,1])for(let i=0;i<10;i++){
   const x=j*(43-i)-1,y=16
   r(x,y-i,2,2,dots[j<0?0:2]);r(x,y+i,2,2,dots[j<0?1:3])
  }
  for(let i=0;i<4;i++){
   g.save();g.translate(0,16);g.rotate(i*Math.PI/2)
   for(let y=2;y<=18;y++)r(-2,y,3+Math.round((18-y)*.48),1,dots[i])
   g.restore()
  }
  for(let j=-8;j<=8;j++){
   const w=8-Math.abs(j)
   r(-w,16+j,2*w+1,1,cream)
  }
 }
 if(k===78){
  for(const x of [-25,20])box(x,3,6,11,'#624762')
  box(-31,-8,62,16,'#a15a3c',ink,2)
  for(let y=-6;y<5;y+=4){r(-29,y,58,3,'#dc9250');r(-29,y,58,1,'#fed889')}
 }
}
