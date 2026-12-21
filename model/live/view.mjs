import {PerspectiveCamera} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {bindMotion} from './motion.js'
import {openPreview} from './preview-worker.mjs'
import {yieldPreview} from './preview-setup.mjs'

// The standalone player and the homepage both mount this scene.
export async function mountLive(root,loading,capture,signal,ui){
const $=id=>root.querySelector('#'+id)
const label=$('loadLabel')
let view
const preview=await openPreview(loading,signal,
 text=>{if(!signal.aborted)label.textContent=text},()=>view?.onDeviceLost?.())
signal.throwIfAborted()
const {canvas,thread}=preview
let rig=preview.rig
root.dataset.renderThread=thread
root.dataset.renderer=rig.webgpu?'WebGPU':'WebGL 2'
$('engineName').textContent=root.dataset.renderer
$('viewport').prepend(canvas)
const camera=new PerspectiveCamera(14,innerWidth/innerHeight,.01,100)
const controls=new OrbitControls(camera,canvas)
signal.addEventListener('abort',()=>{
 controls.dispose()
 canvas.remove()
},{once:true})

let switching=false,activeDraw
function render(motion,mode){
 if(signal.aborted||switching)return
 const {width,height,ratio}=view
 const current=rig
 activeDraw=preview.draw({width,height,ratio,position:camera.position.toArray(),
  rotation:camera.quaternion.toArray(),fov:camera.fov,shadow:view.shadow,
  enhanced:rig.enhanced,motion,mode}).then(({shoulders,image})=>{
   current.shoulders=shoulders
   if(image&&!signal.aborted)$('portrait').getContext('2d').putImageData(image,0,0)
  })
 return activeDraw
}
function setview(yaw=0,cy=.956,height=2.06,mode='stand',pitch=0,cx=0,cz=cy>1.4?.044:0,draw=true){
 const y=yaw*Math.PI/180,d=height/(2*Math.tan(camera.fov*Math.PI/360))
 controls.target.set(cx,cy,cz)
 camera.position.set(cx+d*Math.sin(y)*Math.cos(pitch),cy+d*Math.sin(pitch),cz+d*Math.cos(y)*Math.cos(pitch))
 controls.update()
 if(draw)return render(undefined,mode)
}
view={ui,camera,controls,shadow:true,webgpu:rig.webgpu,get rig(){return rig},get vrm(){return preview.vrm},
 get switching(){return switching},setview,render,renderOnce:()=>render()}
const file=$('vrmFile'),status=$('modelStatus'),enhanced=$('enhanced')
function describe(original,initial=false){
 $('modelName').textContent=rig.name
 $('modelVersion').textContent='VRM '+rig.version
 $('downloadVRM').hidden=!original
 $('restore').hidden=original
 root.querySelector('.brand b').textContent=rig.canCorrect?'S18 动捕':'VRM 动捕'
 $('enhanceRow').hidden=!rig.canCorrect
 if(!initial)enhanced.checked=rig.enhanced
 updateCorrection()
 root.dataset.vrm=rig.version
 status.classList.remove('error')
 status.textContent=''
}
describe(true,true)
label.textContent='正在绘制角色…'
await yieldPreview(signal)
const {changed,driver}=await bindMotion(root,view,capture,signal)
await activeDraw
signal.throwIfAborted()
if(view.webgpu)capture.attach(driver)
function updateCorrection(){
 rig.enhanced=rig.canCorrect && enhanced.checked
 ui.correction()
}
enhanced.onchange=updateCorrection
async function replace(local){
 if(switching||signal.aborted)return
 switching=true
 $('importVRM').disabled=$('restore').disabled=true
 status.classList.remove('error')
 status.textContent='正在载入角色…'
 try{
  const data=local??await loading
  if(signal.aborted)return
  await activeDraw
  signal.throwIfAborted()
  const next=await preview.load(data)
  if(signal.aborted)return
  rig=next
  changed()
  describe(!local)
 }catch(error){
  if(signal.aborted)return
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
 ui.character(true)
 replace(e.dataTransfer.files[0])
},{signal})
return view
}
