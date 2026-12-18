import test from 'node:test'
import assert from 'node:assert/strict'
import Plan from '../public/plan.js'

const catalog=new Map([[1,{tipo:'mueble',ancho:2,alto:1,caminable:false,escritorio:true}],[2,{tipo:'piso',ancho:1,alto:1,caminable:true}],[3,{tipo:'objeto',ancho:1,alto:1,caminable:true}]])
const empty=()=>Array(144).fill(0)

test('capas del catálogo: bloqueo, escritorios y planos viejos',()=>{
 const cells=Array(144).fill(1)
 const items=empty();items[20]=1;items[40]=3;items[60]=99
 const {blocked,desks}=Plan.cover(items,catalog)
 assert.deepEqual([...blocked],[20,21])
 assert.deepEqual([...desks],[20])
 assert.equal(Plan.cover(undefined,catalog).blocked.size,0)
 const tiles=empty();tiles[5]=2;tiles[6]=1
 const layers=Plan.cleanLayers(cells,tiles,items,catalog)
 assert.equal(layers.items[60],0,'código desconocido se descarta')
 assert.equal(layers.tiles[5],2);assert.equal(layers.tiles[6],0,'un mueble no es piso')
 assert.deepEqual(Plan.cleanLayers(cells,null,null,catalog),{tiles:empty(),items:empty()})
 const overlap=empty();overlap[20]=1;overlap[21]=3
 assert.equal(Plan.cleanLayers(cells,null,overlap,catalog),null)
 const edge=empty();edge[17]=1
 assert.equal(Plan.cleanLayers(cells,null,edge,catalog),null,'no entra en el borde')
 const door=empty();door[Plan.start]=3
 assert.equal(Plan.cleanLayers(cells,null,door,catalog),null)
 const onDesk=[...cells];onDesk[20]=11
 assert.equal(Plan.cleanLayers(onDesk,null,items,catalog),null,'no tapa muebles dibujados')
 // Una pared del catálogo que corta el salón invalida el plano.
 const walls=empty();for(let x=0;x<18;x++)walls[x+18*4]=5
 const wide=new Map([[5,{tipo:'pared',ancho:1,alto:1,caminable:false}]])
 assert.equal(Plan.valid(cells,undefined,Plan.cover(walls,wide).blocked),false)
 assert.equal(Plan.valid(cells,undefined,Plan.cover(items,catalog).blocked),true)
})
