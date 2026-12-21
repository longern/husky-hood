import * as T from 'three/webgpu'
import {VRMUtils} from './vendor/three-vrm.module.min.js'
import {relaxedArm} from './elbow.js'
import {createStudio} from './studio.mjs'
import {prepareSuit} from './suit-morph.mjs'
import {yieldPreview,warmPreview} from './preview-setup.mjs'
import {loadRig} from './avatar-runtime.mjs'
import {createHandDriver,relaxDigits} from './hand-motion.mjs'
import {poseHead} from './face-motion.mjs'

function surface(size){
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(size,size)
 return Object.assign(document.createElement('canvas'),{width:size,height:size})
}

function createGround(){
 const tex=surface(256),ctx=tex.getContext('2d')
 const grad=ctx.createRadialGradient(128,128,0,128,128,128)
 grad.addColorStop(0,'#15142768')
 grad.addColorStop(.5,'#191b2a24')
 grad.addColorStop(1,'#191b2a00')
 ctx.fillStyle=grad
 ctx.fillRect(0,0,256,256)
 const ground=new T.Mesh(new T.PlaneGeometry(.93,.59),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(tex),transparent:true,depthWrite:false
 }))
 ground.rotation.x=-Math.PI/2
 return ground
}

// Both render paths own the entire scene. Only pose values, camera parameters
// and the small portrait/shoulder measurements cross the thread boundary.
export async function createStage(canvas,width,signal,report,lost){
 const remote=typeof document==='undefined'
 if(remote&&!navigator.gpu)throw Error('No worker WebGPU support')
 const renderer=new T.WebGPURenderer({canvas,antialias:true,alpha:true})
 await renderer.init()
 const {backend}=renderer
 const webgpu=!!backend.isWebGPUBackend
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(14,1,.01,100)
 const ground=createGround()
 let disposeStudio,rig
 const hand=createHandDriver(name=>rig.bone(name))
 renderer.onDeviceLost=lost
 function dispose(){
  renderer.onDeviceLost=()=>{}
  VRMUtils.deepDispose(scene)
  disposeStudio?.()
  renderer.dispose()
  if(webgpu){
   backend.context.unconfigure()
   backend.device.destroy()
  }else backend.gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
 if(signal.aborted||remote&&!webgpu){
  dispose()
  signal.throwIfAborted()
  throw Error('Worker WebGPU initialization failed')
 }
 signal.addEventListener('abort',dispose,{once:true})
 await yieldPreview(signal)
 disposeStudio=createStudio(renderer,scene,width)
 scene.add(ground)
 scene.onBeforeRender=()=>rig.prepareDraw?.()
 function pose(mode='stand',t=0){
  const {bone,expr,setArm}=rig
  rig.reset()
  if(mode!=='T'){
   for (const [l,s] of [['left',1],['right',-1]]){
    let lift=mode==='wave'&&s===1
    setArm(l,s,lift?.632:relaxedArm.swing,lift?.33:relaxedArm.lift,
            lift?1.91:relaxedArm.flex,lift?1:0,lift?1:0,lift?.3*Math.sin(t*6):0,lift?0:1)
    relaxDigits(bone,l,s,lift?.05:.19)
   }
   if(mode==='wave'){expr('happy',.66);bone('head').rotation.z=-.095}
   if(mode==='blink')expr('blink',1)
   if(mode==='talk')expr('aa',1)
   if(mode==='turn') {bone('head').rotation.set(.17,.47,-.06);bone('neck')?.rotation.set(0,.21,0)}
  }
  rig.update(0)
 }

 function animate({head,lean,sy,sp,follow,legs,arms,hands,now,dt,ease}){
  const {bone,fitArm}=rig
  rig.reset()
  poseHead(bone,head,lean,sy,sp,follow)
  rig.setLegs(legs)
  if(hands.sample)hand.sample(...hands.sample)
  for(const {side,s,down,forward,bend,plane,up,wave,rest,turn,tracked} of arms){
   relaxDigits(bone,side,s,.19-.155*up)
   const wrist=hand.drive(side,s,now,dt,ease,up,tracked,hands.ready)
   fitArm(side,s,down,forward,bend,plane,up,wave,rest,turn,wrist)
  }
  fitArm.separate?.()
  rig.driveFace(head.expressions)
  rig.update(dt)
 }

 function shoulders(){
  return ['leftUpperArm','rightUpperArm'].map(name=>rig.bone(name).getWorldPosition(new T.Vector3()).toArray())
 }

 async function portrait(){
  const {frame}=rig
  const target=frame?.head.clone()??new T.Vector3(0,1.714,.05)
  if(frame)target.y+=(frame.top-target.y)*.22
  const size=frame?Math.max(frame.height*.24,2.3*(frame.top-frame.head.y)):.49
  const lens=new T.PerspectiveCamera(14,1,.01,100)
  const distance=size/(2*Math.tan(7*Math.PI/180))
  lens.position.copy(target).add(new T.Vector3(.21,0,1).normalize().multiplyScalar(distance))
  lens.lookAt(target)
  ground.visible=false
  pose()
  renderer.setDrawingBufferSize(132,132,1)
  if(remote)await renderer.compileAsync(scene,lens)
  else await warmPreview(renderer,scene,lens,signal)
  await backend.device?.queue.onSubmittedWorkDone()
  signal.throwIfAborted()
  renderer.render(scene,lens)
  // A synchronous pixel read on the first submission can stall the
  // browser compositor even though rendering happens in a worker.
  const snapshot=remote?canvas.transferToImageBitmap():null
  const ctx=surface(132).getContext('2d')
  if(!snapshot)ctx.drawImage(canvas,0,0)
  await backend.device?.queue.onSubmittedWorkDone()
  if(snapshot){
   ctx.drawImage(snapshot,0,0)
   snapshot.close()
  }
  return ctx.getImageData(0,0,132,132)
 }

 async function load(data){
  report('正在准备骨骼和表情…')
  const next=await loadRig(data)
  const previous=rig
  try{
   await yieldPreview(signal)
   await prepareSuit(renderer,next,signal)
   signal.throwIfAborted()
   report('正在准备预览材质…')
   previous?.vrm.scene.removeFromParent()
   rig=next
   scene.add(rig.vrm.scene)
   const image=await portrait()
   signal.throwIfAborted()
   const {name,version,enhanced,canCorrect,frame}=rig
   const info={name,version,enhanced,canCorrect,frame,webgpu,image,shoulders:shoulders(),
    hasTongue:!!rig.vrm.expressionManager?.getExpression('tongueOut')}
   hand.reset()
   previous?.dispose()
   return info
  }catch(error){
   next.dispose()
   rig=previous
   if(rig&&!signal.aborted)scene.add(rig.vrm.scene)
   throw error
  }
 }

 async function draw({width,height,ratio,position,rotation,fov,shadow,enhanced,motion,mode}){
  if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
   renderer.setDrawingBufferSize(width,height,ratio)
  }
  camera.position.fromArray(position)
  camera.quaternion.fromArray(rotation)
  camera.fov=fov
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  const {frame}=rig
  ground.visible=shadow
  ground.position.set(frame?.centre.x??0,(frame?.bottom??0)+.002,frame?.centre.z??0)
  ground.scale.setScalar(frame?frame.height/1.87:1)
  rig.enhanced=enhanced
  if(motion)animate(motion)
  else if(mode!==undefined)pose(mode)
  renderer.render(scene,camera)
  await backend.device?.queue.onSubmittedWorkDone()
  return shoulders()
 }
 return {load,draw,get vrm(){return rig?.vrm}}
}
