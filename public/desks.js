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
 return [title,s?.name].filter(Boolean).join(' · ')||(me.floor?(i===7?roomName:'Sala '+(Plan.labels[i]||i)):Plan.baseNames[i]||'Espacio '+i)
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
 if(k<=4){
  wood(-w/2+1,-10,w-2,19)
  if(color){r(3-w/2,-8,w-6,15,c);r(3-w/2,-8,w-6,2,'#ffffff66')}
 }else if(k===5){box(-3,0,7,12,ink);oval(0,1,16,10,ink);oval(0,0,15,9,c);oval(0,-3,13,5,'#ffffff33')}
 else if(k===6)seat(0,7,c)
 else if(k===7){g.scale(.8,.8);sofa(-38,-10,c,'#773757','#ffceb2')}
 else if(k===8)plant(0,12,1.35,c,true)
 else if(k===9){box(-13,-12,26,25,c);for(let j=-8;j<10;j+=8){r(-12,j+4,24,1,ink);r(-4,j,8,2,cream)}}
 else if(k===10){shelf(-15,-18,30);r(-13,-17,26,3,c)}
 else if(k===11){box(-31,-14,62,28,c,ink,2);r(-28,-11,56,22,cream);for(let j=0;j<4;j++){r(-24+j*13,-8,10,2,ink);r(-24+j*13,-4,7,6,tints[j])}}
 else if(k===12||k===13){box(-16,-18,32,34,c,ink,2);r(-14,-16,28,3,cream);if(k===13){r(-14,-12,28,21,'#8acdf2');r(-11,-10,8,4,cream);r(-1,-12,2,21,ink)}}
 else if(k===14){windowArt(-30,-18,60);r(-30,10,60,3,c)}
 else if(k===15)poster(-9,-13,c,ink)
 else if(k===16){box(-14,-21,28,36,c,ink,2);box(-11,-16,22,16,ink);r(-5,-10,10,5,'#6cfbc8');r(-2,-12,4,9,'#6cfbc8');box(-15,0,30,7,c);r(-10,-2,3,6,cream);r(4,3,6,2,cream)}
 else if(k===17){box(-13,-18,27,30,c,ink,2);box(-10,-10,21,18,ink);mug(-4,5)}
 else if(k===18){box(-31,-12,62,26,c,ink,2);box(-32,-15,64,14,cream);box(-10,-13,20,9,'#68a7c6');r(-1,-18,3,9,ink);for(let j=-23;j<30;j+=21)r(j,3,6,2,cream)}
 else if(k===19){box(-13,-24,26,39,c,ink,2);r(-13,-9,26,2,ink);r(-9,-6,2,10,cream);r(3,-19,5,7,cream)}
 else if(k===20){oval(0,10,9,4,ink);r(-1,-9,3,20,ink);box(-9,-17,19,12,c);r(-7,-8,15,2,cream)}
 else if(k===21)monitor(0,6,c)
 else if(k===22){g.scale(.49,.6);monitor(-16,4,c);monitor(16,4,c)}
 else if(k===23){laptop(-10,0);r(-8,6,15,2,c)}
 else if(k===24)mug(-4,1,c)
 else if(k===25)plant(0,5,.65,c,true)
 else if(k===26){box(-31,0,62,13,c);for(let j=-22;j<=22;j+=11)plant(j,1,.6,c,true)}
 else if(k===27)carpet(-16,-16,32,32,[c,ink,cream])
 else if(k===28){box(-2,-3,5,16,ink);oval(0,-2,11,7,ink);oval(0,-3,10,6,c)}
 else if(k===29){box(-13,-5,26,10,c);for(let j=-10;j<11;j+=4)r(j,-2,2,3,cream)}
 else if(k===34){box(-15,-9,30,22,c,ink,2);r(-12,-6,24,10,'#ffffff55');r(-10,-5,8,7,cream);r(-12,5,24,4,'#16133755')}
 else if(k===31){box(-6,-4,13,13,ink);box(-5,-3,11,10,c);r(-5,-4,11,3,'#b4ea81');r(2,-11,2,9,cream);r(4,-13,4,2,cream)}
 else if(k===32){box(-3,2,6,8,ink);box(-15,-13,30,17,ink);r(-12,-10,24,11,c);r(-9,-8,9,2,cream)}
 else if(k===33){g.scale(.33,.58);for(const x of [-30,0,30])monitor(x,5,c)}
 else if(k===30)for(let j=0;j<3;j++)box(-10+j,3-6*j,21,6,j===1?cream:c)
 if(top){g.translate(0,-4);if(w>32&&top===2){monitor(-16,0,palette[accent]);monitor(16,0,palette[accent])}else drawPiece({...Plan.pieces[20+top],color:accent},0,0)}
 g.restore()
}

// Las plantillas solo colocan piezas comunes. Cada anclaje queda editable.
const kits=[
 ['Estudio',3,[[0,0,8],[1,0,2,0,2],[4,0,10],[2,1,6,3],[4,1,9],[0,2,13],[4,2,13]]],
 ['Reunión',5,[[0,0,8],[1,0,6,1],[2,0,6,1],[3,0,6,1],[4,0,8],[1,1,3,0,3],[1,2,6,1],[2,2,6,1],[3,2,6,1]]],
 ['Living',2,[[0,0,8],[1,0,7,4],[4,0,16,1],[1,2,4,0,4],[4,2,25]]],
 ['Cafetería',1,[[0,0,17],[1,0,18,2],[3,0,25],[4,0,19,3],[0,2,28],[1,2,5,0,4],[3,2,5,0,5],[4,2,28]]]
]
