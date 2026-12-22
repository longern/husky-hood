// Reduced GNM OpenXR expression fit. The pose and uncertainty come from
// the same GLR frame as the inspector. No dense mesh, second detector or
// additional GPU round trip. All lengths in head coordinates are in mm.
import {left,right,mouth,blade} from './gnm-xr-data.mjs'
import {lockIdentity} from './glr-pose.mjs'

const unit=x=>Math.min(1,Math.max(0,x))
const landmarks=[...new Set([left,right,mouth,blade].flatMap(([ids,anchors])=>ids.concat(anchors)))]
const oralIds=new Set(blade[0])
const index=id=>landmarks.indexOf(id)*3
function unpack([ids,anchors,scale,data]){
 const quant=new Int8Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
 const stride=ids.length*3
 const basis=Float32Array.from(quant,(n,i)=>n*scale[Math.floor(i/stride)])
 return {ids,offsets:ids.map(index),anchors:anchors.map(index),basis,stride,count:scale.length}
}
const eyes=[unpack(left),unpack(right)],lips=unpack(mouth),tongue=unpack(blade)

// Lift the GLR residual along the two observed camera axes, retaining
// the PCA fit along the viewing ray. Clamp outliers using GLR variance.
// The semantic fit uses these local coordinates also for its neutral.
function observe({points,camera:{R,scale,tx,ty}},xy,variance){
 const result=new Float32Array(landmarks.length*3)
 for(let i=0;i<landmarks.length;i++){
  const id=landmarks[i],j=3*id
  const x=points[j],y=points[j+1],z=points[j+2]
  const u=(xy[2*id]-tx)/scale-(R[0]*x+R[1]*y+R[2]*z)
  const v=(-xy[2*id+1]-ty)/scale-(R[3]*x+R[4]*y+R[5]*z)
  const w=1/(1+variance[id]/(4*scale*scale)+.012*(u*u+v*v))
  result[3*i]=x+w*(R[0]*u+R[3]*v)
  result[3*i+1]=y+w*(R[1]*u+R[4]*v)
  result[3*i+2]=z+w*(R[2]*u+R[5]*v)
 }
 return result
}

// Bounded, regularized least squares. In each local system accumulate
// two projected axes plus a weaker constraint along the camera ray.
// Non-negative weights prevent, e.g., a negative smile opening the jaw.
function fitRegion(region,delta,variance,{R,scale},previous,memory,jaw){
 const {ids,offsets,anchors,basis,stride,count:n}=region
 const A=new Float64Array(n*n),b=new Float64Array(n),c=new Float64Array(n)
 const origin=[0,0,0]
 for(const a of anchors)for(let j=0;j<3;j++)origin[j]+=delta[a+j]/anchors.length
 const projected=new Float64Array(n)
 for(let i=0;i<ids.length;i++){
  const o=offsets[i],x=delta[o]-origin[0],y=delta[o+1]-origin[1],z=delta[o+2]-origin[2]
  const w=1/(1+variance[ids[i]]/((region===tongue?36:4)*scale*scale))
  for(let axis=0;axis<9;axis+=3){
   const weight=w*(axis===6?(region===tongue ? .5 : .08):1)
   const u=R[axis],v=R[axis+1],s=R[axis+2],target=x*u+y*v+z*s
   for(let j=0,k=3*i;j<n;j++,k+=stride){
    const q=projected[j]=basis[k]*u+basis[k+1]*v+basis[k+2]*s
    b[j]+=weight*q*target
    for(let l=0;l<=j;l++)A[j*n+l]+=weight*q*projected[l]
   }
  }
 }
 for(let j=0;j<n;j++){
  const diag=j*(n+1)
  const keep=previous?memory*A[diag]:0
  if(previous){c[j]=previous[j];b[j]+=keep*c[j]}
  A[diag]+=keep+4+.012*A[diag]
  for(let k=0;k<j;k++)A[k*n+j]=A[j*n+k]
 }
 // The tongue follows the jaw. Hold that component at the independently
 // measured mouth value so protrusion cannot change the jaw solve.
 const end=jaw===undefined?n:n-1
 if(end<n)c[end]=jaw
 for(let step=0;step<12;step++){
  let change=0
  for(let j=0;j<end;j++){
   let t=b[j]
   for(let k=0;k<n;k++)t-=A[j*n+k]*c[k]
   const value=unit(c[j]+t/A[j*(n+1)])
   change=Math.max(change,Math.abs(value-c[j]))
   c[j]=value
  }
  if(change<.0002)break
 }
 return c
}

export function fitExpressions(fit,xy,variance,history,visible){
 const rest=observe(fit,xy,variance)
 const fixed=history.fixed
 const base=fixed?.rest??lockIdentity(fit.identity).rest
 const ref=fixed?.reference
 const delta=new Float32Array(rest.length)
 for(let i=0;i<landmarks.length;i++)for(let j=0;j<3;j++){
  const k=3*i+j
  // Hidden tongue predictions at calibration are not a valid neutral.
  delta[k]=rest[k]-(ref&&!oralIds.has(landmarks[i])?ref[k]:base[3*landmarks[i]+j])
 }
 const previous=history.last?.weights
 const memory=previous?Math.exp(-history.dt/65)*.12:0
 const solve=(region,i,jaw)=>fitRegion(region,delta,variance,fit.camera,previous?.[i],memory,jaw)
 const a=solve(eyes[0],0),b=solve(eyes[1],1),m=solve(lips,2)
 const t=visible?solve(tongue,3,m[0]):null
 fit.weights=[a,b,m,t]
 return {rest,l:a[0],r:b[0],squintL:a[1],squintR:b[1],
  brow:(a[3]+a[4]+b[3]+b[4])/4,angry:(a[5]+b[5])/2,
  jaw:m[0],smile:m[1],pucker:m[2],stretch:m[3],funnel:m[4],close:m[5],
  upperLip:m[7], // OpenXR 61 + 62, already solved by the bilateral lip fit.
  tongue:t?.[0]??0,side:t?t[1]-t[2]:0,height:t?t[3]-t[4]:0}
}
