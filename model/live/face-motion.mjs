import {Euler, Quaternion, MathUtils} from 'three'

const clamp = MathUtils.clamp
const unit = x => clamp(x, 0, 1)
const smooth = MathUtils.smoothstep
const quiet = (v, width) => v * smooth(Math.abs(v), width * .45, width * 1.8)

// Crossfade along two paths through the VRM vowels. The knots are the
// actual jaw weights in export.py. Every path gives the same jaw height.
export function vowels(jaw, round, wide) {
 // Below the first rounded vowel, purse closed lips without opening
 // the mouth. Above that point ou and oh carry the lip shape.
 const weights = {aa:jaw, oh:0, ou:0, ee:0, ih:0, pucker:round*unit(1-jaw/.46)}
 function path(low, high, a, b, strength) {
  weights[low] = strength * unit(Math.min(jaw/a, (b-jaw)/(b-a)))
  weights[high] = strength * unit(Math.min((jaw-a)/(b-a), (1-jaw)/(1-b)))
  weights.aa -= strength * (jaw - unit((jaw-b)/(1-b)))
 }
 path('ou','oh',.46,.86,round)
 path('ih','ee',.26,.53,wide*(1-round))
 weights.aa = unit(weights.aa)
 return weights
}

// A sequence of glances leading the head, phrases with pauses and
// occasional paired blinks. Seconds on a seamless 12-second loop.
export function rehearsal(time) {
 const t = time % 12
 const pulse = (start, rise, hold, fall) => {
  const end = start+rise+hold
  return smooth(t,start,start+rise) - smooth(t,end,end+fall)
 }
 const a=pulse(.67,.55,1.06,.61), b=pulse(4.22,.67,1.21,.72), c=pulse(8.2,.55,.6,.56)
 const blink = [1.84,4.35,7.65,7.98,10.77].reduce((v,k)=>v+pulse(k,.07,.043,.115),0)
 const jaw = .45*pulse(.31,.12,.045,.17)+.28*pulse(.59,.09,.02,.12)+.59*pulse(.85,.14,.06,.2)
  +.35*pulse(1.27,.085,.12,.18)+.51*pulse(2.74,.15,.06,.16)+.3*pulse(3.05,.13,.02,.15)
  +.39*pulse(4.78,.12,.035,.13)+.55*pulse(5.07,.11,.04,.19)+.21*pulse(5.49,.1,.11,.16)
  +.35*pulse(8.74,.12,.06,.19)+.53*pulse(9.12,.18,.07,.16)+.25*pulse(9.57,.1,.15,.18)
 return {
  yaw:.41*a-.55*b+.32*c, roll:-.115*a+.07*b-.16*pulse(6.81,.45,.64,.5),
  pitch:.13*pulse(1.2,.16,.015,.28)-.09*b+.18*pulse(5.23,.23,.08,.34)+.05*c,
  gx:.56*pulse(.48,.1,.18,.57)-.25*pulse(1.99,.11,.13,.4)-.62*pulse(4.03,.09,.31,.51)
      +.38*pulse(6.02,.09,.17,.44)+.4*pulse(8.03,.08,.15,.58),
  gy:.18*b-.23*pulse(7.04,.15,.43,.32), left:blink, right:blink, jaw,
  round:.93*pulse(.8,.1,.13,.18)+.88*pulse(4.88,.2,.08,.24)+.72*pulse(8.62,.17,.18,.22),
  wide:.63*pulse(.22,.16,.17,.2)+.57*pulse(2.79,.23,.24,.3)+.62*pulse(9.33,.21,.34,.18),
  smile:.15+.45*a+.29*c, brow:.39*pulse(.3,.2,.35,.4)+.46*b, angry:0
 }
}

function targets(face, base, gain) {
 const value = (k, home=0) => (face[k]??home) - (base[k]??home)
 // GLR already estimates a calibrated lid fraction. Applying the
 // MediaPipe score curve a second time over-closes half-open eyes.
 const blink = key => face.lidClosure ? unit(face[key]) : smooth(value(key,.085), .046, .625)
 const smile = unit((value('wide')-.035)*1.07)
 const jaw = unit((value('jaw',.018)-.012)*gain)
 return {
  yaw:clamp(quiet(-value('yaw'),.009),-.98,.98),
  pitch:clamp(quiet(value('pitch',.04),.009),-.49,.54),
  roll:clamp(quiet(-value('roll'),.009),-.6,.6),
  // The selfie preview is mirrored. Keep winks independent.
  left:blink('r'), right:blink('l'),
  gx:clamp(quiet(value('gx'),.09),-1,1),
  gy:clamp(quiet(value('gy'),.075),-1,1),
  jaw:jaw*smooth(jaw,0,.055),
  tongueOut:unit(face.tongueOut??0),tongueSide:clamp(face.tongueSide??0,-1,1),
  tongueHeight:clamp(face.tongueHeight??0,-1,1),tongueCurl:clamp(face.tongueCurl??0,-1,1),
  round:unit((value('round')-.034)*1.42),
  wide:unit((value('stretch')-.025)*1.32+smile*.34),
  smile:.85*smile,
  brow:unit((value('brow')-.04)*1.16),
  angry:unit((value('angry',.15)-.035)*1.2)*.76
 }
}

// Each channel has a time constant in seconds. Fast attacks keep a
// one-sample blink visible even on a slow camera. Don't amplify noise
// in the iris estimate while the eyelids occlude it.
export function createFaceDriver() {
 const state={}, closing={left:false,right:false}
 return (face,base,dt,ease,gain,demo) => {
  const target=demo?{...demo}:face?targets(face,base,gain):{}
  const follow=(k,tau)=>{
   const a=state[k]??0
   const b=Number.isFinite(target[k])?target[k]:0
   const value=b+(a-b)*Math.exp(-dt/tau)
   return state[k]=Math.abs(b-value)<.0001?b:value
  }
  for(const k of ['left','right']){
   // Finish a detected closure once, without keeping the lids shut for
   // an extra timer after every sample. Bound travel on slow displays.
   const previous=state[k]??0
   if(target[k]>.95)closing[k]=true
   if(closing[k])target[k]=1
   const down=target[k]>previous
   const filtered=follow(k,down ? .011+.006*ease : .029+.038*ease)
   state[k]=Math.min(filtered,previous+dt/(.062+.012*ease))
   if(closing[k] && state[k]>.955){
    state[k]=1
    closing[k]=false
   }
  }
  for(const k of ['yaw','pitch','roll']){
   const fast=smooth(Math.abs((target[k]??0)-(state[k]??0)),.014,.13)
   follow(k,(!face&&!demo) ? .14 : .026+.05*ease+(1-fast)*(.018+.051*ease))
  }
  for(const k of ['gx','gy']){
   if(Math.min(state.left,state.right)>.42 && (face||demo))target[k]=state[k]??0
   follow(k,.03+.054*ease)
  }
  // Retract before the lower incisors rise. Raise to clear the teeth
  // before moving the tip out or sideways, including on a lost frame.
  const tongue=follow('tongueOut',.039+.037*ease)
  const side=follow('tongueSide',.053+.06*ease)
  const height=follow('tongueHeight',.044+.056*ease)
  const curl=follow('tongueCurl',.056+.065*ease)
  const active=smooth(tongue,0,.18)
  // S18 needs clearance to get over the incisors. Ramp the floor
  // gradually and reserve the widest opening for full protrusion.
  target.jaw=Math.max(target.jaw??0,active*(.82+.08*unit(1.5*tongue-.5)))
  follow('jaw',.018+.04*ease)
  // Keep the tongue behind the teeth until the jaw clears them, then
  // cap its approach speed independently of the incoming frame rate.
  const travel=state.travel=Math.min(tongue*smooth(state.jaw,.79,.815),(state.travel??0)+dt*5.2)
  const tip=unit(1.5*travel-.5)
  // At full lift S18 is 0.5 to 0.2 mm past its plane depending on
  // jaw angle. Correct on the 29.3 mm path from the relaxed tongue.
  const contact=29.3/(29.3+MathUtils.lerp(.52,.23,unit((state.jaw-.82)/.18)))
  const lift=contact*Math.max(0,Math.min(3*travel,1.5*(1-travel)))
  for(const k of ['round','wide'])follow(k,.025+.05*ease)
  for(const k of ['smile','brow','angry'])follow(k,.044+.088*ease)
  const {left,right,gx,gy,jaw,round,wide,smile,brow,angry}=state
  const gaze=(1-Math.min(left,right))/Math.max(1,Math.hypot(gx,gy))
  // The distal tip can turn down only after it passes the lower lip.
  const free=smooth(state.jaw,.8,.84)
  const up=tip+.14*lift
  const down=free*(tip*tip+.12*lift*unit(10*travel-7/3))
  const expressions={
   blinkLeft:left,blinkRight:right,
   lookLeft:unit(gx)*gaze,lookRight:unit(-gx)*gaze,lookUp:unit(gy)*gaze,lookDown:unit(-gy)*gaze,
   ...vowels(jaw,round*(1-active),wide*(1-.24*smile)*(1-active)),
   tongueLift:lift,tongueOut:tip,tongueLeft:tip*unit(-side),tongueRight:tip*unit(side),
   tongueUp:up*unit(height),tongueDown:down*unit(-height),
   tongueCurlUp:tip*tip*unit(curl),tongueCurlDown:free*tip*tip*unit(-curl),
   happy:smile,angry:angry*(1-brow),surprised:brow*(1-.24*smile)
  }
  return {...state, expressions}
 }
}

// Compose in torso space so turning the shoulders doesn't add another
// rotation on top of the tracked head. Limit only near the end of travel.
const torso=new Quaternion(), relative=new Quaternion(), neutral=new Quaternion(), euler=new Euler()
const pelvis=new Quaternion(),parent=new Quaternion(),step=new Quaternion(),curve=new Quaternion()
export function poseHead(bone, face, lean, sy, sp, follow=0, joints) {
 // Split one rotation along the spine. Three independently scaled
 // Euler rotations change the aiming direction in a combined turn.
 torso.setFromEuler(euler.set(sp,sy,lean,'YXZ'))
 const chest=bone('chest'),upper=bone('upperChest')
 const total=.32+(chest ? .38 : 0)+(upper ? .30 : 0)
 const hips=bone('hips')
 pelvis.identity()
 if(hips&&joints){
  pelvis.setFromEuler(euler.set(joints.tilt[0],sy+joints.waist,joints.tilt[1],'YXZ'))
 }
 hips?.quaternion.copy(pelvis)
 parent.copy(pelvis)
 function segment(joint,t,offset){
  step.slerpQuaternions(pelvis,torso,t)
  if(offset&&t<1)step.multiply(curve.setFromEuler(euler.set(...offset,'YXZ')))
  joint.quaternion.copy(parent).invert().multiply(step)
  parent.copy(step)
 }
 // Last available bone always reaches the measured chest frame, even
 // if an imported VRM omits one or both optional chest segments.
 segment(bone('spine'),.32/total,joints?.spine)
 if(chest)segment(chest,.70/total,joints?.chest)
 if(upper)segment(upper,1)
 relative.setFromEuler(euler.set(face.pitch,face.yaw,face.roll,'YXZ'))
 relative.premultiply(torso.invert()).slerp(neutral,follow)
 const angle=relative.angleTo(neutral)
 if(angle>.94)relative.slerp(neutral,1-(.94+.21*Math.tanh((angle-.94)/.21))/angle)
 const neck=bone('neck')?.quaternion
 if(!neck){bone('head').quaternion.copy(relative);return}
 // Let the neck carry more of a nod than of a turn. Soften large bends
 // at the fitted collar and assign the remaining rotation to the skull.
 euler.setFromQuaternion(relative,'YXZ')
 euler.x=.29*Math.tanh(.44*euler.x/.29)
 euler.y*=.33
 euler.z*=.36
 neck.setFromEuler(euler)
 bone('head').quaternion.copy(neck).invert().multiply(relative)
}

// VRM players blend discrete vowels. Recover their common aperture after
// vrm.update(), then sample just the adjacent jaw poses. This also works
// for an isolated partial aa, and leaves smile / round / wide independent.
export function jawDriver(root) {
 const meshes=[]
 root.traverse(mesh=>meshes.push(mesh))
 return sequenceDriver({parts:meshes,targets:['jaw25','jaw50','jaw75','open']})
}

export function sequenceDriver({parts:meshes,targets}) {
 const parts=[]
 for(const mesh of meshes){
  const keys=mesh.morphTargetDictionary
  if(!keys)continue
  const indices=targets.map(key=>keys[key])
  if(indices.every(Number.isInteger))parts.push({indices,values:mesh.morphTargetInfluences})
 }
 return ()=>{
  for(const {indices,values} of parts){
   let position=0
   for(let i=0;i<indices.length;i++)position+=(i+1)*values[indices[i]]
   position=clamp(position,0,indices.length)
   for(let i=0;i<indices.length;i++)values[indices[i]]=Math.max(0,1-Math.abs(position-i-1))
  }
 }
}
