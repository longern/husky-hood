import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadRig} from '../model/live/avatar-runtime.mjs'
import {profileKey} from '../model/live/avatar-profile.mjs'
import {bindDrivers} from '../model/live/avatar-drivers.mjs'
import {compileNumeric} from '../model/live/numeric-worker.mjs'
import {authorProfile,withProfile} from '../scripts/avatar-profiles.mjs'
import {readLibrary} from '../model/live/avatar-library.mjs'

const bytes=readFileSync(new URL('../live/S18-Live-1.0.vrm',import.meta.url))
function documentOf(raw){return JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))}

test('portable graph survives renaming, unsupported entries stay optional',async t=>{
 globalThis.self=globalThis
 globalThis.createImageBitmap=async()=>({width:32,height:32,close(){}})
 globalThis.ProgressEvent??=class extends Event {}
 const doc=documentOf(bytes),profile=doc.extras[profileKey]
 assert.deepEqual(profile,authorProfile(doc,'pbr'))
 assert.ok(bytes.equals(withProfile(bytes,profile)))
 const graph=profile.effects
 const suit=graph.find(e=>e.id==='garment').node
 graph.push({id:'unknown',version:1,script:'never loaded'})
 // Replace even the mesh/material names while keeping the accessor layout.
 doc.extensions.VRMC_vrm.meta.name='Renamed'
 for(const group of [doc.nodes,doc.meshes,doc.materials])group.forEach((v,i)=>v.name='part'+i)
 const load=async p=>{
  const b=withProfile(bytes,p,doc)
  const rig=await loadRig(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
  t.after(()=>rig.dispose())
  return rig
 }
 const rig=await load(profile)
 assert.equal(rig.name,'Renamed')
 assert.equal(rig.garment.name,'part'+suit)
 assert.ok(rig.calibrated&&rig.canCorrect&&rig.canWearHarness)
 assert.ok(rig.garment.material.aoNode)
 const eye=rig.vrm.scene.getObjectByName('part'+graph.find(e=>e.id==='printed-eye').eyes)
 assert.ok(eye.material.aoNode)
 rig.driveFace({aa:.375})
 rig.update(0)
 const hood=rig.vrm.scene.getObjectByName('part'+graph.find(e=>e.id==='printed-eye').hood)
 assert.equal(hood.morphTargetInfluences[hood.morphTargetDictionary.jaw25],.5)
 const plain=await load({version:2,effects:graph})
 assert.ok(!plain.canCorrect&&!plain.calibrated&&!plain.canWearHarness)
 plain.reset()
 plain.update(0)
})

test('joint curves bind once and arithmetic kernels only permit bounded numeric operations',()=>{
 const rotation={x:.75}
 const vrm={humanoid:{normalizedHumanBones:{neck:{}}},expressionManager:{
  getExpression:expressionName=>({expressionName}),setValue:(name,value)=>{rotation[name]=value}
 }}
 const driver=bindDrivers(vrm,{curves:[{joint:'neck',axis:'x',points:[[0,0],[.5,.25],[1,1]],output:'press'}]},()=>({rotation}))
 driver.apply(true)
 assert.equal(rotation.press,.625)
 driver.dispose()
 const compile=ops=>compileNumeric({inputs:2,outputs:2,ops})
 const run=compile(['in0','in1','add',.5,'mul','in0','in1','sub','abs'])
 assert.deepEqual(run(.75,.25),[.5,.5])
 for(const ops of [['call'],['loop'],['in2'],['add'],Array(257).fill(0)])assert.throws(()=>compile(ops))
})

test('optional catalog resolves data files, rejects duplicate IDs, invalid sizes and script URLs',()=>{
 const item={id:'demo',label:'Demo',filename:'rig.vrm',url:'rig.vrm',sha256:'1'.repeat(64),bytes:1024}
 const read=(...avatars)=>readLibrary({version:1,avatars},'https://host.test/live/avatars.json')
 assert.equal(read(item).get('demo').asset.url,'https://host.test/live/rig.vrm?v=111111111111')
 assert.throws(()=>read(item,item))
 for(const change of [{url:'javascript:void(0)'},{bytes:1e12},{sha256:'00'},{id:'local'}])assert.throws(()=>read({...item,...change}))
})
