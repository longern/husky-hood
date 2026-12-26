import * as T from 'three/webgpu'
import {VRMUtils} from './vendor/three-vrm.module.min.js'
import {relaxedArm} from './elbow.js'
import {createStudio} from './studio.mjs'
import {prepareSuit} from './suit-morph.mjs'
import {yieldPreview,warmPreview,measureStudioQueue} from './preview-setup.mjs'
import {loadRig} from './avatar-runtime.mjs'
import {maxAvatarBytes} from './avatar-profile.mjs'
import {createHandDriver,relaxDigits,gestureHand,limitPawFlexion} from './hand-motion.mjs'
import {poseHead} from './face-motion.mjs'
import {createTabletop,transferEnd} from './quadruped.mjs'
import {headwear} from './santa-hat.mjs'
import {createHarness,harnessClearance} from './harness.mjs'
import {createFurOutput} from './fibre-cards.mjs'

function surface(size){
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(size,size)
 return Object.assign(document.createElement('canvas'),{width:size,height:size})
}

function createGround(){
 const tex=surface(256),ctx=tex.getContext('2d')
 const grad=ctx.createRadialGradient(128,128,0,128,128,128)
 grad.addColorStop(0,'#24232955')
 grad.addColorStop(.5,'#24232923')
 grad.addColorStop(1,'#24232900')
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
export async function createStage(canvas,width,signal,lost){
 const remote=typeof document==='undefined'
 if(remote&&!navigator.gpu)throw Error('No worker WebGPU support')
 const renderer=new T.WebGPURenderer({canvas,antialias:true,alpha:true})
 await renderer.init()
 const {backend}=renderer
 const webgpu=!!backend.isWebGPUBackend
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(14,1,.01,100)
 const ground=createGround()
 // Project the torso and the closest support points onto the floor.
 // The contact footprints fade with separation, including during tracking.
 const contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1),ground.material,8)
 contacts.frustumCulled=false
 contacts.visible=false
 scene.add(contacts)
 const point=new T.Vector3(),size=new T.Vector3(),stamp=new T.Matrix4()
 const flat=ground.quaternion,orientation=new T.Quaternion(),axis=new T.Vector3(0,1,0)
 function floorShadows(){
  contacts.visible=ground.visible
  if(!contacts.visible)return
  const hip=rig.bone('hips').getWorldPosition(point)
  const chest=(rig.bone('upperChest')||rig.bone('chest')||rig.bone('spine')).getWorldPosition(size)
  ground.position.lerpVectors(hip,chest,.5).setY(.002)
  const dx=Math.abs(chest.x-hip.x),dz=Math.abs(chest.z-hip.z)
  ground.scale.set(1+dx+.35*dz,1+3*dz,1)
  let count=0
  function pad(node,offset,w,h,from){
   const joint=rig.bone(node)
   if(!joint)return
   joint.getWorldPosition(point)
   const fade=1-T.MathUtils.smoothstep(point.y-offset,.005,.12)
   if(!fade)return
   if(from){
    rig.bone(from).getWorldPosition(size)
    orientation.setFromAxisAngle(axis,Math.atan2(point.x-size.x,point.z-size.z)).multiply(flat)
   }
   stamp.compose(point.setY(.001),from?orientation:flat,size.set(w*fade,h*fade,1))
   contacts.setMatrixAt(count++,stamp)
  }
  for(const side of ['left','right']){
   if(rig.mitt){
    pad(side+'MiddleProximal',.063,.35,.39,side+'Hand')
    pad(side+'LowerLeg',.174,.44,.44)
    pad(side+'Foot',.108,.49,.57)
    pad(side+'Toes',.058,.49,.56,side+'Foot')
    continue
   }
   pad(side+'MiddleProximal',.028,.27,.41,side+'Hand')
   pad(side+'LowerLeg',.069,.34,.34)
   pad(side+'Foot',.078,.25,.25)
   pad(side+'Toes',.052,.26,.30,side+'Foot')
  }
  contacts.count=count
  contacts.instanceMatrix.needsUpdate=true
 }
 let studio,rig,portraitHat,furOutput
 renderer.onDeviceLost=lost
 function dispose(){
  renderer.onDeviceLost=()=>{}
  furOutput?.dispose()
  rig?.dispose()
  VRMUtils.deepDispose(scene)
  studio?.dispose()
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
 studio=createStudio(renderer,scene,width)
 const studioQueue=remote?measureStudioQueue(backend.device.queue):null
 scene.add(ground)
 scene.onBeforeRender=()=>rig.prepareDraw?.()
 function pose(mode='stand',t=0,harness=false){
  const {bone,expr}=rig
  const setArm=rig.fitPreview?rig.fitArm:rig.setArm
  rig.reset()
  if(mode!=='T'){
   for (const [l,s] of [['left',1],['right',-1]]){
    let lift=mode==='wave'&&s===1
    const down=harness?harnessClearance(relaxedArm.swing,1.25):relaxedArm.swing
    setArm(l,s,lift?.632:down,lift?.33:relaxedArm.lift,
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

 function animate({tabletop,head,lean,sy,sp,follow,joints,legs,arms,hands,now,dt,ease},harness){
  const {bone,fitArm,hand}=rig
  rig.reset()
  if(hands.sample)hand.sample(...hands.sample)
  if(!tabletop||tabletop<transferEnd){
   poseHead(bone,head,lean,sy,sp,follow,joints)
   if(harness)legs=legs.map(leg=>({...leg,open:-harnessClearance(-leg.open,.035,.02)}))
   rig.setLegs(legs,joints?sy+joints.waist:0)
   for(const {side,s,down,forward,bend,plane,up,wave,rest,turn,tracked,glove} of arms){
    relaxDigits(bone,side,s,.19-.155*up)
    const aim=hand.drive(side,s,now,dt,ease,up,tracked,hands.ready)
    const wrist=glove?gestureHand(bone,side,s,glove,up,aim):aim
    if(rig.mitt)limitPawFlexion(bone,side,true)
    const swing=harness?harnessClearance(down,1.25):down
    // Open the elbow arc of the library gestures around the larger head.
    // Camera arm measurements still pass through unchanged.
    const wide=rig.mitt&&glove?glove.weight:0
    fitArm(side,s,swing,forward-.31*wide,bend-.12*wide,plane,up,wave,rest,turn+.31*wide,wrist,joints?.shoulders,harness ? .021 : 0)
   }
   fitArm.separate?.()
  }
  if(tabletop)rig.tabletop(tabletop,head)
  rig.driveFace(head.expressions)
  rig.update(dt)
 }

 function shoulders(){
  return ['leftUpperArm','rightUpperArm'].map(name=>rig.bone(name).getWorldPosition(new T.Vector3()).toArray())
 }

 // Take a square crop from the first real view. Project the head with
 // that frame's camera so a preselected full-body shot also works.
 function portrait(){
  const {frame}=rig
  const target=frame?.head.clone()??new T.Vector3(0,1.714,.05)
  if(frame)target.y+=(frame.top-target.y)*.22
  const height=frame?Math.max(frame.height*.24,2.3*(frame.top-frame.head.y)):.49
  const depth=-target.applyMatrix4(camera.matrixWorldInverse).z
  target.applyMatrix4(camera.projectionMatrix)
  const size=Math.min(canvas.width,canvas.height,
   height*canvas.height*camera.projectionMatrix.elements[5]/(2*depth))
  const x=(1+target.x)*canvas.width/2-size/2
  const y=(1-target.y)*canvas.height/2-size/2
  const ctx=surface(132).getContext('2d')
  ctx.drawImage(canvas,x,y,size,size,0,0,132,132)
  return ctx
 }

 async function load(blob){
  if(blob.size>maxAvatarBytes)throw Error('VRM exceeds player limit')
  const data=await blob.arrayBuffer()
  signal.throwIfAborted()
  const next=await loadRig(data)
  const previous=rig
  try{
   // Three r180 clones bindings from a shared material program. Disposing a
   // matching old VRM can clear the sampler used by a newly visible mesh
   // (notably the gums). Scope texture bindings to this avatar's lifetime.
   if(webgpu&&previous){
    const materials=new Set()
    next.vrm.scene.traverse(o=>{
     if(o.isMesh)for(const m of [o.material].flat())materials.add(m)
    })
    const id=next.vrm.scene.uuid
    for(const m of materials){
     const key=m.customProgramCacheKey.bind(m)
     m.customProgramCacheKey=()=>key()+':'+id
    }
   }
   await yieldPreview(signal)
   const suit=next.garment
   next.tabletop=createTabletop(next)
   await yieldPreview(signal)
   const packed=await prepareSuit(renderer,next,signal)
   let accessory
   next.fitHarness=enabled=>{
    if(!next.canWearHarness)return
    if(enabled&&!accessory){
     try{
      accessory=createHarness(suit,packed)
      suit.add(accessory.group)
     }catch(error){
      // An old fitting can outlive its topology after a mesh edit.
      next.canWearHarness=false
      console.warn('Unable to fit accessory',error)
      return
     }
    }
    if(accessory)accessory.group.visible=enabled
    if(enabled)accessory.update()
   }
   signal.throwIfAborted()
   previous?.vrm.scene.removeFromParent()
   rig=next
   studio.illustration(rig.illustrated)
   rig.hand=createHandDriver(rig.bone,rig.mitt)
   rig.wear=headwear(rig)
   scene.add(rig.vrm.scene)
   pose()
   camera.position.set(0,1.42,4.3)
   // Only the initial hidden view may display partial warm-up passes.
   const queueMs=previous?0:await studioQueue
   await warmPreview(renderer,scene,camera,signal,{remote,queueMs})
   signal.throwIfAborted()
   const {name,version,enhanced,canCorrect,frame}=rig
   const info={name,version,enhanced,canCorrect,hasFur:rig.hasFur,camera:rig.camera,calibrated:rig.calibrated,illustrated:rig.illustrated,
    canWearHarness:rig.canWearHarness,tabletopFrame:rig.tabletop.frame,frame,webgpu,shoulders:shoulders(),
    hasTongue:!!rig.vrm.expressionManager?.getExpression('tongueOut')}
   portraitHat=undefined
   if(furOutput&&!next.hasFur){
    furOutput.dispose()
    furOutput=null
   }
   previous?.dispose()
   return info
  }catch(error){
   next.dispose()
   rig=previous
   studio.illustration(!!previous?.illustrated)
   if(rig&&!signal.aborted)scene.add(rig.vrm.scene)
   throw error
  }
 }

 async function draw({width,height,ratio,position,rotation,fov,near=.01,shadow,enhanced,motion,mode,hat='none',harness=false}){
  if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
   renderer.setDrawingBufferSize(width,height,ratio)
  }
  camera.position.fromArray(position)
  camera.quaternion.fromArray(rotation)
  camera.fov=fov
  camera.near=near
  camera.aspect=width/height
  camera.updateProjectionMatrix()
  const {frame}=rig
  ground.visible=shadow
  ground.position.set(frame?.centre.x??0,(frame?.bottom??0)+.002,frame?.centre.z??0)
  ground.scale.setScalar(frame?frame.height/1.87:1)
  rig.enhanced=rig.canCorrect&&enhanced
  rig.wear(hat)
  if(motion)animate(motion,harness)
  else if(mode!==undefined)pose(mode,0,harness)
  floorShadows()
  rig.fitHarness(harness)
  if(rig.hasFur){
   const distance=camera.position.distanceTo(rig.bone('head').getWorldPosition(point))
   rig.groom(.5*canvas.height*camera.projectionMatrix.elements[5]/Math.max(.1,distance))
   furOutput??=createFurOutput(renderer,scene,camera)
   furOutput.draw()
  }else renderer.render(scene,camera)
  const thumbnail=portraitHat!==hat&&!motion?.tabletop?portrait():null
  if(thumbnail)portraitHat=hat
  await backend.device?.queue.onSubmittedWorkDone()
  return {shoulders:shoulders(),image:thumbnail?.getImageData(0,0,132,132)}
 }
 return {load,draw,get vrm(){return rig?.vrm}}
}
