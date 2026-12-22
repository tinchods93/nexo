import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import sharp from 'sharp'
import {effective,initial,updateRights} from '../permissions.mjs'
import {encodePicture,pictureService,validatePictures} from '../pictures.mjs'
import Plan from '../public/plan.js'

const rights=effective(initial(),'ana',false)
const room={id:1,cells:Array(144).fill(1),areas:Array(144).fill(0),spaces:{1:{owner:'ana'},2:{owner:'luz'}}}
room.areas[0]=1;room.areas[1]=2
const shape={from:Plan.base,to:Plan.base,dx:0,dy:0}
const a={id:'a',x:1,y:50,w:31,h:12,width:31,height:12,cols:1,delays:[]}
const art={staged:(id,user,floor)=>id==='a'&&user==='ana'&&floor===1?{meta:a}:undefined}
test('Subidas por rol y excepción individual, también al guardar el plano',()=>{
 const policy=updateRights(initial(),{role:'Miembro',member:'ana',rev:0,rules:{upload:false}},new Set(['ana']))
 assert.equal(effective(policy,'ana',false).upload,false)
 assert.equal(effective(policy,'luz',false).upload,true)
 assert.equal(policy.roles.Invitado.upload,false)
 assert.throws(()=>validatePictures(room,room,[a],shape,'ana',effective(policy,'ana',false),art),/permiso/)
 assert.throws(()=>validatePictures(room,room,[a],shape,'luz',rights,art),/borrador/)
 assert.throws(()=>validatePictures(room,room,[a,a],shape,'ana',rights,art))
 const [valid]=validatePictures(room,room,[{...a,cols:99999,url:'externa'}],shape,'ana',rights,art)
 assert.deepEqual(valid,a)
})
test('Se valida cada borde, la posición original y la final, incluso al eliminar o desplazar el salón',()=>{
 const before={...room,pictures:[a]}
 const change=(item,user='ana')=>validatePictures(before,room,item,shape,user,rights,art)
 assert.throws(()=>change([{...a,w:32}]),/espacio/)
 assert.throws(()=>change([{...a,x:-1}]))
 assert.throws(()=>change([{...a,x:1.2}]))
 assert.throws(()=>change([],'luz'),/espacio/)
 assert.throws(()=>change([{...a,x:36}],'luz'),/espacio/)
 assert.deepEqual(change([a],'luz'),[a])
 assert.deepEqual(change([]),[])
 assert.equal(validatePictures(before,room,undefined,{...shape,dx:1},'ana',rights,art)[0].x,33)
 const base={...room,id:0,areas:Array(144).fill(0),spaces:{4:{owner:'luz'}}}
 assert.throws(()=>validatePictures(base,base,[{...a,x:189}],shape,'ana',rights,{staged:()=>({meta:a})}))
})
test('El servidor rechaza archivos inválidos y preserva la duración y el canal alfa de un GIF',async()=>{
 await assert.rejects(encodePicture(Buffer.from('<svg/>')))
 await assert.rejects(encodePicture(Buffer.alloc(5242881)))
 await assert.rejects(encodePicture(Buffer.from('GIF89a')))
 const input=Buffer.concat([Buffer.alloc(20*10*4,255),Buffer.alloc(20*10*4)])
 const file=await sharp(input,{raw:{width:20,height:20,channels:4,pageHeight:10}}).gif({delay:[120,230]}).toBuffer()
 const {meta,data}=await encodePicture(file)
 assert.deepEqual(meta.delays,[120,230])
 const info=await sharp(data).metadata()
 assert.equal(info.format,'webp')
 assert.equal(info.width,40)
 assert.equal(info.height,10)
 assert.ok(info.hasAlpha)
})
test('Solo el autor ve el borrador. Se guarda con el salón y se retira al borrarlo',async()=>{
 const files=new Map()
 const db={putPicture:(id,data)=>files.set(id,data),getPicture:id=>files.get(id),removePictures:async ids=>ids.forEach(id=>files.delete(id))}
 const service=pictureService({db})
 const png=await sharp({create:{width:900,height:450,channels:3,background:'#fa3'}}).png().toBuffer()
 const req=Object.assign(Readable.from([png]),{headers:{}})
 const p={id:'ana',floor:1},other={id:'luz',floor:1}
 const meta=await service.upload(req,p)
 assert.equal(meta.width,768)
 assert.equal(files.size,0)
 assert.ok(service.read(meta.id,p,room))
 assert.equal(service.read(meta.id,other,room),null)
 const before={rooms:{1:room}},after={rooms:{1:{...room,pictures:[meta]}}}
 await service.commit(before,after,async()=>assert.equal(files.size,1))
 assert.ok(service.read(meta.id,other,after.rooms[1]))
 assert.equal(service.read(meta.id,p,room),null)
 await service.commit(after,before,async()=>{})
 assert.equal(files.size,0)
})
