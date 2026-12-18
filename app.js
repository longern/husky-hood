import {setupMotionPanel} from './motion-panel.js'
import {createShellPreview} from './dome.js'
import {loadEyes} from './eye-prints.js'
import {createEyePaint} from './eye-paint.js'
import {CanvasRenderer} from './canvas-renderer.js'
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {lightStudio, contactShadow, shadeHead} from './studio.js'
import {shadeLatex} from './latex.js'
import {setupToolbar, closePanel, setPressed} from './toolbar.js'
const $=s=>document.querySelector(s)
setupToolbar()
const motionPanel=setupMotionPanel()
const zoomLabels=document.querySelectorAll('.zoom output')
const controls=document.querySelectorAll('#dock, footer > .zoom')
const params = new URLSearchParams(location.search)

async function start(forceWebGL=false){
closePanel()
for(const control of controls)control.inert=true
for(const el of document.querySelectorAll('.row'))setPressed(el,['mask','head','zipper','grain'].includes(el.id))
const scene = new T.Scene()
let canvas = $('canvas'), renderer
try {
  renderer = new T.WebGPURenderer({forceWebGL,canvas,antialias:true,alpha:true})
  await renderer.init()
} catch (err) {
  // A canvas cannot change context type after an unsuccessful GPU setup.
  console.warn('GPU rendering unavailable, using Canvas 2D', err)
  const fresh = document.createElement('canvas')
  canvas.replaceWith(fresh)
  canvas = fresh
  renderer = new CanvasRenderer(canvas)
}
 // Software adapters can lack browser compositor interop. Present their
 // WebGPU output via a CPU-readable buffer while keeping the GPU shaders.
 const backend=renderer.backend
 const software=backend.isWebGPUBackend && (backend.device.adapterInfo?.isFallbackAdapter || /swiftshader|software|llvmpipe/i.test(backend.device.adapterInfo?.description||''))
 let busy=false,output
 if(software){
   output=document.createElement('canvas')
   output.style.objectFit='contain';output.style.pointerEvents='none'
   canvas.after(output)
   canvas.style.opacity='0'
 }
 async function present(){
   const device=backend.device, texture=backend.context.getCurrentTexture()
   const {width,height,format}=texture
   const bytesPerRow=Math.ceil(width/64)*256
   const buf=device.createBuffer({size:bytesPerRow*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
   busy=true
   try{
     const encoder=device.createCommandEncoder()
     encoder.copyTextureToBuffer({texture},{buffer:buf,bytesPerRow},[width,height])
     device.queue.submit([encoder.finish()])
     await buf.mapAsync(GPUMapMode.READ)
     const src=new Uint8Array(buf.getMappedRange()),img=new ImageData(width,height)
     for(let y=0;y<height;y++)img.data.set(src.subarray(y*bytesPerRow,y*bytesPerRow+4*width),4*y*width)
     const data=img.data,bgra=format.startsWith('bgra')
     for(let k=0;k<data.length;k+=4){
       const r=data[k],b=data[k+2],a=data[k+3]
       if(!a)continue
       data[k]=(bgra?b:r)*255/a;data[k+1]*=255/a;data[k+2]=(bgra?r:b)*255/a
     }
     if(canvas.width!==width||canvas.height!==height){dirty=true;return}
     output.width=width;output.height=height
     output.style.width=canvas.style.width;output.style.height=canvas.style.height
     output.getContext('2d').putImageData(img,0,0)
     $('#wait').hidden=true
   }finally{buf.destroy();busy=false}
 }
renderer.onDeviceLost=()=>{if(forceWebGL)return;console.warn('WebGPU device lost');renderer.setAnimationLoop(null);ctl.dispose();output?.remove();canvas.replaceWith(document.createElement("canvas"));$("#wait").hidden=false;start(true).catch(fail)}
$('#status').textContent=backend.isCPU?'CPU 3D':backend.isWebGPUBackend?'WebGPU':'WebGL 2'
const loader=new GLTFLoader()
const [modelFile,hoodFile,grainMap,occlusion]=await Promise.all([
  loader.loadAsync($('#headModel').href),
  loader.loadAsync($('#saveMask').href),
  backend.isCPU ? null : new T.TextureLoader().loadAsync($('#grain').dataset.normal)
    .catch(error=>{console.warn('Latex normal map unavailable',error);return null}),
  backend.isCPU ? null : new T.FileLoader().setResponseType('arraybuffer').loadAsync($('#head').dataset.shadow)
    .catch(error=>{console.warn('Hood occlusion unavailable',error);return null})
])
const model=modelFile.scene, hood=hoodFile.scene
const mask=new T.Group()
const inserts=new T.Group()
const insertLayers=[]
const opacity=$('#opacity'), fade=$('#translucent'), panel=$('#opacityPanel')
fade.setAttribute('aria-pressed','false')
panel.hidden=true
let translucent=false
// Draw only the nearest wall. A thin-walled shell has both an inner and
// an outer surface, which otherwise accumulate opacity over the wearer.
const depthOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true})
function depthLayer(mesh){
 const pass=new T.Mesh(mesh.geometry,depthOnly)
 pass.renderOrder=10
 mesh.add(pass)
 return {mesh,pass}
}
function updateShell(){
 const alpha=translucent?Number(opacity.value)/100:1
 for(const {mesh,pass} of [...hood.userData.layers,...insertLayers]){
   pass.visible=translucent&&!mesh.material.wireframe
   mesh.castShadow=!translucent
   const m=mesh.material
   if(m.transparent!==translucent){
     m.transparent=translucent
     m.depthWrite=!translucent
     m.needsUpdate=true
   }
   m.opacity=alpha
 }
}
const shell=hood.getObjectByName('Latex')
$('#grain').hidden=!grainMap
if(grainMap)toggle('#grain',shadeLatex(shell,grainMap))
else shell.material.roughness=.40
const parts=hood.getObjectsByProperty('isMesh',true)
const mats=parts.map(part=>part.material)
for(const part of parts){
  part.castShadow=part.receiveShadow=true
  part.material.userData.base=part.material.roughness
}
hood.userData.layers=parts.map(depthLayer)
hood.userData.dome=$('#noEars').dataset.dome
hood.userData.back=$('#zipper').dataset.back
const setShellPreview=createShellPreview(hood,depthLayer)
mask.add(hood,inserts)
updateShell()
scene.add(mask)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap

const headGeometry=model.getObjectByProperty('isMesh',true).geometry
// Both maps follow the original AM-056 vertex order. Only the shading
// changes when the perforated PVC and its frame are removed.
const count=headGeometry.attributes.position.count
const shadows=occlusion?.byteLength===2*count ? new Uint8Array(occlusion) : null
const mat=shadeHead(headGeometry,shadows?.subarray(0,count),mask,shell)
model.traverse(o=>{if(o.isMesh){o.material=mat;o.receiveShadow=true}})
const setEyePaint=createEyePaint(headGeometry)
scene.add(model)
lightStudio(scene, renderer)
const shadow=contactShadow(headGeometry)
scene.add(shadow)
const camera=new T.PerspectiveCamera(13.35,1,.005,5),ctl=new OrbitControls(camera,canvas)
ctl.enablePan=false;ctl.autoRotateSpeed=1.2
const views=[...document.querySelectorAll('#presets button')]
const angles={
 front:[0,0,1], '30':[.5,0,.8660254], '32':[.52991926,0,.84804810], '45':[1,0,1],
 side:[1,0,0], back:[0,0,-1], top:[0,1,.0001], eyes:[0,0,1], zipper:[0,0,-1]
}
let W,H,D,dirty=true
function resize(){
 W=$('main').clientWidth;H=$('main').clientHeight
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(W,H)
 const zoom=D?D/ctl.getDistance():1
 // Frame the full bust between the title and the dock, including phone safe areas.
 const frame=$('#frame').getBoundingClientRect()
 D=1.97*Math.max(.73*H/Math.max(1,frame.height),.795*H/W)
 ctl.minDistance=D*.18;ctl.maxDistance=D*2
 camera.far=D*3
 camera.setViewOffset(W,H,0,(H-frame.top-frame.bottom)/2,W,H)
 if(ctl.getDistance())camera.position.sub(ctl.target).setLength(D/zoom).add(ctl.target)
 dirty=true
}
resize();window.onresize=resize
function stop(){
 ctl.autoRotate=false
 setPressed($('#spin'),false)
}
function selectView(name){
 views.forEach(el=>setPressed(el,el.dataset.view===name))
}
function preset(name){
 stop()
 selectView(name)
 const eyes=name==='eyes', zipper=name==='zipper'
 ctl.target.set(0, zipper ? .149 : .174, eyes ? .029 : zipper ? -.092 : .034)
 const distance=eyes ? D/2.6 : zipper ? D/1.61 : D
 camera.position.set(...angles[name]).setLength(distance).add(ctl.target)
 ctl.update();dirty=true
}
// Values are azimuth, elevation, target in metres and distance relative to the main view.
const details={
 'oblique':[-105.158,-28.012,0,.174,.034,1.09],
 'temple':[-105.158,-28.012,-.069,.200,.045,.24],
 'temple-other':[105.158,-28.012,.069,.200,.045,.24],
 // Keep bookmarked camera angles available.
 'outer-eye':[36,0,.039,.177,.092,.20],
 'rear-crown':[180,8,-.032,.256,-.048,.31],
 'lip':[56,-12,.022,.091,.125,.275],
 'brow-front':[0,0,0,.191,.106,.45],
 'brow-45':[45,0,.014,.191,.106,.355],
 'brow-side':[90,0,.014,.191,.106,.30],
}
function showDetail(view){
 if(!Object.hasOwn(details,view))return
 stop()
 selectView(null)
 if(view==='oblique'||view.startsWith('temple'))$('#swatches').children[2].click()
 const [azimuth,elevation,x,y,z,distance]=details[view]
 const a=azimuth*Math.PI/180,b=elevation*Math.PI/180
 ctl.target.set(x,y,z)
 camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).setLength(D*distance).add(ctl.target)
 ctl.update();dirty=true
}
for(const button of views)button.onclick=()=>{
 preset(button.dataset.view)
 closePanel(true)
}
$('article').classList.remove('zoomed')
preset('front')
ctl.addEventListener('change',()=>dirty=true)
ctl.addEventListener('start',stop)
canvas.addEventListener('pointermove',e=>{if(e.buttons)selectView(null)})
$('#reset').onclick=()=>preset('front')
for(const button of document.querySelectorAll('[data-zoom]'))button.onclick=()=>{
 const factor=button.dataset.zoom==='in'?1/1.15:1.15
 camera.position.sub(ctl.target).multiplyScalar(factor).add(ctl.target)
 ctl.update()
}
function toggle(id,fn){
 const e=$(id)
 e.setAttribute('aria-pressed',String(e.classList.contains('active')))
 e.onclick=()=>{
   const on=!e.classList.contains('active')
   setPressed(e,on)
   fn(on)
   dirty=true
 }
}
opacity.oninput=()=>{
 panel.querySelector('output').textContent=opacity.value+'%'
 opacity.setAttribute('aria-valuetext',opacity.value+'%')
 updateShell()
 dirty=true
}
toggle('#translucent',on=>{
 if(on){
   if(!mask.visible)$('#mask').click()
   if(!model.visible)$('#head').click()
 }
 translucent=on
 panel.hidden=!on
 opacity.oninput()
})
toggle('#mask',on=>{mask.visible=on;if(!on&&!model.visible)$('#head').click()})
toggle('#head',on=>{model.visible=on;shadow.visible=on;if(!on&&!mask.visible)$('#mask').click()})
toggle('#eyePaint',on=>{
 if(on&&!model.visible)$('#head').click()
 setEyePaint(on)
})
// The removable inserts follow the hood's visibility and opacity independently of skin paint.
const eyeMesh=$('#eyeMesh'), insertInfo=$('#eyeMeshInfo'), insertError=$('#eyeMeshError')
function showInserts(on){
 inserts.visible=on
 if(shadows){
   const attribute=headGeometry.getAttribute('hoodShadow')
   const start=on ? count : 0
   for(let i=0;i<count;i++)attribute.array[i]=shadows[start+i]/255
   attribute.needsUpdate=true
 }
 setPressed(eyeMesh,on)
 insertInfo.hidden=!on
 dirty=true
}
showInserts(false)
eyeMesh.disabled=false
insertError.hidden=true
eyeMesh.onclick=async()=>{
 if(eyeMesh.disabled)return
 const on=!inserts.visible
 if(on&&!mask.visible)$('#mask').click()
 if(on&&!insertLayers.length){
  eyeMesh.disabled=true
  eyeMesh.setAttribute('aria-busy','true')
  insertError.hidden=true
  try{
   const part=await loadEyes(loader,params.get('gaze'),()=>{dirty=true})
   // Collect both the PVC and its removable frame before adding depth passes.
   const pieces=part.getObjectsByProperty('isMesh',true)
   for(const piece of pieces){
     piece.receiveShadow=true
     piece.material.wireframe=$('#mesh').classList.contains('active')
     mats.push(piece.material)
     insertLayers.push(depthLayer(piece))
   }
   inserts.add(part)
   updateShell()
  }catch(error){
   console.warn('Unable to load eye mesh',error)
   insertError.hidden=false
   return
  }finally{
   eyeMesh.disabled=false
   eyeMesh.removeAttribute('aria-busy')
  }
 }
 showInserts(on)
}
toggle('#mesh',on=>{for(const m of [...mats,mat]){m.wireframe=on;m.needsUpdate=true}updateShell()})
toggle('#spin',on=>{ctl.autoRotate=on;selectView(null)})
mat.color.set('#ffffff')
const swatches=document.querySelectorAll('#swatches button')
swatches.forEach((el,i)=>{
 el.onclick=()=>{
   swatches.forEach(button=>setPressed(button,button===el))
   for(const m of mats)if(!m.name.startsWith('Eye'))m.roughness=Math.min(1,m.userData.base*[2,1,.64][i])
   dirty=true
 }
})
swatches[1].click()
const ears=$('#noEars'), zipper=$('#zipper')
const earNotice=$('#earNotice'), zipNotice=$('#zipNotice')
async function changeShell(button){
 const hideEars=ears.classList.contains('active') !== (button===ears)
 const zipped=zipper.classList.contains('active') !== (button===zipper)
 ears.disabled=zipper.disabled=true
 button.setAttribute('aria-busy','true')
 try{
   await setShellPreview(hideEars,zipped)
   updateShell()
   if(!mask.visible)$('#mask').click()
   setPressed(ears,hideEars)
   setPressed(zipper,zipped)
   earNotice.textContent='头顶为估算补面 · 下载保留双耳'
   earNotice.hidden=!hideEars
   zipNotice.textContent='无拉链仅供预览，下载保留拉链'
   zipNotice.hidden=zipped
   dirty=true
 }catch(error){
   console.warn('Unable to change shell preview',error)
   const notice=button===ears?earNotice:zipNotice
   notice.textContent='预览加载失败，请重试'
   notice.hidden=false
 }finally{
   button.removeAttribute('aria-busy')
   ears.disabled=zipper.disabled=false
 }
}
ears.disabled=zipper.disabled=false
ears.onclick=()=>changeShell(ears)
zipper.onclick=()=>changeShell(zipper)
const view=params.get('view')
if(Object.hasOwn(angles,view))preset(view)
else if(view)showDetail(view)
if(params.get('zipper')==='off')await changeShell(zipper)
if(params.get('ears')==='off')await changeShell(ears)
const showEyes = params.get('eyeMesh') ?? (params.get('eyePaint')==='on' || params.get('mask')==='off' ? 'off' : 'on')
if(showEyes==='on')await eyeMesh.onclick()
if(params.get('mask')==='off')$('#mask').click()
if(params.get('eyePaint')==='on')$('#eyePaint').click()
if(params.has('opacity')){
 const alpha=Number(params.get('opacity'))
 if(Number.isFinite(alpha)&&alpha>=5&&alpha<=95){
   opacity.value=String(alpha)
   fade.click()
 }
}
for(const control of controls)control.inert=false
let prev=performance.now()
renderer.setAnimationLoop(now=>{
 if(motionPanel.open){prev=now;return}
 ctl.update(Math.min(.05,(now-prev)/1000));prev=now
 if(!dirty||busy)return
 dirty=false
 shadow.visible=model.visible&&camera.position.y>0
 renderer.render(scene,camera);if(software)present().catch(()=>renderer.onDeviceLost());else $('#wait').hidden=true
 const zoom=Math.round(D/ctl.getDistance()*100)
 if(zoomLabels[0].value!==zoom+'%'){
   $('article').classList.toggle('zoomed',zoom>125)
   for(const label of zoomLabels)label.value=zoom+'%'
 }
})
}
function fail(e){console.error(e);$('#wait').textContent='模型加载失败，请检查网络并刷新，或直接下载 GLB';$('#status').textContent='未连接'}
start().catch(fail)
