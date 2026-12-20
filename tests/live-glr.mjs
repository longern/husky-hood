import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {measureGLR,refineFace} from '../model/live/glr-face.mjs'
import {createGlrCapture} from '../model/live/glr-capture.mjs'
import {assetReader} from '../model/live/remote-assets.mjs'
import {createFaceDriver} from '../model/live/face-motion.mjs'

const raw={l:.04,r:.04,gx:0,gy:0,jaw:.025,stretch:.05,round:.05,yaw:0,pitch:.04,roll:0}
function fixture({closed=false,open=false,look=0,tilt=0}={}){
 const xy=new Float32Array(1458),v=new Float32Array(729).fill(1)
 const point=(i,x,y)=>{
  xy[2*i]=224+x*Math.cos(tilt)-y*Math.sin(tilt)
  xy[2*i+1]=200+y*Math.cos(tilt)+x*Math.sin(tilt)
 }
 for(const [cx,first,iris] of [[60,170,291],[-60,541,647]]){
  const gap=closed&&cx>0?0:10
  const sign=Math.sign(cx)
  point(first+5,cx+sign*25,0);point(first+16,cx-sign*25,0)
  for(const i of [first,first+1,first+2,first+13])point(i,cx,-gap/2)
  for(const i of [first+10,first+9,first+8,first+7])point(i,cx,gap/2)
  for(let i=iris;i<iris+8;i++)point(i,cx+look,0)
 }
 point(602,-50,100);point(232,50,100)
 for(const i of [226,227,597])point(i,0,100)
 for(const i of [233,234,603])point(i,0,open?148:100)
 return {xy,v,dense:measureGLR(xy,v)}
}

test('dense eyelids, iris and lips drive the existing selfie VRM channels under head roll',()=>{
 const home=fixture().dense
 const moving=fixture({closed:true,open:true,look:4,tilt:.7}).dense
 const face=refineFace(raw,moving,home,raw,1)
 assert.ok(face.l>.6&&face.r<.1)
 assert.ok(face.gx<-.15&&Math.abs(face.gy)<.001)
 assert.ok(face.jaw>.48)
 const drive=createFaceDriver()
 let live
 for(let i=0;i<15;i++)live=drive(face,raw,1/30,.38,1.2)
 assert.ok(live.expressions.blinkRight>.95&&live.expressions.blinkLeft<.01)
 assert.ok(live.expressions.lookRight>.1&&live.expressions.aa>.3)
 assert.equal(face.yaw,raw.yaw)
 const pucker=refineFace(raw,{...home,width:home.width*.77},home,raw,1)
 assert.ok(pucker.round>.28)
})

test('invalid, occluded and stale GLR samples cannot overwrite the base estimate',()=>{
 const {xy,v}=fixture({closed:true})
 v[170]=80000
 const sample=measureGLR(xy,v)
 assert.equal(refineFace(raw,sample,null,raw,1).l,raw.l)
 assert.equal(refineFace(raw,sample,null,raw,0),raw)
 v.fill(9000)
 assert.equal(measureGLR(xy,v),null)
 xy[0]=NaN
 assert.throws(()=>measureGLR(xy,v),/Invalid GLR/)
})

test('GLR runs only on request, keeps a single crop, rejects late frames and stops independently',async t=>{
 t.mock.method(performance,'now',()=>2000)
 const workers=[],reads=[],root={dataset:{}}
 const fields={faceModel:{value:'mediapipe'},faceStatus:{},glrInfo:{}}
 const old=globalThis.Worker
 globalThis.Worker=class {
  constructor(){workers.push(this)}
  postMessage(data){this.last=data}
  terminate(){this.stopped=true}
  reply(data){this.onmessage({data})}
 }
 const capture=createGlrCapture(root,k=>fields[k],async(signal,type)=>{
  reads.push({signal,type});return {glr:'test'}
 },()=>{})
 t.after(()=>{capture.stop();if(old)globalThis.Worker=old;else delete globalThis.Worker})
 const toggle=async value=>{fields.faceModel.value=value;await fields.faceModel.onchange()}
 await toggle('glr')
 assert.equal(reads.length,0)
 capture.start()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(reads[0].type,'glr')
 const w=workers[0]
 assert.ok(w.last.init)
 assert.equal(root.dataset.faceModel,'mediapipe')
 w.reply({ready:true})
 assert.ok(capture.needsFrame)
 const time=performance.now()
 capture.sample({crop:{},f:raw,time})
 assert.equal(capture.needsFrame,false)
 w.reply({sample:fixture().dense,time})
 capture.calibrate(time)
 assert.equal(root.dataset.faceModel,'glr')
 const sample=fixture({closed:true,open:true,look:4}).dense
 capture.sample({crop:{},f:raw,time:time+30})
 w.reply({sample,time:time+30})
 assert.ok(capture.refine(raw,raw,time+60).l>.6)
 assert.equal(capture.refine(raw,raw,time+330),raw)
 capture.sample({crop:{},f:raw,time:time+70})
 capture.sample({f:null,time:time+100})
 w.reply({sample,time:time+70})
 assert.equal(capture.refine(raw,raw,time+115),raw)
 await toggle('mediapipe')
 assert.ok(reads[0].signal.aborted&&w.stopped)
 w.reply({sample,time})
 assert.equal(root.dataset.faceModel,'mediapipe')
 await toggle('glr')
 const slow=workers[1]
 slow.reply({ready:true})
 const now=performance.now()
 for(let i=4;i>0;i--){
  const oldTime=now-300*i
  capture.sample({crop:{},f:raw,time:oldTime})
  slow.reply({sample,time:oldTime})
  assert.equal(capture.refine(raw,raw,now),raw)
 }
 assert.ok(slow.stopped)
 assert.equal(fields.faceModel.value,'mediapipe')
 assert.match(fields.faceStatus.textContent,/延迟过高/)
 await toggle('glr')
 capture.stop()
 assert.equal(root.dataset.faceModel,undefined)
 assert.ok(workers[2].stopped)
})

test('optional GLR package pins assets and contains no weights or camera access',()=>{
 const pkg=readFileSync(new URL('../docs/Live-GLR.bin',import.meta.url))
 const start=4+pkg.readUInt32LE()
 assert.deepEqual(JSON.parse(pkg.subarray(4,start)),[['glr',pkg.length-start]])
 assert.ok(pkg.length<40000)
 const worker=gunzipSync(pkg.subarray(start)).toString()
 assert.match(worker,/huggingface\.co\/google\/glr-v4\/resolve\/[0-9a-f]{40}\/v4_0\/tflite\/glr_head_small/)
 assert.match(worker,/accelerator:"webgpu"/)
 assert.match(worker,/SHA-256/)
 assert.doesNotMatch(worker,/getUserMedia|FormData/)
})

test('bad cached content gets replaced and a second visit uses verified bytes offline',async t=>{
 let item=new Response('corrupt'),downloads=0
 const url='https://example.test/glr',data=new Uint8Array([1,2,3])
 const files={net:[url,3,createHash('sha256').update(data).digest('hex')]}
 const cache={async match(){return item?.clone()},async delete(){item=null},async put(_,value){item=value}}
 const saved=globalThis.caches
 globalThis.caches={open:async()=>cache}
 t.after(()=>{if(saved)globalThis.caches=saved;else delete globalThis.caches})
 t.mock.method(globalThis,'fetch',async()=>{downloads++;return new Response(data)})
 const run=async()=> (await assetReader('test',files,()=>{}))('net')
 assert.deepEqual(await run(),data)
 assert.deepEqual(await run(),data)
 assert.equal(downloads,1)
 item=null
 files.net[2]='bad'
 await assert.rejects(run(),/Invalid digest/)
 assert.equal(item,null)
})
