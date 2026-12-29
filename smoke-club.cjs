const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
;(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nexo-club-'))
 const {previewData}=await import('./local.mjs')
 const {office}=await import('./server.mjs')
 const planFile=path.join(dir,'plano.json')
 const app=await office({port:0,planFile,preview:previewData(planFile)})
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu']})
 const errors=[]
 const a=await b.newPage({viewport:{width:1600,height:950}})
 const read=()=>JSON.parse(fs.readFileSync(planFile)).world
 try{
  a.setDefaultTimeout(9000)
  a.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,380))})
  a.on('dialog',d=>d.accept())
  await a.goto('http://127.0.0.1:'+app.port)
  const enter=async()=>{
   await a.fill('#name','Prueba');await a.click('#join')
   await a.waitForFunction(()=>ready&&stage.dataset.engine?.startsWith('Phaser 4'))
  }
  await enter()
  const btn=name=>a.getByRole('button',{name,exact:true})
  await a.click('#tools .nxTools').then(()=>a.click('#build'))
  await a.waitForSelector('.inspector')
  assert.equal(await a.locator('.inspector details[open]').count(),0)
  await a.locator('summary').filter({hasText:'Salón '}).first().click()
  await btn('Preparar campus de 11 puestos').click()
  assert(await btn("Publicar plano").isEnabled(),await a.locator(".changes").innerText())
  await a.click('#publish')
  await a.waitForFunction(()=>!draft&&roomShape.w===40)
  const room=read().rooms[0]
  assert.equal(Object.values(room.spaces).filter(s=>s.kind==='office').length,11)
  assert.equal(room.items.filter((c,i)=>room.areas[i]===6&&Math.floor(-c/1000)===6).length,12)
  assert.equal(Object.values(room.details).filter(f=>f.parts.filter(c=>Math.floor(-c.code/1000)===21).length===2).length,11)
  assert(room.meetings.includes(6)&&room.meetings.includes(17))
  await a.reload()
  await a.waitForFunction(()=>ready&&roomShape.w===40)
  await a.click('#tools .nxTools');await btn('Decorar').click()
  await btn('Ver plano completo').click()
  await a.waitForTimeout(450)
  const pos=async(x,y)=>{
   const rect=await a.locator('#world').boundingBox()
   return [rect.x+(x*32+16)*rect.width/1280,rect.y+(y*32+60)*rect.height/836]
  }
  const tile=async(x,y,mod)=>{
   if(mod)await a.keyboard.down(mod)
   await a.mouse.click(...await pos(x,y))
   if(mod)await a.keyboard.up(mod)
  }
  const trace=async(x,y,toX,toY)=>{
   await a.mouse.move(...await pos(x,y))
   await a.mouse.down();await a.mouse.move(...await pos(toX,toY),{steps:6})
  }
  // Escritorio de tres casillas y silla inmediatamente debajo.
  await tile(2,8,'Control');await tile(2,9,'Control')
  assert.equal(await a.evaluate(()=>selected.length),4)
  await tile(2,9,'Meta');assert.equal(await a.evaluate(()=>selected.length),3)
  await tile(2,9,'Meta')
  await trace(2,8,2,9)
  assert(await a.evaluate(()=>ghost?.group.parts.length===2&&previewValid))
  await a.mouse.up()
  assert(await a.evaluate(()=>draftDetails[361]?.parts.length===6&&Plan.part(draftItems[402])?.key===6&&!draftItems[321]))
  await a.keyboard.press('Control+d')
  // La primera copia colisiona con el grupo original. Se puede reintentar.
  await tile(1,9)
  assert(await a.evaluate(()=>!draftItems[321]&&draftItems[361]&&selected.length===4))
  await tile(12,5)
  assert(await a.evaluate(()=>draftDetails[212]?.parts.length===6&&draftItems[253]&&draftItems[361]))
  await btn('Eliminar grupo').click()
  assert(await a.evaluate(()=>!draftItems[212]&&!draftItems[253]&&draftItems[361]))
  await a.keyboard.press('Control+z')
  assert(await a.evaluate(()=>draftDetails[212]?.parts.length===6&&draftItems[253]))
  await a.keyboard.press('Control+z');await a.keyboard.press('Control+z')
  assert(await a.evaluate(()=>draftItems[321]&&!draftItems[361]&&!draftItems[212]))
  await a.keyboard.press('Escape')
  console.log('Mover con solapamiento, copiar, rechazar colisión, borrar y deshacer OK')

  await btn('Cerrar decoración').click()
  await a.click('#tools .nxTools');await a.click('#build')
  await a.waitForTimeout(400)
  await tile(1,8);await tile(2,9,'Control')
  await btn('Duplicar grupo').click()
  await tile(12,5)
  assert(await a.evaluate(()=>draftDetails[212]?.parts.length===6&&draftItems[253]))
  await a.keyboard.press('Delete')
  assert(await a.evaluate(()=>!draftItems[212]&&!draftItems[253]&&draftItems[321]))
  assert.deepEqual(errors,[])
  console.log('Campus de 11 puestos, grupos en Construcción y Decoración OK')
 }finally{await b.close();app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
