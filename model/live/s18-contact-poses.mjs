// Offline input to bake_s18_contact.py. Reuse the player's correctives
// and joint transforms so the ray bake sees the same garment as the VRM.
import {readFile} from 'node:fs/promises'
import {loadRig} from './avatar-runtime.mjs'
import {relaxedArm} from './elbow.js'
import {relaxDigits} from './hand-motion.mjs'

// Only mesh data is needed. Do not decode images or initialize a GPU.
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}})
const bytes=await readFile(new URL('../../live/S18-Live-1.0.vrm',import.meta.url))
const rig=await loadRig(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const suit=rig.vrm.scene.getObjectByName('Suit')
const frames=[]
for(const [label,swing,lift,bend,leg] of [
  ['lowered',relaxedArm.swing,relaxedArm.lift,relaxedArm.flex],
  ['raised',-.80,.135,.43,{hip:.18,knee:.28,open:.34,ankle:-.10}],
  ['reach',.58,.56,.61,{hip:.75,knee:1.17,open:.20,ankle:-.42}],
  ['close',1.44,-.03,.215]
]){
  rig.reset()
  for(const [side,sign] of [['left',1],['right',-1]]){
    rig.setArm(side,sign,swing,lift,bend,0,0,0,1)
    relaxDigits(rig.bone,side,sign,.19)
  }
  if(leg)rig.setLegs([leg,leg])
  rig.update(0)
  rig.vrm.scene.updateMatrixWorld(true)
  suit.skeleton.update()
  const pose=Array.from(suit.skeleton.boneMatrices)
  const shapes=Object.fromEntries(Object.entries(suit.morphTargetDictionary)
    .map(([name,j])=>[name,suit.morphTargetInfluences[j]]).filter(([,value])=>value))
  frames.push({label,pose,shapes})
}
rig.dispose()
process.stdout.write(JSON.stringify(frames))
