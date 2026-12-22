import {BufferAttribute,BufferGeometry,CatmullRomCurve3,DynamicDrawUsage,Group,
 InstancedMesh,MathUtils,Matrix4,Mesh,MeshStandardMaterial,TorusGeometry,Vector3} from 'three'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'
import {pmremTexture} from 'three/tsl'
import {spanSolver,stretchWrap,sectionScale} from './harness-tension.mjs'
import {suitSurface} from './harness-fit.mjs'

const {PI,sin,cos,sqrt}=Math
const wireRatio=.145,tabClearance=2.35,tabWidth=.40
const {smoothstep,lerp}=MathUtils
const vec=(...v)=>new Vector3(...v)
const circle=(n,fn)=>Array.from({length:n},(_,i)=>fn(2*PI*i/n))

// S18 T-pose pattern in mm. The bands terminate at shared ring objects.
// Guides only locate the run on the surface; the body sets the actual depth.
function pattern(ring,strap){
 const chest=ring([0,1354,131],[0,.36,1],40)
 const back=ring([0,1354,-99],[0,.16,-1],40)
 const hips=[]
 for(const s of [1,-1]){
  const side=ring([s*141,1184,56],[s,-.13,.52],30)
  const hip=ring([s*139,1036,56],[s,.13,.46],31)
  const thigh=ring([s*175,655,58],[s,-.23,.52],31)
  hips.push(hip)
  const reflect=rows=>rows.map(([x,y,z])=>[s*x,y,z])
  strap('Shoulder',46,chest,back,reflect([
   [56,1409,101],[91,1450,52],[111,1487,20],[118,1498,-14],
   [114,1487,-50],[90,1450,-81],[55,1411,-99]]))
  strap('Chest',44,chest,side,reflect([
   [52,1293,147],[93,1246,120],[125,1208,81]]))
  strap('Back',44,back,side,reflect([
   [61,1299,-111],[104,1244,-101],[145,1201,-55],[155,1183,8]]))
  strap('Flank',35,side,hip,reflect([[136,1113,54]]))
  strap('Hip',33,hip,thigh,reflect([[154,977,56],[172,897,54],[192,791,52],[188,718,55]]))
  strap('Thigh',43,thigh,thigh,reflect([
   [151,654,82],[113,653,99],[52,652,86],[24,652,51],[17,652,5],
   [36,653,-44],[97,654,-66],[154,655,-49],[182,655,4]]))
  strap('Calf',40,null,null,reflect(circle(16,a=>[141+63*cos(a),376,-24+68*sin(a)])))
  strap('Arm',40,null,null,reflect(circle(16,a=>[317-5*cos(a)-5*sin(a),1415+53*cos(a),5+64*sin(a)])))
 }
 strap('Belt',45,hips[0],hips[1],[
  [97,1036,98],[0,1036,126],[-97,1036,98]])
 strap('Belt',45,hips[0],hips[1],[
  [153,1040,-8],[119,1052,-66],[67,1074,-87],[0,1091,-73],
  [-67,1074,-87],[-119,1052,-66],[-153,1040,-8]])
}

// Fit a rigid best plane to a circle of animated samples. Move it far
// enough along the normal for the folded tab to pass behind the metal.
function makeRing(sample,point,axis,r){
 const centre=vec(...point),normal=vec(...axis).normalize()
 const u=vec().crossVectors(vec(0,1,0),normal).normalize()
 const v=vec().crossVectors(normal,u)
 const pins=circle(16,a=>({
  c:cos(a),s:sin(a),
  p:sample(centre.clone().addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a))).pos
 }))
 const origin=vec(),matrix=new Matrix4(),scale=vec()
 function update(){
  u.set(0,0,0);v.set(0,0,0);origin.set(0,0,0)
  for(const {p,c,s} of pins){
   u.addScaledVector(p,c);v.addScaledVector(p,s);origin.add(p)
  }
  origin.multiplyScalar(1/pins.length)
  normal.crossVectors(u,v).normalize()
  u.normalize()
  v.crossVectors(normal,u)
  let edge=-Infinity
  for(const {p} of pins)edge=Math.max(edge,p.dot(normal))
  origin.addScaledVector(normal,edge-origin.dot(normal)+r*wireRatio+9.5)
  matrix.makeBasis(u,v,normal).scale(scale.setScalar(r)).setPosition(origin)
  return matrix
 }
 return {r,centre,origin,normal,update,tab:r*wireRatio+tabClearance,width:r*tabWidth}
}

// A rounded solid cross-section, including the reverse face. The crown
// catches the studio strips, while the sides carry a narrow edge highlight.
const profile=[
 [-1,0,0,-1,0],[-1,1,-.5,-.86,.5],[-1,1.85,-1.4,-.38,.93],
 [-1,2.2,-2.4,-.10,1],[-.55,2.8,0,-.055,1],[0,3.1,0,0,1],
 [.55,2.8,0,.055,1],[1,2.2,-2.4,.10,1],[1,1.85,-1.4,.38,.93],
 [1,1,-.5,.86,.5],[1,0,0,1,0],[1,-1,-.4,.8,-.6],
 [1,-1.9,-1.9,0,-1],[0,-1.9,0,0,-1],[-1,-1.9,-1.9,0,-1],[-1,-1,-.4,-.8,-.6]
]
const cols=profile.length,folds=8
// When the deltoid folds against the neck the material travels up and
// narrows across the top. Measure elevation in torso space for each arm.
function shoulderFold(skeleton,side){
 const chest=skeleton.getBoneByName('upperChest')
 const arm=skeleton.getBoneByName(side+'UpperArm')
 const elbow=skeleton.getBoneByName(side+'LowerArm')
 const direction=vec(),inverse=new Matrix4(),origin=vec()
 const rotation=new Matrix4(),position=vec()
 return {
  rotation,position,raised:0,
  update(){
   position.setFromMatrixPosition(chest.matrixWorld).multiplyScalar(1000)
   rotation.extractRotation(chest.matrixWorld)
   inverse.copy(rotation).transpose()
   direction.setFromMatrixPosition(elbow.matrixWorld)
    .sub(origin.setFromMatrixPosition(arm.matrixWorld)).transformDirection(inverse)
   this.raised=smoothstep(direction.y,.16,.70)
   const forward=smoothstep(direction.z,.22,.93)
   const up=smoothstep(direction.y,-.32,.65)
   return Math.min(1,up+forward*(.38+.48*up))
  }
 }
}

function makeBand(sample,skeleton,name,width,start,end,guide){
 const pressure=name==='Shoulder'?shoulderFold(skeleton,guide[0][0]>0?'left':'right'):null
 const pivot=vec(0,1313,-11)
 const clearance={Arm:6.7,Belt:7.6,Back:5.9}[name]??4.6
 // Free links can bridge the skin. The other paths wrap
 // around a limb, shoulder or torso and need to retain their winding.
 const free=name==='Chest'||name==='Flank'||name==='Hip'
 const loop=!start,points=guide.map(p=>vec(...p))
 if(!loop){points.unshift(start.centre);points.push(end.centre)}
 const curve=new CatmullRomCurve3(points,loop)
 const length=curve.getLength(),from=loop?0:start.r+6,to=loop?length:length-end.r-6
 const steps=Math.ceil((to-from)/9)
 const rows=[]
 for(let i=0;i<(loop?steps:steps+1);i++){
  const s=lerp(from,to,i/steps)
  const middle=sample(curve.getPointAt(s/length))
  const axis=curve.getTangentAt(s/length)
  const side=vec().crossVectors(middle.normal,axis).normalize()
  const left=sample(middle.base.clone().addScaledVector(side,-width/2))
  const right=sample(middle.base.clone().addScaledVector(side,width/2))
  const cap=pressure?smoothstep(middle.base.y,1395,1481):0
  // The shoulder blade can roll beneath the deltoid. Bridge that fold
  // on the chest frame, with a rounded guide through the free channel
  // between the lifted upper arm and the base of the hood.
  const z=middle.base.z+12
  const ridge=pressure?vec(Math.sign(middle.base.x)*(110-.003*z*z),1536-.0075*z*z,middle.base.z):null
  const wings=name==='Chest'?[-width,width].map(w=>sample(middle.base.clone().addScaledVector(side,w)).pos):null
  rows.push({wings,cap,ridge,pad:clearance+cap*4.3,p:middle.pos,l:left.pos,r:right.pos,a:vec(),b:vec(),c:vec(),guide:vec(),dir:vec(),cross:vec(),s})
 }
 const stretch=free?spanSolver(rows,start,end,width):null
 const count=rows.length+(loop?0:2*(folds+1))
 const tangent=vec(),across=vec(),normal=vec(),origin=vec(),delta=vec(),surface=vec()
 const bend=vec(),side=vec(),out=vec()
 const wrap=[start,end].map(ring=>ring&&({ring,axis:vec(),width:vec()}))
 function neighbour(i){
  return rows[loop?(i+steps)%steps:MathUtils.clamp(i,0,steps)]
 }
 function smooth(i,key,out){
  out.copy(rows[i][key]).multiplyScalar(.5)
  out.addScaledVector(neighbour(i-1)[key],.25)
  out.addScaledVector(neighbour(i+1)[key],.25)
 }
 function joint(frame,i,sign){
  const {ring,axis,width}=frame
  axis.subVectors(rows[i].b,ring.origin).projectOnPlane(ring.normal).normalize()
  if(name==='Hip'||name==='Flank'){
   // Let the loop turn towards the load, up to the space left by
   // neighbouring straps on the same ring.
   delta.subVectors(sign>0?end.origin:start.origin,ring.origin).projectOnPlane(ring.normal).normalize()
   const angle=axis.angleTo(delta)
   if(angle<=.54)axis.copy(delta)
   else axis.applyAxisAngle(ring.normal,Math.sign(ring.normal.dot(side.crossVectors(axis,delta)))*.54)
  }
  width.crossVectors(ring.normal,axis).multiplyScalar(sign)
 }
 function fold(frame,i,t,emit){
  const {ring,axis,width}=frame
  const theta=-PI*t/folds
  bend.copy(ring.normal).multiplyScalar(cos(theta)).addScaledVector(axis,sin(theta))
  for(const [u,h,edge,nx,ny] of profile){
   const x=u*(ring.width+edge)
   surface.copy(ring.origin).addScaledVector(axis,sqrt(ring.r**2-x*x))
    .addScaledVector(width,x).addScaledVector(bend,ring.tab+h*.79)
   out.copy(bend).multiplyScalar(ny).addScaledVector(width,nx).normalize()
   emit(i++,surface,out)
  }
 }
 function update(emit){
  for(let i=0;i<rows.length;i++){
   const row=rows[i]
   smooth(i,'l',row.a);smooth(i,'p',row.b);smooth(i,'r',row.c)
  }
  if(!loop){
   joint(wrap[0],Math.min(3,steps),1)
   joint(wrap[1],Math.max(0,steps-3),-1)
   for(let j=0;j<=folds;j++){
    fold(wrap[0],j*cols,folds-j,emit)
    fold(wrap[1],(count-1-j)*cols,folds-j,emit)
   }
  }
  // Put the strip under tension between the rings. Relax in 3D, but
  // reject inward travel through the local surface of the moving suit.
  const tension=pressure?.update()??0
  // As the arm rises the strap settles into the groove, with the
  // inner edge riding higher along the neck than the outer edge.
  const settle=smoothstep(tension,.16,.67)
  if(tension)for(const row of rows){
   const {a,b,c}=row
   const strength=tension*row.cap
   if(strength){
    // Express the calibrated shoulder arc relative to the upper chest
    // pivot, preserving a raised, rotating or leaning torso.
    const slope=1-smoothstep(Math.abs(row.ridge.z+12),28,76)
    delta.copy(row.ridge).sub(pivot)
    delta.y-=settle*(19-pressure.raised*(7+11*smoothstep(row.ridge.z,0,47)))
    delta.applyMatrix4(pressure.rotation)
    b.lerp(delta.add(pressure.position),strength)
    side.set(Math.sign(row.ridge.x),-.28*slope*(1-pressure.raised),0).normalize().applyMatrix4(pressure.rotation)
    if(side.dot(delta.subVectors(c,a))<0)side.negate()
    a.lerp(delta.copy(b).addScaledVector(side,-width/2),strength)
    c.lerp(delta.copy(b).addScaledVector(side,width/2),strength)
   }
  }
  for(let i=0;i<rows.length;i++){
   const row=rows[i]
   const {a,b,c,dir,guide,cross}=row
   tangent.subVectors(neighbour(i+1).b,neighbour(i-1).b).normalize()
   cross.subVectors(c,a).projectOnPlane(tangent).normalize()
   dir.crossVectors(tangent,cross).normalize()
   guide.copy(b).addScaledVector(dir,row.pad)
  }
  if(!loop){
   for(let j=0;j<2;j++){
    const {ring,axis}=wrap[j]
    rows[j?steps:0].guide.copy(ring.origin).addScaledVector(axis,ring.r+6).addScaledVector(ring.normal,ring.tab)
   }
  }
  if(stretch)stretch()
  else stretchWrap(rows,loop)
  const scale=sectionScale(rows,to-from,loop)
  for(let i=0;i<rows.length;i++){
   const {a,b,c,s,guide,cross,dir}=rows[i]
   tangent.subVectors(neighbour(i+1).guide,neighbour(i-1).guide).normalize()
   across.copy(cross).multiplyScalar(2).add(neighbour(i-1).cross).add(neighbour(i+1).cross)
   across.projectOnPlane(tangent).normalize()
   normal.crossVectors(tangent,across).normalize()
   const sag=free?0:MathUtils.clamp(dotMidpoint(a,c,b,dir),-3,0)
   const half=width*.5*scale*(1-.24*rows[i].cap*tension)
   const lift=free?0:Math.max(0,Math.max(a.dot(normal),c.dot(normal))-guide.dot(normal)-sag+3.7)
   origin.copy(guide).addScaledVector(normal,lift)
   let endFrame,mix=0
   if(!loop){
    const front=s-from<to-s
    endFrame=wrap[front?0:1]
    const distance=(front?s-from:to-s)/(scale*scale)
    mix=1-smoothstep(distance,-4,free?38:28)
   }
   const span=mix?lerp(half,endFrame.ring.width,mix):half
   let k=(loop?i:i+folds+1)*cols
   for(const [u,h,edge,nx,ny] of profile){
    const x=u*(span+edge),f=x/half
    surface.copy(origin).addScaledVector(across,x).addScaledVector(normal,h*scale+sag*f*f)
    out.copy(normal).multiplyScalar(ny).addScaledVector(across,nx-ny*2*sag*f/half)
    if(mix){
     const {ring,axis,width:w}=endFrame
     delta.copy(guide).addScaledVector(axis,sqrt(ring.r**2-x*x)-ring.r)
      .addScaledVector(w,x).addScaledVector(ring.normal,h*.79)
     surface.lerp(delta,mix)
     side.copy(ring.normal).multiplyScalar(ny).addScaledVector(w,nx)
     out.lerp(side,mix)
    }
    emit(k++,surface,out.normalize())
   }
  }
 }
 return {count,loop,update}
}
function dotMidpoint(a,b,c,n){
 return (a.dot(n)+b.dot(n))*.5-c.dot(n)
}

export function createHarness(suit,packed,environment){
 const surface=suitSurface(suit,packed)
 const rings=[],runs=[],indices=[],group=new Group()
 group.name='Silicone harness'
 group.scale.setScalar(.001)
 let size=0
 function ring(...params){
  const r=makeRing(surface.sample,...params)
  rings.push(r)
  return r
 }
 function strap(name,...params){
  const run=makeBand(surface.sample,suit.skeleton,name,...params)
  const first=size
  runs.push({first,update:run.update})
  for(let i=0;i<run.count-(run.loop?0:1);i++){
   const a=size+i*cols,b=size+((i+1)%run.count)*cols
   for(let j=0;j<cols;j++){
    const k=(j+1)%cols
    indices.push(a+j,b+j,a+k,b+j,b+k,a+k)
   }
  }
  if(!run.loop){
   // Seal the two return ends on the underside of the folded tabs.
   const last=size+(run.count-1)*cols
   for(let j=1;j<cols-1;j++)indices.push(size,size+j,size+j+1,last,last+j+1,last+j)
  }
  size+=run.count*cols
 }
 pattern(ring,strap)
 surface.finish()
 const geo=new BufferGeometry()
 const data=()=>new BufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage)
 const position=data(),normal=data()
 geo.setAttribute('position',position)
 geo.setAttribute('normal',normal)
 geo.setIndex(indices)
 const bands=new Mesh(geo,new MeshPhysicalNodeMaterial({color:0x141315,roughness:.16,ior:1.58,clearcoat:1,clearcoatRoughness:.115}))
 // Reflect the studio's existing strip lights in the polished finish.
 if(environment)bands.material.envNode=pmremTexture(environment).mul(4)
 const steel=new InstancedMesh(new TorusGeometry(1,wireRatio,12,56),
  new MeshStandardMaterial({color:0xe5e3df,roughness:.18,metalness:.94}),rings.length)
 bands.name='Gloss black silicone'
 steel.name='Polished iron'
 // The VRM disposer releases geometry and materials, but doesn't dispose
 // InstancedMesh instance buffers on its own.
 steel.geometry.addEventListener('dispose',()=>steel.dispose())
 for(const obj of [bands,steel]){
  obj.castShadow=obj.receiveShadow=true
  obj.frustumCulled=false
  group.add(obj)
 }
 let offset=0
 function emit(i,p,n){
  position.setXYZ(offset+i,p.x,p.y,p.z)
  normal.setXYZ(offset+i,n.x,n.y,n.z)
 }
 function update(){
  surface.update()
  for(let i=0;i<rings.length;i++)steel.setMatrixAt(i,rings[i].update())
  steel.instanceMatrix.needsUpdate=true
  for(const run of runs){
   offset=run.first
   run.update(emit)
  }
  position.needsUpdate=normal.needsUpdate=true
 }
 return {group,update}
}

// Make room for the bands on the inner upper arm and inner thigh only
// near contact. Ease the final degrees instead of snapping to a hard stop.
export function harnessClearance(value,limit,blend=.055){
 const start=limit-blend
 return value<=start?value:start+blend*Math.tanh((value-start)/blend)
}
