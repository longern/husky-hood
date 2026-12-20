import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {measureGLR,solveGLR} from '../model/live/glr-face.mjs'
import {createGlrCapture} from '../model/live/glr-capture.mjs'
import {assetReader} from '../model/live/remote-assets.mjs'
import {createFaceDriver} from '../model/live/face-motion.mjs'

// Project a rigid reference into the same 448 px crop as the GLR tensor.
// Expression points move independently of the nose and cranial anchors.
function fixture({closed=false,open=false,look=0,tilt=0,yaw=0,pitch=0,tip=0,side=0}={}){
 const xy=new Float32Array(1458),v=new Float32Array(729).fill(10000)
 const point=(i,x,y,z=0)=>{
  const u=x*Math.cos(tilt)-y*Math.sin(tilt),h=-y*Math.cos(tilt)-x*Math.sin(tilt)
  xy[2*i]=224+u*Math.cos(yaw)+(h*Math.sin(pitch)+z*Math.cos(pitch))*Math.sin(yaw)
  xy[2*i+1]=180-h*Math.cos(pitch)+z*Math.sin(pitch)
  v[i]=1
 }
 for(const [i,x,y,z] of [[3,0,-17,19],[0,0,-26,25],[1,0,-36,31],[8,0,-43,25],
   [5,0,4,11],[6,0,13,10],[67,0,50,1],[71,23,-37,11],[455,-23,-37,11],
   [72,18,-43,13],[456,-18,-43,13],[53,24,-24,5],[438,-24,-24,5],
   [54,37,-30,1],[439,-37,-30,1],[16,61,-16,-19],[402,-61,-16,-19],
   [60,69,0,-32],[445,-69,0,-32],[64,40,41,-7],[449,-40,41,-7]])point(i,2*x,-2*y,2*z)
 for(const [cx,first,iris] of [[62,170,291],[-62,541,647]]){
  const gap=closed&&cx>0?0:10
  const sign=Math.sign(cx)
  point(first+5,cx+sign*26,0);point(first+16,cx-sign*26,0,14)
  for(const i of [first,first+1,first+2,first+13])point(i,cx,-gap/2)
  for(const i of [first+10,first+9,first+8,first+7])point(i,cx,gap/2)
  for(let i=iris;i<iris+8;i++)point(i,cx+look,0)
 }
 point(43,64,-20);point(428,-64,-20)
 point(602,-50,100);point(232,50,100)
 for(const i of [226,227,597])point(i,0,100)
 for(const i of [233,234,603])point(i,0,open?148:100)
 point(372,0,108)
 for(const i of [382,384,394,724,722])point(i,side,open?145+tip:100)
 return {xy,v,dense:measureGLR(xy,v)}
}

test('GLR independently solves head rotation, winks, gaze and mouth under roll',()=>{
 const home=fixture().dense
 const moving=fixture({closed:true,open:true,look:4,tilt:.7}).dense
 const face=solveGLR(moving,home)
 assert.ok(face.l>.6&&face.r<.1)
 assert.ok(face.gx<-.15&&Math.abs(face.gy)<.001)
 assert.ok(face.jaw>.48)
 assert.ok(Math.abs(face.roll+.7)<.001)
 const drive=createFaceDriver()
 let live
 for(let i=0;i<15;i++)live=drive(face,solveGLR(home,home),1/30,.38,1.2)
 assert.ok(live.expressions.blinkRight>.95&&live.expressions.blinkLeft<.01)
 assert.ok(live.expressions.lookRight>.1&&live.expressions.aa>.3)
 for(const yaw of [-.7,0,.55])for(const pitch of [-.3,.28]){
  const f=solveGLR(fixture({yaw,pitch,tilt:-.25}).dense,home)
  assert.ok(Math.abs(f.yaw-yaw)<.002&&Math.abs(f.pitch-pitch)<.002&&Math.abs(f.roll-.25)<.002)
 }
 assert.ok(solveGLR({...home,width:home.width*.77},home).round>.28)
})

test('talking, a closed mouth and occluded tongue points do not cause protrusion',()=>{
 const home=fixture().dense
 const {xy,v,dense}=fixture({open:true,tip:35})
 assert.equal(solveGLR(home,home).tongueOut,0)
 assert.equal(solveGLR(fixture({open:true}).dense,home).tongueOut,0)
 assert.equal(solveGLR(dense,home).tongueOut,1)
 v[394]=90000
 assert.equal(solveGLR(measureGLR(xy,v),home).tongueOut,0)
 v.fill(9000)
 assert.equal(measureGLR(xy,v),null)
 xy[0]=NaN
 assert.throws(()=>measureGLR(xy,v),/Invalid GLR/)
})

test('a hidden lip needs a continuous visible tongue, not teeth or a dark mouth',()=>{
 const {xy,v}=fixture({open:true})
 const rgb=new Uint8Array(448*448*3)
 const score=color=>{
  for(let y=0;y<448;y++)for(let x=0;x<448;x++){
   const mouth=x>208&&x<240&&y>300&&y<345
   rgb.set(mouth?color:[162,122,101],3*(448*y+x))
  }
  return solveGLR(measureGLR(xy,v,null,rgb)).tongueOut
 }
 assert.equal(score([228,225,224]),0)
 assert.equal(score([31,11,18]),0)
 assert.ok(score([190,80,112])>.9)
})

test('tip motion is mirrored and retracts before the jaw closes even on dropout',()=>{
 const home=fixture().dense,base=solveGLR(home,home)
 for(const sign of [-1,1])for(const fps of [15,30,60,120]){
  const drive=createFaceDriver()
  const face=solveGLR(fixture({side:sign*35,tip:32,open:true,tilt:.42}).dense,home)
  let current
  for(let i=0;i<2*fps;i++){
   current=drive(i<fps?face:null,base,1/fps,.4,.45)
   const {tongueLift:a,tongueOut:b,tongueLeft:l,tongueRight:r}=current.expressions
   if(a+b>0)assert.ok(current.jaw>=.85)
   assert.ok(a+b<=1.00001&&l+r<=b)
   if(i===fps-1)assert.ok(b>.99 && (sign>0?r:l)>.98)
  }
  assert.equal(current.jaw,0)
  assert.equal(current.expressions.tongueOut,0)
 }
})

test('exclusive face sources skip inactive graphs, cancel old samples and never silently switch',async t=>{
 t.mock.method(performance,'now',()=>2000)
 const workers=[],reads=[],root={dataset:{}},output=[]
 const fields={faceModel:{value:'mediapipe'},faceStatus:{},glrInfo:{},tongueLine:{}}
 const old=globalThis.Worker
 globalThis.Worker=class {
  constructor(){workers.push(this)}
  postMessage(data){this.last=data}
  terminate(){this.stopped=true}
  reply(data){this.onmessage({data})}
 }
 const capture=createGlrCapture(root,k=>fields[k],async(signal,type)=>{
  reads.push({signal,type});return type==='glr'?{glr:'test'}:{facemesh:{},blend:{}}
 },()=>{},f=>output.push(f),()=>{})
 t.after(()=>{capture.stop();if(old)globalThis.Worker=old;else delete globalThis.Worker})
 const toggle=async value=>{fields.faceModel.value=value;await fields.faceModel.onchange()}
 await toggle('glr')
 assert.equal(reads.length,0)
 capture.start()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(reads[0].type,'glr')
 assert.deepEqual(capture.request([]),{})
 const w=workers[0]
 assert.ok(w.last.init)
 w.reply({ready:true})
 const job=capture.request([])
 assert.equal(job.mode,'glr')
 assert.equal(job.graphs,undefined)
 const time=performance.now()
 capture.sample({...job,crop:{},time})
 assert.deepEqual(capture.request([]),{})
 w.reply({sample:fixture().dense,time})
 assert.ok(capture.calibrate())
 assert.equal(root.dataset.faceModel,'glr')
 const sample=fixture({closed:true,open:true,look:4}).dense
 capture.sample({...job,crop:{},time})
 w.reply({sample,time})
 assert.ok(output.at(-1).l>.6)
 capture.sample({...job,crop:{},time:time-650})
 w.reply({sample,time:time-650})
 assert.equal(output.at(-1),null)
 assert.equal(reads.length,1)
 await toggle('mediapipe')
 assert.ok(reads[0].signal.aborted&&w.stopped)
 const transfer=[]
 const media=capture.request(transfer)
 assert.equal(media.mode,'mediapipe')
 assert.equal(transfer.length,2)
 assert.equal(capture.request([]).graphs,undefined)
 w.reply({sample,time})
 assert.equal(output.at(-1),null)
 assert.equal(root.dataset.faceModel,'mediapipe')
 await toggle('glr')
 capture.sample({...media,f:{jaw:.8}})
 assert.equal(output.at(-1),null)
 t.mock.method(console,'warn',()=>{})
 workers[1].reply({error:'network'})
 assert.ok(workers[1].stopped)
 assert.equal(fields.faceModel.value,'glr')
 assert.equal(root.dataset.faceModel,undefined)
 assert.deepEqual(capture.request([]),{})
 capture.stop()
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
