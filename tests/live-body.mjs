import {measureBody} from '../model/live/landmarks.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Vector3} from 'three'
import {createBodyDriver,createCameraMatch,estimateCamera} from '../model/live/body-motion.mjs'
import {poseCrop} from '../model/live/gpu-vision.mjs'

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`)
const body={hip:true,pelvis:.9,confidence:.99,yaw:0,lean:0,pitch:0,legs:[null,null]}

test('pose crops reject feedback noise, follow a step and handle a wrapped angle',()=>{
 const p={x:300,y:400,size:800,angle:Math.PI-.003}
 const q={x:304,y:402,size:811,angle:.004-Math.PI}
 assert.equal(poseCrop(p,q,85),p)
 const step=poseCrop(p,{...q,x:415},85)
 close(step.x,415)
 assert.ok(Math.abs(step.angle-p.angle)<.01)
})

test('static shoulder noise decays but a sustained turn is followed within three samples',()=>{
 const sample=createBodyDriver()
 sample(body,0)
 const jitter=[.032,-.014,.01,-.02,.02,-.021,.004,-.011,.031,-.029]
 const values=jitter.map((yaw,i)=>sample({...body,yaw},90*(i+1)).yaw)
 assert.ok(Math.max(...values)-Math.min(...values)<.022)
 for(const t of [990,1080])sample({...body,yaw:.47},t)
 assert.ok(sample({...body,yaw:.47},1170).yaw>.445)
})

test('a single wrong depth estimate does not jerk the chest into a turn',()=>{
 const sample=createBodyDriver()
 sample(body,0)
 const spike=sample({...body,yaw:-.50},90)
 assert.ok(Math.abs(spike.yaw)<.016)
 assert.ok(Math.abs(sample(body,180).yaw)<.016)
})

test('a missing pelvis or a brief ankle dropout does not snap the body to neutral',()=>{
 const sample=createBodyDriver()
 const leg={hip:.5,knee:.87,open:0,foot:.1}
 sample({...body,pitch:.25,legs:[leg,leg]},0)
 for(const t of [90,180,270]){
  const b=sample({...body,hip:false},t,.11)
  close(b.pitch,.25)
  close(b.legs[0].knee,.87)
 }
 for(let i=4;i<32;i++)sample({...body,hip:false},90*i,.11)
 const released=sample({...body,hip:false},3000,.11)
 assert.equal(released.legs,null)
 close(released.pitch,.11,.02)
})

test('presence and hip hysteresis gate the worker even on confident extrapolated landmarks',()=>{
 const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.99,presence:1}))
 const w=p.map(()=>({x:0,y:0,z:0}))
 w[11]={x:.18,y:-.46,z:-.12}
 w[12]={x:-.18,y:-.46,z:-.12}
 const history={}
 const pose=time=>measureBody({landmarks:[p],worldLandmarks:[w]},history,time)
 const b=pose(0)
 assert.ok(b.hip&&b.pitch>.2)
 p[23].presence=.54
 assert.equal(pose(100).hip,true)
 p[23].presence=.3
 const held=pose(200)
 assert.equal(held.hip,false)
 assert.ok(!held.anchors.some(k=>k.id===23||k.id===24))
 close(held.pitch,b.pitch)
 p[23].presence=.56
 assert.equal(pose(800).hip,false)
 p[11].x=-.03
 assert.equal(pose(900),null)
})

function scene(aspect,lens,tx=.22,ty=-.19,depth=1.7){
 const half=Math.tan(lens*Math.PI/360)/Math.max(1,aspect)
 const points=[[11,.19,0,0],[12,-.19,0,0],[23,.12,.52,.12],[24,-.12,.52,.12],
               [0,.02,-.22,-.12],[13,.22,.25,.02],[14,-.23,.26,0]]
 const anchors=points.map(([id,x,y,z])=>({id,x,y,z,score:1,
  u:.5+(x+tx)/(2*half*aspect*(z+depth)),v:.5+(y+ty)/(2*half*(z+depth))}))
 return {...body,aspect,anchors}
}

test('pinhole fit matches image points for portrait and landscape and rejects an outlier',()=>{
 for(const aspect of [.65,1,16/9]){
  const sample=scene(aspect,71)
  const fit=estimateCamera(sample,.38,71)
  close(fit.x,.22);close(fit.y,-.19);close(fit.depth,1.7)
  sample.anchors.at(-1).v=.07
  close(estimateCamera(sample,.38,71).depth,1.7,.025)
  sample.anchors[0].score=.3
  assert.equal(estimateCamera(sample,.38,71),null)
 }
})

test('matching mirrors the camera, keeps a fixed neutral orientation and releases orbit controls',()=>{
 const camera=new PerspectiveCamera(14,4/3,.01,100),controls={enabled:true}
 const l=new Object3D(),r=new Object3D()
 l.position.set(.19,1.4,0);r.position.set(-.19,1.4,0)
 const match=createCameraMatch(camera,controls,(a,b)=>{l.getWorldPosition(a);r.getWorldPosition(b)})
 const input=scene(camera.aspect,66)
 assert.ok(match.sample(input,1000,66))
 assert.equal(match.draw(.02,{}),true)
 camera.updateMatrixWorld()
 const shoulder=l.position.clone().project(camera)
 close((shoulder.x+1)/2,1-input.anchors[1].u)
 close((1-shoulder.y)/2,input.anchors[1].v)
 const neutral={sl:-.07,sy:.14,sp:.05}
 match.draw(.02,neutral)
 const q=camera.quaternion.clone()
 match.sample({...input,yaw:.57},1100,66)
 match.draw(.02,neutral)
 close(camera.quaternion.angleTo(q),0)
 assert.ok(camera.position.distanceTo(new Vector3(0,1.4,0))>1.6)
 assert.equal(controls.enabled,false)
 // Half-body calibration with a level gaze should put the lens above
 // the clavicles even though the hips are outside the picture.
 match.sample(scene(.8,68,0,-.055,.85),1200,68,true)
 match.draw(.02,{levelGaze:true,eyeY:.18})
 assert.ok(camera.position.y>1.62)
 assert.equal(match.sample({...input,anchors:[]},1300,66),false)
 assert.equal(match.draw(.02,{levelGaze:true,eyeY:.18}),true)
 match.clear()
 close(camera.fov,14)
 assert.equal(controls.enabled,true)
 assert.equal(match.draw(.02,{}),false)
})
