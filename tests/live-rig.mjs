import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {poseArm} from '../model/live/elbow.js'

function load(file){
 const raw=readFileSync(new URL('../live/'+file,import.meta.url))
 const end=20+raw.readUInt32LE(12)
 const doc=JSON.parse(raw.subarray(20,end))
 const bytes=raw.subarray(end+8)
 const read=index=>{
  const a=doc.accessors[index],view=doc.bufferViews[a.bufferView]
  const offset=view.byteOffset+(a.byteOffset||0)
  const data=bytes.slice(offset,offset+view.byteLength)
  if(a.componentType===5121)return data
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
  for(let k=i;k<i+4;k++){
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

test('S17b exports share pivots and use ten driven supports in VRM 1.0',()=>{
 const current=load('S17b-Live-1.0.vrm'),compat=load('S17b-Live.vrm')
 assert.equal(compat.joints.length,59)
 assert.equal(current.joints.length,69)
 for(const [i,n] of compat.joints.entries()){
  const p=current.world(current.joints[i])
  const q=compat.world(n).multiply(new T.Vector3(-1,1,-1))
  assert.ok(p.distanceTo(q)<1e-6,n.name)
 }
 for(const side of ['left','right']){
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

test('both forearms use a hinge and wrist orientation is continuous across the soft limit',()=>{
 for(const [side,sign] of [['left',1],['right',-1]]){
  const bones=new Map()
  function get(key){
   if(!bones.has(key))bones.set(key,new T.Object3D())
   return bones.get(key)
  }
  let last=null
  for(let i=0;i<=245;i++){
   poseArm(get,side,sign,.63,.33,i/100,1,1,0)
   const q=get(side+'LowerArm').quaternion
   assert.ok(Math.abs(q.x)+Math.abs(q.z)<1e-7 && Math.abs(q.y)<.897)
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
 const {doc,joints,world,read}=load('S17b-Live-1.0.vrm')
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

test('S17b jaw and inserts follow the skull, with independent overlapping lids',()=>{
 for(const file of ['S17b-Live-1.0.vrm','S17b-Live.vrm']){
  const {doc,joints,read}=load(file)
  const head=joints.findIndex(n=>n.name==='head')
  const mesh=name=>doc.meshes.find(m=>m.name===name)
  for(const name of ['Hood','Mouth','Lower teeth','Upper teeth','Lower gums','Upper gums','Tongue','Eyelids','Eyes']){
   const a=mesh(name).primitives[0].attributes
   const p=read(a.POSITION), ids=read(a.JOINTS_0), weights=read(a.WEIGHTS_0)
   let count=0
   for(let i=0;i<p.length/3;i++){
    if(name==='Hood' && (Math.abs(p[3*i+2])<.12 || p[3*i+1]>1.63))continue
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
   assert.ok(p[upper]+move[upper]<p[lower]+move[lower])
   assert.equal(Math.abs(move[(upper+2*panel)%p.length]),0)
  }
  const ext=doc.extensions
  const binds=key=>ext.VRM
   ? ext.VRM.blendShapeMaster.blendShapeGroups.find(g=>g.name===key).binds
   : (ext.VRMC_vrm.expressions.preset[key]??ext.VRMC_vrm.expressions.custom[key]).morphTargetBinds
  const shapes=key=>binds(key).map(b=>doc.meshes[b.mesh??doc.nodes[b.node].mesh].extras.targetNames[b.index])
  assert.deepEqual(shapes('surprised'),['browsUp'])
  assert.deepEqual(shapes('pucker'),['round','round','round'])
  assert.ok(shapes('blink').length===6)
 }
})

test('both VRMs open along the S17b fold right up to the painted corners',()=>{
 for(const file of ['S17b-Live-1.0.vrm','S17b-Live.vrm']){
  const {doc,read}=load(file)
  function lipData(name){
   const mesh=doc.meshes.find(m=>m.name===name),part=mesh.primitives[0]
   const position=read(part.attributes.POSITION)
   const open=read(part.targets[mesh.extras.targetNames.indexOf('open')].POSITION)
   return {position,open}
  }
  const hood=lipData('Hood'),mouth=lipData('Mouth')
  // The liner runs from the upper edge to the lower edge in 18 rows.
  // Both edges must stay welded to the moving shell, even across UV seams.
  const row=mouth.position.length/18
  assert.ok(Number.isInteger(row/3))
  const point=(data,i)=>[...data.position.subarray(i,i+3),...data.open.subarray(i,i+3)].join(',')
  const shell=new Set()
  for(let i=0;i<hood.position.length;i+=3){
   if(hood.position[i+1]<1.61 && Math.abs(hood.position[i+2])>.09)shell.add(point(hood,i))
  }
  const opening=new Set(),closed=new Set()
  let apex=false
  for(let i=0;i<row;i+=3){
   const j=17*row+i
   assert.deepEqual(mouth.position.subarray(i,i+3),mouth.position.subarray(j,j+3))
   assert.ok(shell.has(point(mouth,i)) && shell.has(point(mouth,j)),file)
   const [x,y,z]=mouth.position.subarray(i,i+3)
   const gap=mouth.open[i+1]-mouth.open[j+1]
   assert.ok(gap>=-1e-6)
   if(Math.abs(x)<.002 && Math.abs(z)>.173 && Math.abs(y-1.5825)<.001 && gap>.03)apex=true
   // The former taper stopped moving about 12 mm ahead of the corner.
   if(Math.abs(z)>.113 && Math.abs(z)<.121 && gap>.0007)opening.add(Math.sign(x))
   if(Math.abs(z)<.1096 && Math.abs(x)>.048){
    assert.ok(Math.abs(gap)<1e-6)
    closed.add(Math.sign(x))
   }
  }
  assert.ok(apex)
  assert.equal(opening.size,2)
  assert.equal(closed.size,2)
 }
})
