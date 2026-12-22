import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Object3D,Quaternion} from 'three'
import {measureBody} from '../model/live/landmarks.mjs'
import {createBodyDriver,torsoBaseline,torsoPose,wrap} from '../model/live/body-motion.mjs'
import {mhrChain,mhrTorso} from '../model/live/mhr-torso.mjs'
import {poseHead} from '../model/live/face-motion.mjs'
import {poseArm} from '../model/live/elbow.js'
import {createHmrCapture} from '../model/live/hmr-capture.mjs'

const rad=d=>d*Math.PI/180
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
function frame(yaw,hip=yaw,raise=0){
 const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:.99,presence:.99}))
 const w=p.map(()=>({x:0,y:0,z:0}))
 for(const [i,s] of [[0,1],[1,-1]]){
  function at(angle,x,y,z=0){
   return {x:x*Math.cos(angle)+z*Math.sin(angle),y,z:z*Math.cos(angle)-x*Math.sin(angle)}
  }
  w[11+i]=at(yaw,.20*s,-.48-(i?0:raise))
  w[13+i]=at(yaw,.24*s,-.22)
  w[15+i]=at(yaw,.25*s,.04)
  w[23+i]=at(hip,.14*s,0)
  w[25+i]=at(hip,.17*s,.31,-.15)
  w[27+i]=at(hip,.20*s,.72)
 }
 return {landmarks:[p],worldLandmarks:[w]}
}

const direct=(_,value)=>value
const facing={yaw:0,pitch:0,roll:0}
function rig(){
 const bones={}
 const bone=k=>bones[k]??=new Object3D()
 const world=(...names)=>names.reduce((q,name)=>q.multiply(bone(name).quaternion),new Quaternion())
 return {bone,world}
}

test('signed turns survive profile, wrap continuously and preserve local leg angles',()=>{
 const driver=createBodyDriver()
 let previous
 const legs=measureBody(frame(0)).legs
 for(let i=0;i<=360;i+=3){
  const b=measureBody(frame(rad(i)))
  near(wrap(b.yaw-rad(i)),0)
  near(wrap(b.pelvisYaw-rad(i)),0)
  for(const [k,leg] of b.legs.entries())
   for(const field of ['knee','hip','open'])near(leg[field],legs[k][field])
  const yaw=driver(b,i*30).yaw
  if(i)assert.ok(yaw>=previous&&yaw-previous<rad(7))
  previous=yaw
 }
 near(previous,2*Math.PI,.04)
})

test('a stationary chest can turn at the waist and shrug without moving the head or doubling arm rotation',()=>{
 const driver=createBodyDriver()
 const b=driver(measureBody(frame(0,rad(30),.04)),10)
 near(b.lean,0)
 near(b.waist,rad(30))
 assert.ok(b.shoulders[2]>.09)
 const joints=torsoPose(b,null,direct,1)
 const {bone,world}=rig()
 poseHead(bone,facing,b.lean,b.yaw,b.pitch,0,joints)
 near(world('hips').angleTo(new Quaternion()),rad(30))
 near(world('hips','spine','chest','upperChest').angleTo(new Quaternion()),0)
 const arm=shoulders=>poseArm(bone,'right',-1,1.31,0,.3,0,0,0,1,0,shoulders)
 arm()
 const start=world('rightShoulder'),aim=world('rightShoulder','rightUpperArm')
 arm(joints.shoulders)
 assert.ok(world('rightShoulder').angleTo(start)>.09)
 near(world('rightShoulder','rightUpperArm').angleTo(aim),0)
 const rest=torsoPose(b,torsoBaseline(b),direct,1)
 near(rest.waist,0)
 assert.ok(rest.shoulders.every(v=>v===0))
})

test('one hidden shoulder briefly preserves axes and the opposite arm, never a false camera pair',()=>{
 const history={},res=frame(.55)
 measureBody(res,history,0)
 res.landmarks[0][11].visibility=.1
 res.worldLandmarks[0][11].z=1
 for(const time of [80,240]){
  const b=measureBody(res,history,time)
  near(b.yaw,.55)
  assert.ok(b.held&&b.left&&!b.right)
  assert.ok(!b.anchors.some(a=>a.id===11))
 }
 assert.equal(measureBody(res,history,320),null)
 assert.equal(measureBody(res,{},20),null)
})

test('MHR normalized rotations agree with the pinned ONNX joint transforms and reach the VRM',()=>{
 const p=new Float32Array(204)
 for(let i=0;i<40;i++)p[i+3]=i*.013-.2
 // mhr-body.onnx, Where_3, joints 1,34..38,74. Remove zero-pose bind
 // orientations from the global rotations, then mirror across X.
 const reference=[
  [-.1070933,.0839094,.0953641,.9861014],
  [-.1758944,.1717928,.1616553,.955728],
  [-.2162797,.2241078,.1912077,.9308267],
  [-.2153473,.2579721,.1885961,.9227716],
  [-.1904068,.2487135,.1661932,.9350223],
  [-.0650065,.1994389,.18307,.9604601],
  [-.0411487,.3733005,.0249381,.9264619]
 ]
 const c=mhrChain(p)
 const rotations=[c.hips,c.lumbar,c.spine,c.chest,c.upper,
  c.upper.clone().multiply(c.leftShoulder),c.upper.clone().multiply(c.rightShoulder)]
 rotations.forEach((q,i)=>near(q.angleTo(new Quaternion(...reference[i]).normalize()),0,3e-6))
 const b=createBodyDriver()(measureBody(frame(.3),{},0,mhrTorso(p)),0)
 const {bone,world}=rig()
 const joints=torsoPose(b,null,direct,1)
 const face={yaw:.23,pitch:.06,roll:-.12}
 poseHead(bone,face,b.lean,b.yaw,b.pitch,0,joints)
 const chain=['hips','spine','chest','upperChest']
 for(const [i,q] of [c.hips,c.spine,c.chest,c.upper].entries())near(world(...chain.slice(0,i+1)).angleTo(q),0)
 near(world(...chain,'neck','head').angleTo(new Quaternion().setFromEuler(new Euler(.06,.23,-.12,'YXZ'))),0)
 assert.throws(()=>mhrTorso(p.subarray(0,203)),/Invalid/)
 p[3]=NaN
 assert.throws(()=>mhrTorso(p),/Invalid/)
})

test('changing Pose while loading or in flight cannot resurrect a stale selection',async()=>{
 const fields={bodyStatus:{},bodyModel:{value:'full'},hmrInfo:{}},root={dataset:{}}
 const loads=[]
 const capture=createHmrCapture(root,k=>fields[k],(signal,name)=>{
  const pending=Promise.withResolvers()
  loads.push({...pending,signal,name})
  return pending.promise
 },()=>{},()=>{},()=>{})
 const toggle=value=>{fields.bodyModel.value=value;return fields.bodyModel.onchange()}
 capture.start('full')
 const first=toggle('lite')
 await toggle('full')
 assert.ok(loads[0].signal.aborted)
 loads[0].resolve({lite:new ArrayBuffer(8)})
 await first
 assert.equal(capture.takePose([]),undefined)
 const next=toggle('lite')
 loads[1].resolve({lite:new ArrayBuffer(8)})
 await next
 const transfer=[]
 assert.equal(capture.takePose(transfer).graph,transfer[0])
 await toggle('full')
 capture.sample({poseModel:'lite'},1)
 assert.equal(loads[2].name,'full')
 loads[2].reject(Error('offline'))
 await new Promise(r=>setImmediate(r))
 assert.equal(fields.bodyModel.value,'lite')
 assert.equal(root.dataset.bodyModel,'lite')
 capture.stop()
 assert.equal(root.dataset.bodyModel,undefined)
})

test('after a hip dropout, release to the calibrated pelvis, not the raw zero pose',()=>{
 const driver=createBodyDriver()
 const initial=driver(measureBody(frame(0,.22)),0)
 const base=torsoBaseline(initial)
 for(let i=1;i<=7;i++)driver(measureBody(frame(0,.58)),i*80,0,base)
 const cropped=frame(0,0)
 cropped.landmarks[0][23].presence=.1
 const sample=t=>torsoPose(driver(measureBody(cropped),t,0,base),base,direct,1)
 assert.ok(sample(750).waist>.30)
 for(let i=10;i<=40;i++)sample(i*80)
 near(sample(3400).waist,0,.022)
})
