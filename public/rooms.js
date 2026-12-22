function sofa(x,y,c,d,h){
 r(x+2,y+4,76,35,shade);box(x,y-9,76,44,d,ink,2)
 for(let i of [5,27,49]){
  box(x+i,y-7,22,22,c,d);shine(x+i+2,y-6,17,h)
  box(x+i,y+13,22,14,c,d);r(x+i+2,y+14,18,2,h)
 }
 for(let i of [0,68]){box(x+i,y+4,9,26,c);r(x+i+1,y+6,7,2,h)}
 for(let i of [10,52]){box(x+i,y+5,14,14,i===10?'#ffd058':'#fff1c4',d);r(x+i+2,y+7,10,2,cream);r(x+i+6,y+11,3,2,'#ec9361')}
}
function lounge(){
 carpet(33,221,112,72,['#a576d8','#6b4697','#e6a5ff'])
 prop(50,211,77,29,()=>sofa(50,206,'#f479a2','#a64274','#ffb8b6'))
 prop(64,254,50,19,()=>{
  wood(64,245,50,21);box(72,249,15,11,'#4b9cc4');r(73,250,13,2,cream)
  mug(90,258);plant(105,256,.53,'#ffe863')
 })
 pot(28,234,1.32,'#f2f3ce')
 prop(149,219,30,22,()=>{
  box(150,186,28,52,'#8e407a',ink,2);box(148,184,32,11,'#fe5687',ink,2)
  for(let i=151;i<177;i+=5)r(i,188,3,3,'#ffe681')
  box(152,195,24,20,'#2a2251');r(155,198,18,13,'#20426a')
  r(160,203,9,4,'#78fbaa');r(162,201,5,2,'#78fbaa');r(162,204,1,2,ink);r(166,204,1,2,ink)
  box(147,215,34,10,'#9761b9',ink,2);r(154,214,2,7,ink);oval(155,214,2,2,'#fa5147')
  r(164,218,4,2,'#55faf7');r(170,217,4,2,'#ffe46a');box(159,227,10,7,'#3b2355');r(162,229,4,1,'#ff9152')
 })
}
function kitchen(){
 prop(402,207,156,21,()=>{
  wood(402,189,156,29)
  for(let i=404;i<550;i+=22){
   box(i,204,22,22,'#369b9c','#22506a')
   r(i+2,206,18,2,'#77d2bd');r(i+13,210,6,2,cream)
  }
  box(400,186,159,20,'#ffedbf',ink,2);r(402,201,155,3,'#eaad84')
  box(415,171,28,28,'#645370',ink,2);box(417,167,24,9,'#a16259')
  r(419,169,20,2,'#efbe88');r(418,177,22,3,'#b5afb3');r(419,184,20,11,ink);mug(425,194)
  r(435,178,3,2,'#62f9b5');mug(450,197,'#ff886f');mug(460,195,'#89dbe3')
  box(474,189,30,11,'#86acc1');r(477,191,23,6,'#526b85');r(486,182,4,12,'#82789d');r(486,182,8,3,'#bacadb')
  plant(514,198,.84,'#ec9569',true)
  box(526,169,30,56,'#88b0c3',ink,2);r(528,171,25,50,'#d3e5e4');r(528,190,26,2,'#4f5681')
  r(531,179,2,8,'#515579');r(531,195,2,10,'#515579');r(540,176,7,8,'#ff8f6a');r(542,178,4,1,cream);r(545,198,6,6,'#ffcb5c')
 })
 for(let x of [426,498]){
  for(let i of [-20,20]){oval(x+i,272,9,5,shade);r(x+i-2,262,4,10,ink);oval(x+i,261,9,6,ink);oval(x+i,260,8,5,'#e56b54');oval(x+i,258,7,4,'#ffb85e')}
  prop(x-14,257,28,18,()=>{
   oval(x,273,12,4,shade);box(x-4,256,9,17,'#864253')
   oval(x,257,19,12,ink);oval(x,256,18,11,'#b75749');oval(x,253,18,11,ink);oval(x,253,17,10,'#ffbc69')
   oval(x,252,16,8,'#ffcf7f');mug(x-8,255);plant(x+7,252,.53,'#db8265')
  })
 }
 pot(548,262,1.1,cream)
}
function divider(x,y,h){
 prop(x,y,10,h,()=>{
  box(x,y-14,10,h+14,'#63618d',ink,2);r(x+2,y-11,6,h-2,'#93dbe5')
  for(let j=0;j<h-8;j+=14){r(x+2,y-9+j,6,2,'#e0f9fe');r(x+2,y-5+j,6,2,'#749abd')}
 })
}
function fountain(x,y){
 // textile compass woven into the entrance mat
 carpet(x-51,y-23,102,46,['#534999','#433476','#8c87eb'])
 for(let a of [-33,33])for(let j=-4;j<=4;j++){let s=4-Math.abs(j);r(x+a-s,y+j,s*2+1,1,'#938bed')}
 for(let j=-14;j<=14;j++){
  let s=Math.round(14/(Math.abs(j)+1)-.45)+Math.max(0,5-Math.abs(j))
  r(x-s,y+j,s*2+1,1,'#ffe282')
 }
 r(x-1,y-1,3,3,cream)
}
function paintMap(){
 panel(0,0,W,315);r(3,310,W-6,7,'#363463')
 for(let x=6;x<566;x+=16)r(x,311,3,4,'#212345')
 const woodP=['#cc815e','#f6ba7d','#f9c788','#f6bf83']
 floor(9,10,558,291,woodP)
 floor(9,46,179,93,['#d98772','#ffbf91','#ffb48a','#fcb487'])
 floor(388,46,179,93,['#7799c1','#aacbe4','#9cc4df','#a6c5e2'],true)
 floor(388,187,179,114,['#c28370','#ffe6ac','#fbd79c','#ffe2ae'],true)
 floor(9,186,179,115,['#9c6c8f','#dba5a2','#e7afa8','#e2aaa2'])
 wall(9,8,179,['#ffb078','#b2525a','#ffdf9c'])
 wall(198,8,180,['#7ad4be','#36778b','#aff6d8'])
 wall(388,8,179,['#7cb7f2','#4261aa','#abdffa'])
 for(let x of [188,378]){panel(x,2,10,124);block(x,0,10,126);divider(x,198,62)}
 for(let x of [9,388]){
  for(let i of [0,127]){
   let u=x+i
   prop(u,140,52,9,()=>{
    box(u,124,52,26,'#706997',ink,2);r(u+2,127,48,14,'#a4cde7')
    for(let k of [3,19,35]){r(u+k,127,2,14,'#4f547c');r(u+k+4,130,9,2,'#c9edfa')}
    r(u+2,125,48,2,'#ded0dc')
   })
  }
 }
 studio(96,true);studio(480,false);meeting();lounge();kitchen()
 pot(49,150,.91,cream,true);pot(527,150,.91,cream,true)
 pot(187,153,1.15,'#ffe9c0');pot(388,153,1.15,'#ffe9c0')
 fountain(288,255)
 for(let x of [13,150,396,533]){
  prop(x,292,30,12,()=>{
   wood(x,286,30,13)
   for(let k=0;k<22;k++){let u=x+3+(k*11)%25,v=281+(k*7)%12;oval(u,v,4,4,'#20454b');oval(u,v-1,3,3,['#43b66f','#258364','#8bd956'][k%3]);if(k%4===0)r(u-2,v-3,3,3,'#ffe466')}
  })
 }
 for(let x of [215,361])pot(x,289,1.38,cream,true)
 panel(1,301,251,11);panel(324,301,251,11)
 for(let a of [253,326]){box(a-3,299,6,12,'#ffc967');r(a-2,300,4,4,cream)}
 for(let i=0;i<3;i++){box(256-i*3,301+i*6,64+i*6,8,'#81799e');r(258-i*3,302+i*6,60+i*6,2,'#c4b7cb')}
}
// Hand-pixeled characters. Palette aliases keep clothes and hair independent.
const heads=[
 ['     kkkkkk     ','   kkaaaaaakk   ','  kaabbbcaaaak  ',' kaabaaaaabaaak ',' kaaaaaccaaaaak ','kacccaaaaaaacack','kccccaaccacccack',' kcddccdddcccdk ',' kcdfffffffddck ','ksddfkffkfdddsdk','ksfdfkffkfdfdfsk',' kffppffffppffk ','  kdfffddfffdk  ','    kddddddk    '],
 ['     kkkkk      ','   kkaaaaakkk   ','  kabbbabaaakk  ',' kaaaabaaabaak  ','kaaaccaaccaaaak ','kacaaaaaacaaaack','kcaacccaacccacck',' kcddffcddffdck ','kcddffffffffddck','kcsdfkffffkfdsck','kcsffkffffkffsck','kccfppffffppfcck',' kckfffddfffkck ',' kkdkddddddkdkk '],
 ['     kkkkkk     ','   kkaaaaaakk   ','  kaabbbaaaaak  ',' kaabaaaaabaaak ',' kaaaacaaaaaaak ','kacccaaacaaaccak','kcccccaaccccccak',' kcddccdddcccak ',' kkffffffffffkk ','kskkkkkkkkkkkksk','kskfbbkffkbbkfsk',' kfkkkffffkkkfk ','  kdfffddfffdk  ','    kddddddk    ']
]
const palettes=[
 ['#54304b','#a85c43','#392744','#9550ee','#d499ff','#5c2ca0'],
 ['#f47746','#ffca77','#ad3d37','#fc734d','#ffce92','#aa3b41'],
 ['#274771','#44a6ca','#182d57','#248ad6','#8eeaff','#3550a1'],
 ['#543034','#955a47','#261e39','#13b497','#8bf9be','#127070'],
 ['#51305d','#86579a','#332148','#fc688e','#ffbbcb','#ab315e'],
 ['#efac4c','#fff4a4','#a25945','#d99327','#ffe389','#9e442d'],
 ['#152b46','#3d6384','#1a1c39','#4762e5','#9bcaff','#3730ab'],
 ['#1b293a','#445870','#13132e','#0ca7bc','#83f7ff','#116285'],
 ['#b9a3df','#efcdff','#735495','#922ec6','#fcb4ff','#683089'],
 ['#f37857','#ffc092','#913755','#e54b63','#ffbc99','#a72d41'],
 ['#ffd880','#fff8b0','#ce793b','#4a7bd9','#9edfff','#27428b'],
 ['#503147','#935567','#281d38','#709e30','#b1f578','#3d661e']
]
const skins=[['#da805e','#f9a777','#ffd095','#f58476'],['#a94c36','#d77f56','#ed9967','#c4554c'],['#713342','#90493c','#b16a4c','#833946'],['#d48074','#ffb2a2','#ffdbc0','#f58886']]
const shades=['#b490ff','#ffcd96','#88dcef','#98ebbe','#fda6d1','#ffda77','#9fbaff','#70e0e8','#e7b5ff','#ffa9a0','#afd8ff','#cff891']
// Los primeros seis colores mantienen el orden de las bufandas guardadas.
const outfitColors=['','#8562ee','#23a99e','#4285e8','#e85682','#eb862d','#668f32','#f1eada','#484967']
function sprite(id,x,y,step=0,dir='down',scale=1,outfit={}){
 const [d,s,f,blush]=skins[[0,3,1,2,0,1,3,2,3,1,2,0][id]]
 let [a,b,c,m,n,l]=palettes[id],p={k:'#191933',a,b,c,d,s,f,p:blush,m,n,l,w:'#fff4d8',j:'#3f4063'}
 g.save();g.translate(Math.round(x),Math.round(y));g.scale(scale,scale)
 if(dir==='left')g.scale(-1,1)
 let back=dir==='up', side=dir==='left'||dir==='right'
 function row(lines,y){lines.forEach((line,j)=>[...line].forEach((k,i)=>{if(p[k])r(i-8,y+j,1,1,p[k])}))}
 for(let i of [-1,1]){let t=i*step;box(i*3-2,-5+Math.min(t,0),5,6+Math.min(t,0),'#353450');r(i*3-1,-1+Math.min(t*2,0),3,1,cream)}
 const shirt=outfitColors[outfit.shirt]
 if(shirt){
  p.m=shirt
  p.n='color-mix(in srgb,'+shirt+' 62%, white)'
  p.l='color-mix(in srgb,'+shirt+' 58%, #14142c)'
 }
 let dy=step?1:0
 row(['    kkllllkk    ','   kmmnnnnmmk   ','  knmmmlmmmnmk  ','  kmmmmlmmmmmk  ','  klkmmnmmklmk  ','  kdkmmnmmkddk  ','  ksklllllksk   ','   kkkkkkkkkk   '],-12-dy)
 if(back)r(-3,-10-dy,6,4,p.l)
 let top=-24-dy
 row(heads[id%3],top)
 const scarf=outfitColors[outfit.scarf],glasses=outfitColors[outfit.glasses]
 if(scarf){
  box(-6,-13-dy,12,4,scarf)
  r(3,-10-dy,3,4,scarf)
 }
 if(back){r(-6,top+6,12,7,c);r(-5,top+6,10,3,a);r(-4,top+13,8,1,p.k)}
 else if(side){r(-6,top+6,7,6,c);r(-3,top+9,3,3,p.f);r(1,top+9,5,3,p.f);r(4,top+9,1,2,p.k)}
 if(id%3===0){r(-7,top+1,14,3,m);r(-5,top,10,2,n);r(-3,top+2,4,1,'#d6a4ff');r(side?0:-7,top+4,10,1,l)}
 if(id%3===2){r(-7,top+2,1,7,n);r(6,top+2,1,7,n);r(-8,top+7,2,5,m);r(6,top+7,2,5,m)}
 if(glasses&&!back){
  for(const i of side?[2]:[-6,1]){
   r(i,top+8,5,4,p.k);r(i+1,top+9,3,2,glasses);r(i+1,top+9,1,1,'white')
  }
  r(side?-2:-1,top+9,side?4:2,1,p.k)
 }
 g.restore()
}
// Evita codificar de nuevo cada retrato al actualizar el equipo o el perfil.
const portraitCache=new Map()
function portrait(id,clear=false,outfit={},dir='down'){
 const key=[id,clear,dir,outfit.shirt||0,outfit.scarf||0,outfit.glasses||0].join(':')
 if(portraitCache.has(key))return portraitCache.get(key)
 let p=document.createElement('canvas'),old=g;p.width=32;p.height=32;g=p.getContext('2d')
 try{
  if(!clear)r(0,0,32,32,shades[id])
  sprite(id,16,29,0,dir,1,outfit)
 }finally{g=old}
 const url=p.toDataURL()
 if(portraitCache.size>=96)portraitCache.delete(portraitCache.keys().next().value)
 portraitCache.set(key,url)
 return url
}
