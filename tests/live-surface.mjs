import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three/webgpu'
import {fitStudioMaterials,followChest} from '../model/live/studio.mjs'

test('the lowered studio keeps both gloves inside the shadow frustum and resets on standing or avatar change',()=>{
 const fill=new T.RectAreaLight(),hemi=new T.HemisphereLight(),proxy=new T.SpotLight(0xffffff,0,3.5,.665)
 proxy.position.set(-.87,2.36,1.34)
 proxy.updateMatrixWorld()
 const follow=followChest(fill,hemi,proxy),chest=new T.Bone()
 function aim(y,z){
  chest.position.set(0,y,z)
  follow(chest)
  return hemi.groundColor.r
 }
 assert.equal(aim(1.313,0),1)
 assert.equal(aim(.8,0),1)
 const mixed=aim(.85,.65)
 assert.ok(mixed>1&&mixed<2.5)
 assert.equal(aim(.537,1.137),2.5)
 proxy.shadow.updateMatrices(proxy)
 for(const x of [-.30,.30])for(const z of [1.18,1.44]){
  const v=new T.Vector3(x,.01,z).project(proxy.shadow.camera)
  assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<.95)
 }
 assert.equal(aim(1.313,0),1)
 aim(.537,1.137)
 follow(null)
 assert.equal(hemi.groundColor.r,1)
 assert.deepEqual(fill.position.toArray(),[.82,1.91,.85])
 assert.deepEqual(proxy.target.position.toArray(),[0,1.12,0])
})

function uniforms(node, type) {
  const values = new Set()
  node.traverse(n => {
    if (n.isUniformNode && n.value instanceof type) values.add(n.value)
  })
  return [...values]
}

// Read the two real patches, including vertices on the shared atlas seam.
// Simulate an exporter reversing the vertex order without changing the mesh.
function eyeMeshes(legacy, reverse) {
  const name=legacy?'S18-Live.vrm':'S18-Live-1.0.vrm'
  const bytes=readFileSync(new URL('../live/'+name,import.meta.url))
  const end=20+bytes.readUInt32LE(12)
  const doc=JSON.parse(bytes.subarray(20,end))
  function read(index) {
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView]
    const size={VEC2:2,VEC3:3,SCALAR:1}[a.type]
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
    const offset=bytes.byteOffset+end+8+(v.byteOffset??0)+(a.byteOffset??0)
    const src=new Type(bytes.buffer,offset,size*a.count)
    if(!reverse||size===1)return new T.BufferAttribute(src.slice(),size)
    return new T.BufferAttribute(src.map((_,i)=>src[(a.count-1-Math.floor(i/size))*size+i%size]),size)
  }
  function mesh(name) {
    const info=doc.meshes.find(m=>m.name===name),p=info.primitives[0]
    const g=new T.BufferGeometry()
    g.setAttribute('position',read(p.attributes.POSITION))
    g.setAttribute('normal',read(p.attributes.NORMAL))
    g.setAttribute('uv',read(p.attributes.TEXCOORD_0))
    const indices=read(p.indices)
    if(reverse)indices.array=indices.array.map(i=>g.attributes.position.count-1-i)
    g.setIndex(indices)
    g.morphTargetsRelative=true
    g.morphAttributes.position=p.targets.map(({POSITION},i)=>{
      const a=read(POSITION)
      a.name=info.extras.targetNames[i]
      return a
    })
    const m=new T.Mesh(g,new T.MeshStandardMaterial({name,map:new T.Texture()}))
    m.name=name
    return m
  }
  return [mesh('Eyes'),mesh('Eyelids')]
}

// Match the rest frames of both S18 exports after VRM0 rotation.
function fixture(legacy, {reverse=false, mismatch=false}={}) {
  const root = new T.Group()
  const bone = name=>root.getObjectByName(name)
  for (const [name,x,y,z] of [
    ['head',0,1.592,.019],['upperChest',0,1.313,-.011],
    ['leftUpperArm',.187,1.394,-.007],['leftLowerArm',.19,1.15,-.007],
    ['rightUpperArm',-.187,1.394,-.007],['rightLowerArm',-.19,1.15,-.007]
  ]) {
    const joint = new T.Bone()
    joint.name = name
    joint.position.set(x,y,z)
    if (legacy) joint.rotation.y = Math.PI
    root.add(joint)
  }
  function mesh(name,count,keys=[]) {
    const geometry = new T.BufferGeometry()
    for (const [attr,size] of [['position',3],['normal',3],['uv',2],['uv1',2]]) {
      geometry.setAttribute(attr,new T.BufferAttribute(new Float32Array(count*size).fill(.5),size))
    }
    const m = new T.Mesh(geometry,new T.MeshStandardMaterial({
      name:name==='Suit'?'Bicolor':name, map:new T.Texture()
    }))
    m.name=name
    m.morphTargetDictionary=Object.fromEntries(keys.map((k,i)=>[k,i]))
    m.morphTargetInfluences=keys.map(()=>0)
    root.add(m)
    return m
  }
  const hood=mesh('Hood',3,['jaw25','jaw50','jaw75','open']), suit=mesh('Suit',3)
  const [eyes,lids]=eyeMeshes(legacy,reverse)
  if(mismatch)eyes.geometry.deleteAttribute('uv')
  root.add(eyes,lids)
  const update=fitStudioMaterials(root,legacy,true,bone)
  update()
  return {hood,suit,eyes,lids,update,bone}
}

for (const legacy of [true,false]) {
  test('Iris normals, seam coordinates and lid strips survive reindexing (legacy='+legacy+')',()=>{
    const a=fixture(legacy),b=fixture(legacy,{reverse:true})
    for(const [part,attr] of [['eyes','irisLocal'],['eyes','normal'],['lids','fromLidEdge']]){
      const src=a[part].geometry.attributes[attr],dst=b[part].geometry.attributes[attr]
      for(let i=0;i<src.count;i++)for(let k=0;k<src.itemSize;k++){
        assert.equal(src.getComponent(i,k),dst.getComponent(src.count-1-i,k))
      }
    }
    const {irisLocal,normal}=a.eyes.geometry.attributes
    for(const [index,side] of [[512,0],[1537,1]]) {
      assert.equal(irisLocal.getZ(index),side)
      assert.equal(irisLocal.getX(index),0)
      assert.equal(irisLocal.getY(index),0)
      assert.equal(normal.getZ(index),legacy?-1:1)
    }
    assert.equal(irisLocal.getX(40),19.5)
    assert.equal(irisLocal.getX(1025),-19.5)
  })
  test('S18 '+(legacy?'0.x':'1.0')+' tracks each eyelid, jaw and arm independently',()=>{
    const {hood,suit,eyes,lids,update,bone}=fixture(legacy)
    const [blink]=uniforms(eyes.material.colorNode,T.Vector2)
    const [jaw]=uniforms(hood.material.outputNode,T.Vector3)
    const arms=uniforms(suit.material.outputNode,T.Vector4)
    assert.equal(arms.length,2)
    assert.ok(arms.every(v=>v.w>.95))
    assert.ok(jaw.z>.1)
    assert.equal(lids.geometry.attributes.fromLidEdge.count,4692)
    assert.equal(eyes.material.map.colorSpace,T.SRGBColorSpace)
    const rest=jaw.clone()
    lids.morphTargetInfluences[0]=.8
    hood.morphTargetInfluences[3]=1
    bone('leftLowerArm').position.set(.428,1.42,.024)
    update()
    assert.deepEqual(blink.toArray(),[0,.8])
    assert.ok(jaw.y<rest.y && jaw.z<rest.z)
    assert.ok(arms.find(v=>v.x>0).w<.05)
    assert.ok(arms.find(v=>v.x<0).w>.95)
    lids.morphTargetInfluences.splice(0,2,0,.4)
    bone('head').rotation.y+=.5
    bone('leftUpperArm').position.y+=.035
    bone('leftLowerArm').position.set(.187,1.674,-.007)
    update()
    assert.deepEqual(blink.toArray(),[.4,0])
    assert.ok(jaw.x>.03)
    assert.equal(arms.find(v=>v.x>0).w,0)
  })
}
test('a different eye topology keeps its original textures and eyelids',()=>{
  const {eyes,lids}=fixture(false,{mismatch:true})
  assert.ok(eyes.material.isMeshStandardMaterial)
  assert.equal(lids.geometry.getAttribute('fromLidEdge'),undefined)
})
