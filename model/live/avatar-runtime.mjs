// Load a self-contained VRM for the homepage or the standalone motion page.
import {Box3, LoadingManager, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MToonNodeMaterial} from '@pixiv/three-vrm-materials-mtoon/nodes'
import {VRMLoaderPlugin, VRMUtils, VRMRequiredHumanBoneName, MToonMaterialLoaderPlugin,
        VRMLookAtBoneApplier,VRMSpringBoneCollider,VRMSpringBoneColliderShapePlane} from './vendor/three-vrm.module.min.js'
import {poseArm, axillaWeight, createArmDriver} from './elbow.js'
import {fitStudioMaterials} from './studio.mjs'
import {fitFur} from './fibre-cards.mjs'
import {bindProfile,maxAvatarBytes} from './avatar-profile.mjs'
import {bindDrivers} from './avatar-drivers.mjs'
import {flexDriver, legDriver} from './flex.mjs'
import {sequenceDriver} from './face-motion.mjs'

const required = Object.values(VRMRequiredHumanBoneName)

// Inspect embedded PNG and JPEG headers before browser image decoding. Keep
// the same limits for dropped files and catalog downloads. This is a load
// budget, not a general-purpose validation of arbitrary glTF extensions.
function imageBudget(doc,bytes,start){
 let pixels=0
 for(const image of doc.images??[]){
  const view=doc.bufferViews?.[image.bufferView]
  if(!view||image.uri||doc.buffers[view.buffer??0]?.uri)continue
  const pos=start+(view.byteOffset??0)
  if(view.buffer>0||!Number.isSafeInteger(pos)||pos<start||!Number.isSafeInteger(view.byteLength)||
    view.byteLength<8||pos+view.byteLength>bytes.byteLength)throw Error('Invalid image range')
  const v=new DataView(bytes,pos,view.byteLength)
  let w,h
  if(v.getUint32(0)===0x89504e47){
   w=v.getUint32(16);h=v.getUint32(20)
  }else if(v.getUint16(0)===0xffd8){
   for(let i=2;i+9<v.byteLength&&v.getUint8(i)===255;){
    const marker=v.getUint8(i+1)
    if(marker===255){i++;continue}
    if(marker>=192&&marker<=207&&![196,200,204].includes(marker)){
     h=v.getUint16(i+5);w=v.getUint16(i+7)
     break
    }
    if(marker===218)break
    i+=2+v.getUint16(i+2)
   }
  }else continue
  if(!w||!h||w>8192||h>8192||(pixels+=w*h)>64*1024*1024)throw Error('Invalid or excessive texture dimensions')
 }
}
export function inspectVRM(bytes) {
 if(bytes.byteLength>maxAvatarBytes)throw Error('VRM exceeds player limit')
 const v = new DataView(bytes)
 if (v.byteLength < 28 || v.getUint32(0) !== 0x676c5446 || v.getUint32(4,true) !== 2 ||
     v.getUint32(8,true) !== v.byteLength || v.getUint32(16) !== 0x4a534f4e) throw Error('Invalid GLB')
 const length = v.getUint32(12,true)
 if (length > bytes.byteLength-20 || length > 8*1024*1024) throw Error('Invalid header length')
 const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)))
 // Bound sparse expansion as well as the compressed file size.
 if(!Array.isArray(doc.nodes)||doc.nodes.length>4096||!Array.isArray(doc.accessors)||
    doc.accessors.length>16384||(doc.images?.length??0)>256)throw Error('Excessive VRM resources')
 let elements=0
 for(const a of doc.accessors){
  if(!Number.isSafeInteger(a.count)||a.count<1||(elements+=a.count)>32e6)throw Error('Excessive accessor size')
 }
 const {VRM,VRMC_vrm} = doc.extensions || {}
 const refs = VRMC_vrm?.humanoid?.humanBones ?? VRM?.humanoid?.humanBones
 const bones = Array.isArray(refs) ? Object.fromEntries(refs.map(b=>[b.bone,b])) : refs
 if (!bones || !required.every(key=>doc.nodes?.[bones[key]?.node])) throw Error('Incomplete VRM humanoid')
 for (const entry of [...(doc.buffers||[]), ...(doc.images||[])]) {
  if (entry.uri && !/^data:/i.test(entry.uri)) throw Error('External asset')
 }
 imageBudget(doc,bytes,28+length)
 return VRMC_vrm ? '1.0' : '0.x'
}

export function createFaceOutput(vrm) {
 const manager = vrm.expressionManager, look = vrm.lookAt
 const has = key=>!!manager?.getExpression(key)
 const expr = (key,value)=>manager?.setValue(key,value)
 const boneGaze = look?.applier instanceof VRMLookAtBoneApplier
 const blinkBoth = has('blink') && !(has('blinkLeft') && has('blinkRight'))
 if (look) {
  look.autoUpdate=false
  look.update(0)
 }
 return values=>{
  for (const [key,value] of Object.entries(values)) {
   if (blinkBoth && key.startsWith('blink')) continue
   if (boneGaze && key.startsWith('look')) continue
   expr(key,value)
  }
  if (blinkBoth) expr('blink', (values.blinkLeft+values.blinkRight)*.5)
  if (boneGaze) {
   look.yaw=30*(values.lookLeft-values.lookRight)
   look.pitch=20*(values.lookDown-values.lookUp)
  }
  if (has('aa')) {
   // Some avatars expose only a single opening, with no rounded vowels.
   let missing=0
   for (const [key,amplitude] of [['ih',.26],['ou',.46],['ee',.53],['oh',.86]]) {
    if (!has(key)) missing+=values[key]*amplitude
   }
   if (missing) expr('aa',values.aa+missing)
  }
 }
}

function frameFor(vrm,bone,bindBounds=false) {
 const head=bone('head').getWorldPosition(new Vector3())
 const foot=Math.min(...['leftFoot','rightFoot'].map(k=>bone(k).getWorldPosition(new Vector3()).y))
 const span=head.y-foot
 if (!(span>0 && Number.isFinite(span))) throw Error('Invalid humanoid scale')
 // Keep long weapons, tails and helper meshes from shrinking the whole character.
 const box=new Box3()
 if(bindBounds){
  // Our own skinned meshes have tight accessor bounds in scene space at rest.
  const part=new Box3()
  vrm.scene.traverse(o=>{
   if(o.isMesh&&o.geometry.boundingBox)box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld))
  })
 }
 if(box.isEmpty())box.setFromObject(vrm.scene,true)
 const top=Math.min(head.y+span*.65, Math.max(head.y+span*.11,box.max.y))
 const bottom=Math.max(foot-span*.22,Math.min(foot,box.min.y))
 const height=top-bottom
 const shoulders=['leftUpperArm','rightUpperArm'].map(n=>bone(n).getWorldPosition(new Vector3()))
 return {head,top,bottom,height, centre:shoulders[0].lerp(shoulders[1],.5)}
}

// A VRM expression can store the shape, but has no bone-angle input. Route
// computed weights through the same public expressions other hosts can set.
// Older S18 files only have the raw mesh targets.
function poseChannels(vrm, {mesh:suit,prefix}) {
 const manager=vrm.expressionManager
 const index=suit.morphTargetDictionary
 const channels=Object.entries(index).filter(([key])=>key!=='ArmContours')
 const bound=channels.every(([key])=>manager?.getExpression(prefix+key))
 const values=suit.morphTargetInfluences.slice()
 return {
  morphTargetDictionary:index,morphTargetInfluences:values,
  apply(enabled){
   for (const [name,i] of channels) {
    const value=enabled ? values[i] : 0
    if(bound)manager.setValue(prefix+name,value)
    else suit.morphTargetInfluences[i]=value
   }
  }
 }
}

function makeRig(gltf,version) {
 const {vrm}=gltf.userData
 const legacy=version==='0.x'
 VRMUtils.rotateVRM0(vrm)
 vrm.scene.updateMatrixWorld(true)
 const bone=name=>vrm.humanoid.getNormalizedBoneNode(name)
 if (!required.every(bone)) throw Error('Missing required bone')
 const complete=['chest','upperChest','neck',...['left','right'].flatMap(side=>
   ['Shoulder','ThumbMetacarpal','ThumbDistal',...['Index','Middle','Ring','Little'].flatMap(d=>[d+'Proximal',d+'Intermediate',d+'Distal'])].map(x=>side+x))].every(bone)
 const binding=bindProfile(gltf,bone,complete)
 const {garment,illustrated=false,arm:profile,camera,hat}=binding
 const suit=garment?poseChannels(vrm,garment):null
 const updateStudio=fitStudioMaterials(binding,legacy,bone)
 vrm.scene.traverse(o=>{
  if(o.isSkinnedMesh){
   o.frustumCulled=false
   // Three r180 can produce degenerate skinned tangents. For third-party
   // materials let the renderer reconstruct a basis from screen derivatives.
   if(!suit && o.geometry.hasAttribute('tangent'))o.geometry.deleteAttribute('tangent')
  }
  if(o.isMesh && !o.material?.isMToonMaterial)o.castShadow=o.receiveShadow=!illustrated
 })
 const groom=binding.fur&&fitFur(binding.fur,bone('hips'))
 const hasFur=!!groom
 // Four visible fingers can share the standard ring and little finger
 // chains. Older files store the same hints under the original keys.
 const hand=vrm.humanoid.getRawBoneNode('leftHand').userData
 const foot=vrm.humanoid.getRawBoneNode('leftFoot').userData
 const mitt=complete&&(hand.fingerPockets===4||hand.tigerMitt===true)
 const points=foot.footSupport??foot.tigerSole
 let sole=Array.isArray(points)&&points.length>0&&points.length<=512&&
  points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))?points:undefined
 const weights=foot.footSupportToeWeights
 if(sole&&Array.isArray(weights)&&weights.length===sole.length&&
    weights.every(w=>Number.isFinite(w)&&w>=0&&w<=1)){
  sole=sole.map((p,i)=>[...p,weights[i]])
 }
 if(binding.floor!=null&&vrm.springBoneManager){
  // The room floor belongs to this stage. The moving body colliders,
  // including both thighs, travel with the exported spring chain.
  const floor=new VRMSpringBoneCollider(new VRMSpringBoneColliderShapePlane({
   normal:new Vector3(0,1,0),offset:new Vector3(0,binding.floor,0)
  }))
  vrm.scene.add(floor)
  floor.updateWorldMatrix(true,false)
  const group={name:'Studio floor',colliders:[floor]}
  for(const j of vrm.springBoneManager.joints)j.colliderGroups=[...j.colliderGroups,group]
 }
 const frame=suit?null:frameFor(vrm,bone,hasFur||illustrated)
 const driveFace=createFaceOutput(vrm)
 const expr=(name,val)=>vrm.expressionManager?.setValue(name,val)
 const correct=flexDriver(suit,bone,garment)
 const sampleJaw=binding.sequence&&sequenceDriver(binding.sequence)
 const drivers=bindDrivers(vrm,binding,bone)
 const canCorrect=!!(suit||sampleJaw||drivers)
 const setLegs=legDriver(bone,!!suit||!!sole,sole)
 const setArm=(side,sign,down,forward,bend,plane,up,...args)=>{
  poseArm(bone,side,sign,down,forward,bend,plane,up,...args)
  if(mitt){
   // In the mitten bind pose the paw pads face down. Keep the wrists
   // neutral at rest and let an explicit wave or tracked hand take over.
   bone(side+'Hand').rotateX(1.41*(1-up))
  }
  const index=suit?.morphTargetDictionary[side+'Axilla']
  if(index!==undefined)suit.morphTargetInfluences[index]=axillaWeight(down,forward)
 }
 // Only use measured contact volumes for their matching body. Other
 // humanoids must be usable without fingers or a chest chain.
 const fitArm=profile ? createArmDriver(bone,setArm,profile) :
  (side,s,down,forward,bend,plane,up,wave,rest,turn,wrist,clavicles)=>{
   setArm(side,s,down,forward,bend,plane,up,wave,rest,turn,clavicles)
   wrist?.()
  }
 const rig={
  vrm,version,bone,expr,setArm,setLegs,fitArm,driveFace,frame,groom,hasFur,illustrated,sole,mitt,
  camera,hat,fitPreview:profile?.fitPreview===true,calibrated:!!profile,
  garment:garment?.mesh,canWearHarness:!legacy&&!!binding.strap,
  name:vrm.meta.name || vrm.meta.title || 'VRM',
  canCorrect,enhanced:canCorrect,
  reset(){
   vrm.humanoid.resetNormalizedPose()
   vrm.expressionManager?.resetValues()
   if(suit)suit.morphTargetInfluences.fill(0)
  },
  update(dt){
   if(rig.enhanced)correct()
   suit?.apply(rig.enhanced)
   drivers?.apply(rig.enhanced)
   if(legacy){
    for(const {node} of Object.values(vrm.humanoid.normalizedHumanBones)){
     node.quaternion.x*=-1
     node.quaternion.z*=-1
    }
   }
   vrm.update(dt)
   if(rig.enhanced)sampleJaw?.()
   updateStudio?.()
  },
  dispose(){drivers?.dispose();vrm.scene.removeFromParent(); VRMUtils.deepDispose(vrm.scene)}
 }
 return rig
}

export async function loadRig(bytes) {
 const version=inspectVRM(bytes)
 const manager=new LoadingManager()
 manager.setURLModifier(url=>{
  if(!/^(blob:|data:)/i.test(url))throw Error('Expected an embedded VRM asset')
  return url
 })
 const loader=new GLTFLoader(manager)
 loader.register(parser=>new VRMLoaderPlugin(parser,{
  mtoonMaterialPlugin:new MToonMaterialLoaderPlugin(parser,{materialType:MToonNodeMaterial})
 }))
 const obj=await loader.parseAsync(bytes,'')
 try {
  return makeRig(obj,version)
 } catch(error) {
  VRMUtils.deepDispose(obj.scene)
  throw error
 }
}
