import {measureBody} from '../model/live/landmarks.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Bone, Euler, Quaternion, Vector3 } from 'three'
import { poseHead } from '../model/live/face-motion.mjs'
import { poseArm, relaxedArm, trackedArm, createArmDriver } from '../model/live/elbow.js'
import { flexDriver, legDriver } from '../model/live/flex.mjs'

const raw=readFileSync(new URL('../live/S18-Live-1.0.vrm',import.meta.url))
const doc=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))
const effects=doc.extras['men.pupplay.avatar'].effects
const armProfile=effects.find(e=>e.id==='arm-clearance')
const garment=effects.find(e=>e.id==='garment')
const mesh=doc.meshes.find(m=>m.name==='Suit')
const names=mesh.extras.targetNames
const dictionary=Object.fromEntries(names.map((key,i)=>[key,i]))

function fixture(){
 const bones=doc.nodes.map(n=>{
  const b=new Bone()
  if(n.translation)b.position.fromArray(n.translation)
  return b
 })
 const bone=key=>bones[doc.extensions.VRMC_vrm.humanoid.humanBones[key].node]
 for(const [i,n] of doc.nodes.entries())for(const j of n.children||[])bones[i].add(bones[j])
 const values=mesh.weights.slice()
 const suit={morphTargetDictionary:dictionary,morphTargetInfluences:values}
 return {bone,flex:flexDriver(suit,bone,garment),legs:legDriver(bone),weight:k=>values[dictionary[k]],values}
}

test('wrist corrections follow local swing continuously through roll, deviation and quaternion sign changes',()=>{
 const {bone,flex,weight}=fixture()
 for(const [side,s] of [['left',1],['right',-1]]){
  const hand=bone(side+'Hand')
  for(const roll of [-1.52,0,1.42]){
   let last=-1
   for(let angle=-85;angle<=85;angle++){
    const z=s*angle*Math.PI/180
    const axis=new Vector3(0,.17,z)
    const swing=new Quaternion().setFromAxisAngle(axis.clone().normalize(),axis.length())
    hand.quaternion.setFromAxisAngle(new Vector3(1,0,0),roll).multiply(swing)
    if(angle%2)hand.quaternion.fromArray(hand.quaternion.toArray().map(v=>-v))
    flex()
    const v=weight(side+'WristExtend')-weight(side+'WristFlex')
    assert.ok(v>=last-1e-7&&v-last<.02)
    if(angle===0)assert.ok(Math.abs(v)<1e-7)
    if(angle===40)assert.ok(v>.45&&v<.5)
    if(angle===85)assert.equal(v,1)
    last=v
   }
  }
 }
})

test('all garment corrections are sparse, finite and use one island across UV splits',()=>{
 const p=mesh.primitives[0]
 assert.equal(new Set(names).size,names.length)
 assert.equal(names.length,p.targets.length)
 assert.equal(mesh.weights[dictionary.ArmContours],1)
 const start=28+raw.readUInt32LE(12)
 const buf=i=>start+doc.bufferViews[i].byteOffset
 const positions=doc.accessors[p.attributes.POSITION]
 const ids=new Map(),duplicates=[]
 for(let i=0;i<positions.count;i++){
  const from=buf(positions.bufferView)+12*i
  const key=raw.toString('hex',from,from+12)
  if(ids.has(key))duplicates.push([ids.get(key),i])
  else ids.set(key,i)
 }
 assert.ok(duplicates.length>100)
 for(const [i,t] of p.targets.entries()){
  const {sparse:s,count}=doc.accessors[t.POSITION]
  assert.ok(s.count>0 && s.count<count/4,names[i])
  const byIndex=new Map()
  for(let j=0;j<s.count;j++){
   const index=raw.readUInt16LE(buf(s.indices.bufferView)+2*j)
   const from=buf(s.values.bufferView)+12*j
   const dist=Math.hypot(...[0,4,8].map(k=>raw.readFloatLE(from+k)))
   assert.ok(index<count && dist<.03,names[i])
   byIndex.set(index,raw.toString('hex',from,from+12))
  }
  for(const [a,b] of duplicates)assert.equal(byIndex.get(a),byIndex.get(b),names[i])
 }
})

test('curling one arm preserves contact at rest, then releases it on raise',()=>{
 const {bone,flex,weight,values}=fixture()
 for(const [side,s] of [['left',1],['right',-1]]){
  poseArm(bone,side,s,relaxedArm.swing,relaxedArm.lift,.245,0,0,0,1)
 }
 flex()
 assert.ok(weight('leftArmContact')>.99 && weight('rightArmContact')>.99)
 let last=0
 for(let i=0;i<121;i++){
  poseArm(bone,'left',1,.632,.29,i*Math.PI/180,1,1,0)
  flex()
  assert.equal(weight('leftArmContact'),0)
  assert.ok(weight('leftElbowFlex')>=last-1e-7)
  assert.ok(weight('rightArmContact')>.99)
  assert.ok(weight('rightElbowFlex')<.04)
  last=weight('leftElbowFlex')
 }
 assert.equal(last,1)
 assert.ok(values.every(v=>v>=0 && v<=1))
 assert.ok(!Object.hasOwn(values,'undefined'))
})

test('the pressure correction loads continuously on one side and clears on reach',()=>{
 const {bone,flex,weight}=fixture()
 for(const [side,s] of [['left',1],['right',-1]]){
  const press=(down,reach=-.093,turn=0)=>{
   poseArm(bone,side,s,down,reach,.245,0,0,0,1,turn)
   flex()
   assert.equal(weight((s===1?'right':'left')+'AxillaPress'),0)
   return weight(side+'AxillaPress')
  }
  let previous=press(1.29)
  assert.equal(previous,0)
  for(let i=1;i<=60;i++){
   const value=press(1.30+i/1000)
   assert.ok(value>previous && value-previous<.02)
   previous=value
  }
  assert.ok(previous>.999)
  assert.equal(press(1.36,.08),0)
  assert.equal(press(1.36,-.093,.20),0)
  assert.equal(press(1.25),0)
 }
})

test('legs ground, separate on a high step, and return without drift',()=>{
 const {bone,legs,flex,weight}=fixture()
 const neutral={hip:0,knee:0,open:0,ankle:0}
 const y=bone('hips').position.y
 const pose=(a,b)=>{
  legs([a,b])
  flex()
 }
 pose({...neutral,open:-.07},{...neutral,open:-.07})
 assert.ok(weight('ThighContact')>.99)
 pose({hip:1.1,knee:1.65,open:.22,ankle:-.4},neutral)
 assert.equal(weight('ThighContact'),0)
 assert.ok(weight('leftKneeFlex')>.9 && weight('leftHipFlex')>.9)
 assert.equal(weight('rightKneeFlex'),0)
 let prev=0
 for(let i=0;i<=105;i++){
  pose({...neutral,knee:i*Math.PI/180},neutral)
  assert.ok(weight('leftKneeFlex')>=prev)
  prev=weight('leftKneeFlex')
 }
 const squat={hip:1,knee:1.4,open:.1,ankle:-.4}
 pose(squat,squat)
 assert.ok(bone('hips').position.y<y-.1)
 for(let i=0;i<4;i++)pose(neutral,neutral)
 assert.ok(Math.abs(bone('hips').position.y-y)<1e-8)
 assert.equal(weight('leftKneeFlex'),0)
})

test('the worker mirrors ankles and rejects missing or low-confidence landmarks',()=>{
 const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}))
 const w=p.map(v=>({...v}))
 w[26].z=-.36
 w[26].y=.65
 w[28].y=.97
 w[28].z=-.2
 for(const i of [25,27])w[i].y=i===25?.71:.94
 const detect=()=>measureBody({landmarks:[p],worldLandmarks:[w]}).legs
 assert.ok(detect()[0].knee>1 && detect()[1].knee<.01)
 p[28].visibility=.3
 assert.equal(detect()[0],null)
 p[27].y=1.2
 assert.equal(detect()[1],null)
})

test('a paired squat keeps both ankles planted without pulling a lifted foot back',()=>{
 const {bone,legs}=fixture()
 const ankles=['leftFoot','rightFoot'].map(name=>bone(name))
 const start=ankles.map(foot=>foot.getWorldPosition(foot.position.clone()))
 const hips=bone('hips'),rest=hips.position.clone()
 // Call repeatedly without a pose reset, then with one (as in the viewer).
 for(const reset of [false,true]){
  for(let frame=0;frame<=120;frame++){
   if(reset)hips.position.copy(rest)
   const t=Math.sin(Math.PI*frame/120)
   const leg={hip:.95*t,knee:1.36*t,open:0,ankle:-.41*t}
   legs([leg,leg])
   for(const [i,foot] of ankles.entries()){
    const delta=foot.getWorldPosition(foot.position.clone()).sub(start[i])
    assert.ok(Math.hypot(delta.x,delta.z)<.001)
   }
   if(frame===60)assert.ok(hips.position.z<rest.z-.08)
  }
  assert.ok(hips.position.distanceTo(rest)<1e-7)
 }
 legs([{hip:1.1,knee:1.35,open:0,ankle:-.25},{hip:0,knee:0,open:0,ankle:0}])
 assert.ok(ankles[1].getWorldPosition(rest.clone()).distanceTo(start[1])<1e-6)
 assert.ok(ankles[0].getWorldPosition(rest.clone()).z>start[0].z+.15)
})

test('bending forward without lateral motion preserves measured thigh spread',()=>{
 const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}))
 const w=p.map(()=>({x:0,y:0,z:0}))
 for(const angle of [0,.4,.8,1.1]){
  w[26]={x:-.031,y:.348*Math.cos(angle),z:-.348*Math.sin(angle)}
  w[28]={x:-.063,y:.812,z:0}
  const [leg]=measureBody({landmarks:[p],worldLandmarks:[w]}).legs
  assert.ok(Math.abs(leg.open)<.002)
 }
})

test('a rotating chest carries a wave exactly once, including in a half-body shot',()=>{
 const {bone}=fixture()
 const fit=createArmDriver(bone,(...args)=>poseArm(bone,...args),armProfile)
 for(const [pitch,yaw,lean,hips] of [[0,0,0,true],[.24,.62,-.2,true],[0,-.61,.21,false]]){
  const rot=new Euler(pitch,yaw,lean,'YXZ')
  const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}))
  const w=p.map(()=>new Vector3())
  const pose=()=>measureBody({landmarks:[p],worldLandmarks:[w]})
  for(const [side,s,i] of [['left',1,12],['right',-1,11]]){
   const shoulder=new Vector3(.18*s,.48,0).applyEuler(rot)
   w[i]=shoulder.negate()
   w[i+12].x=-.086*s
   p[i+12].visibility=Number(hips)
  }
  const body=pose()
  for(const [v,t] of [[body.pitch,pitch],[body.yaw,yaw],[body.lean,lean]])assert.ok(Math.abs(v-t)<1e-6)
  poseHead(bone,{yaw,pitch,roll:lean},body.lean,body.yaw,body.pitch)
  for(const [side,s,i] of [['left',1,12],['right',-1,11]]){
   const arm=new Euler(-1.32,-s*.19,-s*.43,'ZYX')
   const d=new Vector3(s,0,0).applyEuler(arm).applyEuler(rot)
   const f=new Vector3(s*Math.cos(1.78),0,Math.sin(1.78)).applyEuler(arm).applyEuler(rot)
   w[i+2]=w[i].clone().addScaledVector(d,-.25)
   w[i+4]=w[i+2].clone().addScaledVector(f,-.24)
   const a=trackedArm(pose()[side])
   fit(side,s,a.swing,a.lift,a.flex,0,a.up,0,0,a.turn)
   const [shoulder,elbow,wrist]=['UpperArm','LowerArm','Hand'].map(n=>bone(side+n).getWorldPosition(new Vector3()))
   assert.ok(wrist.sub(elbow).angleTo(f)<.11)
   assert.ok(elbow.sub(shoulder).angleTo(d)<.02)
   p[i+4].visibility=.2
   assert.equal(pose()[side].turn,0)
   w[i+2]=w[i]
   assert.equal(pose()[side],null)
  }
 }
})

test('inside hand stays beside the thigh in a lean and returns to neutral',()=>{
 const {bone}=fixture()
 const fit=createArmDriver(bone,(...args)=>poseArm(bone,...args),armProfile)
 const a=trackedArm({swing:1.365,lift:-.08,flex:.2,turn:0,up:0})
 for(const [side,s] of [['left',1],['right',-1]]){
  let last,rest
  for(let i=0;i<=80;i++){
   const lean=-s*.49*Math.sin(Math.PI*i/80)
   poseHead(bone,{pitch:0,yaw:0,roll:lean},lean,0,0)
   fit(side,s,a.swing,a.lift,a.flex,0,a.up,0,0,a.turn)
   const tip=bone(side+'MiddleDistal').getWorldPosition(new Vector3())
   assert.ok(s*tip.x>.235)
   if(last)assert.ok(tip.distanceTo(last)<.02)
   else rest=tip
   last=tip
  }
  assert.ok(rest.distanceTo(last)<1e-6)
 }
})

test('the knee compression peaks before deep flexion and releases on extension',()=>{
 const {bone,flex,weight}=fixture()
 for(const [side,other] of [['left','right'],['right','left']]){
  let prev=0
  for(let deg=0;deg<=125;deg++){
   bone(side+'LowerLeg').rotation.x=deg*Math.PI/180
   flex()
   const value=weight(side+'KneePress')
   assert.ok(Math.abs(value-prev)<.08)
   if(deg===90)assert.equal(value,1)
   if(deg<=10||deg>=120)assert.equal(value,0)
   assert.equal(weight(other+'KneePress'),0)
   prev=value
  }
  bone(side+'LowerLeg').rotation.x=0
 }
})

test('individual glove correctives follow normalized VRM finger joints and return to zero',()=>{
 const {bone,flex,weight}=fixture()
 for(const [side,s] of [['left',1],['right',-1]]){
  for(const finger of ['Thumb','Index','Middle','Ring','Little']){
   const thumb=finger==='Thumb'
   const joint=bone(side+finger+(thumb?'Metacarpal':'Intermediate'))
   joint.rotation.z=-s*(thumb?1.08:1.53)
   flex()
   assert.ok(weight(side+finger+'Curl')>.99)
   assert.equal(weight((s===1?'right':'left')+finger+'Curl'),0)
   if(!thumb){
    joint.rotation.z=-s*1.53/2
    flex()
    assert.ok(Math.abs(weight(side+finger+'Curl')-.31)<1e-5)
   }
   joint.rotation.z=0
   flex()
   assert.equal(weight(side+finger+'Curl'),0)
  }
 }
})

test('the S18 sleeve blend is continuous, independent and releases on return',()=>{
 const {bone,flex,weight}=fixture()
 const fields=names.filter(key=>key.startsWith('leftSleeve'))
 assert.equal(fields.length,9)
 const rest=side=>poseArm(bone,side,side==='left'?1:-1,1.303,-.093,.245,0,0,0,1)
 rest('right')
 let previous
 for(let i=0;i<=240;i++){
  const t=1-Math.abs(i-120)/120
  poseArm(bone,'left',1,1.303-.671*t,-.093+.383*t,.245+1.665*t,t,t,0,1-t)
  flex()
  const current=fields.map(weight)
  const sum=current.reduce((a,b)=>a+b,0)
  assert.ok(current.every(v=>v>=0 && v<=1))
  assert.ok(sum<=1.00001)
  if(i===0 || i===240)assert.equal(sum,0)
  if(i===120)assert.ok(sum>.9999 && weight('leftSleeveWave')>.5)
  for(const field of fields)assert.equal(weight(field.replace('left','right')),0)
  if(previous)assert.ok(current.every((v,j)=>Math.abs(v-previous[j])<.05))
  previous=current
 }
})

test('elbow compression transfers between adjacent poses, then fully releases',()=>{
 const {bone,flex,weight}=fixture()
 for(const [side,s] of [['left',1],['right',-1]]){
  const other=s===1?'right':'left'
  const levels=[100,105,110,115,120,125]
  let last=levels.map(()=>0)
  for(let i=0;i<=1080;i++){
   const d=(540-Math.abs(i-540))*.25
   poseArm(bone,side,s,.07,.08,d*Math.PI/180+.1898,0,1,0,0,1.39)
   flex()
   const a=levels.map(deg=>weight(side+'ElbowPress'+deg))
   const sum=a.reduce((x,y)=>x+y,0)
   assert.ok(a.every((w,j)=>w>=0 && w<=1 && Math.abs(w-last[j])<.05001))
   assert.ok(a.filter(w=>w>0).length<=2)
   if(d<=95)assert.ok(sum<1e-8)
   if(d>=100)assert.ok(Math.abs(1-sum)<1e-7)
   if(d===110)assert.ok(weight(side+'ElbowPress110')>.9999)
   if(d>=132)assert.ok(weight(side+'ElbowPress125')>.95)
   for(const deg of levels)assert.equal(weight(other+'ElbowPress'+deg),0)
   last=a
  }
 }
})

test('high curls clear the hood and keep opposite fingertips apart without popping',()=>{
 const {bone,flex}=fixture()
 const driver=createArmDriver(bone,(...args)=>poseArm(bone,...args),armProfile)
 const finger=()=>bone('leftIndexDistal').getWorldPosition(new Vector3())
 const high=[]
 for(let i=0;i<=170;i++){
  const a=85+Math.min(i,170-i)
  const t=trackedArm({swing:(90-a)*Math.PI/180,lift:.14,turn:1.31,flex:1.88,up:.6})
  for(const [side,s] of [['left',1],['right',-1]]){
   driver(side,s,t.swing,t.lift,t.flex,0,t.up,0,0,t.turn)
  }
  driver.separate()
  flex()
  const p=finger(),head=bone('head').getWorldPosition(new Vector3())
  assert.ok(p.x>.032 && p.distanceTo(head.add(new Vector3(0,.068,-.004)))>.17)
  if(i)assert.ok(p.distanceTo(high[i-1])<.022)
  if(i>85)assert.ok(p.distanceTo(high[170-i])<1e-6)
  high.push(p)
 }
})

test('wide squat tracks the boot and toe-down contact uses the outsole, not the ankle',()=>{
 const {bone,legs,flex,weight}=fixture()
 const leg={hip:1.34,knee:1.83,open:.36,ankle:-.419}
 legs([leg,leg])
 flex()
 assert.ok(weight('leftHipFlex')>.99)
 const knee=bone('leftLowerLeg').getWorldPosition(new Vector3())
 const foot=bone('leftFoot').getWorldPosition(new Vector3())
 assert.ok(knee.x>foot.x-.06)
 const toe={hip:0,knee:0,open:0,ankle:.42}
 legs([toe,toe])
 const sole=doc.meshes.find(m=>m.name==='Outsole').primitives[0]
 const acc=doc.accessors[sole.attributes.POSITION]
 const start=28+raw.readUInt32LE(12)+doc.bufferViews[acc.bufferView].byteOffset+(acc.byteOffset||0)
 const position=bone('leftFoot').getWorldPosition(new Vector3())
 let y=Infinity
 for(let i=0;i<acc.count;i++){
  const x=raw.readFloatLE(start+12*i)
  if(x<0)continue
  const dy=raw.readFloatLE(start+12*i+4)-.077,dz=raw.readFloatLE(start+12*i+8)+.011
  y=Math.min(y,position.y+Math.cos(toe.ankle)*dy-Math.sin(toe.ankle)*dz)
 }
 assert.ok(Math.abs(y-.002)<.00025)
})

test('the S18 squat stays planted through profile and rear turns',()=>{
 const {bone,legs}=fixture()
 const hips=bone('hips')
 const neutral={hip:0,knee:0,open:0,ankle:0}
 const squat={hip:.95,knee:1.36,open:0,ankle:-.41}
 const feet=['leftFoot','rightFoot'].map(bone)
 for(const yaw of [Math.PI/2,Math.PI,-1.18,0]){
  hips.rotation.set(0,yaw,0,'YXZ')
  legs([neutral,neutral],yaw)
  const start=feet.map(f=>f.getWorldPosition(new Vector3()))
  legs([squat,squat],yaw)
  for(const [i,foot] of feet.entries()){
   const delta=foot.getWorldPosition(new Vector3()).sub(start[i])
   assert.ok(Math.hypot(delta.x,delta.z)<.001)
  }
 }
})
