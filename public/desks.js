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
  if(screen==='account')deskMenu()
  if(draft)ownerOptions()
 }
}
function ownerOptions(){window.Nexo?.update()}
function drawPiece(item,x,y){
 const {key:k,color,top,accent}=item,w=32*item.ancho,c=palette[color]
 g.save();g.translate(x+w/2-16,y)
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
 else if(k===28){box(-2,-3,5,16,ink);oval(0,-2,11,7,ink);oval(0,-3,10,6,c)}
 else if(k===29){box(-13,-3,26,7,color?c:'#b4acc3');for(let i=0;i<7;i++)r(-11+i*3,-1,2,2,cream)}
 else if(k===34){box(-15,-9,30,22,c,ink,2);r(-12,-6,24,10,'#ffffff55');r(-10,-5,8,7,cream);r(-12,5,24,4,'#16133755')}
 else if(k===31){box(-6,-4,13,13,ink);box(-5,-3,11,10,c);r(-5,-4,11,3,'#b4ea81');r(2,-11,2,9,cream);r(4,-13,4,2,cream)}
 else if(k===32){box(-3,2,6,8,ink);box(-15,-13,30,17,ink);r(-12,-10,24,11,c);r(-9,-8,9,2,cream)}
 else if(k===33){g.scale(.33,.58);for(const x of [-30,0,30])monitor(x,5,c)}
 else if(k===30)for(let j=0;j<3;j++)box(-10+j,3-6*j,21,6,j===1?cream:c)
 else if(k>=35)drawExtra(k,c,color,w)
 if(top){g.translate(0,-4);if(w>32&&top===2){monitor(-16,0,palette[accent]);monitor(16,0,palette[accent])}else drawPiece({...Plan.pieces[20+top],color:accent},0,0)}
 g.restore()
}


function drawExtra(k,c,color,w){
 const light=['#ffb078','#b59afc','#76caba','#83c2ff','#ff9d99','#ffcd78','#b8dd81'][color]
 if(k===35){box(-3,-3,6,6,color?c:cream);r(0,-2,1,2,shade)}
 if(k===36)plant(0,3,.6,color?c:'#ececff')
 if(k===37)sofa(-38,-18,color?c:'#f479a2','#903c6c','#ffb8b6')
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
  box(-16,-6,32,22,'#61638a',ink,2)
  for(let i of [-14,1]){r(i,-4,13,12,'#96bedc');r(i+2,-2,8,2,cream)}
  r(-14,10,28,4,c)
 }
 if(k===51){
  wood(-13,-11,26,21);box(-11,0,22,16,color?c:'#ca8070');r(-10,6,20,1,'#84475c')
  for(let i of [2,9])r(-3,i,6,2,cream)
  box(-10,-10,10,7,'#8ed6df');r(-9,-9,8,2,cream);plant(5,-5,.6,'#ffe27d',true)
 }
 if(k===53)plant(0,11,1.23,color?c:cream)
 if(k===54){box(-12,-4,24,9,c);mug(-10,1,'#ff886f');mug(1,0,'#89dbe3')}
 if(k===56){box(-6,-20,12,38,'#63618d',ink,2);r(-4,-19,8,34,c);r(-3,-18,2,33,light);r(2,-18,2,33,shade)}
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
