// Reduced Google GNM v4 fit. GLR supplies 2D measurements and pixel
// variances. Model space is in mm, +Y up and +Z out of the face.
import {mean,skin,oral,triangles,basis,articulation} from './gnm-data.mjs'
import {tonguePrior,upperContact} from './glr-tongue.mjs'
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
const indices=s=>new Uint16Array(bytes(s))
export const neutralShape=Float32Array.from(new Int16Array(bytes(mean)),v=>v*.01)
const face=indices(skin),tongue=indices(oral)
export const surface=indices(triangles)
function unpack([s,d],count){
 const scales=new Float32Array(bytes(s)),deltas=new Int8Array(bytes(d))
 return Array.from({length:count},(_,i)=>{
  const row=[]
  for(let k=0;k<scales.length;k++){
   const j=3*(k*count+i),x=deltas[j],y=deltas[j+1],z=deltas[j+2]
   if(x||y||z)row.push(k,x*scales[k],y*scales[k],z*scales[k])
  }
  return new Float32Array(row)
 })
}
const shape=unpack(basis,729),local=unpack(articulation,66)
const tipIds=[391,393,394,381,721,384,724]
const tipRows=new Map(tipIds.map(id=>[id,local[tongue.indexOf(id)]]))

// Once calibrated, bake identity into the rest head and remove those
// columns from every per-frame normal equation. Keep the complete basis
// for the next session. No face data is persisted.
const identityModes=20
const expression=shape.map(row=>{
 let start=0
 while(start<row.length&&row[start]<identityModes)start+=4
 const part=row.slice(start)
 for(let i=0;i<part.length;i+=4)part[i]-=identityModes
 return part
})
export function lockIdentity(identity){
 if(identity?.length!==identityModes||!identity.every(Number.isFinite))return
 const rest=neutralShape.slice()
 for(let i=0;i<shape.length;i++){
  const row=shape[i]
  for(let j=0;j<row.length&&row[j]<identityModes;j+=4){
   const k=3*i,w=identity[row[j]]
   rest[k]+=w*row[j+1];rest[k+1]+=w*row[j+2];rest[k+2]+=w*row[j+3]
  }
 }
 return {identity,rest}
}

// Accumulate both rows of a weighted projection Jacobian together, then
// solve the regularized normal equations in the worker. Only the nonzero
// modes for each vertex participate in its outer product.
function leastSquares(size){
 const a=new Float64Array(size*size),b=new Float64Array(size)
 const u=new Float64Array(size),v=new Float64Array(size),ids=new Int32Array(size)
 for(let i=0;i<size;i++)ids[i]=i
 return {
  u,v,
  add(row,offset,R,x,y,w){
   let n=offset
   for(let j=0;j<row.length;j+=4){
    const k=row[j]+offset,dx=row[j+1],dy=row[j+2],dz=row[j+3]
    ids[n]=k
    u[n]=R[0]*dx+R[1]*dy+R[2]*dz
    v[n]=R[3]*dx+R[4]*dy+R[5]*dz
    n++
   }
   for(let j=0;j<n;j++){
    const ix=ids[j],start=ix*size,r=w*u[j],s=w*v[j]
    b[ix]+=r*x+s*y
    for(let k=0;k<=j;k++)a[start+ids[k]]+=r*u[k]+s*v[k]
   }
  },
  // Sensitivity to image noise under the prior, not a measured error.
  depthResponse(row,normal){
   const z=new Float64Array(size)
   for(let j=0;j<row.length;j+=4)
    z[row[j]]=normal[0]*row[j+1]+normal[1]*row[j+2]+normal[2]*row[j+3]
   for(let i=0;i<size;i++){
    for(let j=0;j<i;j++)z[i]-=a[i*size+j]*z[j]
    z[i]/=a[i*size+i]
   }
   const sensitivity=Math.hypot(...z)
   // Reuse the Cholesky factor to find the minimum-cost oral mode
   // direction for a change in tip depth, proportional to H^-1 n.
   for(let i=size-1;i>=0;i--){
    for(let j=i+1;j<size;j++)z[i]-=a[j*size+i]*z[j]
    z[i]/=a[i*size+i]
   }
   return {sensitivity,direction:z}
  },
  // A temporal prior in coefficient space. The previous pose has
  // already been compensated for crop motion, so rotation remains free.
  constrain(index,value,weight){
   a[index*(size+1)]+=weight
   b[index]+=value*weight
  },
  solve(prior){
   for(let i=0;i<size;i++){
    const start=i*size
    let diag=prior(i)+a[start+i]
    for(let j=0;j<i;j++){
     let t=a[start+j]
     for(let k=0;k<j;k++)t-=a[start+k]*a[j*size+k]
     t/=a[j*size+j];a[start+j]=t
     diag-=t*t;b[i]-=b[j]*t
    }
    if(!(diag>1e-9))return null
    a[start+i]=Math.sqrt(diag)
    b[i]/=a[start+i]
   }
   for(let i=size-1;i>=0;i--){
    for(let j=i+1;j<size;j++)b[i]-=a[j*size+i]*b[j]
    b[i]/=a[i*size+i]
   }
   return b
  }
 }
}
function deform(out,i,rest,row,c,offset){
 let x=rest[i],y=rest[i+1],z=rest[i+2]
 for(let j=0;j<row.length;j+=4){
  const w=c[row[j]+offset]
  x+=w*row[j+1];y+=w*row[j+2];z+=w*row[j+3]
 }
 out[i]=x;out[i+1]=y;out[i+2]=z
}
function rotate(R,x,y,z){
 const angle=Math.hypot(x,y,z)
 if(angle<1e-9)return
 x/=angle;y/=angle;z/=angle
 const s=Math.sin(angle),c=Math.cos(angle)
 for(let j=0;j<3;j++){
  const a=R[j],b=R[j+3],d=R[j+6],h=(1-c)*(a*x+b*y+d*z)
  R[j]=a*c+x*h+s*(y*d-z*b)
  R[j+3]=b*c+y*h+s*(z*a-x*d)
  R[j+6]=d*c+z*h+s*(x*b-y*a)
 }
}
const axial=(R,k,p,i)=>R[k]*p[i]+R[k+1]*p[i+1]+R[k+2]*p[i+2]
const prior=i=>i<6?0:i<26?12:4
// Plane through the inner lip centres, with the commissure line as
// tangent. A negative value places the front of the tongue inside.
export function lipPlane(p){
 const top=226*3,bottom=233*3
 const dx=p[232*3]-p[602*3],dy=p[232*3+1]-p[602*3+1],dz=p[232*3+2]-p[602*3+2]
 const x=p[top]-p[bottom],y=p[top+1]-p[bottom+1],z=p[top+2]-p[bottom+2]
 const nx=dy*z-dz*y,ny=dz*x-dx*z,nz=dx*y-dy*x
 const length=Math.hypot(nx,ny,nz),gap=Math.hypot(x,y,z)
 let distance=-Infinity,tip=393
 for(const i of tipIds){
  const d=((p[3*i]-p[top])*nx+(p[3*i+1]-p[top+1])*ny+(p[3*i+2]-p[top+2])*nz)/length
  if(d>distance){distance=d;tip=i}
 }
 return {normal:[nx/length,ny/length,nz/length],gap,tip,distance,valid:y>2&&nz>.6*length&&Number.isFinite(distance)}
}
function moveTip(p,plane,step,target,lift){
 // Use the native OpenXR tongue_up mode. Keep this update local to
 // the current observation so a lost cue cannot pull the next fit.
 if(lift>0){
  const up=new Float64Array(step.length)
  const rise=p[3*233+1]+.69*(p[3*226+1]-p[3*233+1])-p[3*393+1]
  const row=tipRows.get(393)
  for(let j=0;j<row.length;j+=4)if(row[j]===16)
   up[16]=lift*Math.max(0,Math.min(10,rise/row[j+2]))
  for(let k=0;k<tongue.length;k++)deform(p,3*tongue[k],p,local[k],up,0)
 }
 // The leading vertex may change over the correction. Stop at the
 // first intersection with the target plane, not the old leading tip.
 const n=plane.normal
 let amount=Infinity
 for(const [id,row] of tipRows){
  const d=axial(n,0,p,3*id)-axial(n,0,p,3*226)
  let rate=0
  for(let j=0;j<row.length;j+=4)rate+=step[row[j]]*axial(n,0,row,j+1)
  if(rate>1e-6)amount=Math.min(amount,(target-d)/rate)
 }
 if(!Number.isFinite(amount))return
 for(let j=0;j<step.length;j++)step[j]*=amount
 for(let k=0;k<tongue.length;k++)deform(p,3*tongue[k],p,local[k],step,0)
}
export function fitHead(xy,variance,span,track,rgb){
 let scale=span/90.2,tx=(xy[350]+xy[1092])/2,ty=-(xy[351]+xy[1093])/2
 const prev=track?.last,fixed=track?.fixed
 const rest=fixed?.rest??neutralShape,rows=fixed?expression:shape
 const offset=fixed?6:26,size=offset+44
 const R=prev?prev.camera.R.slice():[1,0,0,0,1,0,0,0,1],p=rest.slice()
 if(prev){
  const {a,b,x,y}=track.align
  const cam=prev.camera
  tx=x+a*cam.tx+b*cam.ty
  ty=-y-b*cam.tx+a*cam.ty
  scale=cam.scale*Math.hypot(a,b)
  rotate(R,0,0,-Math.atan2(b,a))
  p.set(prev.points)
 }else rotate(R,0,0,Math.atan2(xy[1093]-xy[351],xy[350]-xy[1092]))
 let error=0,coefficients
 const retain=prev?Math.exp(-track.dt/90):0
 // Six weak-perspective camera increments and absolute PCA coefficients.
 // Never let hidden tongue predictions pull the camera or the lips.
 const steps=prev?2:4
 for(let step=0;step<steps;step++){
  const sys=leastSquares(size),{u,v}=sys
  if(prev){
   if(!fixed)for(let i=0;i<identityModes;i++)
    sys.constrain(6+i,prev.identity[i],90*retain)
   // Last sixteen modes are the two eyelids. Preserve fast blinks.
   for(let i=0;i<44;i++)sys.constrain(offset+i,prev.expression[i],(i<28?3:.65)*retain)
  }
  let weight=0,res=0
  for(const id of face){
   const i=3*id,X=axial(R,0,p,i),Y=axial(R,3,p,i),Z=axial(R,6,p,i)
   const x=(xy[2*id]-tx)/scale,y=(-xy[2*id+1]-ty)/scale
   const d=Math.hypot(x-X,y-Y)
   const w=1/((1+variance[id]/(4*scale*scale))*Math.max(1,d/6))
   if(w<.01)continue
   weight+=w;res+=w*d*d
   u[0]=X;u[1]=0;u[2]=Z;u[3]=-Y;u[4]=1;u[5]=0
   v[0]=Y;v[1]=-Z;v[2]=0;v[3]=X;v[4]=0;v[5]=1
   sys.add(rows[id],6,R,x-axial(R,0,rest,i),y-axial(R,3,rest,i),w)
  }
  if(weight<35)return null
  error=Math.sqrt(res/weight)
  // Cold-start on a large out-of-plane turn or a new detection.
  if(prev&&!step&&error>4)return fitHead(xy,variance,span,{fixed},rgb)
  const c=sys.solve(fixed?i=>i<6?0:4:prior)
  coefficients=c
  if(!c||Math.abs(c[0])>.6)return null
  tx+=c[4]*scale;ty+=c[5]*scale;scale*=1+c[0]
  rotate(R,c[1],c[2],c[3])
  for(let i=0;i<729;i++)deform(p,i*3,rest,rows[i],c,6)
 }
 const yaw=Math.atan2(R[2],R[8]),pitch=Math.asin(-R[5]),roll=Math.atan2(R[3],R[4])
 if(!(error<7&&Math.abs(yaw)<1.35&&Math.abs(pitch)<1.1))return null
 const sys=leastSquares(18)
 let confidence=0
 for(let k=0;k<tongue.length;k++){
  const id=tongue[k],i=id*3
  const x=(xy[2*id]-tx)/scale-axial(R,0,p,i)
  const y=(-xy[2*id+1]-ty)/scale-axial(R,3,p,i)
  const w=1/(1+variance[id]/(4*scale*scale))
  confidence+=w
  sys.add(local[k],0,R,x,y,w)
 }
 if(prev)for(let k=0;k<18;k++)sys.constrain(k,prev.oral[k],1.2*retain)
 const c=sys.solve(()=>2)
 if(!c)return null
 for(let k=0;k<tongue.length;k++)deform(p,3*tongue[k],p,local[k],c,0)
 let plane=lipPlane(p),sensitivity=Infinity,assisted=false,retracted=false
 if(plane.valid&&plane.gap>=4){
  const response=sys.depthResponse(tipRows.get(plane.tip),plane.normal)
  sensitivity=response.sensitivity
  // Only resolve ambiguity along the lip normal. In profile the ray
  // geometry already supplies depth. Keep the face and lip fit fixed.
  if(sensitivity>3.5){
   const score=tonguePrior(xy,variance)
   // A narrow, recessed blade during a smile can project at the lips.
   // Never use that cue to veto a well-resolved protrusion in profile.
   retracted=score<.05&&sensitivity>5&&plane.distance<sensitivity
   if(score>1/3){
    // Invert the protruding part of tongueTravel. Blend continuously
    // as the measured depth becomes less reliable near frontal views.
    const mix=Math.min(1,(sensitivity-3.5)/5.5)
    const target=Math.min(20,plane.distance)*(1-mix)+(27*score-7)*mix
    moveTip(p,plane,response.direction,target,mix*upperContact(xy,rgb))
    plane=lipPlane(p)
    assisted=true
   }
  }
 }
 return {yaw,pitch,roll,points:p,camera:{R,scale,tx,ty},error,plane,sensitivity,assisted,retracted,confidence:confidence/tongue.length,
  identity:fixed?.identity??coefficients.slice(6,26),expression:coefficients.slice(offset),oral:c}
}
