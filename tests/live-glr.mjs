import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {measureGLR,tongueAxes} from '../model/live/glr-face.mjs'
import {tonguePrior} from '../model/live/glr-tongue.mjs'
import {createGlrTracker} from '../model/live/glr-track.mjs'
import {solveGLR} from '../model/live/glr-solve.mjs'
import {createGlrCapture} from '../model/live/glr-capture.mjs'
import {assetReader} from '../model/live/remote-assets.mjs'
import {createFaceDriver} from '../model/live/face-motion.mjs'

// Orthographically project all 729 points, with known rotation, lip plane,
// jaw PCA and independently authored OpenXR tongue motions.
import {basis,articulation,oral} from '../model/live/gnm-data.mjs'
import {neutralShape,lipPlane} from '../model/live/glr-pose.mjs'
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
const ids=new Uint16Array(bytes(oral))
function fixture({identity=0,closed=false,open=false,look=0,gaze=0,tilt=0,yaw=0,pitch=0,tip=0,side=0,height=0}={}){
 const p=neutralShape.slice()
 function add([s,d],mode,value,indices){
  if(!value)return
  const data=new Int8Array(bytes(d)),scale=new Float32Array(bytes(s))[mode]*value
  const n=indices?.length??729
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)
   p[3*(indices?indices[i]:i)+k]+=scale*data[3*(mode*n+i)+k]
 }
 add(basis,0,identity)
 if(open)add(basis,20,-3.6)
 add(articulation,13,tip/.65,ids)
 add(articulation,side>0?14:15,Math.abs(side)*10,ids)
 add(articulation,height>0?16:17,Math.abs(height)*10,ids)
 if(closed)for(const [i,j] of [[183,180],[170,179],[171,178],[172,177]])p[i*3+1]=p[j*3+1]
 for(const iris of [291,647])for(let j=iris;j<iris+8;j++){
  p[3*j]+=look+13.27*Math.sin(gaze)
  p[3*j+2]+=13.27*(Math.cos(gaze)-1)
 }
 const xy=new Float32Array(1458),v=new Float32Array(729).fill(2)
 for(let i=0;i<729;i++){
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
  const u=x*Math.cos(tilt)-y*Math.sin(tilt),h=y*Math.cos(tilt)+x*Math.sin(tilt)
  xy[2*i]=224+2*(u*Math.cos(yaw)+(h*Math.sin(pitch)+z*Math.cos(pitch))*Math.sin(yaw))
  xy[2*i+1]=170-2*(h*Math.cos(pitch)-z*Math.sin(pitch))
 }
 return {xy,v,p,dense:measureGLR(xy,v)}
}

test('GLR independently solves head rotation, winks, gaze and mouth under roll',()=>{
 const home=fixture().dense
 const moving=fixture({closed:true,open:true,look:4,tilt:.7}).dense
 const face=solveGLR(moving,home)
 assert.ok(face.l>.6&&face.r<.1)
 assert.ok(face.gx<-.15&&Math.abs(face.gy)<.04)
 assert.ok(face.jaw>.48)
 assert.ok(Math.abs(face.roll-.7)<.001)
 const drive=createFaceDriver()
 let live
 for(let i=0;i<15;i++)live=drive(face,solveGLR(home,home),1/30,.38,1.2)
 assert.ok(live.expressions.blinkRight>.95&&live.expressions.blinkLeft<.01)
 assert.ok(live.expressions.lookRight>.1&&live.expressions.aa>.3)
 for(const yaw of [-.7,0,.55])for(const pitch of [-.3,.28]){
  const f=solveGLR(fixture({yaw,pitch,tilt:-.25}).dense,home)
  assert.ok(Math.abs(f.yaw-yaw)<.002&&Math.abs(f.pitch-pitch)<.002&&Math.abs(f.roll+.25)<.002)
 }
 assert.ok(solveGLR({...home,width:home.width*.77},home).round>.28)
})

test('GLR keeps a nod separate from expressions and gaze relative to the socket',()=>{
 const home=fixture().dense
 for(const yaw of [-.5,0,.5])for(const pitch of [-.3,.66]){
  const pose={yaw,pitch,tilt:-.26}
  const s=solveGLR(fixture(pose).dense,home)
  for(const k of ['l','r','gx','gy','wide','round','stretch','brow'])
   assert.ok(Math.abs(s[k])<.025,k+' during nod: '+s[k])
  assert.ok(Math.abs(s.angry-.15)<.02)
  for(const gaze of [-.18,.18]){
   const f=solveGLR(fixture({...pose,gaze}).dense,home)
   assert.ok(Math.abs(f.gx+2.8*Math.sin(gaze))<.03&&Math.abs(f.gy)<.03)
  }
 }
 const {xy,v,dense}=fixture({closed:true})
 assert.equal(solveGLR(dense,home).l,1)
 v.fill(9000,170,187)
 const obscured=measureGLR(xy,v)
 assert.equal(obscured.l.quality,0)
 assert.equal(solveGLR(obscured,home).l,0)
})

test('recovering one low-confidence iris cannot shift calibrated GLR or GNM gaze',()=>{
 for(const weak of ['l','r'])for(const gnm of [false,true]){
  const {xy,v,dense}=fixture()
  const sample=gnm?createGlrTracker(true).measure(xy,v,null,false,123):dense
  for(const k of ['l','r'])Object.assign(sample[k],{gx:.22,gy:-.16,irisQuality:1})
  const home={...sample,[weak]:{...sample[weak],irisQuality:.1}}
  const base=solveGLR(home,home),drive=createFaceDriver()
  const recovered=solveGLR(sample,home)
  const {expressions}=drive(recovered,base,1,.4,1)
  for(const k of ['lookLeft','lookRight','lookUp','lookDown'])assert.equal(expressions[k],0)
  const moved=structuredClone(sample)
  for(const k of ['l','r']){moved[k].gx-=.2;moved[k].gy+=.2}
  const active=solveGLR(moved,home)
  assert.ok(active.gx>.5&&active.gy>.6)
  // A second good calibration restores the other eye, including during a wink.
  const covered=weak==='l'?'r':'l'
  moved[covered].irisQuality=0
  assert.ok(solveGLR(moved,sample).gx>.5)
 }
})

test('GLR partial eyelid closure reaches the mirrored VRM once, without a second score curve',()=>{
 const home=fixture().dense,base=solveGLR(home,home)
 const drive=createFaceDriver()
 for(const fraction of [0,.25,.5,.75,1]){
  const sample={...home,l:{...home.l,open:home.l.open*(1-.82*fraction)}}
  const f=solveGLR(sample,home)
  let live
  for(let i=0;i<12;i++)live=drive(f,base,1/30,.38,1.2)
  const e=live.expressions
  assert.ok(Math.abs(e.blinkRight-fraction)<.06)
  assert.equal(e.blinkLeft,0)
  assert.equal(e.surprised,0)
 }
})

test('live fit locks calibration but still follows head turns, blinks and jaw motion',()=>{
 const tracker=createGlrTracker()
 let now=0
 const take=(frame,ms=40)=>tracker.measure(frame.xy,frame.v,null,false,now+=ms)
 const rest=fixture({identity:.8}),home=take(rest)
 assert.ok(home.identity[0]>.1)
 tracker.calibrate(home.identity)
 const nod=fixture({identity:.8,yaw:.35,pitch:.25})
 for(let i=0;i<4;i++)take(nod)
 const settled=take(nod)
 assert.deepEqual(settled.identity,home.identity)
 assert.ok(Math.abs(settled.yaw-.35)<.01&&Math.abs(settled.pitch-.25)<.01)
 const blink=fixture({identity:.8,closed:true,open:true,yaw:.35,pitch:.25})
 take(blink)
 const f=solveGLR(take(blink),home)
 assert.ok(f.l>.9&&f.r<.1&&f.jaw>.4)
 for(let i=0;i<4;i++)take(rest)
 const reset=solveGLR(take(rest),home)
 assert.ok(reset.l<.05&&reset.r<.05&&reset.jaw<.04)
 const other=fixture({identity:-.8})
 assert.deepEqual(take(other,600).identity,home.identity)
 const newSession=createGlrTracker().measure(other.xy,other.v,null,false,100)
 assert.ok(newSession.identity[0]<-.1)
})

test('tongue confidence tolerates a marginal frame, releases on occlusion, retraction and gaps',()=>{
 const tracker=createGlrTracker()
 let time=0
 const take=({xy,v},ms=40)=>tracker.measure(xy,v,null,false,time+=ms)
 const out=fixture({open:true,tip:.92,yaw:.5})
 const span=Math.hypot(out.xy[1092]-out.xy[350],out.xy[1093]-out.xy[351])
 const weak={...out,v:out.v.slice()}
 // Test the single tip against the old 13 mm boundary while keeping
 // the other tongue observations reliable.
 for(const i of [391,393,394,381,384,724,721])weak.v[i]=(13.3*span/90)**2
 assert.equal(take(out).tongue.out,1)
 assert.ok(take(weak).tongue.out>.55)
 const occluded={...out,v:out.v.slice()}
 for(const i of ids)occluded.v[i]=90000
 assert.equal(take(occluded).tongue.out,0)
 assert.equal(take(weak,500).tongue.out,0)
 assert.ok(take(out).tongue.out>.9)
 const hidden=fixture({open:true,yaw:.5})
 take(hidden)
 assert.equal(take(hidden).tongue.out,0)
 assert.equal(take(fixture({yaw:.5})).tongue.out,0)
})

test('small iris jitter is attenuated, but an intentional saccade is not lost',()=>{
 const tracker=createGlrTracker()
 const home=fixture(),a=fixture({look:.5}),b=fixture({look:-.5})
 let now=0
 const take=f=>solveGLR(tracker.measure(f.xy,f.v,null,false,now+=40),home.dense)
 tracker.calibrate(home.dense.identity)
 take(home)
 const noise=Array.from({length:20},(_,i)=>take(i%2?a:b).gx)
 const raw=Math.abs(solveGLR(a.dense,home.dense).gx-solveGLR(b.dense,home.dense).gx)
 assert.ok(Math.max(...noise)-Math.min(...noise)<.75*raw)
 assert.ok(take(fixture({look:4})).gx<-.55)
})

test('3D fit separates speech, contact and protrusion and rejects hidden depth',()=>{
 const home=fixture().dense
 assert.equal(solveGLR(home,home).tongueOut,0)
 const turned={open:true,yaw:.5}
 const {xy,v,dense}=fixture({...turned,tip:.92})
 assert.equal(dense.points,undefined)
 assert.equal(measureGLR(xy,v,null,true).points.length,729*3)
 assert.equal(solveGLR(fixture(turned).dense,home).tongueOut,0)
 assert.equal(solveGLR(dense,home).tongueOut,1)
 for(const yaw of [-.5,.5]){
  const contact=fixture({open:true,yaw,tip:.215})
  assert.ok(Math.abs(lipPlane(contact.p).distance)<.15)
  assert.ok(Math.abs(contact.dense.plane.distance)<2)
  assert.equal(contact.dense.tongue.out,1/3)
 }
 const flat=fixture({open:true,tip:.92}).dense
 assert.ok(flat.tongue.weak&&!flat.tongue.tracked)
 for(const i of ids)v[i]=90000
 assert.equal(solveGLR(measureGLR(xy,v),home).tongueOut,0)
 v.fill(9000)
 assert.equal(measureGLR(xy,v),null)
 xy[0]=NaN
 assert.throws(()=>measureGLR(xy,v),/Invalid GLR/)
})

// A perfectly orthographic projection has no foreshortening. Introduce
// apparent blade widening and GLR's non-uniform prediction variances.
function frontalTongue(){
 const {xy,v}=fixture({open:true,tip:.95})
 const cx=xy[2*393]
 for(const i of ids)if((i>=379&&i<=394)||i>=719){
  xy[2*i]=cx+1.27*(xy[2*i]-cx)
  v[i]=18
 }
 return {xy,v}
}

test('frontal depth assistance moves the inspected tongue, preserves lip geometry and respects occlusion',()=>{
 const {xy,v}=frontalTongue()
 const t=createGlrTracker()
 const assisted=t.measure(xy,v,null,true,0)
 assert.ok(assisted.tongue.assisted&&assisted.tongue.out>.65)
 assert.deepEqual(assisted.plane,lipPlane(assisted.points))
 assert.ok(Math.abs(assisted.plane.distance-(27*assisted.tongue.out-7))<.001)
 const cropped=xy.slice()
 for(let i=0;i<xy.length;i+=2){
  cropped[i]=.72*xy[i]-.54*xy[i+1]+150
  cropped[i+1]=.54*xy[i]+.72*xy[i+1]-55
 }
 assert.ok(Math.abs(tonguePrior(xy,v)-tonguePrior(cropped,v.map(z=>.81*z)))<.0001)
 for(const i of ids)v[i]=90000
 assert.equal(tonguePrior(xy,v),undefined)
 assert.equal(t.measure(xy,v,null,true,40).tongue.out,0)
 // Low likelihood can suppress a spurious lip crossing, but not a
 // clear extension seen from the same slightly off-centre viewpoint.
 const near=fixture({open:true,yaw:.12,tip:.42}).dense
 assert.ok(near.plane.distance>0&&near.tongue.out===0)
 assert.ok(fixture({open:true,yaw:.12,tip:.95}).dense.tongue.out>.6)
})

test('upper lip colour can assist lift only, never trigger protrusion or alter the jaw',()=>{
 const {xy,v}=frontalTongue()
 const rgb=new Uint8Array(3*448*448).fill(22)
 const width=Math.hypot(xy[464]-xy[1204],xy[465]-xy[1205])
 const take=(colour,input={xy,v})=>{
  for(let y=Math.round(xy[453]);y<xy[453]+width*.25;y++)
   for(let x=Math.round(xy[452]-.16*width);x<xy[452]+.16*width;x++)
    rgb.set(colour,3*(448*y+x))
  return createGlrTracker().measure(input.xy,input.v,null,true,0,rgb)
 }
 const plain=measureGLR(xy,v,null,true)
 const raised=take([160,90,76])
 assert.ok(raised.tongue.height>.4&&raised.tongue.curl>.1)
 assert.ok(Math.abs(plain.tongue.out-raised.tongue.out)<.0001)
 assert.equal(raised.plane.gap,plain.plane.gap)
 assert.deepEqual(raised.plane,lipPlane(raised.points))
 assert.deepEqual(take([210,210,210]).tongue,plain.tongue)
 assert.equal(take([160,90,76],fixture({open:true})).tongue.out,0)
 assert.equal(take([160,90,76],fixture()).tongue.out,0)
})

test('side sweep, vertical tilt, and local curl have independent channels',()=>{
 const posed={open:true,yaw:.5,tip:.92}
 for(const sign of [-1,1]){
  const side=fixture({...posed,side:.25*sign}).dense.tongue
  assert.ok(side.side*sign>.5&&Math.abs(side.height)<.15)
  const q=fixture({...posed,height:.4*sign}).dense
  const f=solveGLR(q)
  assert.ok(f.tongueHeight*sign>.8&&f.tongueCurl*sign>.28)
  const drive=createFaceDriver()
  let live
  for(let i=0;i<30;i++)live=drive(f,{},1/30,.38,1.2)
  const e=live.expressions
  assert.ok((e.tongueUp-e.tongueDown)*sign>.32)
  assert.ok((e.tongueCurlUp-e.tongueCurlDown)*sign>.05)
 }
 const {p}=fixture(posed)
 const before=tongueAxes(p)
 for(const i of ids)p[3*i+1]+=8
 const after=tongueAxes(p)
 assert.ok(after.height>before.height+.35)
 assert.ok(Math.abs(after.curl-before.curl)<.01)
})

test('tip motion is mirrored and retracts before the jaw closes even on dropout',()=>{
 const home=fixture().dense,base=solveGLR(home,home)
 for(const sign of [-1,1])for(const fps of [15,30,60,120]){
  const drive=createFaceDriver()
  const face={...base,tongueOut:1,tongueSide:sign,tongueHeight:sign,tongueCurl:-sign}
  let current
  for(let i=0;i<2*fps;i++){
   current=drive(i<fps?face:null,base,1/fps,.4,.45)
   const {tongueLift:a,tongueOut:b,tongueLeft:l,tongueRight:r}=current.expressions
   if(a+b>0)assert.ok(current.jaw>=.79)
   assert.ok(a+b<=1.00001&&l+r<=b)
   if(i===fps-1)assert.ok(b>.99 && (sign>0?r:l)>.98)
  }
  assert.equal(current.jaw,0)
  for(const [key,v] of Object.entries(current.expressions))if(key.startsWith("tongue"))assert.equal(v,0)
 }
})

test('exclusive face sources skip inactive graphs, cancel old samples and never silently switch',async t=>{
 t.mock.method(performance,'now',()=>2000)
 const workers=[],reads=[],root={dataset:{}},output=[],states=[]
 const fields={faceModel:{value:'mediapipe'},faceStatus:{},glrInfo:{},tongueLine:{},half:{},halfRow:{}}
 const old=globalThis.Worker
 globalThis.Worker=class {
  constructor(){workers.push(this)}
  postMessage(data){this.last=data}
  terminate(){this.stopped=true}
  reply(data){this.onmessage({data})}
 }
 const capture=createGlrCapture(root,k=>fields[k],async(signal,type)=>{
  reads.push({signal,type});return type==='glr'?{glr:'test'}:{facemesh:{},blend:{}}
 },()=>{},f=>output.push(f),()=>{},state=>states.push(state))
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
 w.reply({ready:true,supportsHalf:true,precision:'fp32'})
 assert.equal(fields.halfRow.hidden,false)
 const job=capture.request([])
 assert.equal(job.mode,'glr')
 assert.equal(job.graphs,undefined)
 const time=performance.now()
 capture.sample({...job,crop:{},time})
 assert.deepEqual(capture.request([]),{})
 const rest=fixture().dense
 w.reply({sample:rest,time})
 // No user calibration. Learn the actual aperture of each eye.
 const submit=sample=>{
  capture.sample({...job,crop:{},time})
  w.reply({sample,time})
  return output.at(-1)
 }
 const relaxed={...rest,r:{...rest.r,open:.27}}
 for(let i=0;i<9;i++)submit(relaxed)
 const mid={...relaxed,l:{...rest.l,open:rest.l.open*.59}}
 assert.ok(Math.abs(submit(mid).l-.5)<.02)
 assert.equal(output.at(-1).r,0)
 submit({...rest,l:{...rest.l,irisQuality:0},r:{...rest.r,irisQuality:.1}})
 assert.equal(capture.calibrate(),null)
 submit(rest)
 assert.ok(capture.calibrate())
 assert.deepEqual(w.last.calibrate,rest.identity)
 assert.equal(submit(relaxed).r,0)
 assert.ok(submit(relaxed).r>.6)
 submit(rest)
 assert.equal(root.dataset.faceModel,'glr')
 const sample=fixture({closed:true,open:true,look:4}).dense
 capture.sample({...job,crop:{},time})
 w.reply({sample,time})
 assert.ok(output.at(-1).l<.1)
 assert.equal(capture.calibrate(),null)
 capture.sample({...job,crop:{},time})
 w.reply({sample,time})
 assert.ok(output.at(-1).l>.6)
 const tongue=fixture({open:true,yaw:.5,tip:.9}).dense
 for(let i=0;i<2;i++){
  capture.sample({...job,crop:{},time})
  w.reply({sample:tongue,time})
  assert.equal(output.at(-1).tongueOut,i)
 }
 capture.sample({...job,crop:{},time:time-650})
 w.reply({sample,time:time-650})
 assert.equal(output.at(-1),null)
 assert.equal(states.at(-1),'slow')
 assert.equal(reads.length,1)
 await toggle('mediapipe')
 assert.equal(states.at(-1),'')
 assert.ok(reads[0].signal.aborted&&w.stopped)
 const transfer=[]
 const media=capture.request(transfer)
 assert.equal(media.mode,'mediapipe')
 assert.equal(transfer.length,2)
 assert.equal(capture.request([]).graphs,undefined)
 w.reply({sample,time})
 assert.equal(output.at(-1),null)
 assert.equal(root.dataset.faceModel,'mediapipe')
 assert.ok(fields.halfRow.hidden)
 await toggle('glr')
 capture.sample({...media,f:{jaw:.8}})
 assert.equal(output.at(-1),null)
 t.mock.method(console,'warn',()=>{})
 workers[1].reply({ready:true,supportsHalf:true,precision:'fp32'})
 fields.half.checked=true
 await fields.half.onchange()
 assert.ok(workers[1].stopped&&workers[2].last.half)
 workers[2].reply({error:'unsupported precision'})
 await new Promise(resolve=>setImmediate(resolve))
 assert.ok(workers[2].stopped)
 assert.equal(workers[3].last.half,false)
 workers[3].reply({error:'network'})
 assert.equal(states.at(-1),'error')
 assert.ok(workers[3].stopped)
 assert.equal(fields.faceModel.value,'glr')
 assert.equal(root.dataset.faceModel,undefined)
 assert.deepEqual(capture.request([]),{})
 capture.stop()
})

test('optional GLR package embeds the GNM basis but no GLR weights or camera access',()=>{
 const pkg=readFileSync(new URL('../docs/Live-GLR.bin',import.meta.url))
 const start=4+pkg.readUInt32LE()
 assert.deepEqual(JSON.parse(pkg.subarray(4,start)),[['glr',pkg.length-start]])
 assert.ok(pkg.length<140000)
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

test('GNM separates a raised upper lip, jaw drop and horizontal lip motion',()=>{
 const {xy,v}=fixture()
 const home=createGlrTracker(true).measure(xy,v,null,false,0)
 assert.ok(Number.isFinite(home.xr.upperLip))
 const pose=(gap,width,xr)=>solveGLR({...home,width:home.width*width,
  plane:{...home.plane,valid:gap>0,gap:(home.plane.valid?home.plane.gap:0)+gap},
  xr:{...home.xr,jaw:0,close:0,pucker:0,smile:0,stretch:0,upperLip:0,...xr}},home)
 // 4.9 mm of exposed teeth, once with the upper lip and once with the jaw.
 const lifted=pose(4.9,1,{upperLip:.5,jaw:.15})
 const dropped=pose(4.9,.98,{jaw:.15})
 assert.ok(lifted.jaw<.03&&dropped.jaw>.15)
 const narrow=pose(14.5,.935,{jaw:.45,pucker:.3})
 assert.ok(narrow.jaw>.47&&narrow.round<.01)
 assert.ok(pose(2,.8,{pucker:.7}).round>.5)
 assert.ok(pose(0,1.18,{stretch:1,smile:.5}).wide<.05)
 assert.ok(pose(0,1.18,{smile:.5}).wide>.35)
 assert.ok(pose(0,1,{jaw:.7,close:.7}).jaw<.03)
})

test('GNM mode adds separate XR controls without perturbing tracking or the 3D inspector',()=>{
 const original=createGlrTracker(),enhanced=createGlrTracker(true)
 let time=0
 const compare=({xy,v})=>{
  time+=50
  const a=original.measure(xy,v,null,true,time)
  const b=enhanced.measure(xy,v,null,true,time)
  assert.ok(!a.xr&&b.xr)
  assert.deepEqual(b.points,a.points)
  assert.deepEqual(b.plane,a.plane)
  return b
 }
 const rest=compare(fixture({identity:.8}))
 original.calibrate(rest.identity)
 enhanced.calibrate(rest.identity,rest.xr.rest)
 const calm=solveGLR(compare(fixture({identity:.8})),rest)
 assert.ok(calm.l<.01&&calm.r<.01&&calm.round<.01&&calm.wide<.01)
 const wink=fixture({identity:.8,closed:true,open:true,yaw:.28,pitch:.12})
 compare(wink)
 const live=solveGLR(compare(wink),rest)
 assert.ok(live.l>.85&&live.r<.1&&live.jaw>.3)
 assert.equal(live.tongueOut,0)
 for(const f of [original,enhanced])f.clear()
 const turned=solveGLR(compare(fixture({identity:.8,yaw:-.4,pitch:.18})),rest)
 assert.ok(Math.abs(turned.yaw+.4)<.02&&turned.l<.05&&turned.r<.05)
 const hidden=fixture({identity:.8,open:true,tip:.95})
 for(const i of ids)hidden.v[i]=1e5
 const sample=compare(hidden)
 assert.equal(sample.xr.tongue,0)
 assert.equal(solveGLR(sample,rest).tongueOut,0)
})

test('GNM preserves lip contact and estimates tongue axes only on visible protrusions',()=>{
 const tracker=createGlrTracker(true)
 const take=f=>tracker.measure(f.xy,f.v,null,false,0)
 const rest=take(fixture())
 tracker.calibrate(rest.identity,rest.xr.rest)
 const extended=take(frontalTongue())
 assert.ok(extended.xr.tongue>0)
 assert.ok(solveGLR(extended,rest).tongueOut>.5)
 const contact={...extended,tongue:{...extended.tongue,out:1/3}}
 assert.equal(solveGLR(contact,rest).tongueOut,1/3)
 const hidden={...extended,mouth:0}
 assert.equal(solveGLR(hidden,rest).tongueOut,0)
})

test('switching GLR solvers keeps the network warm and drops pending results from the old solver',async t=>{
 const fields={faceModel:{value:'gnm'},faceStatus:{},glrInfo:{},tongueLine:{},half:{},halfRow:{}}
 const root={dataset:{}},events=[],outputs=[]
 const native=globalThis.Worker
 let loads=0,worker
 globalThis.Worker=class {
  constructor(){worker=this}
  postMessage(data){events.push(data)}
  terminate(){this.stopped=true}
  reply(data){this.onmessage({data})}
 }
 const capture=createGlrCapture(root,k=>fields[k],async(signal,type)=>{
  assert.equal(type,'glr')
  loads++
  return {glr:'test'}
 },()=>{},f=>outputs.push(f),()=>{})
 t.after(()=>{capture.stop();if(native)globalThis.Worker=native;else delete globalThis.Worker})
 capture.start()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(events[0].gnm,true)
 worker.reply({ready:true,precision:'fp32'})
 assert.equal(root.dataset.faceModel,'gnm')
 assert.ok(capture.active&&capture.available&&!fields.tongueLine.hidden)
 const now=performance.now()
 const request=()=>{
  const data=capture.request([])
  assert.equal(data.mode,'glr')
  capture.sample({...data,crop:{},time:now})
  return data.epoch
 }
 const home=fixture()
 const sample=createGlrTracker(true).measure(home.xy,home.v,null,false,now)
 worker.reply({sample,time:now,epoch:request()})
 assert.ok(capture.calibrate())
 assert.deepEqual(events.at(-1).reference,sample.xr.rest)
 const old=request()
 fields.faceModel.value='glr'
 await fields.faceModel.onchange()
 assert.equal(events.at(-1).solver,'glr')
 assert.equal(capture.available,false)
 worker.reply({sample,time:now,epoch:old})
 assert.equal(outputs.length,1)
 assert.ok(capture.available&&!worker.stopped)
 assert.equal(capture.calibrate(),null)
 worker.reply({sample:home.dense,time:now,epoch:request()})
 assert.equal(outputs.length,2)
 fields.faceModel.value='gnm'
 await fields.faceModel.onchange()
 assert.equal(events.at(-1).solver,'gnm')
 assert.equal(loads,1)
 assert.equal(capture.calibrate(),null)
})
