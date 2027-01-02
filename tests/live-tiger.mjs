import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Quaternion,Vector3} from 'three'
import {inspectVRM,loadRig} from '../model/live/avatar-runtime.mjs'
import {profileKey} from '../model/live/avatar-profile.mjs'
import {authorProfile} from '../scripts/avatar-profiles.mjs'
import {createFibreVolume} from '../model/live/fibre-transport.mjs'
import {createPadding} from '../model/live/fibre-padding.mjs'
import {parseVRMA,bindRotations} from '../model/live/vrma.mjs'
import {createTabletop} from '../model/live/quadruped.mjs'
import {limitPawFlexion} from '../model/live/hand-motion.mjs'
import {footSupport} from '../model/live/flex.mjs'
import {relaxedArm} from '../model/live/elbow.js'
async function motion(name){
 const b=readFileSync(new URL('../docs/motions/'+name+'.vrma',import.meta.url))
 return parseVRMA(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
}

const src=readFileSync(new URL('../live/S18-Tiger-1.0.vrm',import.meta.url))
const bytes=src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength)
const doc=JSON.parse(src.subarray(20,20+src.readUInt32LE(12)))
const groom=doc.extras[profileKey].effects.find(e=>e.id==='fibre-cards')

test('white tiger is a self-contained articulated VRM, including its groom and tail',()=>{
 assert.equal(inspectVRM(bytes),'1.0')
 const {VRMC_vrm:avatar,VRMC_springBone:spring}=doc.extensions
 assert.equal(avatar.meta.name,'S18 White Tiger • Live')
 assert.equal(Object.keys(avatar.humanoid.humanBones).length,52)
 assert.ok(spring.springs[0].joints.length>=6)
 assert.ok(spring.springs[0].colliderGroups.some(i=>spring.colliderGroups[i].colliders.length>=3))
 for(const item of [...doc.buffers,...doc.images])assert.equal(item.uri,undefined)
 for(const family of Object.values(avatar.expressions)){
  for(const [key,expr] of Object.entries(family)){
   assert.ok(expr.morphTargetBinds?.length,key)
   for(const bind of expr.morphTargetBinds){
    const mesh=doc.meshes[doc.nodes[bind.node].mesh]
    assert.ok(mesh.primitives[0].targets[bind.index],key)
   }
  }
 }
 const binds=key=>avatar.expressions.preset[key].morphTargetBinds.map(b=>doc.nodes[b.node].name)
 for(const key of ['blinkLeft','blinkRight'])assert.deepEqual(binds(key).sort(),['Eyelids','Eyeliner','Lid fringe'])
 for(const key of ['lookLeft','lookRight','lookUp','lookDown'])assert.ok(binds(key).includes('Eyes'))
 for(const key of ['aa','ih','ee','oh','ou']){
  for(const name of ['Whisker pads','Whisker fringe','Cheeks','Chin','Chin fringe','Tongue','Mouth'])assert.ok(binds(key).includes(name))
 }
 const joints=doc.skins[0].joints
 assert.deepEqual(authorProfile(doc,'tiger'),doc.extras[profileKey])
 const custom=structuredClone(groom)
 custom.detail[1]+=100
 const repacked=authorProfile({...doc,extras:{[profileKey]:{version:1,effects:[custom]}}},'tiger')
 assert.deepEqual(repacked.effects.find(e=>e.id==='fibre-cards'),custom)
 custom.padding.panels[0].start=Number.MAX_SAFE_INTEGER
 assert.throws(()=>authorProfile({...doc,extras:{[profileKey]:{version:1,effects:[custom]}}},'tiger'),/padding/)
 for(const [i] of groom.patches){
  const {mesh}=doc.nodes[i]
  const p=doc.meshes[mesh].primitives[0],a=p.attributes
  const material=doc.materials[p.material]
  assert.ok(material.doubleSided&&material.alphaMode==='MASK')
  assert.equal(doc.accessors[p.indices].count,doc.accessors[a.POSITION].count*1.5)
  for(const attr of ['NORMAL','TEXCOORD_0','COLOR_0','JOINTS_0','WEIGHTS_0']){
   assert.equal(doc.accessors[a[attr]].count,doc.accessors[a.POSITION].count)
  }
 }
 assert.equal(joints.length,59)
})

test('tiger inserts keep their winding at full horizontal, vertical and diagonal gaze',async t=>{
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const rig=await loadRig(bytes)
 t.after(()=>rig.dispose())
 const eyes=rig.vrm.scene.getObjectByName('Eyes')
 const {index,attributes,morphAttributes}=eyes.geometry
 const p=attributes.position
 const delta=key=>morphAttributes.position[eyes.morphTargetDictionary[key]]
 const area=(v,a,b,c)=>(v[b].x-v[a].x)*(v[c].y-v[a].y)-(v[b].y-v[a].y)*(v[c].x-v[a].x)
 const rest=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i))
 const tmp=new Vector3()
 for(const x of ['lookLeft','lookRight',null])for(const y of ['lookUp','lookDown',null]){
  if(!x&&!y)continue
  const points=rest.map((base,i)=>{
   const v=base.clone()
   for(const key of [x,y])if(key)v.add(tmp.fromBufferAttribute(delta(key),i))
   return v
  })
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   const size=area(rest,a,b,c)
   assert.ok(Math.abs(size)>1e-12,'collapsed triangle in the resting lens')
   assert.ok(area(points,a,b,c)/size>.08,'folded eye triangle at '+i+' '+x+' '+y)
  }
 }
})

test('white tiger can blink, speak and gaze independently at both groom densities',async t=>{
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const rig=await loadRig(bytes)
 t.after(()=>rig.dispose())
 assert.equal(rig.hasFur,true)
 assert.equal(rig.canCorrect,false)
 assert.ok(rig.frame.top>1.9&&rig.frame.top<2)
 assert.ok(Math.abs(rig.frame.bottom)<.002)
 const mesh=name=>rig.vrm.scene.getObjectByName(name)
 const weight=(name,key)=>mesh(name).morphTargetInfluences[mesh(name).morphTargetDictionary[key]]
 rig.driveFace({blinkLeft:1,blinkRight:0,lookLeft:.52,aa:.89,tongueOut:.8})
 rig.update(1/30)
 assert.equal(weight('Eyelids','blinkLeft'),1)
 assert.equal(weight('Eyeliner','blinkRight'),0)
 assert.equal(weight('Lid_fringe','blinkLeft'),1)
 assert.equal(weight('Lid_fringe','blinkRight'),0)
 assert.equal(weight('Eyes','lookLeft'),.52)
 assert.equal(weight('Chin','open'),weight('Chin_fringe','open'))
 assert.equal(weight('Tongue','tongueOut'),.8)
 // The lining runs from the last row of the chin to the first row
 // of the upper lip. Check the actual skinned vertices, including the
 // corners, so expressions cannot open a slit along either seam.
 const lining=mesh('Mouth'),upper=mesh('Whisker_pads'),lower=mesh('Chin')
 const stride=lining.geometry.index.getX(2)
 const count=m=>m.geometry.attributes.position.count
 const a=new Vector3(),b=new Vector3()
 assert.ok(stride>2&&count(lining)%stride===0)
 for(const face of [{},{aa:1},{oh:.7,pucker:.6},{ee:.8,happy:.9},{ou:1},{ih:1}]){
  rig.driveFace({aa:0,oh:0,ee:0,ou:0,ih:0,happy:0,pucker:0,tongueOut:0,...face})
  rig.update(1/30)
  rig.vrm.scene.updateMatrixWorld(true)
  if(face.ou||face.ih){
   const shape=face.ou?'pucker':'spread'
   assert.ok(weight('Whisker_pads',shape)>0)
   assert.equal(weight('Whisker_pads',shape),weight('Mouth',shape))
  }
  for(let i=0;i<stride;i++){
   lining.getVertexPosition(i,a)
   lower.getVertexPosition(count(lower)-stride+i,b)
   assert.ok(a.distanceTo(b)<1e-6,'lower lip at '+i)
   lining.getVertexPosition(count(lining)-stride+i,a)
   upper.getVertexPosition(i,b)
   assert.ok(a.distanceTo(b)<1e-6,'upper lip at '+i)
  }
 }
 // The transport field follows the complete groom at every draw range.
 const fur=['Crown_fringe','Pelt_fringe','Chin_fringe'].map(name=>[mesh(name)])
 assert.equal(typeof rig.groom.update,'function')
 const {volume,update}=createFibreVolume(fur,rig.bone('hips'),groom.transport.span,true)
 t.after(()=>volume.dispose())
 update()
 const version=volume.version,rest=volume.image.data.slice()
 assert.ok(rest.some(Boolean))
 for(const name of ['Crown_fringe','Pelt_fringe']){
  const g=mesh(name).geometry,index=g.index
  const minimum=groom.patches.find(([i])=>doc.nodes[i].name.replaceAll(' ','_')===name)[1]
  rig.groom(groom.detail[0])
  update()
  assert.equal(volume.version,version)
  assert.ok(g.drawRange.count>0&&g.drawRange.count<index.count)
  assert.equal(g.drawRange.count,6*Math.round(index.count/6*minimum))
  // The last layer stays visible as shorter fibres appear beneath it.
  const {start,count:drawn}=g.drawRange
  assert.equal(start+drawn,index.count)
  const ys=g.attributes.position
  let low=Infinity,high=-Infinity
  for(let i=start;i<start+drawn;i+=6){
   const y=ys.getY(index.getX(i))
   low=Math.min(low,y);high=Math.max(high,y)
  }
  assert.ok(high-low>(name==='Crown_fringe'?.37:1.4))
  rig.groom(groom.detail[1])
  assert.equal(g.index,index)
  assert.equal(g.drawRange.count,index.count)
 }
 rig.bone('head').rotation.y+=.35
 rig.update(0)
 rig.vrm.scene.updateMatrixWorld(true)
 update()
 assert.ok(!volume.image.data.every((x,i)=>x===rest[i]))
 const turned=volume.image.data.slice(),chin=mesh('Chin_fringe')
 const jaw=chin.morphTargetDictionary.open
 chin.morphTargetInfluences[jaw]=1-chin.morphTargetInfluences[jaw]
 update()
 assert.ok(!volume.image.data.every((x,i)=>x===turned[i]))
})

test('a folded sleeve flattens the pile, displaces filling and recovers after release',async t=>{
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const rig=await loadRig(bytes)
 t.after(()=>rig.dispose())
 const {scene}=rig.vrm
 const base=scene.getObjectByName('Pelt'),fringe=scene.getObjectByName('Pelt_fringe')
 assert.ok(base.material.positionNode&&fringe.material.positionNode)
 const pad=createPadding({...groom.padding,base})
 t.after(pad.dispose)
 const {data}=pad.field.image
 function bend(angle,dt){
  rig.reset()
  rig.setArm('left',1,.72,.15,angle,0,0,0,.1,0)
  rig.update(0)
  scene.updateMatrixWorld(true)
  pad.update(dt)
 }
 bend(.1,0)
 const rest=data.slice()
 bend(2.18,0)
 // The first half stores signed backing offset and relative pile compression.
 const fold=data.findIndex((h,i)=>i<data.length/2&&i%4===0&&h<rest[i]-15&&data[i+1]>rest[i+1]+128)
 assert.ok(fold>=0)
 assert.ok(data.some((h,i)=>i<data.length/2&&i%4===0&&h>rest[i]+15))
 const pressed=data[fold+1]
 bend(.1,1/30)
 assert.ok(rest[fold+1]<data[fold+1]&&data[fold+1]<pressed)
 for(let i=0;i<30;i++)pad.update(1/30)
 assert.deepEqual(data,rest)
 assert.equal(pad.update(1/30),false)
})

test('thick paws relax inwards, flex without bottoming out, and plant on both sides',async t=>{
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const rig=await loadRig(bytes)
 t.after(()=>rig.dispose())
 const {bone,vrm}=rig
 const point=new Vector3()
 for(const [side,s] of [['left',1],['right',-1]]){
  const a=relaxedArm
  rig.setArm(side,s,a.swing,a.lift,a.flex,0,0,0,1)
  point.set(0,-1,0).applyQuaternion(bone(side+'Hand').getWorldQuaternion(new Quaternion()))
  assert.ok(s*point.x<-.84)
  bindRotations(await motion('dance'),bone)(.5,1,(name,w)=>name.startsWith(side)?w:0)
  // Simulate the little finger opening inside the shared outer tip.
  const little=bone(side+'LittleDistal').quaternion
  little.identity()
  limitPawFlexion(bone,side,rig.mitt)
  assert.ok(little.angleTo(bone(side+'RingDistal').quaternion)<1e-6)
  for(const finger of ['Index','Middle','Ring','Little']){
   const bend=joint=>-s*bone(side+finger+joint).rotation.z
   const curl=bend('Proximal')+bend('Intermediate')+.5*bend('Distal')
   assert.ok(curl>2&&curl<2.73)
  }
 }
 // Bending the toes changes the support height even at a fixed ankle.
 rig.reset()
 const support=footSupport(true,[],rig.sole,bone)
 const foot=bone('leftFoot'),flat=support(foot,0)
 bone('leftToes').rotateX(.2)
 rig.update(0)
 vrm.scene.updateMatrixWorld(true)
 const height=support(foot,0)
 assert.ok(height<flat-.02)
 let tip=Infinity
 for(const name of ['Paw_soles','Claws','Pelt']){
  const m=vrm.scene.getObjectByName(name),pos=m.geometry.attributes.position
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<.25&&pos.getX(i)>0)
   tip=Math.min(tip,m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).y)
 }
 assert.ok(Math.abs(height-tip)<.0015,`predicted ${height}, skinned ${tip}`)
 const tabletop=createTabletop(rig,await motion('tabletop'))
 for(const yaw of [0,.41,-.52]){
  rig.reset()
  tabletop(1,{yaw,pitch:.11,roll:-.09})
  rig.update(1/30)
  vrm.scene.updateMatrixWorld(true)
  for(const [name,filter] of [['Paw_pads',()=>true],['Claws',y=>y<.25]]){
   const m=vrm.scene.getObjectByName(name),p=m.geometry.attributes.position
   const height=[Infinity,Infinity]
   for(let i=0;i<p.count;i++){
    if(!filter(p.getY(i)))continue
    const side=Number(p.getX(i)>0)
    height[side]=Math.min(height[side],m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld).y)
   }
   for(const h of height)assert.ok(h>=-.0015&&h<.005,name+' at '+h)
  }
 }
 rig.reset()
 const leg={hip:1.25,knee:1.91,ankle:-.56,open:.27}
 rig.setLegs([leg,leg])
 for(let i=0;i<54;i++)rig.update(1/30)
 for(const joint of vrm.springBoneManager.joints)assert.ok(joint.child.getWorldPosition(point).y>.062)
})
