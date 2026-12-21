import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Layers} from 'three'
import {warmPreview} from '../model/live/preview-setup.mjs'

function setup(){
 const meshes=[1,3,1,5].map(mask=>{
  const layers=new Layers()
  layers.mask=mask
  return {isMesh:true,layers}
 })
 const scene={traverseVisible:visit=>meshes.forEach(visit)}
 const masks=()=>meshes.map(m=>m.layers.mask)
 const original=masks()
 const compiles=[],draws=[]
 const queue={onSubmittedWorkDone:async()=>{}}
 const renderer={
  backend:{isWebGPUBackend:true,device:{queue}},
  setDrawingBufferSize(...size){this.size=size},
  async compileAsync(){compiles.push(masks())},
  render(){draws.push(masks())}
 }
 const controller=new AbortController()
 return {renderer,queue,masks,original,compiles,draws,controller,
  run:opts=>warmPreview(renderer,scene,{},controller.signal,opts)}
}

test('fast preview and model swaps compile together without partial draws',async()=>{
 const s=setup()
 await s.run({remote:true,queueMs:8})
 assert.deepEqual(s.compiles,[s.original])
 assert.deepEqual(s.draws,[])
 assert.equal(s.renderer.size,undefined)
})

test('busy preview overlaps compilation but waits for each preceding GPU draw',async()=>{
 const s=setup(),gpu=Promise.withResolvers(),second=Promise.withResolvers()
 s.queue.onSubmittedWorkDone=()=>gpu.promise
 const compile=s.renderer.compileAsync
 s.renderer.compileAsync=async()=>{
  await compile()
  if(s.compiles.length===2)second.resolve()
 }
 const ready=s.run({remote:true,queueMs:65})
 await second.promise
 assert.equal(s.draws.length,1)
 gpu.resolve()
 await ready
 assert.deepEqual(s.renderer.size,[48,48,1])
 assert.deepEqual(s.draws,s.original.map((_,i)=>s.original.map((mask,j)=>i===j?mask:0)))
 assert.deepEqual(s.masks(),s.original)
})

test('a cancelled warm-up restores all layer masks without drawing',async()=>{
 const s=setup()
 s.renderer.compileAsync=async()=>s.controller.abort()
 await assert.rejects(s.run({remote:true,queueMs:300}),{name:'AbortError'})
 assert.deepEqual(s.draws,[])
 assert.deepEqual(s.masks(),s.original)
})

test('the main thread fallback batches compilation only',async()=>{
 const s=setup()
 await s.run({remote:false})
 assert.deepEqual(s.compiles,[[1,3,1,0],[0,0,0,5]])
 assert.deepEqual(s.masks(),s.original)
 assert.deepEqual(s.draws,[])
})
