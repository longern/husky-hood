// Build the standalone Shiba VRM once. This script never runs in the player.
// Run node model/live/shiba.mjs after updating the source VRM.
import {writeFile} from 'node:fs/promises'
import {packS18,sourceS18} from './s18-source.mjs'
import {PNG} from 'pngjs'

const shibaName='S18 Shiba • Live'
const smooth=(lo,hi,x)=>{
 const v=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
 return v*v*(3-2*v)
}
const blend=(a,b,t)=>a+t*(b-a)

function shape(x,y,z){
 // Keep the eyelid stack, collar and zipper fixed. Shorten the snout and
 // the whole oral cavity together, including the tongue in its open pose.
 const u=Math.abs(x)
 const cheek=smooth(.054,.104,u)*Math.exp(-(((y-1.655)/.078)**2+((z-.052)/.095)**2))
 const ear=smooth(1.795,1.88,y)
 const muzzle=smooth(.156,.227,z)
 return [x+Math.sign(x)*(.012*cheek+.007*ear)+.055*x*muzzle,
  y-.012*ear,z+.006*ear-.188*Math.max(0,z-.155)*smooth(.155,.189,z)]
}

// The same map acts on the base mesh and expression endpoints. Use the
// local Jacobian for tangents and its inverse transpose for normals.
function gradient(x,y,z,q){
 const e=.00001,dx=shape(x+e,y,z),dy=shape(x,y+e,z),dz=shape(x,y,z+e)
 return [(dx[0]-q[0])/e,(dy[0]-q[0])/e,(dz[0]-q[0])/e,(dy[1]-q[1])/e,(dy[2]-q[2])/e,(dz[2]-q[2])/e]
}
function direction([a,b,c,d,e,f],x,y,z,tangent=false){
 const nx=tangent?a*x+b*y+c*z:x/a
 const nz=tangent?e*y+f*z:(z-nx*c)/f
 const ny=tangent?d*y:(y-nx*b-nz*e)/d
 const len=Math.hypot(nx,ny,nz)||1
 return [nx/len,ny/len,nz/len]
}

function reshape(doc,bytes,start){
 const view=(idx,count,Type=Float32Array)=>new Type(bytes,start+doc.bufferViews[idx].byteOffset,count)
 function dense(i,n=3){
  const a=doc.accessors[i]
  return view(a.bufferView,n*a.count)
 }
 function changes(i){
  const a=doc.accessors[i],{indices,values,count}=a.sparse??a
  const index=indices?view(indices.bufferView,count,indices.componentType===5123?Uint16Array:Uint32Array):null
  const data=values?view(values.bufferView,3*count):dense(i)
  return {a,count,index,data}
 }
 function bounds(a){
  a.min=[Infinity,Infinity,Infinity]
  a.max=[-Infinity,-Infinity,-Infinity]
 }
 function extend(a,p,i){
  for(let j=0;j<3;j++){
   a.min[j]=Math.min(a.min[j],p[i+j])
   a.max[j]=Math.max(a.max[j],p[i+j])
  }
 }
 for(const mesh of doc.meshes){
  if(!['Hood','Mouth','Upper teeth','Upper gums','Lower teeth','Lower gums','Tongue'].includes(mesh.name))continue
  const {attributes,targets}=mesh.primitives[0]
  const p=dense(attributes.POSITION),normal=dense(attributes.NORMAL)
  const a=doc.accessors[attributes.POSITION]
  const tangent=attributes.TANGENT!==undefined?dense(attributes.TANGENT,4):null
  const points=p.slice(),normals=normal.slice()
  bounds(a)
  for(let i=0;i<p.length;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2],q=shape(x,y,z),g=gradient(x,y,z,q)
   normals.set(direction(g,normal[i],normal[i+1],normal[i+2]),i)
   if(tangent){
    const j=i/3*4
    tangent.set(direction(g,tangent[j],tangent[j+1],tangent[j+2],true),j)
   }
   points.set(q,i)
   extend(a,points,i)
  }
  // Position and normal sparse accessors cover different sets of vertices.
  const lookup=new Int32Array(a.count)
  for(const target of targets??[]){
   const {a:delta,index,data:v,count}=changes(target.POSITION)
   const n=changes(target.NORMAL)
   if(index){
    lookup.fill(-1)
    for(let k=0;k<count;k++)lookup[index[k]]=3*k
   }
   for(let k=0;k<n.count;k++){
    const vertex=n.index?n.index[k]:k,i=3*vertex,j=3*k,t=index?lookup[vertex]:i
    const x=p[i]+(t<0?0:v[t]),y=p[i+1]+(t<0?0:v[t+1]),z=p[i+2]+(t<0?0:v[t+2])
    const g=gradient(x,y,z,shape(x,y,z))
    const q=direction(g,normal[i]+n.data[j],normal[i+1]+n.data[j+1],normal[i+2]+n.data[j+2])
    for(let c=0;c<3;c++)n.data[j+c]=q[c]-normals[i+c]
   }
   bounds(delta)
   if(count<delta.count)extend(delta,[0,0,0],0)
   for(let k=0;k<count;k++){
    const i=3*(index?index[k]:k),j=3*k
    const pose=shape(p[i]+v[j],p[i+1]+v[j+1],p[i+2]+v[j+2])
    for(let c=0;c<3;c++)v[j+c]=pose[c]-points[i+c]
    extend(delta,v,j)
   }
  }
  p.set(points)
  normal.set(normals)
 }
}

// Bake the gold bridge of the nose in 3D, across the hood's UV islands.
// The eye seats and black nose retain the details of the original artwork.
function markings(doc,bytes,start,w,h){
 const hood=doc.meshes.find(m=>m.name==='Hood').primitives[0]
 function attr(i,channels,Type=Float32Array){
  const a=doc.accessors[i]
  return new Type(bytes,start+doc.bufferViews[a.bufferView].byteOffset,a.count*channels)
 }
 const p=attr(hood.attributes.POSITION,3),uv=attr(hood.attributes.TEXCOORD_0,2)
 const triangles=attr(hood.indices,1,Uint16Array)
 // Keep the black nose independent of the gold stripe fading into it.
 const amount=new Float32Array(p.length/3),ink=new Float32Array(amount.length),mask=new Int32Array(w*h).fill(-1)
 for(let i=0;i<amount.length;i++){
  const x=Math.abs(p[i*3]),y=p[i*3+1],z=p[i*3+2]
  const width=.012+.015*smooth(.205,.149,z)
  const stripe=smooth(.122,.158,z)*smooth(1.613,1.66,y)*smooth(width+.025,width-.008,x)
  const mouth=smooth(.104,.132,z)*smooth(1.654,1.634,y)
  const brow=smooth(.121,.145,z)*smooth(1.694,1.738,y)*smooth(.077,.057,x)*.55
  amount[i]=Math.max(brow,stripe)
  ink[i]=mouth
 }
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
  const ax=uv[2*a]*w,ay=uv[2*a+1]*h,bx=uv[2*b]*w,by=uv[2*b+1]*h,cx=uv[2*c]*w,cy=uv[2*c+1]*h
  const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
  if(Math.abs(det)<1e-6)continue
  const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx))
  const y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy))
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x+.5-ax,dy=y+.5-ay
   const u=((cy-ay)*dx-(cx-ax)*dy)/det,v=((bx-ax)*dy-(by-ay)*dx)/det
   if(u>=0&&v>=0&&u+v<=1){
    const gold=Math.round(255*((1-u-v)*amount[a]+u*amount[b]+v*amount[c]))
    const black=Math.round(255*((1-u-v)*ink[a]+u*ink[b]+v*ink[c]))
    mask[y*w+x]=gold+(black<<8)
   }
  }
 }
 // Pad the atlas islands for bilinear filtering and the lower mip levels.
 let edge=[]
 for(let i=w;i<mask.length-w;i++){
  if(mask[i]!==-1&&(mask[i-1]===-1||mask[i+1]===-1||mask[i-w]===-1||mask[i+w]===-1))edge.push(i)
 }
 const offsets=[-1,1,-w,w]
 for(let n=0;n<6;n++){
  const next=[]
  for(const i of edge)for(const d of offsets)if(mask[i+d]===-1){
   mask[i+d]=mask[i]
   next.push(i+d)
  }
  edge=next
 }
 return mask
}

function paint(name,data,doc,bytes,start){
 const image=PNG.sync.read(Buffer.from(data))
 const {width:w,height:h}=image
 const rgb=new Uint8ClampedArray(image.data.buffer,image.data.byteOffset,image.data.byteLength)
 const mask=name==='Hood'?markings(doc,bytes,start,w,h):null
 for(let i=0;i<rgb.length;i+=4){
  const r=rgb[i],g=rgb[i+1],b=rgb[i+2]
  if(name==='Eyes'){
   const value=Math.max(r,g,b),light=smooth(147,236,Math.min(r,g,b))
   rgb[i]=blend(value*.59,r,light)
   rgb[i+1]=blend(value*.34,g,light)
   rgb[i+2]=blend(value*.18,b,light)
   continue
  }
  const white=smooth(102,211,r)
  const mark=mask?Math.max(0,mask[i>>2]):0
  const warm=(mark&255)/255
  const ink=(mark>>8)/255*(1-white)
  const tan=smooth(39,103,r),density=smooth(22,45,g)*(1-smooth(7,24,g-r))
  const ivory=white*(1-.89*warm)
  const base=blend(1,.58,smooth(18,50,r-g)) // inner ear
  const mix=base*density*(1-ink)
  const dark=1-.43*ink
  rgb[i]=blend(r*dark,blend(190+26*tan,238,ivory),mix)
  rgb[i+1]=blend(g*dark,blend(125+32*tan,226,ivory),mix)
  rgb[i+2]=blend(b*dark,blend(65+32*tan,210,ivory),mix)
 }
 return PNG.sync.write(image,{colorType:2})
}

function makeShiba(bytes){
 const oldLength=new DataView(bytes).getUint32(12,true),start=28+oldLength
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,oldLength)))
 const meta=doc.extensions.VRMC_vrm.meta
 if(meta.name!=='S18 Husky • Live')throw Error('Expected S18')
 meta.name=shibaName
 const buffer=doc.buffers[0]
 const parts=[],align=n=>(n+3)&~3
 let cursor=0,length=0
 const push=part=>{
  parts.push(part,new Uint8Array(align(part.byteLength)-part.byteLength))
  length+=align(part.byteLength)
 }
 const images=new Map(doc.images.filter(i=>['Bicolor','Hood','Lids','Eyes'].includes(i.name)).map(i=>[i.bufferView,i.name]))
 const updated=new Map()
 for(const [i,name] of images){
  const v=doc.bufferViews[i]
  updated.set(v,paint(name,new Uint8Array(bytes,start+v.byteOffset,v.byteLength),doc,bytes,start))
 }
 reshape(doc,bytes,start)
 // Repack only the four painted images. All buffer indices and rig
 // extensions survive, including sparse suit corrections and spring bones.
 for(const v of [...doc.bufferViews].sort((a,b)=>a.byteOffset-b.byteOffset)){
  const previous=v.byteOffset
  if(updated.has(v)){
   push(new Uint8Array(bytes,start+cursor,previous-cursor))
   cursor=previous+align(v.byteLength)
   v.byteOffset=length
   const part=updated.get(v)
   v.byteLength=part.byteLength
   push(part)
  }else v.byteOffset=length+previous-cursor
 }
 push(new Uint8Array(bytes,start+cursor,buffer.byteLength-cursor))
 buffer.byteLength=length
 // The repainted textures change both offline bake offsets.
 const {flexBake,axillaBake}=doc.meshes.find(m=>m.name==='Suit').extras
 for(const bake of [flexBake,axillaBake])bake.bytes=doc.bufferViews[bake.views].byteOffset
 const json=new TextEncoder().encode(JSON.stringify(doc)),size=align(json.length)
 const header=new Uint32Array([0x46546c67,2,size+28+length,size,0x4e4f534a])
 const bin=new Uint32Array([length,0x004e4942])
 return new Blob([header,json,' '.repeat(size-json.length),bin,...parts],{type:'model/gltf-binary'})
}

const asset=file=>new URL('../../live/'+file,import.meta.url)
const source=packS18(await sourceS18())
const result=makeShiba(source.buffer.slice(source.byteOffset,source.byteOffset+source.length))
await writeFile(asset('S18-Shiba-1.0.vrm'),result.stream())
console.log('S18-Shiba-1.0.vrm',result.size,'bytes')
