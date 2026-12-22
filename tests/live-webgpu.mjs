import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {compileGraph, unpackTask} from '../model/live/gpu-graph.mjs'
import {kernels} from '../model/live/gpu-kernels.mjs'

function bundle(name){
 const file=readFileSync(new URL('../docs/Live-'+name+'.bin',import.meta.url))
 let offset=4+file.readUInt32LE()
 const assets={}
 for(const [part,length] of JSON.parse(file.subarray(4,offset))){
  const data=gunzipSync(file.subarray(offset,offset+length))
  assets[part]=data.buffer.slice(data.byteOffset,data.byteOffset+data.length)
  offset+=length
 }
 assert.equal(offset,file.length)
 return assets
}

test('camera packages contain only WebGPU inference, with hands separate',()=>{
 const main=bundle('Tracking'),hands=bundle('Hands')
 assert.deepEqual(Object.keys(main).sort(),['locator','person','track','vision'])
 assert.deepEqual(Object.keys(bundle('Face')).sort(),['blend','facemesh'])
 assert.deepEqual(Object.keys(hands).sort(),['detector','hand'])
 for(const script of [main.track,main.vision,hands.detector]){
  assert.doesNotMatch(new TextDecoder().decode(script),/WebAssembly|\.wasm|importScripts|webgl/i)
 }
 assert.match(new TextDecoder().decode(main.vision),/createComputePipelineAsync/)
})

for(const mode of ['Full','Lite'])test('WebGPU graphs with Pose '+mode+' fit portable limits',()=>{
 const models={...bundle('Tracking'),...bundle('Hands'),...bundle('Face')}
 const expected={
  face_detector:[896*16,896],face_landmarks_detector:[478*3,1],face_blendshapes:[52],
  pose_detector:[2254*12,2254],pose_landmarks_detector:[39*5,1,39*3],
  hand_detector:[2016*18,2016],hand_landmarks_detector:[63,1,1,63]
 }
 for(const files of [{pose_detector:new DataView(models.person),
  pose_landmarks_detector:new DataView(bundle(mode)[mode.toLowerCase()])},unpackTask(models.hand),{
  face_detector:new DataView(models.locator),face_landmarks_detector:new DataView(models.facemesh),
  face_blendshapes:new DataView(models.blend)
 }]){
  for(const [name,view] of Object.entries(files)){
   const {bytes,weights,commands,heads}=compileGraph(view,name)
   const sizes=heads.map(parts=>parts.reduce((n,t)=>n+t.width*t.height*t.channels,0))
   assert.deepEqual(sizes,expected[name],name)
   delete expected[name]
   assert.ok(weights.every(Number.isFinite))
   assert.ok(bytes<=128*1024*1024 && weights.byteLength<=128*1024*1024)
   for(const {kernel,args,workgroups} of commands){
    assert.ok(kernels.includes('fn '+kernel+'('))
    assert.ok(workgroups>=1 && workgroups<=65535)
    assert.ok(args.length<=20 && args.every(v=>Number.isInteger(v)&&v>=0))
    assert.ok(args[0]*16<bytes && (args[2]+args[3])*16<=bytes)
   }
   for(const t of heads.flat())assert.ok((t.addr+t.size)*16<=bytes)
   if(name==='pose_landmarks_detector'){
    assert.equal(commands.at(-1).kernel,'refine')
    assert.ok(heads.flat().reduce((n,t)=>n+16*t.size,0)<2048)
   }
  }
 }
 assert.deepEqual(expected,{})
})
