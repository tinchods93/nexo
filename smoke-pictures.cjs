const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
;(async()=>{
 const {previewData}=await import('./local.mjs')
 const {office}=await import('./server.mjs')
 const shots=fs.mkdtempSync(path.join(os.tmpdir(),'nexo-images-'))
 const planFile=path.join(shots,'plano.json')
 const app=await office({port:0,planFile,preview:previewData(planFile)})
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu']})
 const errors=[]
 try{
  async function join(name){
   const p=await b.newPage({viewport:{width:1400,height:850}})
   p.setDefaultTimeout(12000)
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto('http://127.0.0.1:'+app.port)
   if(name==='Flor')await p.check('#member')
   await p.fill('#name',name)
   await p.click('#join')
   await p.waitForFunction(()=>ready&&stage.dataset.engine?.startsWith('Phaser 4'))
   return p
  }
  const a=await join('Luz'),c=await join('Flor')
  for(const page of [a,c]){
   await page.click('#floorSwitch')
   await page.waitForFunction(()=>me.floor===1)
  }
  const sharp=require('sharp')
  const raw=Buffer.concat([Buffer.alloc(48*32*3,0x22),Buffer.alloc(48*32*3,0xf0)])
  const gif=await sharp(raw,{raw:{width:48,height:64,channels:3,pageHeight:32}}).gif({delay:[150,150]}).toBuffer()
  const post=async(page,buffer,name,mimeType)=>{
   const result=page.waitForResponse(r=>r.url().endsWith('/api/pictures'))
   await page.locator('.artUpload input').setInputFiles({name,mimeType,buffer})
   const res=await result
   assert.equal(res.status(),201,await res.text())
   await page.waitForSelector('.artPanel')
  }
  await c.click('#decorate')
  await post(c,gif,'demo.gif','image/gif')
  const info=page=>page.evaluate(()=>draftPictures.at(-1))
  const pic=await info(c)
  assert.deepEqual(pic.delays,[150,150])
  const coords=page=>page.evaluate(()=>{
   const r=document.querySelector('#world').getBoundingClientRect()
   const {W,H}=Plan.pixels(draft?draftShape:roomShape),p=(draft?draftPictures:pictures)[0]
   const sc=r.width/W
   return {x:r.x+(p.x+p.w/2)*sc,y:r.y+(p.y+p.h/2)*sc,w:p.w*sc,h:p.h*sc}
  })
  const drag=async(x,y,dx,dy)=>{
   await c.mouse.move(x,y);await c.mouse.down()
   await c.mouse.move(x+dx,y+dy,{steps:5});await c.mouse.up()
  }
  const box=await coords(c)
  await drag(box.x,box.y,39,23)
  const moved=await info(c)
  assert.notEqual(moved.x,pic.x)
  assert.notEqual(moved.y,pic.y)
  const next=await coords(c)
  await drag(next.x+next.w/2,next.y+next.h/2,34,20)
  assert.ok((await info(c)).w>moved.w)
  await c.getByLabel('Agrandar imagen').click()
  const final=await info(c)
  await c.keyboard.press('Control+z')
  assert.equal((await info(c)).w,final.w-8)
  await c.keyboard.press('Control+y')
  await c.screenshot({path:path.join(shots,'decorating.png')})
  await c.click('#publish')
  await a.waitForFunction(()=>pictures.length===1)
  assert.deepEqual(await a.evaluate(()=>pictures[0]),final)
  await c.waitForFunction(()=>!draft)
  // Tomar muestras lejos del avatar para verificar que el GIF se reproduce en el segundo cliente.
  const rect=await coords(a),seen=new Set()
  for(let i=0;i<10;i++){
   const buffer=await a.screenshot({clip:{x:Math.round(rect.x-rect.w*.4),y:Math.round(rect.y-rect.h*.4),width:6,height:6}})
   const {channels}=await sharp(buffer).stats()
   seen.add(Math.round(channels[0].mean/50))
   if(seen.size>1)break
   await a.waitForTimeout(45)
  }
  assert.ok(seen.size>1,'El GIF debe cambiar de cuadro')
  await c.reload();await c.waitForFunction(()=>ready)
  if(await c.evaluate(()=>me.floor===0))await c.click('#floorSwitch')
  await c.waitForFunction(()=>me.floor===1&&pictures.length===1)
  await c.click('#decorate')
  await c.waitForSelector('.artUpload')
  await c.waitForTimeout(250)
  const existing=await coords(c)
  await c.mouse.click(existing.x,existing.y)
  await c.waitForSelector('.artPanel')
  await c.keyboard.press('Delete')
  assert.equal(await info(c),undefined)
  const png=await sharp({create:{width:128,height:160,channels:4,background:'#f53'}}).png().toBuffer()
  await post(c,png,'prueba.png','image/png')
  await c.click('#publish')
  await a.waitForFunction(()=>pictures.length===1&&pictures[0].width===128)
  assert.equal(fs.readdirSync(path.join(shots,'decoraciones')).length,1)
  await a.click('#decorate')
  const click=async t=>a.getByText(t,{exact:true}).first().click()
  await click('Administrar')
  await click('Roles y permisos')
  await click('Permisos detallados')
  const label=a.locator('label').filter({hasText:'Subir imágenes y GIF'})
  await label.locator('input').uncheck()
  await click('Guardar permisos')
  await c.waitForFunction(()=>!nexoBridge.auth.rights.upload)
  await c.click('#decorate')
  await c.waitForSelector('.studio')
  assert.equal(await c.locator('.artUpload').count(),0)
  assert.equal(await c.evaluate(async()=> (await fetch('/api/pictures',{method:'POST',headers:{Authorization:'Bearer '+sessionStorage.session}})).status),403)
  assert.deepEqual(errors,[])
  console.log('Dos usuarios, GIF animado, arrastre, tamaño, historial, reconexión, PNG, borrado y permisos OK')
 }finally{app.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
