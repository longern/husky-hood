import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {VRMLoaderPlugin,VRMUtils} from './vendor/three-vrm.module.min.js'
import {bindMotion} from './motion.js'

// The standalone player and the homepage both mount this scene.
export async function mountLive(root, avatar, readTracking, signal) {
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false})
renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2100000/(innerWidth*innerHeight))))
root.prepend(renderer.domElement)
renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.03
const scene=new T.Scene(),camera=new T.PerspectiveCamera(20,innerWidth/innerHeight,.01,100)
const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=true
const light=(x,y,z,c,i)=>{let a=new T.DirectionalLight(c,i);a.position.set(x,y,z);scene.add(a)}
light(3,5,4,0xfff3e5,1.39);light(-4,1,2,0xe7eeff,.55);light(-3,4,-3,0xd2e6ff,2.6)
scene.add(new T.HemisphereLight(0xfffaff,0xe9e6ee,.89))
const studio=new T.Scene()
for(const [x,y,z,w,h,i] of [[-2,1,2,.7,3,3.6],[2,1,1.5,1.2,2,3.8],[0,3,-.5,3,1,2.2],[1,1,-2,.6,2,5],[-1,1,-2,.3,2,4]]){
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i)}))
 panel.position.set(x,y,z);panel.lookAt(0,0,0);studio.add(panel)
}
const pm=new T.PMREMGenerator(renderer)
const environment=pm.fromScene(studio,.04)
scene.environment=environment.texture;scene.environmentIntensity=.60
pm.dispose()
VRMUtils.deepDispose(studio)
signal.addEventListener('abort',()=>{
 controls.dispose()
 VRMUtils.deepDispose(scene)
 environment.dispose()
 renderer.dispose()
 renderer.forceContextLoss()
 renderer.domElement.remove()
},{once:true})
const tex=document.createElement('canvas');tex.width=tex.height=256;const ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128);grad.addColorStop(0,'#15142768');grad.addColorStop(.5,'#191b2a24');grad.addColorStop(1,'#191b2a00');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
const ground=new T.Mesh(new T.PlaneGeometry(.93,.59),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=.002;scene.add(ground)
const loader=new GLTFLoader();loader.register(parser=>new VRMLoaderPlugin(parser))
const obj=await loader.parseAsync(avatar,'')
if(signal.aborted){VRMUtils.deepDispose(obj.scene);return}
const vrm=obj.userData.vrm
VRMUtils.rotateVRM0(vrm)
scene.add(vrm.scene)
const bone=name=>vrm.humanoid.getNormalizedBoneNode(name)
const expr=(name,val)=>vrm.expressionManager.setValue(name,val)
function pose(mode='stand',t=0){
 vrm.humanoid.resetNormalizedPose();vrm.expressionManager.resetValues()
 if(mode!=='T'){
  for (const [l,s] of [['left',1],['right',-1]]){
   let lift=mode==='wave'&&s===1
   bone(l+'Shoulder').rotation.z=s*(-.055)
   bone(l+'UpperArm').rotation.set(0,-s*(lift?.33:.025),s*(lift?-.84:-1.30),'ZYX')
   bone(l+'LowerArm').rotation.set(0,-s*(lift?.32:.10),s*(lift?2.22:0),'ZYX')
   bone(l+'Hand').rotation.set(lift?-1.24:-.64,0,s*(lift?.3*Math.sin(t*6):-.06))
   for(let fn of ['Index','Middle','Ring','Little']){
    for(let seg of ['Proximal','Intermediate','Distal'])bone(l+fn+seg).rotation.z=-s*(lift?.05:.21)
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
 vrm.update(0)
}
function setview(yaw=0,cy=.93,height=2.02,mode='stand',pitch=0){
 pose(mode)
 let y=yaw*Math.PI/180,d=height/(2*Math.tan(camera.fov*Math.PI/360))
 const cz=cy>1.4?.044:0
 controls.target.set(0,cy,cz)
 camera.position.set(d*Math.sin(y)*Math.cos(pitch),cy+d*Math.sin(pitch),cz+d*Math.cos(y)*Math.cos(pitch));controls.update()
 renderer.render(scene,camera)
}
const view={renderer,scene,camera,controls,ground,vrm,bone,expr,setview}
bindMotion(root, view, readTracking, signal)
root.querySelector('#loading').hidden=true
return view
}
