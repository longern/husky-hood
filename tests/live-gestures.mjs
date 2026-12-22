import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Vector3} from 'three'
import {gesturePlayer,applyGesture,duration} from '../model/live/gestures.mjs'
import {gestureHand} from '../model/live/hand-motion.mjs'
import {headwear} from '../model/live/santa-hat.mjs'

function frame(){
 return {dt:1/60,lean:0,sp:0,sy:0,follow:.3,
  head:{pitch:0,yaw:0,roll:0,expressions:{aa:.61,blinkLeft:.7,tongueOut:.2}},
  arms:['left','right'].map(side=>({side,down:1.3,forward:0,bend:.24,plane:0,rest:1,wave:0,turn:0,up:0}))}
}

test('three body clips retain facial expressions and return control at both ends',()=>{
 for(const id of ['wave','nod','cheer']){
  for(const t of [0,duration(id)]){
   const p=frame()
   applyGesture(p,id,t)
   assert.deepEqual(p,frame())
  }
  const p=frame()
  applyGesture(p,id,duration(id)*.4)
  assert.deepEqual(p.head.expressions,frame().head.expressions)
  assert.deepEqual(p.arms.filter(a=>a.glove).map(a=>a.side),{wave:['right'],nod:[],cheer:['left','right']}[id])
  if(id==='nod')assert.ok(p.head.pitch>.15)
  else for(const arm of p.arms.filter(a=>a.glove)){
   assert.equal(arm.glove.fold,id==='wave'?0:1)
   assert.ok(Number.isFinite(arm.down+arm.forward+arm.bend+arm.plane+arm.glove.fan))
  }
 }
})

test('switching cues releases the old action, pausing cancels the queue',()=>{
 const labels=[],player=gesturePlayer(id=>labels.push(id))
 const step=n=>{for(let i=0;i<n;i++)player.apply(frame())}
 player.play('wave')
 step(37)
 player.play('nod')
 step(3)
 player.play('cheer')
 step(160)
 assert.deepEqual(labels,['wave','cheer',null])
 player.play('nod')
 step(40)
 player.play(null)
 step(20)
 assert.deepEqual(labels.slice(-2),['nod',null])
 player.play('wave')
 player.play('cheer')
 player.reset()
 step(160)
 assert.deepEqual(labels.slice(-2),['wave',null])
})

test('a glove cue crossfades from already tracked fingers and wrist',()=>{
 const bones={},bone=name=>bones[name]??=new Bone()
 const finger=bone('rightIndexProximal'),wrist=bone('rightHand')
 finger.rotation.z=1.23
 const cue=gestureHand(bone,'right',-1,{weight:.1,roll:1.2,fan:0,fold:0},.9,()=>{wrist.rotation.x=.8})
 cue()
 assert.ok(finger.rotation.z>1.08&&finger.rotation.z<1.15)
 assert.ok(wrist.rotation.x>.8&&wrist.rotation.x<.86)
})

test('Santa hat follows a rotated raw head, detaches visually and reuses the mesh',()=>{
 const head=new Bone()
 head.position.set(0,1.592,.019)
 head.rotation.y=Math.PI
 const wear=headwear({vrm:{humanoid:{getRawBoneNode:()=>head}}})
 wear('none')
 assert.equal(head.children.length,0)
 wear('santa')
 const [hat]=head.children
 const initial=hat.localToWorld(new Vector3(0,230,0))
 assert.ok(Math.abs(initial.y-1.822)<.001)
 head.rotation.x=.41
 const moved=hat.localToWorld(new Vector3(0,230,0))
 assert.ok(initial.distanceTo(moved)>.08)
 wear('none')
 assert.equal(hat.visible,false)
 wear('santa')
 assert.equal(hat.visible,true)
 assert.equal(head.children.length,1)
})
