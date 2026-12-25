import {PerspectiveCamera} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {bindMotion} from './motion.js'
import {openPreview} from './preview-worker.mjs'
import {yieldPreview} from './preview-setup.mjs'

// The standalone player and the homepage both mount this scene.
export async function mountLive(root,loading,capture,signal,ui){
const $=id=>root.querySelector('#'+id)
let view
const preview=await openPreview(loading,signal,()=>view?.onDeviceLost?.())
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

let replacing=false,switching=false,activeDraw,firstDraw
function render(motion,mode){
 if(signal.aborted||switching)return
 const {width,height,ratio}=view
 const current=rig
 // A distant full-body shot needs enough depth precision to separate
 // thin face layers. A matched webcam has no orbit target.
 const near=controls.enabled?Math.max(camera.near,Math.min(1,controls.getDistance()*.05)):camera.near
 activeDraw=preview.draw({width,height,ratio,near,position:camera.position.toArray(),
  rotation:camera.quaternion.toArray(),fov:camera.fov,shadow:view.shadow,
  enhanced:rig.enhanced,motion,mode,hat:ui.hat,harness:ui.harness}).then(({shoulders,image})=>{
   current.shoulders=shoulders
   if(image&&!signal.aborted)$('portrait').getContext('2d').putImageData(image,0,0)
  })
 firstDraw?.(activeDraw)
 firstDraw=undefined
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
const file=$('vrmFile'),status=$('modelStatus'),enhanced=$('enhanced'),notice=$('avatarNotice')
const breeds=root.querySelectorAll('[data-breed]')
const rings=ui.switchRings
const optionalBreeds={
 husky2:{label:'哈士奇2',filename:'S18-Husky2-1.0.vrm'},
 shiba:{label:'柴犬',filename:'S18-Shiba-1.0.vrm'},
 tiger:{label:'白虎',filename:'S18-Tiger-1.0.vrm'},
 graydog:{label:'灰犬',filename:'GrayDog-1.0.vrm'}
}
function describe(breed,initial=false,data=null){
 const selected=optionalBreeds[breed]
 root.dataset.breed=breed
 ui.allowHarness(rig.canWearHarness)
 for(const button of breeds)button.setAttribute('aria-pressed',String(button.dataset.breed===breed))
 const download=$('downloadVRM')
 ui.selectedFile=selected?{filename:selected.filename,data}:null
 const title='下载'+(selected?.label??'哈士奇')
 download.setAttribute('aria-label',title)
 download.title=download.querySelector('span').textContent=title+' · VRM 1.0'
 $('modelName').textContent=rig.name
 $('modelVersion').textContent='VRM '+rig.version
 download.hidden=breed==='local'
 root.querySelector('.brand b').textContent=rig.canCorrect||rig.hasFur?'S18 动捕':'VRM 动捕'
 $('enhanceRow').hidden=!rig.canCorrect
 if(!initial)enhanced.checked=rig.enhanced
 updateCorrection()
 root.dataset.vrm=rig.version
}
describe('husky',true)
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
let failed
function clearFailure(){
 if(failed){
  failed.finish()
  failed=undefined
  status.textContent=''
 }
}
async function replace(button,local){
 if(replacing||signal.aborted)return
 replacing=true
 const breed=button.dataset.breed??'local'
 const selected=optionalBreeds[breed]
 const name=local?'本机 VRM':button.querySelector('span').textContent
 clearFailure()
 for(const control of rings.keys())control.disabled=true
 const ring=rings.get(button)
 ring.busy()
 notice.textContent='正在加载'+name
 try{
  // Keep rendering the current avatar while the selected file is in flight.
  const data=local??await (selected?ui.loadBreed(breed,ring.update):loading)
  if(signal.aborted)return
  switching=true
  ring.busy()
  await activeDraw
  signal.throwIfAborted()
  const next=await preview.load(data)
  if(signal.aborted)return
  rig=next
  changed()
  // Let the motion loop present the new rig in the current pose. A parsed
  // VRM alone is not ready to replace the selection or its portrait.
  switching=false
  await new Promise(resolve=>{firstDraw=resolve})
  if(signal.aborted)return
  describe(breed,false,data)
  ring.finish()
  notice.textContent='已切换到'+name
  if(!local)ui.character(false)
 }catch(error){
  if(signal.aborted)return
  console.warn('VRM load failed',error)
  ring.fail()
  failed=ring
  if(local)status.textContent='无法打开，请选择自带贴图的有效 VRM 文件。已保留当前角色。'
  else notice.textContent=name+'加载失败，轻点角色重试'
 }finally{
  replacing=switching=false
  for(const control of rings.keys())control.disabled=false
 }
}
$('importVRM').onclick=()=>file.click()
file.onchange=()=>{const local=file.files[0];file.value='';if(local)replace($('importVRM'),local)}
for(const button of breeds)button.onclick=()=>{
 if(button.dataset.breed!==root.dataset.breed)return replace(button)
 clearFailure()
 ui.character(false)
}
root.addEventListener('dragover',e=>e.preventDefault(),{signal})
root.addEventListener('drop',e=>{
 e.preventDefault()
 if(!e.dataTransfer.files.length||root.classList.contains('hide'))return
 ui.character(true)
 replace($('importVRM'),e.dataTransfer.files[0])
},{signal})
return view
}
