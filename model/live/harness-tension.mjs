import {MathUtils,Vector3} from 'three'

// Taut string with pinned ends and frictionless, one-sided supports.
// The inverse of the 1D discrete Laplacian is a tent. A correction at
// row i moves the whole span linearly on both sides and leaves both
// pins fixed. Projected Gauss-Seidel releases a support when another
// contact lifts the strip clear. All distances are in mm.
export function stretchLink(rows,point='guide'){
 const end=rows.length-1
 for(let i=1;i<end;i++){
  const r=rows[i]
  r[point].lerpVectors(rows[0][point],rows[end][point],i/end)
  r.push=0
 }
 for(let k=0;k<10;k++){
  let max=0
  for(let j=1;j<end;j++){
   const i=k%2?end-j:j
   const r=rows[i]
   const d=Math.max(-r.push,r.floor-r[point].dot(r.dir))
   if(Math.abs(d)<.001)continue
   max=Math.max(max,Math.abs(d))
   r.push+=d
   for(let a=1;a<=i;a++)rows[a][point].addScaledVector(r.dir,d*a/i)
   for(let a=i+1;a<end;a++)rows[a][point].addScaledVector(r.dir,d*(end-a)/(end-i))
  }
  if(max<.005)break
 }
}

// Use the ring planes to set twist in free air. A ribbon that crosses
// a hollow should not inherit the tilt or the width of its floor.
export function spanSolver(rows,start,end,width){
 const last=rows.length-1
 const tangent=new Vector3(),across=new Vector3(),normal=new Vector3(),delta=new Vector3()
 const supports=[]
 for(const r of rows){
  if(r.wings){
   supports.push(r.a,r.b,r.c,...r.wings)
   r.left=new Vector3()
   r.right=new Vector3()
  }
 }
 function edge(key,base,half){
  const first=rows[0],final=rows[last]
  first[key].copy(first.guide).addScaledVector(across.crossVectors(start.normal,tangent).normalize(),half)
  final[key].copy(final.guide).addScaledVector(across.crossVectors(end.normal,tangent).normalize(),half)
  for(const r of rows)r.floor=r.dir.dot(r[base])+r.pad+1
  stretchLink(rows,key)
 }
 function drape(half){
  // Let the two edges find independent points of support over the
  // pectorals, then reconstruct a single ribbon with a fixed section.
  edge('left','a',-half)
  edge('right','c',half)
  for(const r of rows){
   const gap=Math.min(r.dir.dot(delta.subVectors(r.left,r.a)),r.dir.dot(delta.subVectors(r.right,r.c)))
   r.cross.lerp(delta.subVectors(r.right,r.left).normalize(),MathUtils.smoothstep(gap,1,10)).normalize()
   r.guide.lerpVectors(r.left,r.right,.5)
  }
  for(let i=1;i<last;i++){
   const r=rows[i]
   tangent.subVectors(rows[i+1].guide,rows[i-1].guide).normalize()
   across.copy(r.cross).projectOnPlane(tangent).normalize()
   normal.crossVectors(tangent,across)
   // Rotation moves the chest laterally under the strip. Include
   // nearby skin on both sides and fade out the boundary of the test
   // area so contact doesn't jump between samples during a twist.
   let lift=0
   for(const p of supports){
    delta.subVectors(p,r.guide)
    const x=Math.abs(delta.dot(tangent)),y=Math.abs(delta.dot(across))
    if(x>=19||y>=half+12)continue
    const weight=(1-MathUtils.smoothstep(x,11,19))*(1-MathUtils.smoothstep(y,half+4,half+12))
    lift=Math.max(lift,weight*(delta.dot(normal)+r.pad+1))
   }
   r.floor=Math.max(r.dir.dot(r.b)+r.pad,r.guide.dot(r.dir)+lift)
  }
 }
 return ()=>{
  tangent.subVectors(rows[last].guide,rows[0].guide).normalize()
  if(supports.length)drape(width/2)
  else for(let i=0;i<=last;i++){
   const r=rows[i]
   r.cross.lerpVectors(start.normal,end.normal,i/last).cross(tangent).normalize()
   // A deep hip fold can move the original skin patch well beyond
   // the width of the bridge. Only nearby patches still support it.
   delta.lerpVectors(rows[0].guide,rows[last].guide,i/last).sub(r.b)
   const lateral=Math.max(0,Math.abs(delta.dot(r.cross))-width/2)
   r.floor=r.dir.dot(r.b)+r.pad-lateral*lateral/width
  }
  stretchLink(rows)
 }
}

// Approximate near-incompressible silicone. Width and thickness scale
// together to conserve volume over the *whole* working length, within
// the fitted stretch range. The folded tabs stay fixed on their rings.
export function sectionScale(rows,reference,loop){
 let length=loop?rows[0].guide.distanceTo(rows.at(-1).guide):0
 for(let i=1;i<rows.length;i++)length+=rows[i-1].guide.distanceTo(rows[i].guide)
 return MathUtils.clamp(Math.sqrt(reference/length),.88,1.18)
}

// For a wrap there is no unobstructed chord (closed cuffs have no
// pins at all). Minimize stretch around the original winding instead.
// Friction resists sliding sideways on the suit but never pulls a
// strip back into a depression. Alternating sweeps avoid side bias.
export function stretchWrap(rows,loop){
 const n=rows.length,first=loop?0:1,last=loop?n-1:n-2
 for(let pass=0;pass<22;pass++){
  let max=0
  for(let j=first;j<=last;j++){
   const i=pass%2?last+first-j:j
   const {guide:p,b,dir,pad}=rows[i]
   const l=rows[i?i-1:n-1].guide,r=rows[i+1===n?0:i+1].guide
   const x=(l.x+r.x)*.5-p.x,y=(l.y+r.y)*.5-p.y,z=(l.z+r.z)*.5-p.z
   const normal=x*dir.x+y*dir.y+z*dir.z
   const gap=p.dot(dir)-b.dot(dir)
   const hold=.04
   const slip=loop?0:1.48/(1+hold)
   const lift=Math.max(pad-gap,1.48*normal)-slip*(normal-hold*gap)
   const dx=slip*(x+hold*(b.x-p.x))+lift*dir.x
   const dy=slip*(y+hold*(b.y-p.y))+lift*dir.y
   const dz=slip*(z+hold*(b.z-p.z))+lift*dir.z
   p.x+=dx;p.y+=dy;p.z+=dz
   max=Math.max(max,dx*dx+dy*dy+dz*dz)
  }
  if(max<.0001)break
 }
}
