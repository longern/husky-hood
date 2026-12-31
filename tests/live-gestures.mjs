import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Bone,Quaternion,Vector3} from 'three'
import {gesturePlayer} from '../model/live/gestures.mjs'
import {motionClips} from '../model/live/motion-clips.mjs'
import {parseVRMA,bindRotations} from '../model/live/vrma.mjs'
import catalog from '../docs/motions/catalog.json' with {type:'json'}
import {createTabletop} from '../model/live/quadruped.mjs'
import {loadRig} from '../model/live/avatar-runtime.mjs'
import {headwear} from '../model/live/santa-hat.mjs'

async function vrma(id){
 const b=await readFile(new URL('../docs/motions/'+id+'.vrma',import.meta.url))
 return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)
}
const plantClip=await parseVRMA(await vrma('tabletop'))

test('VRMA library retargets to a live humanoid without overwriting face capture',async t=>{
 const {rig}=await supportRig('S18-Live-1.0.vrm')
 t.after(()=>rig.dispose())
 const library=motionClips()
 library.attach(rig)
 const expressions={aa:.61,blinkLeft:.7,lookRight:.4,tongueOut:.2}
 for(const [id,config] of Object.entries(catalog)){
  const {duration}=await library.install({id,data:await vrma(id)})
  assert.ok(duration>0)
  const head={pitch:.14,yaw:.3,roll:0,expressions:{...expressions}}
  rig.reset()
  library.apply({head,live:true,follow:0,action:{id,time:duration*.4,weight:1},
   tabletop:config.floor==='palms'?.4:0})
  assert.deepEqual(head.expressions,expressions)
  assert.ok(rig.bone('head').quaternion.angleTo(new Quaternion())>.01)
  assert.ok(Number.isFinite(rig.bone('hips').position.y))
 }
})

test('a short-legged avatar keeps planted ankles during the dance',async t=>{
 const {rig}=await supportRig('GrayDog-1.0.vrm')
 t.after(()=>rig.dispose())
 const library=motionClips()
 library.attach(rig)
 const id='dance'
 const {duration}=await library.install({id,data:await vrma(id)})
 const foot=rig.bone('rightFoot'),rest=foot.getWorldPosition(new Vector3()),p=new Vector3()
 for(let time=0;time<duration;time+=.125){
  rig.reset()
  library.apply({head:{expressions:{}},action:{id,time,weight:1}})
  foot.getWorldPosition(p)
  assert.ok(Math.hypot(p.x-rest.x,p.z-rest.z)<.002)
 }
})

test('demo and dances use continuous loops, including hips, mouth and eyelids',async()=>{
 for(const id of ['demo',...Object.keys(catalog).filter(id=>catalog[id].play==='loop')]){
  const clip=await parseVRMA(await vrma(id))
  for(const track of [...clip.rotations.values(),clip.translation]){
   const start=[...track.evaluate(0)]
   assert.deepEqual([...track.evaluate(clip.duration)],start)
  }
  let peak=0,previous
  for(let i=0;i<=Math.round(clip.duration*60);i++){
   const face={}
   clip.face(i/60,face,1)
   assert.ok(Object.values(face).every(x=>x>=0&&x<=1))
   if(previous)assert.ok(Math.abs(face.aa-previous.aa)<.14)
   peak=Math.max(peak,face.blinkLeft)
   previous=face
  }
  assert.ok(peak>.8)
 }
})

test('a breaking freeze transfers support to the arms without losing the beat',async t=>{
 const {rig}=await supportRig('S18-Husky2-1.0.vrm')
 t.after(()=>rig.dispose())
 const library=motionClips(),id='breaking'
 library.attach(rig)
 const clip=await library.install({id,data:await vrma(id)})
 const player=gesturePlayer(()=>{},async()=>({id,...catalog[id],...clip}),assert.fail)
 await player.play(id)
 let motion
 for(let i=0;i<=175;i++){
  motion={now:i*120,dt:.09,head:{expressions:{}}}
  player.apply(motion,'stand')
 }
 assert.ok(Math.abs(motion.action.time-21.09)<.001)
 rig.reset()
 library.apply(motion)
 const y=name=>rig.bone(name).getWorldPosition(new Vector3()).y
 assert.ok(Math.min(y('leftFoot'),y('rightFoot'))>y('hips'))
 assert.ok(Math.min(y('leftLowerArm'),y('leftHand'))<.12)
 assert.ok(y('hips')>.45)
})

test('delayed loads cannot replace a newer cue, and hold reverses before switching',async()=>{
 const labels=[]
 let resolve
 const late=new Promise(r=>resolve=r)
 const player=gesturePlayer(id=>labels.push(id),async id=>{
  if(id==='nod')await late
  return {id,...catalog[id],duration:1}
 },assert.fail)
 function step(n=1){
  let p
  for(let i=0;i<n;i++)player.apply(p={dt:1/30})
  return p
 }
 const pending=player.play('nod')
 await player.play('tabletop')
 resolve()
 await pending
 assert.equal(step(90).tabletop,1)
 await player.play('dance')
 assert.ok(step(15).tabletop>0)
 assert.equal(step(60).action.id,'dance')
 await player.play(null)
 step(30)
 assert.deepEqual(labels,['tabletop','dance',null])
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
  const pose=createTabletop(rig,plantClip)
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
 const pose=createTabletop(rig,plantClip)
 pose(1,{yaw:.3,pitch:0,roll:0})
 rig.update(1/30)
 rig.vrm.scene.updateMatrixWorld(true)
 for(const name of ['Palm','Coat','Toe_nails'])lowest(name)
 rig.dispose()
})

test('VRMA blends from tracked fingers and wrist, and rejects non-motion files',async()=>{
 const bones={rightIndexProximal:new Bone(),rightHand:new Bone()}
 for(const node of Object.values(bones))node.rotation.z=1.23
 const play=bindRotations(await parseVRMA(await vrma('wave')),name=>bones[name])
 const start=bones.rightHand.quaternion.clone()
 play(.9,.1)
 for(const node of Object.values(bones)){
  const angle=node.quaternion.angleTo(start)
  assert.ok(angle>.01&&angle<.32)
 }
 await assert.rejects(parseVRMA(new ArrayBuffer(512)),/binary VRMA/)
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
