import {Euler,LoadingManager,MathUtils,Quaternion,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {maxMotionBytes} from './avatar-profile.mjs'
import {VRMAnimationLoaderPlugin} from '@pixiv/three-vrm-animation'

// Only embedded animation data. A locally opened motion cannot fetch other
// files, install model extensions or replace the avatar's geometry.
function inspect(bytes){
 const view=new DataView(bytes)
 if(bytes.byteLength>maxMotionBytes||bytes.byteLength<28||view.getUint32(0,true)!==0x46546c67||
    view.getUint32(4,true)!==2||view.getUint32(8,true)!==bytes.byteLength||view.getUint32(16,true)!==0x4e4f534a)
  throw Error('Expected a binary VRMA')
 const size=view.getUint32(12,true)
 if(size>2*1024*1024||size+28>bytes.byteLength)throw Error('Invalid VRMA header')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)))
 const animation=doc.animations?.[0]
 if(!doc.extensions?.VRMC_vrm_animation||doc.animations?.length!==1||doc.buffers?.length!==1||
    doc.buffers[0].uri!=null||doc.images?.length||doc.meshes?.length||doc.skins?.length||
    !Array.isArray(doc.nodes)||doc.nodes.length>512||animation.channels.length>256||
    view.getUint32(24+size,true)!==0x004e4942||view.getUint32(20+size,true)!==bytes.byteLength-size-28)
  throw Error('Unsupported VRMA')
 // Validate the tree and bound expanded keyframes before handing a local
 // file to GLTFLoader. Several tracks can reference the same accessor.
 const parents=new Map()
 for(const [index,node] of doc.nodes.entries()){
  for(const child of node.children??[]){
   if(!Number.isInteger(child)||!doc.nodes[child]||parents.has(child))throw Error('Invalid VRMA tree')
   parents.set(child,index)
  }
 }
 for(const child of parents.keys()){
  for(let i=parents.get(child);i!=null;i=parents.get(i)){
   if(i===child)throw Error('Cyclic VRMA tree')
  }
 }
 for(const buffer of doc.bufferViews){
  const start=buffer.byteOffset??0
  if(buffer.buffer!==0||buffer.extensions||!Number.isSafeInteger(start)||start<0||
     !Number.isSafeInteger(buffer.byteLength)||buffer.byteLength<1||
     start+buffer.byteLength>bytes.byteLength-size-28)throw Error('Invalid VRMA buffer')
 }
 let keys=0
 for(const {sampler,target} of animation.channels){
  const {input,output,interpolation='LINEAR'}=animation.samplers[sampler]
  const time=doc.accessors[input],value=doc.accessors[output]
  if(!['rotation','translation'].includes(target.path)||!doc.nodes[target.node]||
     !['LINEAR','STEP'].includes(interpolation)||time.type!=='SCALAR'||
     value.type!==(target.path==='rotation'?'VEC4':'VEC3')||time.count!==value.count||
     !Number.isSafeInteger(time.count)||time.count<1||(keys+=time.count)>1500000)
   throw Error('Invalid motion channel')
  for(const a of [time,value]){
   const buffer=doc.bufferViews[a.bufferView]
   if(a.sparse||a.componentType!==5126||!buffer||(buffer.byteStride??4)>252)
    throw Error('Unsupported VRMA accessor')
  }
 }
}
export async function parseVRMA(bytes){
 inspect(bytes)
 const manager=new LoadingManager()
 manager.setURLModifier(()=>{throw Error('External VRMA resource')})
 const loader=new GLTFLoader(manager).register(parser=>new VRMAnimationLoaderPlugin(parser))
 const {userData}=await loader.parseAsync(bytes,'')
 const clip=userData.vrmAnimations?.[0]
 if(!clip||!Number.isFinite(clip.duration)||clip.duration<0)throw Error('Missing VRMA animation')
 const {humanoidTracks,expressionTracks,lookAtTrack,restHipsPosition}=clip
 function sample(track){
  if(!track.times.every((t,i)=>Number.isFinite(t)&&t>=0&&(!i||t>track.times[i-1]))||
     !track.values.every(Number.isFinite))throw Error('Invalid VRMA keyframes')
  return track.createInterpolant()
 }
 const rotations=new Map(),expressions=new Map()
 for(const [name,track] of humanoidTracks.rotation)rotations.set(name,sample(track))
 for(const channel of [expressionTracks.preset,expressionTracks.custom]){
  for(const [name,track] of channel){
   if(!(name in Object.prototype))expressions.set(name,sample(track))
  }
 }
 const root=humanoidTracks.translation.get('hips')
 if(root&&!(restHipsPosition.y>.001))throw Error('Invalid rest hips')
 const translation=root&&sample(root),look=lookAtTrack&&sample(lookAtTrack)
 if(!rotations.size&&!translation&&!expressions.size&&!look)throw Error('Empty VRMA')
 const gaze=new Euler(),q=new Quaternion()
 const unit=x=>MathUtils.clamp(x,0,1)
 return {
  duration:clip.duration,rotations,restHipsPosition,translation,
  face(time,values,weight){
   for(const [key,track] of expressions){
    const v=unit(track.evaluate(time)[0])
    for(const name of key==='blink'?['blinkLeft','blinkRight']:[key]){
     values[name]=MathUtils.lerp(values[name]??0,v,weight)
    }
   }
   if(look){
    gaze.setFromQuaternion(q.fromArray(look.evaluate(time)).normalize(),'YXZ')
    const x=gaze.y/(Math.PI/6),y=-gaze.x/(Math.PI/9)
    for(const [name,value] of Object.entries({lookLeft:x,lookRight:-x,lookUp:y,lookDown:-y})){
     values[name]=MathUtils.lerp(values[name]??0,unit(value),weight)
    }
   }
  }
 }
}

// Combine rotation on optional missing parent bones with the next bone
// present on this avatar. All quaternions stay in normalized VRM 1.0 space.
const optional={chest:'spine',upperChest:'chest',neck:'upperChest',head:'neck',
 leftShoulder:'upperChest',rightShoulder:'upperChest',leftUpperArm:'leftShoulder',rightUpperArm:'rightShoulder'}
export function bindRotations(clip,bone){
 const chains=[]
 for(const name of new Set([...clip.rotations.keys(),...Object.keys(optional)])){
  const node=bone(name)
  if(!node)continue
  const tracks=[]
  for(let key=name;key;key=optional[key]){
   if(key!==name&&bone(key))break
   const track=clip.rotations.get(key)
   if(track)tracks.unshift(track)
  }
  if(tracks.length)chains.push({name,node,tracks})
 }
 const part=new Quaternion(),goal=new Quaternion()
 return (time,weight=1,select)=>{
  for(const {name,node,tracks} of chains){
   const blend=select?select(name,weight):weight
   if(!blend)continue
   goal.identity()
   for(const track of tracks)goal.multiply(part.fromArray(track.evaluate(time)))
   node.quaternion.slerp(goal.normalize(),blend)
  }
 }
}

export function bindHips(clip,hips,rest=hips.position.clone()){
 if(!clip.translation)return
 const delta=new Vector3()
 const scale=rest.y/clip.restHipsPosition.y
 return (time,weight)=>{
  delta.fromArray(clip.translation.evaluate(time)).sub(clip.restHipsPosition).multiplyScalar(scale)
  hips.position.lerp(delta.add(rest),weight)
 }
}
