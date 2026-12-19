import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {VRMLoaderPlugin,VRMUtils} from './vendor/three-vrm.module.min.js'
import {poseArm,relaxedArm,axillaWeight} from './elbow.js'
import {createStudio,fitStudioMaterials} from './studio.mjs'
import {flexDriver,legDriver} from './flex.mjs'
import {jawDriver} from './face-motion.mjs'
import {bindMotion} from './motion.js'

// The standalone player and the homepage both mount this scene.
export async function mountLive(root, avatar, readTracking, signal) {
const renderer=new T.WebGPURenderer({antialias:true,alpha:true})
await renderer.init()
// The preview owns its device. Three r180 disposes renderer resources
// but does not destroy the device when closing and reopening the panel.
function disposeRenderer(){
 const {backend}=renderer
 renderer.onDeviceLost=()=>{}
 renderer.dispose()
 if(backend.isWebGPUBackend){
  backend.context.unconfigure()
  backend.device.destroy()
 }else backend.gl.getExtension('WEBGL_lose_context')?.loseContext()
 renderer.domElement.remove()
}
if(signal.aborted){disposeRenderer();return}
root.dataset.renderer=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight))))
root.prepend(renderer.domElement)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(14,innerWidth/innerHeight,.01,100)
const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=true
const disposeStudio=createStudio(renderer,scene)
signal.addEventListener('abort',()=>{
 controls.dispose()
 VRMUtils.deepDispose(scene)
 disposeStudio()
 disposeRenderer()
},{once:true})
const tex=document.createElement('canvas');tex.width=tex.height=256;const ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128);grad.addColorStop(0,'#15142768');grad.addColorStop(.5,'#191b2a24');grad.addColorStop(1,'#191b2a00');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
const ground=new T.Mesh(new T.PlaneGeometry(.93,.59),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=.002;scene.add(ground)
const loader=new GLTFLoader();loader.register(parser=>new VRMLoaderPlugin(parser))
const obj=await loader.parseAsync(avatar,'')
if(signal.aborted){VRMUtils.deepDispose(obj.scene);return}
const vrm=obj.userData.vrm
VRMUtils.rotateVRM0(vrm)
fitStudioMaterials(vrm.scene,vrm.meta.metaVersion==='0')
// Animated bounds can move outside the first rendered pose, particularly
// when the head drops into a close-up during a squat.
vrm.scene.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false})
scene.add(vrm.scene)
const sampleJaw=jawDriver(vrm.scene)
const bone=name=>vrm.humanoid.getNormalizedBoneNode(name)
const expr=(name,val)=>vrm.expressionManager.setValue(name,val)
const suit=vrm.scene.getObjectByName('Suit')
const flex=flexDriver(suit,bone), setLegs=legDriver(bone)
function setArm(side,sign,down,forward,...args){
 poseArm(bone,side,sign,down,forward,...args)
 const index=suit?.morphTargetDictionary?.[side+'Axilla']
 if(index!==undefined)suit.morphTargetInfluences[index]=axillaWeight(down,forward)
}
function pose(mode='stand',t=0){
 vrm.humanoid.resetNormalizedPose();vrm.expressionManager.resetValues()
 if(mode==='T' && suit?.morphTargetInfluences){
  for(const key of ['leftAxilla','rightAxilla']){
   const index=suit.morphTargetDictionary[key]
   if(index!==undefined)suit.morphTargetInfluences[index]=0
  }
 }
 if(mode!=='T'){
  for (const [l,s] of [['left',1],['right',-1]]){
   let lift=mode==='wave'&&s===1
   setArm(l,s,lift?.632:relaxedArm.swing,lift?.33:relaxedArm.lift,
           lift?1.91:relaxedArm.flex,lift?1:0,lift?1:0,lift?.3*Math.sin(t*6):0,lift?0:1)
   for(let fn of ['Index','Middle','Ring','Little']){
    for(let seg of ['Proximal','Intermediate','Distal'])bone(l+fn+seg).rotation.z=-s*(lift?.05:.19)
   }
  }
  if(mode==='wave'){expr('happy',.66);bone('head').rotation.z=-.095}
  if(mode==='blink')expr('blink',1)
  if(mode==='talk')expr('aa',1)
  if(mode==='turn') {bone('head').rotation.set(.17,.47,-.06);bone('neck').rotation.y=.21}
 }
 if(vrm.meta.metaVersion==='0') {
   for (const b of Object.values(vrm.humanoid.normalizedHumanBones)){b.node.quaternion.x*=-1;b.node.quaternion.z*=-1}
 }
 flex()
 vrm.update(0)
 sampleJaw()
}
function setview(yaw=0,cy=.956,height=2.06,mode='stand',pitch=0){
 pose(mode)
 let y=yaw*Math.PI/180,d=height/(2*Math.tan(camera.fov*Math.PI/360))
 const cz=cy>1.4?.044:0
 controls.target.set(0,cy,cz)
 camera.position.set(d*Math.sin(y)*Math.cos(pitch),cy+d*Math.sin(pitch),cz+d*Math.cos(y)*Math.cos(pitch));controls.update()
 renderer.render(scene,camera)
}
const view={renderer,scene,camera,controls,ground,vrm,bone,expr,setArm,setview,flex,setLegs,sampleJaw}
bindMotion(root, view, readTracking, signal)
root.querySelector('#loading').hidden=true
return view
}
