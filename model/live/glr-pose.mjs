// Sparse, approximately rigid head template in mm, Y up, nose towards +Z.
// Indices refer to GLR v4 output order. Exclude lids, jaw and lips so
// speech and tongue motion cannot rotate the head. Fit a scaled orthographic
// camera, with a robust loss for foreshortened/occluded landmarks.
const anchors=[
 [3,0,-17,19],[0,0,-26,25],[1,0,-36,31],[8,0,-43,25],
 [5,0,4,11],[6,0,13,10],[67,0,50,1],
 [175,44,0,0],[546,-44,0,0],[186,18,0,7],[557,-18,0,7],
 [71,23,-37,11],[455,-23,-37,11],[72,18,-43,13],[456,-18,-43,13],
 [53,24,-24,5],[438,-24,-24,5],[54,37,-30,1],[439,-37,-30,1],
 [16,61,-16,-19],[402,-61,-16,-19],
 [60,69,0,-32],[445,-69,0,-32],[64,40,41,-7],[449,-40,41,-7]
]

// Rotation order YXZ as in poseHead(). Eliminate screen translation and
// scale at each iteration, then solve a small damped normal equation.
function project([yaw,pitch,roll],points){
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
 const u=Math.cos(roll),v=Math.sin(roll)
 let X=0,Y=0,I=0,J=0,W=0
 const pairs=points.map(([x,y,z,i,j,w])=>{
  const r=u*x-v*y,t=v*x+u*y
  const h=c*r+s*(b*t+a*z),k=a*t-b*z
  X+=w*h;Y+=w*k;I+=w*i;J+=w*j;W+=w
  return [h,k,i,j,w]
 })
 let num=0,den=0
 for(const [x,y,i,j,w] of pairs){
  num+=w*((x-X/W)*(i-I/W)+(y-Y/W)*(j-J/W))
  den+=w*((x-X/W)**2+(y-Y/W)**2)
 }
 const scale=num/den
 return pairs.flatMap(([x,y,i,j])=>[scale*(x-X/W)-i+I/W,scale*(y-Y/W)-j+J/W])
}

export function headPose(x,y,variance,span){
 const points=[]
 for(const [i,a,b,c] of anchors){
  const w=1/(1+variance[i]/(.022*span)**2)
  if(w>.08)points.push([a,b,c,x(i),-y(i),w])
 }
 if(points.length<10)return null
 const q=[0,0,Math.atan2(y(546)-y(175),x(175)-x(546))]
 for(let iter=0;iter<6;iter++){
  const residual=project(q,points)
  const jac=q.map((_,k)=>{
   const step=q.slice()
   step[k]+=.001
   return project(step,points).map((v,i)=>(v-residual[i])*1000)
  })
  const mat=q.map(()=>[0,0,0,0])
  for(let i=0;i<residual.length;i++){
   const w=points[i>>1][5]/Math.max(1,Math.abs(residual[i])/(.05*span))
   for(let j=0;j<3;j++){
    for(let k=0;k<3;k++)mat[j][k]+=w*jac[j][i]*jac[k][i]
    mat[j][3]-=w*jac[j][i]*residual[i]
   }
  }
  for(let i=0;i<3;i++)mat[i][i]+=.002*span*span
  for(let k=0;k<3;k++){
   const d=mat[k][k]
   for(let j=k;j<4;j++)mat[k][j]/=d
   for(let i=0;i<3;i++)if(i!==k){
    const factor=mat[i][k]
    for(let j=k;j<4;j++)mat[i][j]-=factor*mat[k][j]
   }
  }
  for(let i=0;i<3;i++)q[i]+=Math.max(-.4,Math.min(.4,mat[i][3]))
  if(Math.max(...mat.map(row=>Math.abs(row[3])))<.0001)break
 }
 const [yaw,pitch,roll]=q
 if(!q.every(Number.isFinite)||Math.abs(yaw)>1.4||Math.abs(pitch)>1.2)return null
 const errors=project(q,points).map(Math.abs).sort((a,b)=>a-b)
 if(errors[points.length]>.075*span)return null
 return {yaw,pitch,roll}
}
