import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Quaternion,Vector3} from 'three'
import {assignHands,createHandDriver,measureHand} from '../model/live/hand-motion.mjs'
import {handCapture} from '../model/live/hand-capture.mjs'

// Camera-facing palm, vertical wrist axis. Opposite sides are reflections.
// Place each link in 3D, including the hidden fingertip inside a fist.
function glove(closed=[],side=1,x=.3){
 const world=[new Vector3(),new Vector3(.025*side,-.02,0),
  new Vector3(.043*side,-.04,0),new Vector3(.069*side,-.068,0),new Vector3(.084*side,-.09,0)]
 for(let j=0;j<4;j++){
  const base=new Vector3((.036-.024*j)*side,-.08,0)
  world.push(base)
  for(const angle of closed.includes(j)?[1.22,2.82,3.7]:[0,0,0]){
   world.push(world.at(-1).clone().add(new Vector3(0,-Math.cos(angle),-Math.sin(angle)).multiplyScalar(.03)))
  }
 }
 return {world,points:world.map(p=>p.clone().add(new Vector3(x,.62,0))),score:.94,label:side===1?'Right':'Left'}
}

test('selfie pairing uses wrists when labels disagree and continuity during a crossing',()=>{
 const a=glove(),b=glove([], -1,.75)
 assert.deepEqual(assignHands([b,a]),{left:a,right:b})
 const wrists={left:b.points[0],right:a.points[0]}
 assert.deepEqual(assignHands([a,b],wrists),{left:b,right:a})
 b.label='Right'
 assert.deepEqual(assignHands([b,a],{},{left:{p:a.points[0]},right:{p:b.points[0]}}),{left:a,right:b})
 a.world[1].x=NaN
 assert.deepEqual(assignHands([a]),{})
 assert.equal(measureHand({...b,world:b.world.map(()=>new Vector3())},1,1),null)
})

test('a V sign, pointing, thumbs up and an open palm articulate individual digits on both sides',()=>{
 for(const side of [1,-1]){
  for(const folded of [[],[2,3],[1,2,3],[0,1,2,3]]){
   const {digits,rotation,fold}=measureHand(glove(folded,side),side,1)
   assert.ok(new Vector3(0,-1,0).applyQuaternion(rotation).z>.99)
   assert.ok(fold<.02)
   digits.forEach(({a,b,c},i)=>{
    if(folded.includes(i))assert.ok(a>1&&b>1.4&&c>.6)
    else assert.ok(a<.1&&b<.1&&c<.1)
   })
  }
 }
})

test('finger curl is mirrored and releases after a short dropout, with bounded wrist rotation',()=>{
 const bones={}
 function bone(name){
  if(!bones[name]){
   bones[name]=new Bone()
   new Bone().add(bones[name])
  }
  return bones[name]
 }
 const driver=createHandDriver(bone)
 driver.sample([glove([0,1,2,3]),glove([2,3],-1,.72)],1,{},0)
 for(const [side,s] of [['left',1],['right',-1]]){
  const hand=bone(side+'Hand')
  function tick(t,enabled=true){
   hand.quaternion.identity()
   const apply=driver.drive(side,s,t,1/60,.2,0,true,enabled)
   apply?.()
   assert.ok(hand.quaternion.angleTo(new Quaternion())<2)
   return -s*bone(side+'RingIntermediate').rotation.z
  }
  const start=tick(0)
  for(let i=1;i<14;i++)tick(i*16)
  assert.ok(start>.19&&start<1.2&&tick(246)>1.4)
  assert.equal(-s*bone(side+'IndexIntermediate').rotation.z>1,side==='left')
  for(let i=0;i<28;i++)tick(320+i*16,side==='left')
  assert.ok(Math.abs(tick(800)-.19)<.03)
 }
 driver.reset()
 assert.equal(driver.drive('left',1,0,1/60,0,1,true,true),undefined)
})

test('the optional worker cancels its pending download and ignores stale completions',async()=>{
 const nodes={hands:{checked:false},handStatus:{textContent:'idle'},handLine:{}}
 let calls=0,signal,done
 const read=(abort,kind)=>{
  calls++
  assert.equal(kind,'hands')
  signal=abort
  return new Promise(resolve=>{done=resolve})
 }
 const toggle=nodes.hands
 const controller=handCapture(k=>nodes[k],null,read)
 controller.start({})
 assert.equal(calls,0)
 toggle.checked=true
 const pending=toggle.onchange()
 assert.equal(calls,1)
 toggle.checked=false
 await toggle.onchange()
 assert.equal(signal.aborted,true)
 done({})
 await pending
 assert.equal(nodes.handStatus.textContent,'idle')
 assert.equal(nodes.handLine.hidden,true)
 controller.stop()
})
