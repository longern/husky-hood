import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Bone,Vector3} from 'three'
import {gesturePlayer,applyGesture,duration} from '../model/live/gestures.mjs'
import {createTabletop} from '../model/live/quadruped.mjs'
import {loadRig} from '../model/live/avatar-runtime.mjs'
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

test('paw dance loops, preserves face capture and releases to the selected pose',()=>{
 const labels=[],player=gesturePlayer(id=>labels.push(id))
 const step=()=>{
  const p=frame()
  p.dt=1/32
  p.head.yaw=.37
  p.joints={waist:0,tilt:[0,0],shoulders:[0,0,0,0]}
  p.legs=p.arms.map((arm,i)=>{
   arm.s=i===0?1:-1
   return {hip:0,knee:0,ankle:0,open:0}
  })
  player.apply(p)
  return p
 }
 player.play('dance')
 const cycle=()=>Array.from({length:32*duration('dance')},step)
 const first=cycle(),second=cycle()
 assert.deepEqual(first.slice(16),second.slice(16))
 assert.ok(second.every(p=>p.arms.every(a=>a.glove?.weight===1)&&p.legs[0].knee>0))
 assert.ok(second[16].arms[0].down<second[16].arms[1].down)
 assert.ok(second[48].arms[0].down>second[48].arms[1].down)
 assert.deepEqual(second[0].head,{...frame().head,yaw:.37})
 player.play('dance')
 assert.equal(step().arms[0].glove.weight,1)
 player.play(null)
 assert.ok(step().arms[0].glove.weight<1)
 assert.equal(cycle().at(-1).arms[0].glove,undefined)
 assert.deepEqual(labels,['dance',null])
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

test('tabletop holds, reverses in place and stands up before the next gesture',()=>{
 const labels=[],player=gesturePlayer(id=>labels.push(id))
 function step(n=1){
  let p
  for(let i=0;i<n;i++){
   p=frame()
   player.apply(p)
  }
  return p
 }
 player.play('tabletop')
 const halfway=step(42).tabletop
 assert.ok(halfway>.45&&halfway<.55)
 player.play(null)
 assert.ok(step().tabletop<halfway)
 step(70)
 assert.deepEqual(labels,['tabletop',null])
 player.play('tabletop')
 const held=step(400)
 assert.equal(held.tabletop,1)
 assert.deepEqual(held.head,frame().head)
 player.play('wave')
 assert.ok(step(30).tabletop>0)
 assert.equal(labels.at(-1),'tabletop')
 assert.equal(step(50).tabletop,undefined)
 assert.equal(labels.at(-1),'wave')
 player.reset()
 assert.equal(labels.at(-1),null)
})

async function supportRig(file){
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const src=await readFile(new URL('../live/'+file,import.meta.url))
 const rig=await loadRig(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength))
 const v=new Vector3()
 // Classify vertices in the T-pose, measure the skinned surfaces in metres.
 function lowest(name,include=()=>true){
  const mesh=rig.vrm.scene.getObjectByName(name),p=mesh.geometry.attributes.position
  const min=[Infinity,Infinity]
  for(let i=0;i<p.count;i++){
   if(!include(Math.abs(p.getX(i)),p.getY(i)))continue
   const side=+(p.getX(i)>0)
   min[side]=Math.min(min[side],mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y)
  }
  for(const y of min)assert.ok(y>=-.0001&&y<.003,rig.name+' '+name+' clearance '+y)
 }
 return {rig,lowest}
}

test('both S18 rigs plant both knees and palms and allow head motion without sliding',async()=>{
 const v=new Vector3()
 for(const breed of ['Live','Shiba']){
  const {rig,lowest}=await supportRig('S18-'+breed+'-1.0.vrm')
  const pose=createTabletop(rig)
  function apply(t,yaw=0){
   rig.reset()
   pose(t,{yaw,pitch:0,roll:0})
   rig.update(1/30)
   rig.vrm.scene.updateMatrixWorld(true)
  }
  for(const t of [.16,.25,.5,.68]){
   apply(t)
   lowest('Outsole')
  }
  const suit=rig.vrm.scene.getObjectByName('Suit')
  const pads=rig.vrm.scene.getObjectByName('Paw_pads')
  const load=(mesh,side)=>mesh.morphTargetInfluences[mesh.morphTargetDictionary[side+'PalmPress']]
  // Both surfaces start to spread together, only as the palm reaches
  // the floor. Raising the same pose must release the extra correction.
  for(const t of [.95,.98,1]){
   apply(t)
   for(const side of ['left','right']){
    const w=load(suit,side)
    assert.equal(load(pads,side),w)
    assert.ok(t===.95?w===0:t===1?w>.99:w>0&&w<1)
   }
  }
  rig.bone('hips').position.y+=.1
  rig.update(1/30)
  for(const mesh of [suit,pads])for(const side of ['left','right'])assert.equal(load(mesh,side),0)
  // The wrist should carry load above the heel even when the host only
  // evaluates VRM constraints. The pads must still protrude below it.
  for(const enhanced of [false,true]){
   rig.enhanced=enhanced
   apply(1)
   const p=suit.geometry.attributes.position
   for(const side of ['left','right']){
    assert.equal(load(suit,side),Number(enhanced))
    const wrist=rig.bone(side+'Hand').getWorldPosition(new Vector3())
    const elbow=rig.bone(side+'LowerArm').getWorldPosition(new Vector3())
    assert.ok(Math.hypot(wrist.x-elbow.x,wrist.z-elbow.z)<.028)
    let heel=Infinity
    for(let i=0;i<p.count;i++){
     if(Math.abs(p.getX(i)-Math.sign(wrist.x)*.670)>.044)continue
     suit.getVertexPosition(i,v).applyMatrix4(suit.matrixWorld)
     if(Math.abs(v.z-wrist.z)<.004&&Math.abs(v.x-wrist.x)<.03)heel=Math.min(heel,v.y)
    }
    assert.ok(heel>.001&&heel<(enhanced ? .0025 : .005),breed+' '+side+' heel '+heel)
   }
   lowest('Paw_pads',x=>x>.64&&x<.755)
   lowest('Paw_pads',x=>x>=.755)
  }
  lowest('Suit',(_,y)=>y>.415&&y<.65)
  lowest('Suit',(_,y)=>y<.15)
  const joints=['leftHand','rightHand','leftLowerLeg','rightLowerLeg'].map(rig.bone)
  const start=joints.map(j=>j.getWorldPosition(new Vector3()))
  const head=rig.bone('head').quaternion.clone()
  apply(1,.5)
  assert.ok(head.angleTo(rig.bone('head').quaternion)>.15)
  joints.forEach((j,i)=>assert.ok(j.getWorldPosition(v).distanceTo(start[i])<1e-6))
  rig.dispose()
 }
})

test('the four-finger mitts, knees and claws plant without precomputed sole data',async()=>{
 const {rig,lowest}=await supportRig('GrayDog-1.0.vrm')
 assert.ok(rig.mitt)
 rig.sole=undefined
 const pose=createTabletop(rig)
 pose(1,{yaw:.3,pitch:0,roll:0})
 rig.update(1/30)
 rig.vrm.scene.updateMatrixWorld(true)
 for(const name of ['Palm','Coat','Toe_nails'])lowest(name)
 rig.dispose()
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
