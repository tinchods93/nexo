const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
;(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexo-campus-'))
 const {previewData}=await import('./local.mjs')
 const {office}=await import('./server.mjs')
 const planFile=path.join(dir,'plano.json')
 if(process.env.CAMPUS_COPY)fs.copyFileSync(process.env.CAMPUS_COPY,planFile)
 const app=await office({port:0,planFile,preview:previewData(planFile)})
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu']})
 const errors=[]
 const a=await b.newPage({viewport:{width:1600,height:950}})
 const read=()=>JSON.parse(fs.readFileSync(planFile)).world
 try{
  a.setDefaultTimeout(5500)
  a.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,380))})
  a.on('dialog',d=>d.accept())
  await a.goto('http://127.0.0.1:'+app.port)
  const enter=async()=>{
   await a.fill('#name','Prueba');await a.click('#join')
   await a.waitForFunction(()=>ready&&stage.dataset.engine?.startsWith('Phaser 4'))
  }
  await enter()
  const btn=name=>a.getByRole('button',{name,exact:true})
  await a.click('#build')
  await a.waitForSelector('.inspector')
  assert.equal(await a.locator('.inspector details[open]').count(),0)
  await a.locator('summary').filter({hasText:'Salón '}).first().click()
  await btn('Preparar 15 oficinas').click()
  console.log(await a.locator('.changes').innerText())
  await a.click('#publish')
  await a.waitForFunction(()=>!draft&&roomShape.w===40)
  const room=read().rooms[0]
  assert.equal(room.alto,24)
  assert.equal(Object.values(room.spaces).filter(s=>s.kind==='office').length,15)
  assert.equal(room.items.filter((c,i)=>room.areas[i]===6&&Math.floor(-c/1000)===6).length,12)
  assert.equal(Object.values(room.details).filter(f=>f.parts.filter(c=>Math.floor(-c.code/1000)===21).length===2).length,15)
  // Comprobar con el servidor que las doce sillas son alcanzables y se pueden ocupar a la vez.
  const {social}=await import('./social.mjs'),Plan=require('./public/plan.js')
  const users=new Map(),space=social({users,saved:read(),send(){},syncChat(){}})
  const size=Plan.of(room)
  for(const [seat,code] of room.items.entries()){
   if(room.areas[seat]!==6||Plan.part(code)?.key!==6)continue
   const [cx,cy]=Plan.center(seat,size)
   const person={id:'seat-'+seat,floor:0}
   for(const i of [seat-40,seat+40,seat-41,seat-39,seat+39,seat+41]){
    const [x,y]=Plan.center(i,size)
    if(room.areas[i]!==6||Math.hypot(x-cx,y-cy)>48||!space.allowed(person,x,y))continue
    Object.assign(person,{x,y});break
   }
   assert.ok(person.x,'Sin acceso a la silla '+seat)
   users.set(person.id,{person,ws:person.id});space.join(person)
   assert.equal(space.zone(person),6)
   space.handle(person,{type:'sit',seat})
   assert.equal(person.sitting,seat)
  }
  assert.equal(users.size,12)
  console.log('Doce sillas accesibles y ocupadas en la sala de equipo')
  if(process.env.CAMPUS_COPY)fs.writeFileSync('.preview/campus-ready.json',JSON.stringify(room))
  await a.reload()
  await a.waitForFunction(()=>ready&&stage.dataset.engine?.startsWith('Phaser 4'))
  await a.waitForFunction(()=>ready&&roomShape.w===40)
  const shot=async name=>{
   if(!process.env.CAMPUS_COPY)return
   await a.waitForTimeout(400)
   await a.screenshot({path:'.preview/'+name+'.png'})
  }
  if(process.env.CAMPUS_COPY)fs.writeFileSync('.preview/planta.png',Buffer.from(await a.evaluate(()=>sceneArt().toDataURL().split(',')[1]),'base64'))
  await shot('entrada')
  const spawn=await a.evaluate(()=>[me.x,me.y])
  const visit=async (x,y)=>{
   await a.evaluate(([x,y])=>walkTo(x,y),[x,y])
   await a.waitForFunction(([x,y])=>Math.hypot(me.x-x,me.y-y)<6&&!me.path.length,[x,y],{timeout:16000})
  }
  await visit(...Plan.center(11*40+19,size))
  await shot('patio')
  await visit(...spawn)
  for(const [column,divider,zone] of [[4,6,19],[35,33,20]]){
   for(let y=21;y<=23;y++)assert.equal(Plan.part(room.items[y*size.w+divider])?.key,71)
   const dest=Plan.center(size.w*21+column,size)
   const route=await a.evaluate(([x,y])=>{
    walkTo(x,y)
    return [...new Set(me.path.map(([x,y])=>areas[Plan.index(x,y,roomShape)]))]
   },dest)
   assert.ok(route.includes(zone)&&!route.includes(1)&&!route.includes(3),'Recorrido por zonas '+route)
   await a.waitForFunction(([x,y])=>Math.hypot(me.x-x,me.y-y)<6&&!me.path.length,dest,{timeout:16000})
   await shot('acceso-'+zone)
   await visit(...spawn)
  }
  console.log('Accesos desde el pasillo a Sol y Turquesa sin cruzar living ni cocina')
  await a.click('#build')
  await btn('Decoración').click()
  const tile=async(x,y,hover=false)=>{
   const rect=await a.locator('#world').boundingBox()
   await a.mouse[hover?'move':'click'](rect.x+(x*32+16)*rect.width/1280,rect.y+(y*32+60)*rect.height/836)
  }
  // Navegar por el plano no debe mover objetos ni perder la selección.
  const fitted=await a.locator('#world').boundingBox()
  await btn('Acercar plano').click()
  await a.waitForFunction(w=>world.clientWidth>w*1.2,fitted.width)
  const beforePan=await a.locator('#world').boundingBox()
  await btn('Mover plano').click()
  await a.mouse.move(400,350)
  await a.mouse.down()
  await a.mouse.move(460,350,{steps:4})
  await a.mouse.up()
  await a.waitForFunction(x=>world.getBoundingClientRect().x>x+50,beforePan.x)
  await btn('Ver plano completo').click()
  await a.waitForFunction(w=>world.clientWidth===w,fitted.width)
  assert(await a.evaluate(()=>!window.Nexo.dirty&&!selected.length))
  const tree=room.items.findIndex(c=>Plan.part(c)?.key===59)
  assert.ok(tree>=0)
  await tile(tree%40+1,Math.floor(tree/40)+1)
  await a.getByText('Árbol con banco circular',{exact:true}).waitFor()
  await btn('Eliminar objeto').click()
  await a.waitForFunction(i=>!draftItems[i],tree)
  await btn('↶ Deshacer').click()
  await a.waitForFunction(i=>Plan.part(draftItems[i])?.key===59,tree)
  await tile(3,1)
  await btn('Monitor · 2').click()
  const second=await a.evaluate(()=>highlight.x)
  await btn('Monitor · 1').click()
  assert(await a.evaluate(x=>highlight.x!==x&&!selected.length,second))
  await a.keyboard.down('Delete')
  await a.keyboard.down('Delete')
  await a.keyboard.up('Delete')
  assert(await a.evaluate(()=>!highlight&&selected.includes(42)))
  await btn('Monitor · 1').waitFor()
  await btn('Eliminar objeto').waitFor()
  await a.keyboard.press('Escape')
  await btn('Monitor').click()
  await tile(3,1,true)
  await a.waitForFunction(()=>ghost?.code===-21000&&previewValid)
  await shot('constructor')
  await tile(3,1)
  await a.click('#publish')
  await a.waitForFunction(()=>!draft)
  assert.equal(read().rooms[0].details[42].parts.length,6)
  await a.click('#floorSwitch')
  await a.waitForFunction(()=>me.floor===1)
  await a.click('#floorSwitch')
  await a.waitForFunction(()=>!me.floor)
  assert.deepEqual(errors,[])
  console.log('Planta editable, accesorios, persistencia y regreso desde Taller OK')
 }catch(e){
  console.log(await a.locator('.changes').allInnerTexts())
  console.log(await a.evaluate(()=>[typeof ready,typeof roomShape==='object'&&roomShape,document.body.innerText.slice(-370)]))
  throw e
 }finally{await b.close();await app.close()}
})().catch(e=>{console.error(e);process.exit(1)})
