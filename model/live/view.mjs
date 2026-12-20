import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {VRMUtils} from './vendor/three-vrm.module.min.js'
import {relaxedArm} from './elbow.js'
import {createStudio} from './studio.mjs'
import {loadRig} from './avatar-runtime.mjs'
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
renderer.setSize(innerWidth,innerHeight,false); renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight))))
root.querySelector('#engineName').textContent=root.dataset.renderer
root.querySelector('#viewport').prepend(renderer.domElement)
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
let rig=await loadRig(avatar)
if(signal.aborted){rig.dispose();return}
scene.add(rig.vrm.scene)
function pose(mode='stand',t=0){
 const {bone,expr,setArm}=rig
 rig.reset()
 if(mode!=='T'){
  for (const [l,s] of [['left',1],['right',-1]]){
   let lift=mode==='wave'&&s===1
   setArm(l,s,lift?.632:relaxedArm.swing,lift?.33:relaxedArm.lift,
           lift?1.91:relaxedArm.flex,lift?1:0,lift?1:0,lift?.3*Math.sin(t*6):0,lift?0:1)
   for(let fn of ['Index','Middle','Ring','Little']){
    for(let seg of ['Proximal','Intermediate','Distal'])bone(l+fn+seg)?.rotation.set(0,0,-s*(lift?.05:.19))
   }
  }
  if(mode==='wave'){expr('happy',.66);bone('head').rotation.z=-.095}
  if(mode==='blink')expr('blink',1)
  if(mode==='talk')expr('aa',1)
  if(mode==='turn') {bone('head').rotation.set(.17,.47,-.06);bone('neck')?.rotation.set(0,.21,0)}
 }
 rig.update(0)
}
function setview(yaw=0,cy=.956,height=2.06,mode='stand',pitch=0,cx=0,cz=cy>1.4?.044:0){
 pose(mode)
 let y=yaw*Math.PI/180,d=height/(2*Math.tan(camera.fov*Math.PI/360))
 controls.target.set(cx,cy,cz)
 camera.position.set(cx+d*Math.sin(y)*Math.cos(pitch),cy+d*Math.sin(pitch),cz+d*Math.cos(y)*Math.cos(pitch));controls.update()
 renderer.render(scene,camera)
}
const view={renderer,scene,camera,controls,ground,get rig(){return rig},get vrm(){return rig.vrm},setview}
const changed=bindMotion(root,view,readTracking,signal)
const $=id=>root.querySelector('#'+id)
const file=$('vrmFile'), status=$('modelStatus'),enhanced=$('enhanced')
// Capture the actual avatar once per import. A separate camera keeps
// the live orbit, tracking target and the user's current shot intact.
function portrait(){
 const canvas=$('portrait'),ctx=canvas.getContext('2d')
 const frame=rig.frame
 const target=frame?.head.clone()??new T.Vector3(0,1.714,.05)
 if(frame)target.y+=(frame.top-target.y)*.22
 const size=frame?Math.max(frame.height*.24,2.3*(frame.top-frame.head.y)):.49
 const source=renderer.domElement,w=source.width,h=source.height,n=Math.min(w,h)
 const lens=new T.PerspectiveCamera(14,w/h,.01,100)
 const distance=size*h/n/(2*Math.tan(7*Math.PI/180))
 lens.position.copy(target).add(new T.Vector3(.21,0,1).normalize().multiplyScalar(distance))
 lens.lookAt(target)
 ground.visible=false
 pose()
 renderer.render(scene,lens)
 ctx.clearRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(source,(w-n)/2,(h-n)/2,n,n,0,0,canvas.width,canvas.height)
 ground.visible=!root.classList.contains('green')
 renderer.render(scene,camera)
}
function describe(original){
 $('modelName').textContent=rig.name
 $('modelVersion').textContent='VRM '+rig.version
 $('downloadVRM').hidden=!original
 $('restore').hidden=original
 root.querySelector('.brand b').textContent=rig.canCorrect?'S18 动捕':'VRM 动捕'
 $('enhanceRow').hidden=!rig.canCorrect
 enhanced.checked=rig.enhanced
 updateCorrection()
 root.dataset.vrm=rig.version
 status.classList.remove('error')
 status.textContent=''
 portrait()
}
describe(true)
function updateCorrection(){
 rig.enhanced=rig.canCorrect && enhanced.checked
 $('driveInfo').textContent=rig.enhanced?'按姿势修正关节和吻部。关闭可对比基础绑定。':'仅使用基础绑定。其他软件的灯光和约束支持可能不同。'
}
enhanced.onchange=updateCorrection
$('downloadVRM').onclick=()=>{
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([avatar],{type:'model/gltf-binary'}))
 link.download='S18-Live-1.0.vrm'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
let switching=false
async function replace(local){
 if(switching||signal.aborted)return
 switching=true
 $('importVRM').disabled=$('restore').disabled=true
 status.classList.remove('error')
 status.textContent='正在载入角色…'
 try{
  const data=local ? await local.arrayBuffer() : avatar
  if(signal.aborted)return
  const next=await loadRig(data)
  if(signal.aborted){next.dispose();return}
  const previous=rig
  rig=next
  scene.add(rig.vrm.scene)
  previous.vrm.scene.removeFromParent()
  try{
   changed()
  }catch(error){
   rig=previous
   next.dispose()
   scene.add(rig.vrm.scene)
   changed()
   throw error
  }
  previous.dispose()
  describe(!local)
 }catch(error){
  console.warn('VRM load failed',error)
  status.classList.add('error')
  status.textContent='无法打开，请选择自带贴图的有效 VRM 文件。已保留当前角色。'
 }finally{
  switching=false
  $('importVRM').disabled=$('restore').disabled=false
 }
}
$('importVRM').onclick=()=>file.click()
file.onchange=()=>{const local=file.files[0];file.value='';if(local)replace(local)}
$('restore').onclick=()=>replace(null)
root.addEventListener('dragover',e=>e.preventDefault(),{signal})
root.addEventListener('drop',e=>{
 e.preventDefault()
 if(!e.dataTransfer.files.length||root.classList.contains('hide'))return
 view.settings(true)
 replace(e.dataTransfer.files[0])
},{signal})
$('loading').hidden=true
return view
}
