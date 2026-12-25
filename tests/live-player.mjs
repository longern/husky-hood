import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Bone,Quaternion,Euler} from 'three'
import {VRMRequiredHumanBoneName} from '../model/live/vendor/three-vrm.module.min.js'
import {inspectVRM,createFaceOutput} from '../model/live/avatar-runtime.mjs'
import {poseHead} from '../model/live/face-motion.mjs'
import {poseArm} from '../model/live/elbow.js'
import {sourceS18} from '../model/live/s18-source.mjs'

function asset(name){
 const buffer=readFileSync(new URL('../live/'+name,import.meta.url))
 return {bytes:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length),
  doc:JSON.parse(buffer.subarray(20,20+buffer.readUInt32LE(12)))}
}
test('standalone VRM carries individual standard expression bindings for every dynamic garment channel',()=>{
 const {bytes,doc}=asset('S18-Live-1.0.vrm')
 assert.equal(inspectVRM(bytes),'1.0')
 assert.equal(inspectVRM(asset('S18-Live.vrm').bytes),'0.x')
 const node=doc.nodes.findIndex(n=>n.name==='Suit')
 const mesh=doc.meshes[doc.nodes[node].mesh]
 const {custom}=doc.extensions.VRMC_vrm.expressions
 const targets=mesh.extras.targetNames
 const overlay=doc.accessors[mesh.primitives[0].attributes.WEIGHTS_0]
 assert.ok(overlay.bufferView!==undefined && overlay.sparse.count>0)
 assert.equal(overlay.type,'VEC4')
 assert.equal(targets.length,84)
 const padNode=doc.nodes.findIndex(n=>n.name==='Paw pads')
 const padNames=doc.meshes[doc.nodes[padNode].mesh].extras.targetNames
 assert.deepEqual(padNames,['leftPalmPress','rightPalmPress'])
 for(const side of ['left','right'])assert.ok(targets.includes(side+'AxillaPress'))
 for(const [i,name] of targets.entries()){
  const binding=custom['s18_'+name]
  if(name==='ArmContours'){
   assert.equal(mesh.weights[i],1)
   assert.equal(binding,undefined)
  }else{
   assert.equal(mesh.weights[i],0)
   const binds=[{node,index:i,weight:1}]
   if(padNames.includes(name))binds.push({node:padNode,index:padNames.indexOf(name),weight:1})
   assert.deepEqual(binding.morphTargetBinds,binds)
  }
 }
 assert.ok(custom.pucker)
 assert.deepEqual(doc.extensionsUsed.sort(),['VRMC_node_constraint','VRMC_springBone','VRMC_vrm'])
 for(const src of [...doc.images,...doc.buffers])assert.equal(src.uri,undefined)
 const suit=doc.materials.find(m=>m.name==='Bicolor')
 assert.notEqual(suit.occlusionTexture.index,suit.pbrMetallicRoughness.baseColorTexture.index)
 for(const name of ['Bicolor','Hood']){
  const m=doc.materials.find(m=>m.name===name)
  const p=doc.meshes.find(mesh=>mesh.primitives[0].material===doc.materials.indexOf(m)).primitives[0]
  const paint=m.pbrMetallicRoughness
  assert.equal(paint.metallicFactor,0)
  for(const map of [paint.baseColorTexture,paint.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture]){
   assert.ok(doc.images[doc.textures[map.index].source])
   assert.ok(doc.accessors[p.attributes['TEXCOORD_'+(map.texCoord??0)]])
  }
 }
 const start=28+new DataView(bytes).getUint32(12,true)
 for(const view of doc.bufferViews)assert.ok(view.byteOffset+view.byteLength<=bytes.byteLength-start)
 for(const image of doc.images){
  const data=new DataView(bytes,start+doc.bufferViews[image.bufferView].byteOffset)
  assert.equal(data.getUint32(0),0x89504e47)
 }
})

test('local importer rejects truncated, external and non-humanoid content before glTF loading',()=>{
 const {doc,bytes}=asset('S18-Live-1.0.vrm')
 assert.throws(()=>inspectVRM(bytes.slice(0,-4)))
 function inspect(){
  const data=new TextEncoder().encode(JSON.stringify(doc))
  const raw=new Uint8Array(data.length+20)
  raw.set(new Uint8Array(bytes,0,20))
  const v=new DataView(raw.buffer)
  v.setUint32(8,raw.length,true)
  v.setUint32(12,data.length,true)
  raw.set(data,20)
  return inspectVRM(raw.buffer)
 }
 doc.images.push({uri:'https://example.invalid/paint.png'})
 assert.throws(inspect,/External/)
 doc.images.pop()
 delete doc.extensions.VRMC_vrm.humanoid.humanBones.rightFoot
 assert.throws(inspect,/humanoid/)
})

test('minimum human bone set shares full torso rotation and has no shoulder or finger dependency',()=>{
 const all=new Map(Object.values(VRMRequiredHumanBoneName).map(name=>[name,new Bone()]))
 const bone=name=>all.get(name)
 const target={pitch:.21,yaw:.13,roll:-.12}
 poseHead(bone,target,.15,-.13,.06)
 const result=bone('spine').quaternion.clone().multiply(bone('head').quaternion)
 assert.ok(result.angleTo(new Quaternion().setFromEuler(new Euler(.21,.13,-.12,'YXZ')))<1e-6)
 poseArm(bone,'left',1,1.2,.23,.9,.4,.6,0)
 assert.ok(bone('leftLowerArm').quaternion.angleTo(new Quaternion())>.8)
})

test('one blink and one mouth key remain usable without lookAt or a complete expression set',()=>{
 const weights={blink:0,aa:0}
 const drive=createFaceOutput({expressionManager:{
  getExpression:key=>Object.hasOwn(weights,key), setValue:(key,v)=>{if(Object.hasOwn(weights,key))weights[key]=v}
 }})
 const values={blinkLeft:.72,blinkRight:.84,aa:0,oh:1,ih:0,ee:0,ou:0}
 drive(values)
 assert.equal(weights.blink,.78)
 assert.equal(weights.aa,.86)
 createFaceOutput({})(values)
})

test('Husky 2 embeds MToon and preserves the S18 rig and source buffers before the PBR finish',async()=>{
 const original=await sourceS18(),toon=asset('S18-Husky2-1.0.vrm')
 const {doc}=toon
 assert.equal(inspectVRM(toon.bytes),'1.0')
 assert.equal(doc.extensions.VRMC_vrm.meta.name,'哈士奇2')
 assert.ok(doc.extensionsUsed.includes('VRMC_materials_mtoon'))
 for(const m of doc.materials){
  const shader=m.extensions.VRMC_materials_mtoon
  assert.equal(shader.specVersion,'1.0')
  if(['Hood','Bicolor'].includes(m.name))assert.ok(shader.outlineWidthFactor>0)
 }
 // Texture sizes move the absolute offsets saved for the offline baker.
 for(const {doc} of [original,toon,asset('S18-Live-1.0.vrm')]){
  const {flexBake,axillaBake}=doc.meshes.find(m=>m.name==='Suit').extras
  for(const bake of [flexBake,axillaBake]){
   assert.equal(bake.bytes,doc.bufferViews[bake.views].byteOffset)
   delete bake.bytes
  }
 }
 original.doc.extensions.VRMC_vrm.meta.name='哈士奇2'
 for(const key of ['accessors','nodes','skins','meshes','extensions'])assert.deepEqual(doc[key],original.doc[key])
 const payload=({bytes,doc},i)=>{
  const v=doc.bufferViews[i]
  return Buffer.from(bytes,28+new DataView(bytes).getUint32(12,true)+v.byteOffset,v.byteLength)
 }
 const images=new Set(original.doc.images.map(i=>i.bufferView))
 assert.equal(doc.bufferViews.length,original.doc.bufferViews.length)
 for(const i of doc.bufferViews.keys())if(!images.has(i))assert.ok(original.views[i].equals(payload(toon,i)), 'changed view '+i)
})

test('Shiba is an independent textured VRM with its own hood, matching rig and expressions',()=>{
 const husky=asset('S18-Live-1.0.vrm'),shiba=asset('S18-Shiba-1.0.vrm')
 const {doc,bytes}=shiba
 assert.equal(inspectVRM(bytes),'1.0')
 assert.equal(doc.extensions.VRMC_vrm.meta.name,'S18 Shiba • Live')
 assert.deepEqual(doc.extensions.VRMC_vrm.humanoid,husky.doc.extensions.VRMC_vrm.humanoid)
 assert.deepEqual(doc.extensions.VRMC_vrm.expressions,husky.doc.extensions.VRMC_vrm.expressions)
 assert.deepEqual(doc.extensions.VRMC_springBone,husky.doc.extensions.VRMC_springBone)
 const start=28+new DataView(bytes).getUint32(12,true)
 assert.equal(doc.buffers.length,1)
 assert.equal(start+doc.buffers[0].byteLength,bytes.byteLength)
 for(const view of doc.bufferViews){
  assert.equal(view.byteOffset%4,0)
  assert.ok(view.byteOffset+view.byteLength<=doc.buffers[0].byteLength)
 }
 function image({doc,bytes},name){
  const v=doc.bufferViews[doc.images.find(i=>i.name===name).bufferView]
  const start=28+new DataView(bytes).getUint32(12,true)
  return Buffer.from(bytes,start+v.byteOffset,v.byteLength)
 }
 for(const name of ['Hood','Lids','Bicolor','Eyes']){
  assert.equal(image(shiba,name).readUInt32BE(),0x89504e47)
  assert.ok(!image(shiba,name).equals(image(husky,name)))
 }
 const hood=doc=>doc.accessors[doc.meshes.find(m=>m.name==='Hood').primitives[0].attributes.POSITION]
 const a=hood(husky.doc),b=hood(doc)
 assert.equal(a.count,b.count)
 assert.ok(b.max[0]>a.max[0]&&b.max[1]<a.max[1]&&b.max[2]<a.max[2])
})
