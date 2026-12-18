import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Euler,Object3D,Quaternion} from 'three'
import {createFaceDriver,poseHead,rehearsal,vowels,jawDriver} from '../model/live/face-motion.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' vs '+b)

test('all five vowels preserve aperture, even at high gain',()=>{
 for(let i=0;i<=100;i++){
  const jaw=i/100
  for(const round of [0,.38,1])for(const wide of [0,.77,1]){
   const weights=vowels(jaw,round,wide)
   const {aa,oh,ou,ee,ih,pucker}=weights
   for(const w of Object.values(weights))assert.ok(w>=0 && w<=1)
   near(aa+.86*oh+.46*ou+.53*ee+.26*ih,jaw)
   assert.ok(aa+oh+ou+ih+ee+pucker<1.000001)
  }
 }
 near(vowels(0,1,0).pucker,1)
})

test('a short wink closes fully, returns more slowly and leaves the other eye active',()=>{
 for(const fps of [24,30,60,120]){
  const drive=createFaceDriver()
  const samples=Array.from({length:fps},(_,n)=>drive({r:n===0?.94:0,gx:.55},{},1/fps,.38,1.2))
  assert.ok(samples[0].left>0 && samples[0].left<.7)
  const closed=samples.findIndex(s=>s.left===1)
  assert.ok(closed>=0 && (closed+1)/fps<.09)
  assert.ok(samples.every(s=>s.right===0 && s.expressions.lookLeft>0))
  assert.ok(samples[Math.round(fps*.1)].left>.1)
  assert.equal(samples.at(-1).left,0)
 }
})

test('calibration, muting face input, and raising brows do not open the mouth',()=>{
 const base={jaw:.12,wide:.59,round:.25,stretch:.32,brow:.18,r:.2,l:.16,yaw:.12,gx:.22}
 const drive=createFaceDriver()
 const run=(f,n)=>Array.from({length:n},()=>drive(f,base,1/60,.38,1.2)).at(-1)
 const rest=run(base,30)
 assert.ok(Object.values(rest.expressions).every(w=>w===0))
 const brow=run({...base,brow:.97},30)
 assert.ok(brow.expressions.surprised>.85)
 assert.equal(brow.jaw,0)
 const speech=run({...base,jaw:1,l:1,r:.94,yaw:-.8},18)
 assert.ok(speech.jaw>.99 && speech.left===1 && speech.right===1)
 const released=run(null,50)
 assert.ok(released.left===0 && released.jaw===0 && Math.abs(released.yaw)<.005)
})

test('neck and torso compose to the requested world orientation and have a soft limit',()=>{
 const joints=new Map()
 const bone=k=>{
  if(!joints.has(k))joints.set(k,new Object3D())
  return joints.get(k)
 }
 const target={yaw:.59,pitch:.27,roll:-.24}
 poseHead(bone,target,-.12,.28,.07)
 const global=new Quaternion()
 for(const k of ['spine','chest','upperChest','neck','head'])global.multiply(bone(k).quaternion)
 near(global.angleTo(new Quaternion().setFromEuler(new Euler(.27,.59,-.24,'YXZ'))),0)
 poseHead(bone,{yaw:1,pitch:.5,roll:.5},-.48,-.79,-.39)
 const joint=bone('neck').quaternion.clone().multiply(bone('head').quaternion)
 assert.ok(joint.angleTo(new Quaternion())<=1.15)
})

test('demo cycles smoothly without clipping the eyelids, brow or jaw channels',()=>{
 const drive=createFaceDriver()
 let previous
 for(let i=0;i<1460;i++){
  const m=drive(null,{},1/60,.38,1.2,rehearsal(i/60))
  assert.ok(Object.values(m.expressions).every(x=>x>=0 && x<=1))
  if(previous){
   assert.ok(Math.abs(m.yaw-previous.yaw)<.05)
   assert.ok(Math.abs(m.jaw-previous.jaw)<.14)
  }
  previous=m
 }
})

const worker={self:{}}
runInNewContext(readFileSync(new URL('../model/live/track.js',import.meta.url),'utf8'),worker)
test('gaze and jaw stay stable across camera crops and head roll',()=>{
 function sample(aspect,roll){
  const p=[]
  const point=(x,y)=>({x:.5+(x*Math.cos(roll)-y*Math.sin(roll))/aspect,y:.5+x*Math.sin(roll)+y*Math.cos(roll)})
  for(const [a,b,t,l,k,x] of [[33,133,159,145,468,-.11],[362,263,386,374,473,.11]]){
   p[a]=point(x-.05,0);p[b]=point(x+.05,0)
   p[t]=point(x,-.02);p[l]=point(x,.02);p[k]=point(x+.01,.004)
  }
  p[1]=point(0,.06);p[13]=point(0,.12);p[14]=point(0,.15)
  p[61]=point(-.1,.13);p[291]=point(.1,.13)
  const categories=['eyeBlinkLeft','eyeBlinkRight','jawOpen'].map(categoryName=>({categoryName,score:0}))
  return worker.measureFaces({faceLandmarks:[p],faceBlendshapes:[{categories}],facialTransformationMatrixes:[{data:[]}]},aspect)
 }
 const a=sample(1,0)
 for(const [aspect,roll] of [[16/9,.32],[.75,-.42],[4/3,0]]){
  const b=sample(aspect,roll)
  for(const k of ['gx','gy','jaw'])near(a[k],b[k])
 }
})

test('shoulder yaw and tilt match the mirrored face coordinates',()=>{
 const p=Array.from({length:25},()=>({x:0,y:0,z:0,visibility:0}))
 p[11]={x:.7,y:.35,z:-.08,visibility:1}
 p[12]={x:.3,y:.42,z:.08,visibility:1}
 const b=worker.measureBody({landmarks:[p],worldLandmarks:[p]})
 assert.ok(b.lean<0 && b.yaw>0)
})

test('a nod articulates the lower neck and preserves the tracked pitch',()=>{
 const joints=Object.fromEntries(['spine','chest','upperChest','neck','head'].map(n=>[n,new Object3D()]))
 for(const pitch of [-.43,0,.43]){
  poseHead(key=>joints[key],{pitch,yaw:0,roll:0},0,0,0)
  const neck=joints.neck.rotation.x
  near(neck+joints.head.rotation.x,pitch)
  if(pitch)assert.ok(neck/pitch>.36 && neck/pitch<.45)
 }
})

test('the jaw follows neighboring samples across mixed vowels and returns to rest',()=>{
 const root=new Object3D()
 const keys=['wide','jaw50','open','jaw25','jaw75','round']
 const mesh=new Object3D()
 const values=mesh.morphTargetInfluences=keys.map(()=>0)
 mesh.morphTargetDictionary=Object.fromEntries(keys.map((key,i)=>[key,i]))
 root.add(mesh)
 const sample=jawDriver(root)
 const knots={ih:.26,ee:.53,ou:.46,oh:.86,aa:1}
 const indices=[3,1,4,2]
 const tent=(j,x)=>Math.max(0,1-Math.abs(j+1-4*x))
 for(let i=200;i>=0;i--){
  const aperture=i/200
  for(const [round,wide] of [[0,0],[1,0],[.23,.64],[0,1]]){
   const w=vowels(aperture,round,wide)
   values[0]=wide
   values[5]=round
   for(const [j,k] of indices.entries()){
    values[k]=Object.entries(knots).reduce((s,[name,x])=>s+w[name]*tent(j,x),0)
   }
   sample()
   for(const [j,k] of indices.entries())near(values[k],tent(j,aperture))
   near(values[0],wide)
   near(values[5],round)
  }
 }
})
