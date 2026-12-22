import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4,Vector3} from 'three'
import {loadRig} from '../model/live/avatar-runtime.mjs'
import {createHarness,harnessClearance} from '../model/live/harness.mjs'
import {packSuit} from '../model/live/suit-morph.mjs'

test('S18 harness follows the same poses on sparse and glTF suits and keeps the rings rigid',async()=>{
 // Node needs image placeholders to parse the VRM. No rendering is involved.
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const src=await readFile(new URL('../live/S18-Live-1.0.vrm',import.meta.url))
 const rig=await loadRig(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength))
 const suit=rig.vrm.scene.getObjectByName('Suit')
 const packed=await packSuit(suit.geometry,new AbortController().signal)
 const regular=createHarness(suit),sparse=createHarness(suit,packed)
 const [bands,rings]=sparse.group.children
 const positions=bands.geometry.attributes.position.array
 const frame=new Matrix4(),centre=new Vector3()
 assert.equal(rings.count,8)
 const heights=[]
 for(const lift of [0,1.25,0]){
  rig.reset()
  rig.setLegs([{hip:lift,knee:lift,open:0,ankle:0},{hip:0,knee:0,open:0,ankle:0}],0)
  rig.setArm('left',1,lift?-1.2:harnessClearance(1.303,1.25),.2,.48,0,0,0,0)
  rig.update(1/30)
  regular.update()
  sparse.update()
  assert.ok(positions.every(Number.isFinite))
  assert.deepEqual(positions,regular.group.children[0].geometry.attributes.position.array)
  assert.deepEqual(rings.instanceMatrix.array,regular.group.children[1].instanceMatrix.array)
  const radii=[40,40,30,31,31,30,31,31]
  for(const [i,r] of radii.entries()){
   rings.getMatrixAt(i,frame)
   assert.ok(Math.abs(frame.determinant()/r**3-1)<1e-5)
   for(let axis=0;axis<3;axis++)assert.ok(Math.abs(centre.setFromMatrixColumn(frame,axis).length()-r)<1e-4)
  }
  rings.getMatrixAt(4,frame)
  heights.push(centre.setFromMatrixPosition(frame).y)
 }
 assert.ok(heights[1]>heights[0]+150,'outer thigh ring should lift with the leg')
 assert.ok(Math.abs(heights[0]-heights[2])<1,'the ring should return to the same height')
})
