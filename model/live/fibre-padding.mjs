// A material-space spring lattice. Only the coarse undercoat is sampled on
// the CPU. The backing and the outer pile read the same field after skinning.
import {DataTexture,LinearFilter,MathUtils,Matrix4,Node,Vector3} from 'three/webgpu'
import {Fn,attribute,modelWorldMatrix,modelWorldMatrixInverse,normalGeometry,normalLocal,positionLocal,texture,uniformArray,vec2,vec4} from 'three/tsl'

const saturate=x=>Math.max(0,Math.min(1,x))
const smooth=MathUtils.smoothstep
const limited=(x,limit)=>Math.max(-limit,Math.min(limit,x))
const maxLoft=.08,yieldFraction=.84

// Adjacent rings share a material seam. Sample u=0 only once and repeat
// its result at u=1 so no second set of masses can pull that seam apart.
function lattice(mesh,panels,width,rows){
 const {position,normal,skinWeight,skinIndex}=mesh.geometry.attributes
 const {bones,boneInverses}=mesh.skeleton
 const matrices=new Map(),rings=[],points=[]
 for(const [slot,panel] of panels.entries()){
  const {start,cols,rows:ny,samples:[around,along],margins,pile,travel}=panel
  for(let j=0;j<=along;j++){
   const v=j/along,mask=smooth(v,0,margins[0])*smooth(1-v,0,margins[1])
   const row={slot,j,pile,travel,mask,centre:new Vector3(),cells:[],load:0,along}
   rings.push(row)
   for(let k=0;k<around;k++){
    const i=start+Math.round(v*ny)*(cols+1)+Math.round(k*cols/around)
    const blend=[]
    for(let h=0;h<4;h++){
     const w=skinWeight.getComponent(i,h),id=skinIndex.getComponent(i,h)
     if(!w||!bones[id])continue
     if(!matrices.has(id))matrices.set(id,{
      joint:bones[id].matrixWorld,rest:new Matrix4().multiplyMatrices(boneInverses[id],mesh.bindMatrix),
      pose:new Matrix4()
     })
     blend.push({w,m:matrices.get(id).pose.elements})
    }
    const p=new Vector3().fromBufferAttribute(position,i)
    const cell={p,n:new Vector3().fromBufferAttribute(normal,i),blend,row,k,
     x:p.clone(),axis:new Vector3(),tangent:new Vector3(),velocity:new Vector3(),impulse:0,pressure:0,indent:0,
     height:0,speed:0,flat:0,ground:0,restore:0,target:0,load:0,texel:4*((1+slot*rows+j)*width+k)}
    row.cells.push(cell)
    points.push(cell)
    row.centre.add(p)
   }
   row.centre.divideScalar(around)
   row.rest=row.centre.clone()
  }
 }
 for(const [i,c] of points.entries()){
  const {k,row:{cells,along}}=c,around=cells.length
  c.l=c.row.cells[(k+around-1)%around]
  c.r=c.row.cells[(k+1)%around]
  c.a=c.row.j?points[i-around]:c
  c.b=c.row.j<along?points[i+around]:c
  c.t=new Vector3().subVectors(c.b.p,c.a.p)
  c.length=Math.max(.001,c.t.length())
  c.span2=Math.max(.0001,c.l.p.distanceToSquared(c.r.p))
  c.radius=c.p.distanceTo(c.row.centre)
 }
 const outer=new Matrix4(),next=new Matrix4()
 const transforms=[...matrices.values()]
 function pose(dt,resting){
  outer.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse)
  let moved=false
  for(const {joint,rest,pose} of transforms){
   next.multiplyMatrices(outer,joint).multiply(rest)
   if(!pose.equals(next)){pose.copy(next);moved=true}
  }
  if(resting&&!moved)return false
  for(const row of rings){
   const {centre}=row
   centre.setScalar(0)
   let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
   for(const cell of row.cells){
    const {p,n,t,blend,x,axis,tangent,velocity}=cell
    let X=0,Y=0,Z=0,A=0,B=0,C=0,T=0,U=0,V=0
    for(const {w,m} of blend){
     X+=w*(m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12])
     Y+=w*(m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13])
     Z+=w*(m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14])
     A+=w*(m[0]*n.x+m[4]*n.y+m[8]*n.z)
     B+=w*(m[1]*n.x+m[5]*n.y+m[9]*n.z)
     C+=w*(m[2]*n.x+m[6]*n.y+m[10]*n.z)
     T+=w*(m[0]*t.x+m[4]*t.y+m[8]*t.z)
     U+=w*(m[1]*t.x+m[5]*t.y+m[9]*t.z)
     V+=w*(m[2]*t.x+m[6]*t.y+m[10]*t.z)
    }
    axis.set(A,B,C).normalize()
    tangent.set(T,U,V).normalize()
    if(dt){
     const u=(X-x.x)/dt,v=(Y-x.y)/dt,w=(Z-x.z)/dt
     cell.impulse=(u-velocity.x)*axis.x+(v-velocity.y)*axis.y+(w-velocity.z)*axis.z
     velocity.set(u,v,w)
    }else{
     velocity.setScalar(0)
     cell.impulse=0
    }
    x.set(X,Y,Z)
    centre.add(x)
    x0=Math.min(x0,X);x1=Math.max(x1,X)
    y0=Math.min(y0,Y);y1=Math.max(y1,Y)
    z0=Math.min(z0,Z);z1=Math.max(z1,Z)
   }
   centre.divideScalar(row.cells.length)
   row.x0=x0;row.x1=x1
   row.y0=y0;row.y1=y1
   row.z0=z0;row.z1=z1
  }
  return moved
 }
 return {rings,points,pose}
}

// A pair of opposing patches has a soft outer layer in series with two
// firmer pads. Project separation on their common normal, with a rounded
// footprint to bridge the sample spacing. Equal pressure acts on both
// surfaces. Travel depends on the compliance of each pad.
function contact(a,b,proximity){
 const loft=a.pile+b.pile,stroke=a.travel+b.travel
 const overlap=a.mask*b.mask*proximity
 for(const p of a.cells){
  const {x,axis:n}=p
  if(x.x<b.x0-.12||x.x>b.x1+.12||x.y<b.y0-.12||x.y>b.y1+.12||x.z<b.z0-.12||x.z>b.z1+.12)continue
  for(const q of b.cells){
   const dx=q.x.x-x.x,dy=q.x.y-x.y,dz=q.x.z-x.z
   const d2=dx*dx+dy*dy+dz*dz
   if(d2>=.0144)continue
   const m=q.axis,opposed=-n.dot(m)
   if(opposed<=.12)continue
   const h=(dx*(n.x-m.x)+dy*(n.y-m.y)+dz*(n.z-m.z))/Math.sqrt(2+2*opposed)
   const gap=h+(d2-h*h)/.16
   if(gap>=loft*.5)continue
   const weight=overlap*smooth(opposed,.12,.82)*(1-smooth(d2,.005,.0144))
   // Two sparse brushes can interleave. The mean fibre sits halfway
   // through its pile, so the first crossing tips do not crush both
   // layers. With touching backings half the nap is still interleaved.
   const indent=weight*saturate(-gap/stroke)
   const flatten=Math.max(indent,weight*saturate(.5-gap/loft))
   p.pressure=Math.max(p.pressure,flatten)
   q.pressure=Math.max(q.pressure,flatten)
   p.indent=Math.max(p.indent,indent)
   q.indent=Math.max(q.indent,indent)
  }
 }
}

function compression({points,rings},floor){
 for(const c of points){
  const {centre,pile,travel,mask}=c.row
  // Project the deformed edge onto the transported material tangent.
  // An inverted fold is still compressed even as its ends move apart.
  const {a:{x:u},b:{x:v},tangent:t}=c
  const strain=1-((v.x-u.x)*t.x+(v.y-u.y)*t.y+(v.z-u.z)*t.z)/c.length
  const fold=mask*smooth(strain,.055,.69)
  c.restore=mask*saturate((c.radius-c.x.distanceTo(centre))/travel)
  c.pressure=fold
  c.indent=(.46+.34*smooth(strain,.82,1.6))*fold
  if(floor!==undefined){
   // Free surface before the floor reaction. Its actual contact plane
   // is enforced at full resolution, including between sample rings.
   const gap=c.x.y-floor+c.axis.y*travel*.67*c.restore
   const down=mask*smooth(-c.axis.y,.12,.78)
   c.ground=down*saturate(1-gap/pile)
   // A fast moving spring chain may put the backing itself below the
   // plane. Return this load to the neighbouring filling on release.
   if(c.x.y<floor){
    const hit=down*saturate((floor-c.x.y)/travel)
    c.indent=Math.max(c.indent,hit)
    c.pressure=Math.max(c.pressure,hit)
   }
  }
 }
 for(let i=0;i<rings.length;i++){
  const a=rings[i]
  if(!a.mask)continue
  for(let j=i+1;j<rings.length;j++){
   const b=rings[j]
   if(!b.mask)continue
   if(a.x0>b.x1+.12||b.x0>a.x1+.12||a.y0>b.y1+.12||b.y0>a.y1+.12||
      a.z0>b.z1+.12||b.z0>a.z1+.12)continue
   // Only opposing parts of a real fold can press the same panel.
   // In particular the two sides of a resting padded cuff are not
   // separate objects just because they happen to lie close together.
   let weight=1
   if(a.slot===b.slot){
    if(b.j-a.j<4)continue
    const d=a.rest.distanceToSquared(b.rest)
    if(!d)continue
    weight=1-smooth(a.centre.distanceToSquared(b.centre)/d,.48,.85)
    if(!weight)continue
   }
   contact(a,b,weight)
  }
 }
 // The filling is compressible. Spread part of the displaced volume
 // around its cross section and onto the adjacent sections.
 for(const row of rings){
  let sum=0
  for(const c of row.cells)sum+=Math.max(c.indent,c.ground*c.restore)
  row.load=sum/row.cells.length
 }
}

// Exact damped spring step over the render interval, including a bounded
// impulse from acceleration of the backing. The outer nap yields more
// quickly than the stuffing and stays combed down briefly on release.
function settle(points,dt,prior,omega,recovery){
 const decay=Math.exp(-.8*omega*dt),phase=.6*omega*dt
 const cosine=decay*Math.cos(phase),sine=decay*Math.sin(phase)/(.6*omega)
 const press=Math.exp(-dt/.011),release=Math.exp(-dt/recovery)
 const yieldRate=1-Math.exp(-.4*omega*dt)
 const dd=2/(dt+prior||1)
 let still=true
 for(const c of points){
  const {l,r,a,b,row:{travel,mask,load}}=c
  const adjacent=(l.indent+r.indent+a.indent+b.indent)*.25
  const pile=(l.pressure+r.pressure+a.pressure+b.pressure)*.25
  const pressure=mask*(.66*c.pressure+.34*pile)
  const dent=mask*(.72*c.indent+.28*adjacent)
  const flat=Math.max(pressure,c.ground)
  const rim=.32*Math.max(0,adjacent-c.indent)
  const fill=.11*(2*load+a.row.load+b.row.load)
  const restore=.75*c.restore+.125*mask*(a.restore+b.restore)
  const support=(.67*restore+mask*(fill+rim))*(1-pressure)
  const target=travel*limited(support-dent,1)
  if(!dt){
   c.height=c.target=target
   c.speed=0
   c.flat=c.load=flat
   continue
  }
  // Linear motion of the target over this interval. A held step would
  // start the entire frame at the new load, visibly advancing slow frames.
  const acceleration=limited(c.impulse*dd,56)
  const rate=(target-c.target)/dt
  const bias=(.20*mask*acceleration*(1-flat)/omega+1.6*rate)/omega
  const x=c.height-c.target+bias,v=c.speed-rate
  const y=target-bias+(cosine+.8*omega*sine)*x+sine*v
  c.speed=rate+(cosine-.8*omega*sine)*v-omega*omega*sine*x
  c.target=target
  // A glancing contact can traverse an entire patch within one frame.
  // Relax the compression stop on the filling's time scale instead of
  // projecting the backing straight to the other end of its travel.
  const limit=c.height+(travel*(1-1.9*dent)-c.height)*yieldRate
  c.height=Math.max(-travel,Math.min(limit,y))
  if(c.height!==y)c.speed=0
  const pushing=flat>c.flat,factor=pushing?press:release
  c.flat=flat+(c.flat-c.load)*factor-(flat-c.load)*(1-factor)*(pushing?.011:recovery)/dt
  c.load=flat
  if(Math.abs(c.height-target)>.00002||Math.abs(c.speed)>.0005||Math.abs(c.flat-flat)>.0005)still=false
  else{
   c.height=target
   c.flat=flat
   c.speed=0
  }
 }
 return still
}

// A common material-space direction keeps root and backing together even
// when the two edges of a tuft have different hand-combed normals.
function writeSurface({rings},data){
 const half=data.length/2
 let changed=false
 const slope=new Vector3()
 for(const row of rings){
  const around=row.cells.length
  for(let k=0;k<=around;k++){
   const c=row.cells[k%around],{axis:n,l,r,a,b}=c
   const i=row.cells[0].texel+4*k,j=i+half
   const along=(a.height-b.height)/c.length
   const across=(l.height-r.height)/c.span2
   slope.subVectors(r.x,l.x).multiplyScalar(across).addScaledVector(c.tangent,along)
   slope.addScaledVector(n,-slope.dot(n)).multiplyScalar(.8*row.mask).clampLength(0,.5)
   const height=128+Math.round(c.height*3000),flat=Math.round(c.flat*255)
   const x=128+Math.round(slope.x*250),y=128+Math.round(slope.y*250),z=128+Math.round(slope.z*250)
   const nx=128+Math.round(n.x*127),ny=128+Math.round(n.y*127),nz=128+Math.round(n.z*127)
   changed ||= data[i]!==height||data[i+1]!==flat||data[i+2]!==x||data[i+3]!==y||
    data[j]!==nx||data[j+1]!==ny||data[j+2]!==nz||data[j+3]!==z
   data[i]=height;data[i+1]=flat;data[i+2]=x;data[i+3]=y
   data[j]=nx;data[j+1]=ny;data[j+2]=nz;data[j+3]=z
  }
 }
 return changed
}

// The comb direction belongs to the rest pose. In r180 positionNode
// runs before the assignments emitted by SkinningNode.setup(). Enqueue
// the shared world-space correction after those assignments.
class PaddedPosition extends Node {
 constructor(deform,rest=positionLocal){
  super('vec3')
  this.deform=deform
  this.rest=rest
 }
 setup(){
  positionLocal.assign(this.deform)
  return this.rest
 }
}

export function createPadding({base,panels,slide,floor,frequency,recovery}){
 const width=1+Math.max(...panels.map(p=>p.samples[0]))
 const rows=1+Math.max(...panels.map(p=>p.samples[1]))
 const shell=lattice(base,panels,width,rows)
 const scales=uniformArray([new Vector3(),...panels.map(p=>new Vector3(...p.samples,p.pile))],'vec3')
 const h=1+rows*panels.length
 const data=new Uint8Array(width*h*8).fill(128)
 for(let i=1;i<data.length/2;i+=4)data[i]=0
 const field=new DataTexture(data,width,h*2)
 field.minFilter=field.magFilter=LinearFilter
 let ready=false,resting=false,prior=0
 function update(interval){
  const dt=ready&&interval>=1e-4&&interval<=.12?interval:0
  const moved=shell.pose(dt,resting)
  if(resting&&!moved){prior=dt;return false}
  compression(shell,floor)
  const still=settle(shell.points,dt,prior||dt,frequency*2*Math.PI,recovery)
  resting=still&&(!dt||!moved)
  prior=dt
  const changed=writeSurface(shell,data)||!ready
  if(changed)field.needsUpdate=true
  ready=true
  return changed
 }
 const binding=attribute('_pile','vec4')
 const code=binding.z.mul(255).round().toVar()
 const slot=code.mod(16).min(panels.length).toVar()
 const start=slot.sub(1).mul(rows).add(1).max(0)
 const panel=scales.element(slot.toUint()).toVar()
 const st=binding.xy.mul(panel.xy).add(vec2(0,start)).add(.5).div(vec2(width,h*2)).toVar()
 const state=texture(field,st).level(0).toVar()
 // Short nap stays upright in the gap left by longer guards. A tall
 // guard bends at most in proportion to the compression of the coat.
 const loft=binding.w.mul(maxLoft).toVar()
 const space=state.y.oneMinus().mul(panel.z)
 const flat=loft.sub(space).max(0).min(loft.mul(state.y)).mul(yieldFraction).toVar()
 const fraction=flat.div(loft.max(.0003))
 const comb=uniformArray(slide.map(p=>new Vector3(...p)),'vec3')
 const rest=Fn(()=>{
  const v=comb.element(code.div(16).min(slide.length-1).toUint()).toVar()
  const t=v.sub(normalGeometry.mul(v.dot(normalGeometry)))
  // The change of squared height at compression f is h² f (2-f).
  return positionLocal.add(t.mul(flat.mul(fraction.negate().add(2))))
 })()
 const deform=Fn(()=>{
  const direction=texture(field,st.add(vec2(0,.5))).level(0).mul(255).sub(128).toVar()
  const shift=state.x.mul(255).sub(128).div(3000)
  const axis=modelWorldMatrixInverse.mul(vec4(direction.xyz.div(127),0)).xyz
  const p=positionLocal.add(axis.mul(shift.sub(flat))).toVar()
  const tilt=vec4(state.zw.mul(255).sub(128),direction.w,0).div(250)
  normalLocal.assign(normalLocal.add(modelWorldMatrixInverse.mul(tilt).xyz).normalize())
  if(floor===undefined)return p
  // Soft unilateral support. Only clip the normal component at the
  // ground so a rolling boot can still slide along its comb direction.
  const gap=modelWorldMatrix.mul(vec4(p,1)).y.sub(floor).toVar()
  const lift=gap.negate().max(0).add(gap.abs().sub(.004).min(0).pow2().div(.016))
  return p.add(modelWorldMatrixInverse.element(1).xyz.mul(lift))
 })()
 return {position:new PaddedPosition(deform),fringe:new PaddedPosition(deform,rest),update,field,dispose:()=>field.dispose()}
}
