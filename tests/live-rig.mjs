import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createFaceDriver} from '../model/live/face-motion.mjs'
import * as T from 'three'
import sleeve from '../model/live/arm-poses.json' with {type:'json'}
import elbow from '../model/live/elbow-poses.json' with {type:'json'}
import {flexDriver} from '../model/live/flex.mjs'
import {poseArm,relaxedArm,axillaWeight,trackedArm} from '../model/live/elbow.js'

function load(file){
 const raw=readFileSync(new URL('../live/'+file,import.meta.url))
 const end=20+raw.readUInt32LE(12)
 const doc=JSON.parse(raw.subarray(20,end))
 const bytes=raw.subarray(end+8)
 const read=index=>{
  const a=doc.accessors[index],view=doc.bufferViews[a.bufferView]
  if(a.sparse){
   const {indices,values,count}=a.sparse
   const width=a.type==='VEC4'?4:3
   assert.equal(a.type,'VEC'+width)
   assert.equal(a.componentType,5126)
   const offset=x=>bytes.byteOffset+doc.bufferViews[x.bufferView].byteOffset+(x.byteOffset||0)
   const ids=indices.componentType===5123?new Uint16Array(bytes.buffer,offset(indices),count)
                                      :new Uint32Array(bytes.buffer,offset(indices),count)
   const delta=new Float32Array(bytes.buffer,offset(values),count*width)
   const data=view ? new Float32Array(bytes.buffer,offset(a),a.count*width).slice() : new Float32Array(a.count*width)
   for(let i=0;i<count;i++)data.set(delta.subarray(width*i,width*(i+1)),ids[i]*width)
   return data
  }
  const offset=view.byteOffset+(a.byteOffset||0)
  const data=bytes.slice(offset,offset+view.byteLength)
  if(a.componentType===5121)return data
  if(a.componentType===5123)return new Uint16Array(data.buffer,data.byteOffset,a.count)
  if(a.componentType===5125)return new Uint32Array(data.buffer,data.byteOffset,a.count)
  assert.equal(a.componentType,5126)
  return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
 }
 const attr=doc.meshes.find(m=>m.name==='Suit').primitives[0].attributes
 const skin=doc.skins[0],joints=skin.joints.map(i=>doc.nodes[i])
 const parent=new Map(doc.nodes.flatMap(n=>(n.children||[]).map(i=>[doc.nodes[i],n])))
 const world=n=>new T.Vector3(...n.translation).add(parent.has(n)?world(parent.get(n)):new T.Vector3())
 const inv=read(skin.inverseBindMatrices)
 const ids=read(attr.JOINTS_0),w=read(attr.WEIGHTS_0)
 const influence=new Float64Array(joints.length)
 for(let i=0;i<ids.length;i+=4){
  let sum=0
  const active=new Set()
  for(let k=i;k<i+4;k++){
   if(w[k]>0){
    assert.ok(!active.has(ids[k]))
    active.add(ids[k])
   }
   assert.ok(ids[k]<joints.length && w[k]>=0)
   sum+=w[k]
   influence[ids[k]]+=w[k]
  }
  assert.ok(Math.abs(sum-1)<1e-5)
 }
 for(const [i,n] of joints.entries()){
  const inverse=new T.Vector3().fromArray(inv,16*i+12)
  assert.ok(inverse.add(world(n)).length()<1e-6,n.name)
 }
 return {doc,parent,joints,influence,world,read}
}

test('S18 exports share pivots and VRM 1.0 distributes bend and twist via standard constraints',()=>{
 const current=load('S18-Live-1.0.vrm'),compat=load('S18-Live.vrm')
 assert.equal(compat.joints.length,59)
 assert.equal(current.joints.length,89)
 for(const [i,n] of compat.joints.entries()){
  const p=current.world(current.joints[i])
  const q=compat.world(n).multiply(new T.Vector3(-1,1,-1))
  assert.ok(p.distanceTo(q)<1e-6,n.name)
 }
 for(const side of ['left','right']){
  for(const [segment,bend] of [['Proximal',1/3],['Distal',2/3]]){
   let parent=side+'LowerArm'
   const roll=(1-bend)/2
   for(const [key,kind,portion] of [['RollIn','roll',roll],['Bend','rotation',bend],['Support','roll',roll]]){
    const id=current.joints.findIndex(n=>n.name===side+'Wrist'+segment+key)
    const bone=current.joints[id]
    const rule=bone.extensions.VRMC_node_constraint.constraint[kind]
    assert.equal(current.parent.get(bone).name,parent)
    assert.equal(current.doc.nodes[rule.source].name,side+'Hand')
    assert.equal(rule.weight,portion)
    if(kind==='roll')assert.equal(rule.rollAxis,'X')
    if(key==='Support')assert.ok(current.influence[id]>1)
    assert.ok(current.world(bone).distanceTo(current.world(current.doc.nodes[rule.source]))<1e-6)
    parent=bone.name
   }
  }
  for(let k=1;k<=3;k++){
   const id=current.joints.findIndex(n=>n.name===side+'ForearmTwist'+k)
   const n=current.joints[id],{roll}=n.extensions.VRMC_node_constraint.constraint
   assert.equal(current.doc.nodes[roll.source].name,side+'Hand')
   assert.equal(current.parent.get(n).name,side+'LowerArm')
   assert.equal(roll.weight,k/3)
   assert.ok(current.influence[id]>1)
  }
  const twist=current.joints.findIndex(n=>n.name===side+'UpperArmTwist')
  const bone=current.joints[twist]
  const {roll}=bone.extensions.VRMC_node_constraint.constraint
  assert.equal(roll.rollAxis,'X')
  assert.equal(current.doc.nodes[roll.source].name,side+'UpperArm')
  assert.equal(current.parent.get(bone).name,side+'ShoulderSupport')
  assert.deepEqual(bone.translation,[0,0,0])
  assert.ok(roll.weight>0 && roll.weight<1 && current.influence[twist]>0)
  for(const [support,source] of Object.entries({Elbow:'LowerArm',Shoulder:'UpperArm',Hip:'UpperLeg',HipFront:'UpperLeg',Knee:'LowerLeg'})){
   const i=current.joints.findIndex(n=>n.name===side+support+'Support')
   const node=current.joints[i]
   const {rotation}=node.extensions.VRMC_node_constraint.constraint
   const target=current.doc.nodes[rotation.source]
   assert.equal(target.name,side+source)
   assert.equal(current.parent.get(node),current.parent.get(target))
   assert.deepEqual(node.translation,target.translation)
   assert.ok(rotation.weight>0 && rotation.weight<1 && current.influence[i]>0)
  }
 }
})

test('both live exports retain a welded boot rim and the fitted shoulder pivots',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const {doc,read,joints,world}=load(file)
  const point=name=>read(doc.meshes.find(m=>m.name===name).primitives[0].attributes.POSITION)
  const suit=point('Suit'),sole=point('Outsole')
  const rim=new Set()
  for(let i=0;i<suit.length;i+=3){
   if(suit[i+1]<.025)rim.add(suit.subarray(i,i+3).join(','))
  }
  const shared=[new Set(),new Set()]
  for(let i=0;i<sole.length;i+=3){
   const xyz=sole.subarray(i,i+3).join(',')
   if(rim.has(xyz))shared[Number(sole[i]>0)].add(xyz)
  }
  assert.deepEqual(shared.map(a=>a.size),[200,200],file)
  const pivot=side=>world(joints.find(n=>n.name===side+'UpperArm'))
  assert.ok(Math.abs(pivot('left').distanceTo(pivot('right'))-.374)<.0001)
  for(const side of ['left','right']){
   const clavicle=world(joints.find(n=>n.name===side+'Shoulder'))
   assert.ok(Math.abs(clavicle.y-1.41605)<.0001,side+' clavicle height')
   assert.ok(Math.abs(pivot(side).y-1.394)<.0001,side+' humerus height')
  }
 }
})

test('the fitted front of the suit has no folded triangles in either export',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const {doc,read}=load(file)
  const part=doc.meshes.find(m=>m.name==='Suit').primitives[0]
  const p=read(part.attributes.POSITION),idx=read(part.indices)
  const forward=doc.extensions.VRM?-1:1
  const inside=i=>Math.abs(p[i])<.119 && p[i+1]>1.04 && p[i+1]<1.40 && forward*p[i+2]>.08
  let checked=0
  for(let t=0;t<idx.length;t+=3){
   const i=3*idx[t],j=3*idx[t+1],k=3*idx[t+2]
   if(!inside(i)||!inside(j)||!inside(k))continue
   // The chest and abdominal panel must stay single-valued when seen from the front.
   const area=(p[j]-p[i])*(p[k+1]-p[i+1])-(p[k]-p[i])*(p[j+1]-p[i+1])
   assert.ok(forward*area>0,file+' front face '+t/3)
   checked++
  }
  assert.ok(checked>1000,file+' missing front panel')
 }
})

test('the sternum opens into the upper abdomen and both lower chest curves survive subdivision',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const {doc,read}=load(file)
  const part=doc.meshes.find(m=>m.name==='Suit').primitives[0]
  const p=read(part.attributes.POSITION),idx=read(part.indices)
  const forward=doc.extensions.VRM?-1:1
  // Sample in mm on the actual triangles, independent of vertex spacing.
  function depth(x,y){
   const ray=new T.Ray(new T.Vector3(forward*x,y,300*forward),new T.Vector3(0,0,-forward))
   const a=new T.Vector3(),b=a.clone(),c=a.clone(),hit=a.clone()
   for(let t=0;t<idx.length;t+=3){
    if(forward*p[3*idx[t]+2]<.08)continue
    a.fromArray(p,3*idx[t]).multiplyScalar(1000)
    b.fromArray(p,3*idx[t+1]).multiplyScalar(1000)
    c.fromArray(p,3*idx[t+2]).multiplyScalar(1000)
    if(ray.intersectTriangle(a,b,c,true,hit))return forward*hit.z
   }
   assert.fail(file+' missing chest surface at '+[x,y])
  }
  for(const sign of [-1,1]){
   const groove=depth(sign*24,1330)-depth(0,1330)
   const bridge=depth(sign*24,1270)-depth(0,1270)
   const drop=depth(sign*65,1315)-depth(sign*65,1270)
   assert.ok(groove>12 && groove<17,file+' sternum depth '+groove)
   assert.ok(Math.abs(bridge)<3,file+' lower sternum depth '+bridge)
   assert.ok(drop>17 && drop<22,file+' lower chest drop '+drop)
  }
 }
})

function skinArm(rig,side,...angles){
 return posedArm(rig,side,angles,false)
}

function posedArm(rig,side,angles,drive){
 const sign=side==='left'?1:-1
 const {doc,read,joints,parent,world}=rig
 const suit=doc.meshes.find(m=>m.name==='Suit')
 const part=suit.primitives[0]
 const target=part.targets[suit.extras.targetNames.indexOf(side+'Axilla')]
 const portable=drive==='standard'
 const delta=read(target.POSITION),weight=portable?0:axillaWeight(angles[0],angles[1])
 const p=read(part.attributes.POSITION),idx=read(part.attributes.JOINTS_0)
 const w=read(part.attributes.WEIGHTS_0),faces=read(part.indices)
 const basis=doc.extensions.VRM?new T.Vector3(-1,1,-1):new T.Vector3(1,1,1)
 const bones={},get=name=>bones[name]??=new T.Object3D()
 poseArm(get,side,sign,...angles)
 const fields=[]
 if(drive){
  const keys=suit.extras.targetNames
  const values=suit.weights.slice()
  const dictionary=Object.fromEntries(keys.map((key,i)=>[key,i]))
  if(!portable)flexDriver({morphTargetDictionary:dictionary,morphTargetInfluences:values},get,{sleeve,elbow})()
  for(const [i,w] of values.entries()){
   if(w>0 && !keys[i].endsWith('Axilla'))fields.push([read(part.targets[i].POSITION),w])
  }
 }
 // Apply the same local rotation constraints as the VRM 1.0 viewer.
 function posed(n){
  if(!n)return new T.Matrix4()
  const q=get(n.name).quaternion.clone()
  const c=n.extensions?.VRMC_node_constraint.constraint.rotation
  if(c)q.slerp(get(doc.nodes[c.source].name).quaternion,c.weight)
  const roll=n.extensions?.VRMC_node_constraint.constraint.roll
  if(roll){
   const source=get(doc.nodes[roll.source].name).quaternion
   q.slerp(new T.Quaternion(source.x,0,0,source.w).normalize(),roll.weight)
  }
  const t=new T.Vector3(...n.translation).multiply(basis)
  return posed(parent.get(n)).multiply(new T.Matrix4().makeRotationFromQuaternion(q).setPosition(t))
 }
 const skin=joints.map(n=>posed(n).multiply(new T.Matrix4().makeTranslation(world(n).multiply(basis).negate())))
 const points=[],bind=[]
 for(let i=0;i<p.length/3;i++){
  const rest=new T.Vector3().fromArray(p,i*3).multiply(basis)
  if(rest.x*sign<.07 || rest.x*sign>.41 || rest.y<1.1)continue
  bind[i]=rest.clone()
  rest.addScaledVector(new T.Vector3().fromArray(delta,i*3).multiply(basis),weight)
  for(const [a,amount] of fields)rest.addScaledVector(new T.Vector3().fromArray(a,i*3),amount)
  const v=new T.Vector3()
  for(let k=i*4;k<i*4+4;k++)v.addScaledVector(rest.clone().applyMatrix4(skin[idx[k]]),w[k])
  points[i]=v.multiplyScalar(1000)
 }
 const pivot=key=>new T.Vector3().setFromMatrixPosition(posed(joints.find(n=>n.name===side+key))).multiplyScalar(1000)
 return {points,bind,faces,shoulder:pivot('UpperArm'),elbow:pivot('LowerArm')}
}

// Integrate the oriented cut edges of the final posed triangles. Each
// arm section has its own local plane, including when the elbow lifts.
function armArea({points,bind,faces,shoulder,elbow},fraction){
 const axis=elbow.clone().sub(shoulder).normalize()
 const origin=shoulder.clone().lerp(elbow,fraction)
 const offsets=points.map((p,i)=>Math.abs(bind[i].x)>.147 && bind[i].y>1.265?p.clone().sub(origin):null)
 const height=offsets.map(p=>p?.dot(axis))
 // A plane through a hanging arm also cuts the ribcage. Follow only
 // the closed loop around the bone and weld coincident UV boundaries.
 const edges=new Map()
 const key=p=>p.toArray().map(x=>Math.round(x*1e5)).join(',')
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2]
  if(!offsets[a] || !offsets[b] || !offsets[c])continue
  if((height[a]>0)===(height[b]>0) && (height[b]>0)===(height[c]>0))continue
  let start,end
  for(let j=0;j<3;j++){
   const u=faces[i+j],v=faces[i+(j+1)%3]
   if((height[u]>0)===(height[v]>0))continue
   const p=offsets[u].clone().lerp(offsets[v],height[u]/(height[u]-height[v]))
   if(height[u]>0)start=p
   else end=p
  }
  edges.set(key(start),[start,end])
 }
 for(const first of edges.keys()){
  let at=first,area=0,angle=0
  while(edges.has(at)){
   const [a,b]=edges.get(at)
   edges.delete(at)
   const cross=new T.Vector3().crossVectors(a,b).dot(axis)
   area+=cross
   angle+=Math.atan2(cross,a.dot(b))
   at=key(b)
  }
  if(at===first && Math.abs(angle)>6.28)return Math.abs(area)/200
 }
 assert.fail('open upper arm cut at '+fraction)
}

test('S18 sleeve holds its proximal volume through waves, reaches and axial turn',()=>{
 const rig=load('S18-Live-1.0.vrm')
 for(const side of ['left','right']){
  const at=(...args)=>posedArm(rig,side,args,true)
  const idle=armArea(at(1.303,-.093,.245,0,0,0,1),.3)
  assert.ok(idle>91 && idle<96)
  const wave=at(.632,.29,1.91,1,1,0,0)
  assert.ok(armArea(wave,.3)>idle && armArea(wave,.3)<116)
  const raise=(turn,lift=0)=>{
   const a=trackedArm({swing:0,lift,turn,flex:Math.PI/2,up:1})
   return at(a.swing,a.lift,a.flex,0,1,0,0,a.turn)
  }
  const reference=raise(0)
  for(const t of [-1,-.5,.5,1,1.396]){
   const pose=raise(t)
   for(const fraction of [.3,.5]){
    const ratio=armArea(pose,fraction)/armArea(reference,fraction)
    assert.ok(ratio>.94 && ratio<1.06,[side,t,fraction,ratio].join(' '))
   }
  }
  const reach=armArea(raise(1.047,1.56),.3)
  assert.ok(reach>98 && reach<118,side+' forward reach '+reach)
 }
})


// Each test patch is chosen in bind space, before the arm turns towards the chest.
function patchTriangles({points,bind,faces},select){
 const patch=[]
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2]
  if(!bind[a] || !bind[b] || !bind[c])continue
  if(!select(bind[a]) || !select(bind[b]) || !select(bind[c]))continue
  const triangle=[points[a],points[b],points[c]]
  patch.push({triangle,box:new T.Box3().setFromPoints(triangle)})
 }
 assert.ok(patch.length>10)
 return patch
}

function crosses(edges,face){
 const ray=new T.Ray(),hit=new T.Vector3()
 for(let i=0;i<3;i++){
  const a=edges[i],b=edges[(i+1)%3]
  ray.origin.copy(a)
  ray.direction.subVectors(b,a).normalize()
  if(ray.intersectTriangle(...face,false,hit) && a.distanceToSquared(hit)<=a.distanceToSquared(b))return true
 }
 return false
}

test('the inner upper arm clears the ribs during forward reach and internal rotation',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const rig=load(file)
  for(const side of ['left','right'])for(const [down,lift,roll] of [
    [relaxedArm.swing,relaxedArm.lift,0],[1.31,-.03,0],[1.32,.05,.1],
    [1.36,.42,1],[1.36,.47,1],[1.36,.52,1]
  ]){
   const pose=skinArm(rig,side,down,lift,T.MathUtils.degToRad(79),roll,1,0)
   const ribs=patchTriangles(pose,p=>Math.abs(p.x)<.217 && p.y>1.25 && p.y<1.35 && Math.abs(p.z)<.07)
   const arm=patchTriangles(pose,p=>Math.abs(p.x)>.238 && p.y<1.425 && p.z<0)
   for(const a of arm)for(const b of ribs){
    if(!a.box.intersectsBox(b.box))continue
    assert.ok(!crosses(a.triangle,b.triangle) && !crosses(b.triangle,a.triangle),[file,side,lift].join(' '))
   }
  }
 }
})

// Separate the sleeve and ribs in bind space. Their front projections
// may overlap even though the true surfaces must remain separate.
function axillaSection({bind,points,faces},sign,y){
 let flank=-Infinity,sleeve=Infinity
 for(let i=0;i<faces.length;i+=3){
  for(let k=0;k<3;k++){
   const j=faces[i+k],l=faces[i+(k+1)%3]
   const a=points[j],b=points[l]
   if(!a || !b || a.y>y || b.y<=y)continue
   const t=(y-a.y)/(b.y-a.y)
   const x=sign*T.MathUtils.lerp(a.x,b.x,t)
   if(sign*T.MathUtils.lerp(bind[j].x,bind[l].x,t)<.22)flank=Math.max(flank,x)
   else sleeve=Math.min(sleeve,x)
  }
 }
 return {flank,gap:sleeve-flank}
}

test('the relaxed lat tapers into the ribs and the sleeve closes progressively from above',()=>{
 const rig=load('S18-Live-1.0.vrm')
 for(const [side,sign] of [['left',1],['right',-1]]){
  const at=down=>posedArm(rig,side,[down,relaxedArm.lift,.26,0,0,0],true)
  const rest=at(relaxedArm.swing),past=at(relaxedArm.swing+.007)
  let count=0
  rest.points.forEach((p,i)=>{
   const b=rest.bind[i]
   if(sign*b.x>.208 || b.z>-.015 || b.z<-.044 || p.y<1210 || p.y>1305 || sign*p.x<130)return
   count++
   assert.ok(p.distanceTo(past.points[i])<.7,side+' rear fold popped at '+i)
  })
  assert.ok(count>10)
  // A narrow opening below the fold is expected at rest. Requiring the
  // projections to overlap all the way down encouraged a false lat bulge.
  let previous
  for(const pose of [rest,past,at(1.32),at(1.33),at(1.34),at(1.354),at(1.36)]){
   const rows=[1220,1230,1240,1250,1260,1270,1280].map(h=>axillaSection(pose,sign,h))
   for(let i=1;i<rows.length;i++){
    const rise=rows[i].flank-rows[i-1].flank
    assert.ok(rise>1 && rise<4,side+' abrupt lat edge at '+(1220+10*i))
    assert.ok(rows[i].gap<rows[i-1].gap,side+' isolated slit at '+(1220+10*i))
    if(previous)assert.ok(rows[i].gap<=previous[i].gap+.1,side+' sleeve peeled away')
   }
   const {flank,gap}=rows[3]
   assert.ok(flank>164 && flank<168,side+' flank at 1250 mm: '+flank)
   assert.ok(rows[0].gap>4 && rows[6].gap<.5,side+' misplaced contact')
   if(!previous)assert.ok(gap>1 && gap<5,side+' relaxed opening: '+gap)
   previous=rows
  }
  assert.ok(previous[3].gap<0,side+' incomplete adduction')
 }
})

// Measure actual openings through the rendered surface. Width comparisons at
// a few heights miss a second hole above a closed part of the axillary fold.
function axillaOpenings({points,faces},sign,yaw){
 const angle=T.MathUtils.degToRad(yaw),c=Math.cos(angle),s=Math.sin(angle)
 const projected=points.map(p=>{
  const x=sign*p.x,scale=4793/(4793-x*s-p.z*c)
  return [(x*c-p.z*s)*scale,1454+(p.y-1454)*scale]
 })
 const start=1210,end=1320
 const rows=Array.from({length:end-start+1},()=>[])
 for(let i=0;i<faces.length;i+=3){
  const a=projected[faces[i]],b=projected[faces[i+1]],d=projected[faces[i+2]]
  if(!a || !b || !d)continue
  const low=Math.max(start,Math.ceil(Math.min(a[1],b[1],d[1])))
  const high=Math.min(end+1,Math.ceil(Math.max(a[1],b[1],d[1])))
  if(low>=high)continue
  // Each triangle covers one interval on a horizontal scanline.
  const tri=[a,b,d].sort((p,q)=>p[1]-q[1])
  for(let y=low;y<high;y++){
   const split=(p,q)=>p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1])
   const x=split(tri[0],tri[2])
   const other=y<tri[1][1]?split(tri[0],tri[1]):split(tri[1],tri[2])
   rows[y-start].push([Math.min(x,other),Math.max(x,other)])
  }
 }
 return rows.map(intervals=>{
  let edge=-Infinity,gap=0
  for(const [l,r] of intervals.sort((a,b)=>a[0]-b[0])){
   if(edge>122 && edge<202)gap=Math.max(gap,l-edge)
   edge=Math.max(edge,r)
  }
  return gap
 })
}

test('standard shoulder fit works without a driver and live contact closes the upper fold',()=>{
 const rig=load('S18-Live-1.0.vrm')
 for(const [side,sign] of [['left',1],['right',-1]]){
  const angles=[relaxedArm.swing,relaxedArm.lift,relaxedArm.flex,0,0,0,1]
  const standard=posedArm(rig,side,angles,'standard')
  const enhanced=posedArm(rig,side,angles,true)
  const gap=(pose,yaw)=>axillaOpenings(pose,sign,yaw)[1280-1210]
  assert.ok(gap(standard,0)<5 && gap(standard,10)<8,side+' excessive default opening')
  assert.ok(gap(enhanced,0)<.1 && gap(enhanced,10)<.1,side+' missing live contact')
 }
})

test('the lat silhouette does not turn sharply inward as the arm falls',()=>{
 const rig=load('S18-Live-1.0.vrm')
 // Replay the two frames just before contact. Project the surface with
 // the same 11 degree close-up used to inspect the top of the fold.
 const yaw=T.MathUtils.degToRad(11),s=Math.sin(yaw),c=Math.cos(yaw)
 const eye=405/2/Math.tan(T.MathUtils.degToRad(7))
 const sequence=[
  [1.20736,-.03841,.48231,.14253,.14253,-.02997,.85747],
  [1.26775,-.07288,.33248,.05254,.05254,-.00363,.94746]
 ]
 for(const [side,sign] of [['left',1],['right',-1]]){
  for(const angles of sequence){
   const pose=posedArm(rig,side,angles,true)
   for(const p of pose.points){
    if(!p)continue
    const x=sign*p.x-170,f=eye/(eye-s*x-c*p.z)
    p.x=sign*(170+f*(c*x-s*p.z))
    p.y=1278+f*(p.y-1278)
   }
   const edge=Array.from({length:11},(_,i)=>axillaSection(pose,sign,1280+2*i).flank)
   const reversal=Math.max(...edge.map((x,i)=>Math.max(...edge.slice(0,i+1))-x))
   assert.ok(reversal<1.5,side+' upper lat reversal '+reversal)
  }
 }
})

test('no isolated daylight above the sleeve opening while lowering or turning',()=>{
 const rig=load('S18-Live-1.0.vrm')
 for(const [side,sign] of [['left',1],['right',-1]]){
  for(const down of [1.25,1.268,1.28,1.29,relaxedArm.swing,1.32,1.34,1.36]){
   const pose=posedArm(rig,side,[down,relaxedArm.lift,relaxedArm.flex,0,0,0,1],true)
   for(const yaw of [0,6,8,10,12,14,16,18,20]){
    const widths=axillaOpenings(pose,sign,yaw)
    const closed=widths.findIndex(w=>w<.025)
    assert.ok(closed>=0)
    const widest=Math.max(...widths.slice(closed))
    assert.ok(widest<.65,`${side} arm ${down}, turn ${yaw}°, reopened ${widest.toFixed(2)} mm`)
   }
  }
 }
})

test('both base VRMs preserve a tapered gap below the upper fold',()=>{
 assert.equal(axillaWeight(.8,0),0)
 assert.ok(axillaWeight(relaxedArm.swing,relaxedArm.lift)>.99)
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const rig=load(file)
  for(const [side,sign] of [['left',1],['right',-1]]){
   const pose=skinArm(rig,side,relaxedArm.swing,relaxedArm.lift,relaxedArm.flex,0,0,0,1)
   const gap=y=>axillaSection(pose,sign,y).gap
   const upper=gap(1278),lower=gap(1255),opening=gap(1230),mid=gap(1210)
   assert.ok(upper>=-2 && upper<1.5 && lower>2 && lower<6,file)
   assert.ok(opening>lower && opening<12 && mid>opening && mid<28,file)
  }
 }
})

test('both forearms use a hinge and wrist orientation is continuous across the soft limit',()=>{
 for(const [side,sign] of [['left',1],['right',-1]]){
  const bones=new Map()
  function get(key){
   if(!bones.has(key))bones.set(key,new T.Object3D())
   return bones.get(key)
  }
  let last=null
  for(let i=0;i<=270;i++){
   poseArm(get,side,sign,.63,.33,i/100,1,1,0)
   const q=get(side+'LowerArm').quaternion
   assert.ok(Math.abs(q.x)+Math.abs(q.z)<1e-7 && Math.abs(q.y)<Math.sin((125*Math.PI/180+.19)/2))
   if(i===270)assert.ok(Math.abs(q.y)>Math.sin((124.9*Math.PI/180+.1898)/2))
   const wrist=get(side+'UpperArm').quaternion.clone().multiply(q).multiply(get(side+'Hand').quaternion)
   if(last)assert.ok(wrist.angleTo(last)<.025)
   last=wrist
  }
 }
})

test('the clavicle shares elevation without changing the upper arm aim',()=>{
 for(const [side,sign] of [['left',1],['right',-1]]){
  const bones={}
  const get=k=>bones[k]??=new T.Object3D()
  let last
  for(let i=0;i<=160;i++){
   const down=1.36-2.66*i/160,forward=.65
   poseArm(get,side,sign,down,forward,1.91,1,1,0)
   const shoulder=get(side+'Shoulder').quaternion
   const aim=shoulder.clone().multiply(get(side+'UpperArm').quaternion)
   const dir=new T.Vector3(sign,0,0).applyQuaternion(aim)
   const expected=new T.Vector3(sign,0,0).applyEuler(new T.Euler(0,-sign*forward,-sign*(down+.075),'ZYX'))
   assert.ok(dir.distanceTo(expected)<1e-6)
   if(last)assert.ok(aim.angleTo(last)<.05)
   last=aim
  }
  assert.ok(get(side+'Shoulder').rotation.z*sign>.3)
 }
})

test('the outer elbow stays supported in both sleeves at 90 and 120 degrees',()=>{
 const {doc,joints,world,read}=load('S18-Live-1.0.vrm')
 const attrs=doc.meshes.find(m=>m.name==='Suit').primitives[0].attributes
 const p=read(attrs.POSITION),ids=read(attrs.JOINTS_0),w=read(attrs.WEIGHTS_0)
 for(const side of ['left','right']){
  const lower=joints.findIndex(n=>n.name===side+'LowerArm')
  const helper=joints.findIndex(n=>n.name===side+'ElbowSupport')
  const portion=joints[helper].extensions.VRMC_node_constraint.constraint.rotation.weight
  const hinge=world(joints[lower])
  const samples=new Map()
  for(let i=0;i<p.length/3;i++){
   const point=new T.Vector3().fromArray(p,3*i).sub(hinge)
   if(Math.abs(point.x)>.018 || Math.abs(point.y)>.018 || point.z>=0)continue
   // Ignore duplicate positions along the UV seam.
   samples.set(point.toArray().join(','),i*4)
  }
  assert.ok(samples.size>=20)
  for(const degrees of [90,120]){
   const angle=degrees*Math.PI/180
   const ratio=[]
   for(const start of samples.values()){
    // Distances in the plane normal to the hinge scale by the modulus
    // of the weighted sum of the three rotations about its shared pivot.
    let x=0,y=0
    for(let i=start;i<start+4;i++){
     const a=angle*(ids[i]===lower?1:ids[i]===helper?portion:0)
     x+=w[i]*Math.cos(a)
     y+=w[i]*Math.sin(a)
    }
    ratio.push(Math.hypot(x,y))
   }
   ratio.sort((a,b)=>a-b)
   assert.ok(ratio[Math.floor(ratio.length/2)]>(degrees===90?.93:.89),side+' '+degrees)
  }
 }
})

// Sample the muzzle relative to the head pivot. The two exports face
// opposite ways and the head can move independently of the world origin.
function skullDepth({doc,joints,world}){
 const z0=world(joints.find(n=>n.name==='head')).z
 const sign=doc.extensions.VRM ? -1 : 1
 return z=>sign*(z-z0)
}

test('S18 jaw and inserts follow the skull, with independent overlapping lids',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const rig=load(file), {doc,joints,read}=rig
  const depth=skullDepth(rig)
  const head=joints.findIndex(n=>n.name==='head')
  const mesh=name=>doc.meshes.find(m=>m.name===name)
  for(const name of ['Hood','Mouth','Lower teeth','Upper teeth','Lower gums','Upper gums','Tongue','Eyelids','Eyes']){
   const a=mesh(name).primitives[0].attributes
   const p=read(a.POSITION), ids=read(a.JOINTS_0), weights=read(a.WEIGHTS_0)
   let count=0
   for(let i=0;i<p.length/3;i++){
    if(name==='Hood' && (depth(p[3*i+2])<.133 || p[3*i+1]>1.63))continue
    assert.equal(ids[4*i],head,name)
    assert.equal(weights[4*i],1,name)
    count++
   }
   assert.ok(count>50,name)
  }
  const lids=mesh('Eyelids'), primitive=lids.primitives[0]
  const p=read(primitive.attributes.POSITION)
  for(const [i,k] of ['blinkLeft','blinkRight'].entries()){
   const move=read(primitive.targets[lids.extras.targetNames.indexOf(k)].POSITION)
   const panel=p.length/4
   // Midpoint of the free edge on each of the two lids.
   const upper=2*i*panel+34*3+1,lower=upper+panel
   const ratio=-move[upper]/(move[lower]-move[upper])
   assert.ok(ratio>.8 && ratio<.86)
   // The moving margin follows the ink inside the larger shell aperture.
   const openMm=(p[upper]-p[lower])*1000/1.15
   assert.ok(Math.abs(openMm-16.32)<.05)
   for(const col of [10,59]){
    const at=2*i*panel+col*3
    for(let k=0;k<3;k++){
     assert.ok(Math.abs(p[at+k]-p[at+panel+k])<1e-6,'tips must meet')
     assert.ok(Math.abs(move[at+k])+Math.abs(move[at+panel+k])<1e-6,'fixed canthi')
    }
   }
   const hood=mesh('Hood')
   const socket=read(hood.primitives[0].targets[hood.extras.targetNames.indexOf(k)].POSITION)
   assert.ok(socket.every(d=>Math.abs(d)<.0007),'blinking must not pull the hood over the eye')
   assert.ok(p[upper]+move[upper]<p[lower]+move[lower])
   assert.equal(Math.abs(move[(upper+2*panel)%p.length]),0)
  }
  const ext=doc.extensions
  const binds=key=>ext.VRM
   ? ext.VRM.blendShapeMaster.blendShapeGroups.find(g=>g.name===key).binds
   : (ext.VRMC_vrm.expressions.preset[key]??ext.VRMC_vrm.expressions.custom[key]).morphTargetBinds
  const shapes=key=>binds(key).map(b=>doc.meshes[b.mesh??doc.nodes[b.node].mesh].extras.targetNames[b.index])
  for(const channel of ['tongueLift','tongueOut','tongueLeft','tongueRight','tongueUp','tongueDown','tongueCurlUp','tongueCurlDown']){
   assert.deepEqual(shapes(channel),[channel])
   const [bind]=binds(channel)
   const tongue=doc.meshes[bind.mesh??doc.nodes[bind.node].mesh]
   assert.equal(tongue.name,'Tongue')
   const target=tongue.primitives[0].targets[bind.index]
   assert.ok(read(target.NORMAL).every(Number.isFinite))
   assert.ok(read(target.POSITION).some(d=>Math.abs(d)>.01))
  }
  assert.deepEqual(shapes('surprised'),['browsUp'])
  assert.deepEqual(shapes('pucker'),['round','round','round'])
  assert.ok(shapes('blink').length===6)
  for(const gaze of ['lookLeft','lookRight','lookUp','lookDown']){
   const preset=ext.VRM ? gaze.toLowerCase() : gaze
   assert.deepEqual(shapes(preset),[gaze])
   const [bind]=binds(preset)
   assert.equal(doc.meshes[bind.mesh??doc.nodes[bind.node].mesh].name,'Eyes')
   const change=read(mesh('Eyes').primitives[0].targets[bind.index].POSITION)
   const axis=gaze==='lookLeft'||gaze==='lookRight'?0:1
   for(const vertex of [512,1537])assert.ok(Math.abs(change[vertex*3+axis])>.003)
  }
 }
})

test('both VRMs open along the S18 fold right up to the painted corners',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const rig=load(file), {doc,read}=rig
  const depth=skullDepth(rig)
  function lipData(name){
   const mesh=doc.meshes.find(m=>m.name===name),part=mesh.primitives[0]
   const position=read(part.attributes.POSITION)
   const samples=['jaw25','jaw50','jaw75','open'].map(key=>
    read(part.targets[mesh.extras.targetNames.indexOf(key)].POSITION))
   return {position,samples,open:samples.at(-1)}
  }
  const hood=lipData('Hood'),mouth=lipData('Mouth')
  // The liner runs from the upper edge to the lower edge in 18 rows.
  // Both edges must stay welded to the moving shell, even across UV seams.
  const row=mouth.position.length/18
  assert.ok(Number.isInteger(row/3))
  const point=(data,i)=>[data.position,...data.samples].map(a=>a.subarray(i,i+3).join(',')).join(',')
  const shell=new Set()
  for(let i=0;i<hood.position.length;i+=3){
   if(hood.position[i+1]<1.61 && depth(hood.position[i+2])>.103)shell.add(point(hood,i))
  }
  const opening=new Set(),closed=new Set()
  let apex=false
  for(let i=0;i<row;i+=3){
   const j=17*row+i
   assert.deepEqual(mouth.position.subarray(i,i+3),mouth.position.subarray(j,j+3))
   assert.ok(shell.has(point(mouth,i)) && shell.has(point(mouth,j)),file)
   const [x,y,z]=mouth.position.subarray(i,i+3)
   const gap=mouth.open[i+1]-mouth.open[j+1]
   let previous=0
   for(const pose of mouth.samples){
    const current=pose[i+1]-pose[j+1]
    assert.ok(current>=previous-1e-6,'lip contact must release monotonically')
    previous=current
   }
   if(Math.abs(x)<.002 && depth(z)>.200 && Math.abs(y-1.580475)<.001 && gap>.03)apex=true
   // The former taper stopped moving about 12 mm ahead of the corner.
   if(depth(z)>.126 && depth(z)<.134 && gap>.0007)opening.add(Math.sign(x))
   if(depth(z)<.1226 && Math.abs(x)>.048){
    assert.ok(Math.abs(gap)<1e-6)
    closed.add(Math.sign(x))
   }
  }
  assert.ok(apex)
  assert.equal(opening.size,2)
  assert.equal(closed.size,2)
 }
})

test('the nape sweeps forward above the shoulders in both rest poses',()=>{
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const {doc,joints,world,read}=load(file)
  const front=doc.extensions.VRM ? -1 : 1
  const z=key=>front*world(joints.find(n=>n.name===key)).z
  assert.ok(z('head')>z('neck')+.012)
  const suit=doc.meshes.find(m=>m.name==='Suit')
  const xyz=read(suit.primitives[0].attributes.POSITION)
  function back(height){
   let rear=Infinity
   for(let i=0;i<xyz.length;i+=3){
    if(Math.abs(xyz[i])<.014 && Math.abs(xyz[i+1]-height)<.012)
     rear=Math.min(rear,front*xyz[i+2])
   }
   assert.ok(Number.isFinite(rear))
   return rear
  }
  const sweep=back(1.53)-back(1.4)
  assert.ok(sweep>.021 && sweep<.038, file+' nape sweep '+sweep)
 }
})

test('both VRMs rotate the entire lower dental arch around the fitted hinge',()=>{
 const steps=['jaw25','jaw50','jaw75','open']
 for(const file of ['S18-Live-1.0.vrm','S18-Live.vrm']){
  const {doc,read}=load(file)
  const sign=doc.extensions.VRM ? -1 : 1
  const hingeY=1.59155,hingeZ=.127584
  for(const name of ['Lower teeth','Lower gums']){
   const mesh=doc.meshes.find(m=>m.name===name),p=mesh.primitives[0]
   for(const [index,key] of steps.entries()){
    const target=p.targets[mesh.extras.targetNames.indexOf(key)]
    const a=(index+1)*20.25*Math.PI/720
    for(const channel of ['POSITION','NORMAL']){
     const rest=read(p.attributes[channel]),move=read(target[channel])
     let error=0
     for(let i=0;i<rest.length;i+=3){
      const y=rest[i+1]-(channel==='POSITION'?hingeY:0)
      const z=rest[i+2]*sign-(channel==='POSITION'?hingeZ:0)
      const dy=y*(Math.cos(a)-1)-z*Math.sin(a)
      const dz=y*Math.sin(a)+z*(Math.cos(a)-1)
      error=Math.max(error,Math.hypot(move[i],move[i+1]-dy,move[i+2]*sign-dz))
     }
     assert.ok(error<1e-6,[file,name,key,channel,error].join(' '))
    }
   }
  }
  const legacy=doc.extensions.VRM
  for(const [preset,aperture] of Object.entries({aa:1,ih:.26,ee:.53,ou:.46,oh:.86})){
   const binds=legacy
    ? legacy.blendShapeMaster.blendShapeGroups.find(g=>g.name===(preset==='ou'?'u':preset[0])).binds
    : doc.extensions.VRMC_vrm.expressions.preset[preset].morphTargetBinds
   for(const name of ['Hood','Mouth','Lower teeth','Lower gums','Tongue']){
    const mesh=doc.meshes.findIndex(m=>m.name===name)
    const actual=new Map(binds.filter(b=>(b.mesh??doc.nodes[b.node].mesh)===mesh)
     .map(b=>[doc.meshes[mesh].extras.targetNames[b.index],b.weight/(legacy?100:1)]))
    for(const [i,key] of steps.entries()){
     const wanted=Math.max(0,1-Math.abs(4*aperture-i-1))
     assert.ok(Math.abs((actual.get(key)??0)-wanted)<1e-6,[file,preset,name,key].join(' '))
    }
   }
  }
 }
})

test('the live contact weight places the tongue on both exported lip planes',()=>{
 for(const file of ['S18-Live.vrm','S18-Live-1.0.vrm']){
  const {doc,read}=load(file)
  const forward=doc.extensions.VRM?-1:1
  function posed(name,face){
   const mesh=doc.meshes.find(m=>m.name===name),p=mesh.primitives[0]
   const result=Float64Array.from(read(p.attributes.POSITION))
   for(const [index,key] of mesh.extras.targetNames.entries()){
    const knot=['jaw25','jaw50','jaw75','open'].indexOf(key)+1
    const value=knot?Math.max(0,1-Math.abs(4*face.jaw-knot)):face.expressions[key]
    if(!value)continue
    const delta=read(p.targets[index].POSITION)
    for(let j=0;j<result.length;j++)result[j]+=delta[j]*value
   }
   return result
  }
  for(const jaw of [.35,.8,1])for(const tongueOut of [0,1/3,1]){
   const drive=createFaceDriver()
   let face
   for(let i=0;i<36;i++)face=drive({jaw,tongueOut},{},1/30,.38,1.2)
   const lips=posed('Mouth',face),tongue=posed('Tongue',face)
   const step=lips.length/18
   const [top,base]=[0,17*step].map(start=>{
    let k=start
    for(let j=start;j<start+step;j+=3)if(Math.abs(lips[j])<Math.abs(lips[k]))k=j
    return k
   })
   const dy=lips[top+1]-lips[base+1],dz=lips[top+2]-lips[base+2]
   let distance=-Infinity
   for(let j=0;j<tongue.length;j+=3){
    const d=(tongue[j+2]-lips[top+2])*dy-(tongue[j+1]-lips[top+1])*dz
    distance=Math.max(distance,1000*forward*d/Math.hypot(dy,dz))
   }
   assert.ok(tongueOut===0?distance<-20:tongueOut===1?distance>30:Math.abs(distance)<.1,
    file+' at '+face.jaw+' tongue '+tongueOut+' measured '+distance+' mm')
  }
 }
})
