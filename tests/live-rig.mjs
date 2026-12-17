import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {poseArm} from '../model/live/elbow.js'

function load(file){
 const raw=readFileSync(new URL('../live/'+file,import.meta.url))
 const end=20+raw.readUInt32LE(12)
 const doc=JSON.parse(raw.subarray(20,end))
 const bytes=raw.subarray(end+8)
 const read=index=>{
  const a=doc.accessors[index],view=doc.bufferViews[a.bufferView]
  const offset=view.byteOffset+(a.byteOffset||0)
  const data=bytes.slice(offset,offset+view.byteLength)
  if(a.componentType===5121)return data
  assert.equal(a.componentType,5126)
  return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
 }
 const attr=doc.meshes.find(m=>m.name==='Suit').primitives[0].attributes
 const skin=doc.skins[0],joints=skin.joints.map(i=>doc.nodes[i])
 const parent=new Map(doc.nodes.flatMap(n=>(n.children||[]).map(i=>[doc.nodes[i],n])))
 const world=n=>new T.Vector3(...n.translation).add(parent.has(n)?world(parent.get(n)):new T.Vector3())
 const inv=read(skin.inverseBindMatrices)
 const ids=read(attr.JOINTS_0),w=read(attr.WEIGHTS_0)
 const influence=new Float64Array(joints.length)
 for(let i=0;i<ids.length;i+=4){
  let sum=0
  for(let k=i;k<i+4;k++){
   assert.ok(ids[k]<joints.length && w[k]>=0)
   sum+=w[k]
   influence[ids[k]]+=w[k]
  }
  assert.ok(Math.abs(sum-1)<1e-5)
 }
 for(const [i,n] of joints.entries()){
  const inverse=new T.Vector3().fromArray(inv,16*i+12)
  assert.ok(inverse.add(world(n)).length()<1e-6,n.name)
 }
 return {doc,parent,joints,influence,world}
}

test('S16 exports share pivots and use ten driven supports in VRM 1.0',()=>{
 const current=load('S16-Live-1.0.vrm'),compat=load('S16-Live.vrm')
 assert.equal(compat.joints.length,59)
 assert.equal(current.joints.length,69)
 for(const [i,n] of compat.joints.entries()){
  const p=current.world(current.joints[i])
  const q=compat.world(n).multiply(new T.Vector3(-1,1,-1))
  assert.ok(p.distanceTo(q)<1e-6,n.name)
 }
 for(const side of ['left','right']){
  for(const [support,source] of Object.entries({Elbow:'LowerArm',Shoulder:'UpperArm',Hip:'UpperLeg',HipFront:'UpperLeg',Knee:'LowerLeg'})){
   const i=current.joints.findIndex(n=>n.name===side+support+'Support')
   const node=current.joints[i]
   const {rotation}=node.extensions.VRMC_node_constraint.constraint
   const target=current.doc.nodes[rotation.source]
   assert.equal(target.name,side+source)
   assert.equal(current.parent.get(node),current.parent.get(target))
   assert.deepEqual(node.translation,target.translation)
   assert.ok(rotation.weight>0 && rotation.weight<1 && current.influence[i]>0)
  }
 }
})

test('both forearms use a hinge and wrist orientation is continuous across the soft limit',()=>{
 for(const [side,sign] of [['left',1],['right',-1]]){
  const bones=new Map()
  function get(key){
   if(!bones.has(key))bones.set(key,new T.Object3D())
   return bones.get(key)
  }
  let last=null
  for(let i=0;i<=245;i++){
   poseArm(get,side,sign,.63,.33,i/100,1,1,0)
   const q=get(side+'LowerArm').quaternion
   assert.ok(Math.abs(q.x)+Math.abs(q.z)<1e-7 && Math.abs(q.y)<.897)
   const wrist=get(side+'UpperArm').quaternion.clone().multiply(q).multiply(get(side+'Hand').quaternion)
   if(last)assert.ok(wrist.angleTo(last)<.025)
   last=wrist
  }
 }
})
