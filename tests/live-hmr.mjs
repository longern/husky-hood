import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHmrCapture} from '../model/live/hmr-capture.mjs'
import {personBox,fitInputs,decodeHMR} from '../model/live/hmr-pose.mjs'
import {expand} from '../model/live/hmr-expand.mjs'

const point=(x,y)=>({x,y,visibility:.99,presence:.99})
function fixture(){
 const points=Array.from({length:33},()=>point(.5,.5))
 points[0]=point(.5,.15)
 points[11]=point(.6,.28)
 points[12]=point(.4,.28)
 points[23]=point(.57,.58)
 points[24]=point(.43,.58)
 points[27]=point(.59,.92)
 points[28]=point(.41,.92)
 return points
}

test('fit 1 uses an unmirrored pixel crop, angular CLIFF conditioning, and camera focal length',()=>{
 const p=fixture()
 const box=personBox(p,640,480)
 assert.ok(box.size>400&&box.size<=480)
 p[11].x+=.001
 assert.equal(personBox(p,640,480,box),box)
 p[12].visibility=.1
 assert.equal(personBox(p,640,480),null)
 const {cam,crop_box,cliff_cond}=fitInputs({x:350,y:180,size:346.4},640,480,90)
 assert.ok(Math.abs(cam[0]-320)<1e-6)
 assert.deepEqual(cam.slice(1),[320,240])
 assert.ok(Math.abs(cliff_cond[0]-Math.atan(30/320))<1e-6)
 assert.ok(Math.abs(cliff_cond[1]-Math.atan(-60/320))<1e-6)
 assert.ok(Math.abs(cliff_cond[2]-1.125)<1e-6)
 assert.deepEqual(crop_box,[134,-36,432,432])
})

test('MHR70 uses real shoulders, mirrored wrists and ignores inferred legs outside the frame',()=>{
 const points=fixture(),xy=new Float32Array(140),xyz=new Float32Array(210)
 const set=(idx,x,y,z=0)=>{
  xy.set([x*1000,y*1000],2*idx)
  xyz.set([2*x-1,2*y-1,z],3*idx)
 }
 for(let i=0;i<70;i++)set(i,.5,.5)
 set(5,.6,.28,-.07);set(6,.4,.28,.07)
 set(9,.57,.58);set(10,.43,.58)
 set(62,.75,.35);set(41,.24,.4)
 set(11,.57,.77);set(12,.43,.77)
 set(13,.59,.92);set(14,.41,.92)
 const solve=()=>decodeHMR({xy,xyz,translation:[0,0,1.3]},points,1000,1000,{},1)
 const b=solve()
 assert.ok(b.yaw>.25&&b.hip&&b.legs.every(Boolean))
 assert.equal(b.wrists.left.x,.24)
 assert.equal(b.wrists.right.x,.75)
 points[28].y=1.03
 assert.equal(solve().legs[0],null)
 xy[10]=100
 assert.equal(solve(),null)
 xyz[0]=NaN
 assert.throws(solve,/Invalid InstantHMR/)
})

test('the pinned graph expander widens only FP16 constants including nested field lengths',()=>{
 const raw=Uint8Array.of(58,12,42,10,16,10,74,6,0,60,0,192,1,0)
 const out=expand(raw.buffer)
 assert.equal(out.stats.weights,6)
 assert.deepEqual([...new Uint8Array(out.buffer,0,8)],[58,18,42,16,16,1,74,12])
 assert.deepEqual([...new Float32Array(out.buffer,8)],[1,-2,2**-24])
})

test('published HMR worker has no bundled weights and requires the WebGPU execution provider',()=>{
 const pkg=readFileSync(new URL('../docs/Live-HMR.bin',import.meta.url))
 const start=4+pkg.readUInt32LE()
 assert.deepEqual(JSON.parse(pkg.subarray(4,start)),[['hmr',pkg.length-start]])
 assert.ok(pkg.length<30000)
 const worker=gunzipSync(pkg.subarray(start)).toString()
 assert.match(worker,/instanthmr-medium-commercial-fit1\.onnx/)
 assert.match(worker,/executionProviders:\["webgpu"\]/)
 assert.match(worker,/disable_cpu_ep_fallback:"1"/)
 assert.match(worker,/SHA-256/)
 assert.doesNotMatch(worker,/getUserMedia|FormData/)
})

test('opt-in waits for the camera, keeps Lite until a valid pose, cancels and rejects late results',async t=>{
 const workers=[],reads=[],results=[],root={dataset:{}}
 const fields={bodyStatus:{},bodyModel:{value:'lite'},hmrInfo:{},lens:{value:'68'}}
 const old=globalThis.Worker
 globalThis.Worker=class {
  constructor(){workers.push(this)}
  postMessage(input){this.last=input}
  terminate(){this.stopped=true}
  respond(data){this.onmessage({data})}
 }
 const capture=createHmrCapture(root,k=>fields[k],async(signal,type)=>{
  reads.push({signal,type})
  return {hmr:'test'}
 },b=>results.push(b),()=>{},()=>{})
 t.after(()=>{capture.stop();if(old)globalThis.Worker=old;else delete globalThis.Worker})
 const toggle=async value=>{fields.bodyModel.value=value;await fields.bodyModel.onchange()}
 await toggle('hmr')
 assert.equal(reads.length,0)
 capture.start()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(reads[0].type,'hmr')
 const w=workers[0]
 assert.ok(w.last.init)
 capture.sample({b:'lite'},1)
 w.respond({ready:'FP32'})
 assert.ok(capture.needsFrame)
 capture.sample({frame:{},b:'lite',points:[],time:12},2)
 assert.equal(w.last.lens,68)
 assert.equal(capture.needsFrame,false)
 assert.equal(capture.frameInterval(performance.now()),0)
 assert.ok(capture.frameInterval(performance.now()+800)>100)
 w.respond({b:'fit1',time:12})
 assert.equal(root.dataset.bodyModel,'hmr')
 assert.equal(capture.frameInterval(performance.now()+800),0)
 capture.sample({b:'lite'},3)
 assert.deepEqual(results,['lite','lite','fit1'])
 await toggle('lite')
 assert.ok(w.stopped&&reads[0].signal.aborted)
 w.respond({b:'old',time:14})
 capture.sample({b:'lite'},4)
 assert.deepEqual(results,['lite','lite','fit1','lite'])
 assert.equal(root.dataset.bodyModel,'lite')
 await toggle('hmr')
 capture.stop()
 assert.ok(reads[1].signal.aborted&&workers[1].stopped)
 assert.equal(root.dataset.bodyModel,undefined)
})
