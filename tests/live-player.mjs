import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Bone,Quaternion,Euler} from 'three'
import {VRMRequiredHumanBoneName} from '../model/live/vendor/three-vrm.module.min.js'
import {inspectVRM,createFaceOutput} from '../model/live/avatar-runtime.mjs'
import {poseHead} from '../model/live/face-motion.mjs'
import {poseArm} from '../model/live/elbow.js'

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
 assert.equal(targets.length,82)
 for(const side of ['left','right'])assert.ok(targets.includes(side+'AxillaPress'))
 for(const [i,name] of targets.entries()){
  const binding=custom['s18_'+name]
  if(name==='ArmContours'){
   assert.equal(mesh.weights[i],1)
   assert.equal(binding,undefined)
  }else{
   assert.equal(mesh.weights[i],0)
   assert.deepEqual(binding.morphTargetBinds,[{node,index:i,weight:1}])
  }
 }
 assert.ok(custom.pucker)
 assert.deepEqual(doc.extensionsUsed.sort(),['VRMC_node_constraint','VRMC_springBone','VRMC_vrm'])
 for(const src of [...doc.images,...doc.buffers])assert.equal(src.uri,undefined)
 const suit=doc.materials.find(m=>m.name==='Bicolor')
 assert.notEqual(suit.occlusionTexture.index,suit.pbrMetallicRoughness.baseColorTexture.index)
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
