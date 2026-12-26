// Bind small surface samples on the S18 suit, in millimetres. Only the
// requested triangles need to be evaluated on the CPU after each pose.
// The storage-buffer renderer and the regular glTF path share the same
// interpolation, including the corrective shapes between bone influences.
import {Triangle,Vector3} from 'three'

const vec=()=>new Vector3()
const key=(x,y,z)=>x+128*(y+128*z)
const cell=x=>Math.floor(x/32)
export function suitSurface(mesh,packed){
 const {attributes,index,morphAttributes}=mesh.geometry
 const {skinIndex,skinWeight,position}=attributes
 const influence=mesh.morphTargetInfluences
 const joints=mesh.skeleton
 const vertices=new Map(),samples=[]
 const grid=new Map()
 const a=vec(),b=vec(),c=vec(),closest=vec(),delta=vec()
 function rest(i,v){
  if(packed)v.fromArray(packed,i*8)
  else v.fromBufferAttribute(position,i)
  return v.multiplyScalar(1000)
 }
 // The S18 triangles are much smaller than a cell. Only index the body
 // ranges used for the pattern, and discard the search table after fitting.
 for(let i=0;i<index.count;i+=3){
  rest(index.array[i],a)
  if(a.y<300||a.y>1560||Math.abs(a.x)>390)continue
  rest(index.array[i+1],b)
  rest(index.array[i+2],c)
  a.add(b).add(c).multiplyScalar(1/3)
  const id=key(cell(a.x),cell(a.y),cell(a.z))
  if(!grid.has(id))grid.set(id,[])
  grid.get(id).push(i)
 }
 function vertex(i){
  if(!vertices.has(i)){
   const shapes=[]
   if(packed){
    for(let k=packed[8*i+3];k<packed[8*i+7];k++)shapes.push(packed[8*k+3],packed[8*k],packed[8*k+1],packed[8*k+2])
   }else for(const [k,attr] of morphAttributes.position.entries()){
    delta.fromBufferAttribute(attr,i)
    if(delta.lengthSq())shapes.push(k,delta.x,delta.y,delta.z)
   }
   vertices.set(i,{i,pos:vec(),base:rest(i,vec()).multiplyScalar(.001),shapes})
  }
  return vertices.get(i).pos
 }
 const tri=new Triangle(a,b,c),uvw=vec()
 function sample(point){
  const x=cell(point.x),y=cell(point.y),z=cell(point.z)
  let best=Infinity,hit
  const base=vec(),normal=vec(),weights=vec()
  for(let u=x-1;u<=x+1;u++)for(let v=y-1;v<=y+1;v++)for(let w=z-1;w<=z+1;w++){
   const ids=grid.get(key(u,v,w))
   if(!ids)continue
   for(const j of ids){
    rest(index.array[j],a)
    rest(index.array[j+1],b)
    rest(index.array[j+2],c)
    tri.closestPointToPoint(point,closest)
    const d=point.distanceToSquared(closest)
    if(d>=best||!tri.getBarycoord(closest,uvw))continue
    weights.copy(uvw)
    best=d
    hit=j
    base.copy(closest)
    tri.getNormal(normal)
   }
  }
  if(hit===undefined)throw Error('Cannot fit harness to this suit')
  const pos=vec()
  samples.push({pos,weights,a:vertex(index.array[hit]),b:vertex(index.array[hit+1]),c:vertex(index.array[hit+2])})
  return {base,normal,pos}
 }
 const p=vec(),q=vec()
 function update(){
  mesh.updateWorldMatrix(true,false)
  for(const joint of joints.bones)if(!joint.parent?.isBone)joint.updateWorldMatrix(true,true)
  joints.update()
  const m=joints.boneMatrices
  for(const {i,base,pos,shapes} of vertices.values()){
   p.copy(base)
   for(let j=0;j<shapes.length;j+=4){
    const t=influence[shapes[j]]
    if(t)p.addScaledVector(delta.fromArray(shapes,j+1),t)
   }
   p.applyMatrix4(mesh.bindMatrix)
   pos.set(0,0,0)
   for(let k=i*4;k<i*4+4;k++){
    const w=skinWeight.array[k]
    if(!w)continue
    const j=skinIndex.array[k]*16
    q.set(m[j]*p.x+m[j+4]*p.y+m[j+8]*p.z+m[j+12],
          m[j+1]*p.x+m[j+5]*p.y+m[j+9]*p.z+m[j+13],
          m[j+2]*p.x+m[j+6]*p.y+m[j+10]*p.z+m[j+14])
    pos.addScaledVector(q,w)
   }
   pos.applyMatrix4(mesh.bindMatrixInverse).multiplyScalar(1000)
  }
  for(const {pos,weights,a,b,c} of samples){
   pos.copy(a).multiplyScalar(weights.x).addScaledVector(b,weights.y).addScaledVector(c,weights.z)
  }
 }
 return {sample,update,finish:()=>grid.clear()}
}
