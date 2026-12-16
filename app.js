import {setEarPreview} from './dome.js'
import {createEyePaint} from './eye-paint.js'
import {CanvasRenderer} from './canvas-renderer.js'
import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {lightStudio} from './studio.js'
const $=s=>document.querySelector(s)
const paths={layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',settings:'M3 7h8m4 0h6M3 17h3m4 0h11M11 4v6h4V4zM6 14v6h4v-6z',mesh:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l18 10M21 7 3 17M12 2v20M3 7h18l-9 15z',spin:'M17 5l4 4-4 4m4-4H9C0 9 0 18 10 18h5m4 0h1',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',cube:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',minus:'M5 12h14',plus:'M5 12h14M12 5v14',reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7'}
for(const e of document.querySelectorAll('[data-icon]'))e.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24"><path d="'+paths[e.dataset.icon]+'"/></svg>')
$('#settings').onclick=()=>$('aside').classList.toggle('show')
const downloads=[$('#saveMask'),$('#guide')]
const variants=[...document.querySelectorAll('#versions button')]
const params = new URLSearchParams(location.search)
const versionsById = new Map(variants.map(button=>[button.dataset.version,button.textContent]))
const files = Object.fromEntries(variants.map(({dataset})=>
  [dataset.version, [dataset.model, dataset.guide]]
))
const defaultVersion = $('#versions [aria-pressed=true]').dataset.version
const initialVersion = versionsById.has(params.get('version')) ? params.get('version') : defaultVersion
// Preload only the requested hood, including when opening a previous version by URL.
const preload=document.createElement('link')
preload.rel='preload'
preload.as='fetch'
preload.crossOrigin='anonymous'
preload.href=files[initialVersion][0]
document.head.append(preload)
function selectFiles(version){
  for(const button of variants)button.setAttribute('aria-pressed',String(button.dataset.version===version))
  const blend=$('#blend')
  const project=variants.find(button=>button.dataset.version===version).dataset.blend
  blend.href=project
  blend.download=blend.href.split('/').pop().split('?')[0]
  blend.title='下载 '+version+' 的 Blender 工程'
  downloads.forEach((el,i)=>{
    el.href=files[version][i]
    el.download=i===0?'Husky-'+version+'.glb':'Paint-Guide-'+version+'.pdf'
  })
}
async function start(forceWebGL=false){
selectFiles(initialVersion)
variants.forEach(el=>el.disabled=true)
$('#swatches').replaceChildren();for(const el of document.querySelectorAll('.row'))el.classList.toggle('active',['mask','head'].includes(el.id))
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
const model=(await new GLTFLoader().loadAsync($('#headModel')?.href ?? 'AM-056-tinted.glb')).scene
const mask=new T.Group()
const inserts=new T.Group()
const insertLayers=[]
const versions={}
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
function updateShell(group){
 const alpha=translucent?Number(opacity.value)/100:1
 for(const {mesh,pass} of [...group.userData.layers,...insertLayers]){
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
const loader=new GLTFLoader()
async function loadMask(version){
  if(versions[version])return versions[version]
  const group=(await loader.loadAsync(files[version][0])).scene
  const parts=[]
  group.traverse(o=>{if(o.isMesh){
    o.castShadow=o.receiveShadow=true
    o.material.userData.base=o.material.roughness
    o.material.wireframe=$('#mesh').classList.contains('active')
    if(mats.length)o.material.roughness=o.material.userData.base*mats[0].roughness/mats[0].userData.base
    parts.push(o)
    mats.push(o.material)
  }})
  group.userData.layers=parts.map(depthLayer)
  group.userData.dome=variants.find(el=>el.dataset.version===version).dataset.dome
  versions[version]=group
  return group
}
const mats=[]
mask.add(await loadMask(initialVersion),inserts)
updateShell(mask.children[0])
scene.add(mask)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap

const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
model.traverse(o=>{if(o.isMesh){o.material=mat;o.receiveShadow=true}})
const setEyePaint=createEyePaint(model.getObjectByProperty('isMesh',true).geometry)
scene.add(model)
lightStudio(scene, renderer)
const tex=document.createElement('canvas');tex.width=tex.height=256
const ctx=tex.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
g.addColorStop(0,'#00000066');g.addColorStop(.6,'#00000027');g.addColorStop(1,'#00000000')
ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
const shadow=new T.Mesh(new T.PlaneGeometry(.46,.24),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}))
shadow.rotation.x=-Math.PI/2;shadow.position.set(.005,-.002,-.045);scene.add(shadow)
const camera=new T.PerspectiveCamera(13.35,1,.005,5),ctl=new OrbitControls(camera,canvas)
ctl.enablePan=false;ctl.autoRotateSpeed=1.2
const views=[...document.querySelectorAll('nav button')]
let W,H,D,dirty=true
function resize(){
 W=$('main').clientWidth;H=$('main').clientHeight
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(W,H)
 const zoom=D?D/ctl.getDistance():1
 camera.aspect=W/H;camera.updateProjectionMatrix()
 D=1.97*Math.max(1.04,.90*H/W, W<761 ? 1.42 : 0)
 ctl.minDistance=D*.18;ctl.maxDistance=D*2
 camera.far=D*3;camera.updateProjectionMatrix()
 if(ctl.getDistance())camera.position.sub(ctl.target).setLength(D/zoom).add(ctl.target)
 dirty=true
}
resize();window.onresize=resize
function stop(){ctl.autoRotate=false;$('#spin').classList.remove('active')}
function preset(i){
 stop()
 views.forEach((e,j)=>e.classList.toggle('active',i===j))
 ctl.target.set(0,i===7?.149:.174,i===5?.029:i===7?-.092:.034)
 camera.position.set(...[[1,0,1],[0,0,1],[1,0,0],[0,0,-1],[0,1,.0001],[0,0,1],[.5,0,.8660254],[0,0,-1]][i]).setLength(i===5?D/2.6:i===7?D/1.61:D).add(ctl.target)
 
 ctl.update();dirty=true
}
// Shared focus points keep a detail aligned while switching hoods.
// Values are azimuth, elevation, target in metres and distance relative to the main view.
const details={
 'oblique':[-105.158,-28.012,0,.174,.034,1.09],
 'temple':[-105.158,-28.012,-.069,.200,.045,.24],
 'temple-other':[105.158,-28.012,.069,.200,.045,.24],
 // Retain direct links from earlier S6 and S7 reviews.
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
 $('aside').classList.remove('show')
 views.forEach(el=>el.classList.remove('active'))
 if(view==='oblique'||view.startsWith('temple'))$('#swatches').children[2].click()
 const [azimuth,elevation,x,y,z,distance]=details[view]
 const a=azimuth*Math.PI/180,b=elevation*Math.PI/180
 ctl.target.set(x,y,z)
 camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).setLength(D*distance).add(ctl.target)
 ctl.update();dirty=true
}
for(const button of document.querySelectorAll('#templeViews button')){
 button.onclick=()=>showDetail(button.dataset.view)
}
const defaultView=1
views.forEach((e,i)=>e.onclick=()=>preset(i));preset(defaultView)
ctl.addEventListener('change',()=>dirty=true)
ctl.addEventListener('start',()=>{stop();$('aside').classList.remove('show')})
canvas.addEventListener('pointermove',e=>{if(e.buttons)views.forEach(el=>el.classList.remove('active'))})
document.querySelectorAll('.tools button').forEach((e,i)=>e.onclick=()=>{
 if(i===2)return preset(defaultView)
 camera.position.sub(ctl.target).multiplyScalar(i?1/1.15:1.15).add(ctl.target);ctl.update()
})
function toggle(id,fn){
 const e=$(id)
 e.setAttribute('aria-pressed',String(e.classList.contains('active')))
 e.onclick=()=>{
   const on=e.classList.toggle('active')
   e.setAttribute('aria-pressed',String(on))
   fn(on)
   dirty=true
 }
}
opacity.oninput=()=>{
 panel.querySelector('output').textContent=opacity.value+'%'
 opacity.setAttribute('aria-valuetext',opacity.value+'%')
 updateShell(mask.children[0])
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
 setEyePaint(on,$('#versions [aria-pressed=true]').dataset.version)
})
// Share the removable inserts across all hoods. They follow the hood's
// visibility, depth prepass and opacity, independently of skin paint.
const eyeMesh=$('#eyeMesh'), insertInfo=$('#eyeMeshInfo'), insertError=$('#eyeMeshError')
function showInserts(on){
 inserts.visible=on
 eyeMesh.classList.toggle('active',on)
 eyeMesh.setAttribute('aria-pressed',String(on))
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
   const {scene:part}=await loader.loadAsync($('#eyeMeshFile').href)
   if(!part.getObjectByName('EyeMesh')?.isMesh)throw new Error('Missing eye mesh')
   // Collect both the PVC and its removable frame before adding depth passes.
   const pieces=part.getObjectsByProperty('isMesh',true)
   for(const piece of pieces){
     piece.receiveShadow=true
     piece.material.wireframe=$('#mesh').classList.contains('active')
     mats.push(piece.material)
     insertLayers.push(depthLayer(piece))
   }
   inserts.add(part)
   updateShell(mask.children[0])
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
toggle('#mesh',on=>{for(const m of [...mats,mat]){m.wireframe=on;m.needsUpdate=true}updateShell(mask.children[0])})
toggle('#spin',on=>{ctl.autoRotate=on;views.forEach(e=>e.classList.remove('active'))})
mat.color.set('#ffffff')
;['哑光','缎光','亮光'].forEach((name,i)=>{
 const el=document.createElement('button');el.textContent=name
 el.onclick=()=>{$('#swatches .active')?.classList.remove('active');el.classList.add('active');for(const m of mats)if(!m.name.startsWith('Eye'))m.roughness=m.userData.base*[2,1,.64][i];dirty=true}
 $('#swatches').append(el);if(i===1)el.click()
})
const ears=$('#noEars'), notice=$('#earNotice')
function lockSelection(locked){
 ears.disabled=locked
 variants.forEach(el=>el.disabled=locked)
}
async function preview(group,hide){
 try{
   await setEarPreview(group,hide)
   notice.textContent='头顶为估算补面 · 下载保留双耳'
   notice.hidden=!hide
 }catch(error){
   console.warn('Unable to load crown preview',error)
   hide=false
   notice.textContent='去耳预览加载失败，请重试'
   notice.hidden=false
 }
 ears.classList.toggle('active',hide)
 ears.setAttribute('aria-pressed',String(hide))
 dirty=true
}
ears.disabled=false
ears.onclick=async()=>{
 lockSelection(true)
 try{
   if(!mask.visible)$('#mask').click()
   await preview(mask.children[0],!ears.classList.contains('active'))
 }finally{lockSelection(false)}
}
// All versions share camera, wearer, lights, zoom and surface finish.
for(const button of variants){
 button.disabled=false
 button.onclick=async()=>{
   const version=button.dataset.version
   stop()
   lockSelection(true)
   if(!versions[version])button.textContent='加载中…'
   try{
     const next=await loadMask(version)
     await preview(next,ears.classList.contains('active'))
     if(mask.children[0]!==next){mask.clear();mask.add(next,inserts)}
     if(!mask.visible)$('#mask').click()
     updateShell(next)
     selectFiles(version)
     if($('#eyePaint').classList.contains('active'))setEyePaint(true,version)
     dirty=true
   }catch(err){
     console.error('Unable to load mask',err)
     button.textContent='重试加载'
   }finally{
     if(versions[version])button.textContent=versionsById.get(version)
     lockSelection(false)
   }
 }
}
const angleIndex = new Map([['front',1],['45',0],['side',2],['back',3],['top',4],['eyes',5],['30',6]])
const view=params.get('view')
if(angleIndex.has(view))preset(angleIndex.get(view))
else if(view)showDetail(view)
if(params.get('ears')==='off' || ears.classList.contains('active'))await preview(mask.children[0],true)
if(params.get('eyeMesh')==='on')await eyeMesh.onclick()
if(params.get('mask')==='off')$('#mask').click()
if(params.get('eyePaint')==='on')$('#eyePaint').click()
if(params.has('opacity')){
 const alpha=Number(params.get('opacity'))
 if(Number.isFinite(alpha)&&alpha>=5&&alpha<=95){
   opacity.value=String(alpha)
   fade.click()
 }
}
let prev=performance.now()
renderer.setAnimationLoop(now=>{
 ctl.update(Math.min(.05,(now-prev)/1000));prev=now
 if(!dirty||busy)return
 dirty=false
 shadow.visible=model.visible&&camera.position.y>0
 renderer.render(scene,camera);if(software)present().catch(()=>renderer.onDeviceLost());else $('#wait').hidden=true
 $('article').classList.toggle('zoomed',D/ctl.getDistance()>1.8)
 $('b').textContent=Math.round(D/ctl.getDistance()*100)+'%'
})
}
function fail(e){console.error(e);$('#wait').textContent='模型加载失败，请检查网络并刷新，或直接下载 GLB';$('#status').textContent='未连接'}
start().catch(fail)
