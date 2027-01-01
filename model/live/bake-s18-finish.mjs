// Bake the portable S18 finish once for both preview and download.
import {writeFile,mkdir} from 'node:fs/promises'
import {execFile,execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {sourceS18,packS18} from './s18-source.mjs'
import {dirname,resolve} from 'node:path'
import {PNG} from 'pngjs'
import {finish,contactWeights,gazeNormals,noseGrain,smooth} from './s18-surface.mjs'
import {depositedCoat,filmSlopes,reliefLayout,suitPigment} from './s18-coat.mjs'

const output=resolve(process.argv[2]??'build/live/S18-Live-1.0.vrm')
const {doc,views}=await sourceS18()
const part=name=>doc.meshes.find(m=>m.name===name).primitives[0]
const material=name=>doc.materials.find(m=>m.name===name)
const pbr=name=>material(name).pbrMetallicRoughness
const imageView=name=>doc.images[doc.textures[pbr(name).baseColorTexture.index].source].bufferView
const pixels=name=>PNG.sync.read(views[imageView(name)])
function encode(image,options={}){
  // The numerical images have no alpha. Do not composite their RGB values
  // over white when pngjs converts the RGBA work buffer to an RGB PNG.
  for(let j=3;j<image.data.length;j+=4)image.data[j]=255
  return PNG.sync.write(image,{colorType:2,...options})
}
const bytes=x=>Math.round(255*Math.max(0,Math.min(1,x)))
const mix=(a,b,t)=>a+t*(b-a)
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const srgb=x=>bytes(x<.0031308?12.92*x:1.055*x**(1/2.4)-.055)

// Use the same linear reflectance on both atlases. The source grey sits
// between the black trim and silver spray. Fade its coverage in exposure
// stops so the transition into ivory stays smooth. Grain goes on last.
function paintLayer(image,white,factors){
  const charcoal=finish.charcoalRGB.map((v,k)=>linear[v]/factors[k])
  const sprayTint=[1.01,.94,.865],coat=[0,0,0]
  return (i,albedo,pale,feather,density,mask=1)=>{
    for(let k=0;k<3;k++){
      coat[k]=(albedo[k]+feather*sprayTint[k])*mix(finish.dark[k],white[k],pale)
    }
    const g=coat[1]*factors[1]
    const stops=Math.log2(Math.max(1,g/.10))
    const coverage=mask*smooth(.035,.07,g)*smooth(2,0,stops)
    for(let k=0;k<3;k++)image.data[i+k]=srgb(mix(coat[k],charcoal[k],coverage)*density)
  }
}

function dense(name,field){
  const primitive=part(name)
  const a=doc.accessors[field==='indices'?primitive.indices:primitive.attributes[field]]
  const view=views[a.bufferView],Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
  if(doc.bufferViews[a.bufferView].byteStride||a.sparse||!Type)throw Error('Unexpected source layout')
  return new Type(view.buffer,view.byteOffset+(a.byteOffset??0),a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type]))
}

function texture(name,image,texCoord=0,sampler=0,options){
  const bufferView=views.push(encode(image,options))-1
  doc.bufferViews.push({buffer:0})
  const source=doc.images.push({name,mimeType:'image/png',bufferView})-1
  const index=doc.textures.push({source,sampler})-1
  return {index,texCoord}
}

// Reuse the original UV islands and extrude the numerical maps into their
// gutters. Coordinates from the rest mesh follow every expression and bone.
function raster(name,uv,w,h,visit,images){
  const indices=dense(name,'indices')
  const seen=new Uint8Array(w*h)
  for(let f=0;f<indices.length;f+=3){
    const a=indices[f],b=indices[f+1],c=indices[f+2]
    const ax=uv[2*a]*w,ay=uv[2*a+1]*h,bx=uv[2*b]*w,by=uv[2*b+1]*h,cx=uv[2*c]*w,cy=uv[2*c+1]*h
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    if(Math.abs(det)<1e-7)continue
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w,Math.ceil(Math.max(ax,bx,cx)))
    const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h,Math.ceil(Math.max(ay,by,cy)))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-ax,dy=y+.5-ay,i=y*w+x
      const u=((cy-ay)*dx-(cx-ax)*dy)/det,v=((bx-ax)*dy-(by-ay)*dx)/det
      if(u<0||v<0||u+v>1||seen[i])continue
      visit(4*i,(data,stride=1,k=0)=>(1-u-v)*data[stride*a+k]+u*data[stride*b+k]+v*data[stride*c+k],a)
      seen[i]=1
    }
  }
  const banks=images.map(p=>new Uint32Array(p.data.buffer,p.data.byteOffset,w*h))
  for(let pass=1;pass<=5;pass++)for(let i=0;i<w*h;i++){
    if(!seen[i]||seen[i]>pass)continue
    for(const j of [i-w,i+w,i-1,i+1]){
      if(j<0||j>=seen.length||seen[j]||Math.abs(i%w-j%w)>1)continue
      seen[j]=pass+1
      for(const data of banks)data[j]=data[i]
    }
  }
}

// U already selects pigment. Its white plateau has room for a little
// variation in the thickness of the finish. V remains the visibility
// lookup. The independent repeating UV set carries the finer relief.
function garment(){
  const palette=pixels('Bicolor'),width=1026
  const color=new PNG({width,height:1}),orm=new PNG({width,height:1})
  const uv=dense('Suit','TEXCOORD_0'),p=dense('Suit','POSITION')
  const ao=contactWeights('Suit',p.length/3)
  const base=pbr('Bicolor'),factor=base.baseColorFactor[1],coat={}
  const paint=paintLayer(color,finish.suit,base.baseColorFactor)
  for(let i=0;i<ao.length;i++){
    const x=p[3*i]*1000,y=p[3*i+1]*1000,z=p[3*i+2]*1000
    const u=suitPigment(x,y,z,uv[2*i])
    depositedCoat(coat,x,y,z,1)
    const density=Math.tanh(.78*coat.coverage)
    // Silver covers a broad area. Keep the stronger overspray at the
    // ivory boundary and preserve the existing collar match.
    const mist=mix(.18,1,Math.max(smooth(.612,.647,u),smooth(1430,1488,y)))
    const edge=mist*smooth(.562,.63,u)*(1-smooth(.63,.705,u))
    uv[2*i]=mix(u+coat.overspray*.078*edge,.75+.020*density,smooth(.672,.709,u))
    // Invert the stock visibility ramp in portable.py at texel centres.
    // Replace the anatomical bands; multiplying them would shade twice.
    uv[2*i+1]=(.5+63*Math.max(0,1-ao[i]/.955)**(1/1.7))/64
  }
  for(let i=0;i<width;i++){
    const u=(i+.5)/width,t=Math.max(0,Math.min(palette.width-1.01,u*palette.width-.5))
    const j=Math.floor(t)
    const at=k=>mix(linear[palette.data[4*j+k]],linear[palette.data[4*j+4+k]],t-j)
    const albedo=[at(0),at(1),at(2)]
    const g=albedo[1]*factor,w=smooth(.155,.54,g),edge=smooth(.082,.61,g)
    const feather=.48*4*edge*(1-edge)*(edge-.5)*.155/factor
    const density=smooth(.637,.70,u)*smooth(.812,.773,u)*Math.max(-1,Math.min(1,(u-.75)/.020))
    paint(4*i,albedo,w,feather,1+.029*density)
    orm.data.set([255,bytes(mix(finish.charcoal,finish.white,w)-.049*density),0,255],4*i)
  }
  views[imageView('Bicolor')]=encode(color)
  base.metallicRoughnessTexture=texture('Suit finish',orm)
  base.roughnessFactor=1
  material('Bicolor').normalTexture=surfaceDetail()
}

function shell(){
  const mat=material('Hood'),base=pbr('Hood'),factor=base.baseColorFactor[1]
  const color=pixels('Hood'),{width,height}=color
  const paint=paintLayer(color,finish.shell,base.baseColorFactor)
  const orm=new PNG({width,height}),r=orm.data
  const p=dense('Hood','POSITION'),uv=dense('Hood','TEXCOORD_0'),grain=dense('Hood','TEXCOORD_1')
  const ao=contactWeights('Hood',p.length/3)
  const layout=reliefLayout(uv,dense('Hood','indices'),width)
  const {size,rgba}=noseGrain()
  const tile=t=>t*finish.noseTiles*size
  const coat={},albedo=[0,0,0]
  // White represents an unoccluded, non-metallic surface.
  for(let i=0;i<r.length;i+=4){
    r[i]=255
    r[i+1]=bytes(finish.charcoal)
  }
  raster('Hood',uv,width,height,(i,sample,vertex)=>{
    const x=sample(p,3),y=sample(p,3,1),z=sample(p,3,2)
    r[i]=bytes(1-.94*sample(ao))
    for(let k=0;k<3;k++)albedo[k]=linear[color.data[i+k]]
    const g=albedo[1]*factor
    const w=smooth(.155,.54,g)
    const nose=smooth(.217,.236,z)*smooth(.138,.049,g)*smooth(1.583,1.595,y)
    depositedCoat(coat,x*1000,y*1000,z*1000,w)
    // Only the transition has feather. Use the same rest-space boundaries
    // as the airbrush, and keep the existing single-colour lacquer gain.
    const edge=smooth(.082,.61,g)
    const spray=(1-smooth(.172,.22,z))*smooth(1.583,1.662,y)*(1-smooth(1.763,1.805,y))
    const feather=spray*4*edge*(1-edge)*((edge-.5)*.155+coat.overspray)/factor
    const pale=w*(1-smooth(.115,.20,(albedo[0]-albedo[2])*factor))
    // Exclude the coloured inner ears and the separate nose / lip finish.
    const neutral=1-smooth(.022,.060,Math.abs(albedo[0]-albedo[2])*factor)
    const mask=neutral*(1-smooth(.168,.202,z))
    paint(i,albedo,pale,feather,coat.pigment,mask)
    let rough=mix(finish.charcoal,finish.white,w)+coat.roughness
    if(nose){
      const x=tile(sample(grain,2)),y=tile(sample(grain,2,1))
      const h=filtered(rgba,size,x,y,size*finish.noseTiles*17/width,2)/255-.56
      const data=color.data
      const grey=.26*linear[data[i]]+.64*linear[data[i+1]]+.1*linear[data[i+2]]
      for(let k=0;k<3;k++){
        const col=linear[data[i+k]],black=mix(col,grey,.85)*(.94+h*.24)
        data[i+k]=srgb(mix(col,black,nose))
      }
      rough=mix(rough,finish.nose-h*.12,nose)
      layout.mark(i/4,vertex,bytes(nose))
    }
    r[i+1]=bytes(rough)
  },[color,orm,layout])
  views[imageView('Hood')]=encode(color)
  base.metallicRoughnessTexture=texture('Hood finish',orm)
  base.roughnessFactor=1
  mat.occlusionTexture=base.metallicRoughnessTexture
  mat.normalTexture=surfaceDetail(layout.pack(grain),rgba,size)
}

// The printed and moulded details are finer than a texel in the atlas.
// Integrate them over the footprint instead of point-sampling a ridge.
function filtered(rgba,tile,x,y,step,channel){
  let sum=0
  const count=Math.ceil(step)
  for(let i=0;i<count;i++)for(let j=0;j<count;j++){
    const u=Math.floor(x+((i+.5)/count-.5)*step+tile)%tile
    const v=Math.floor(y+((j+.5)/count-.5)*step+tile)%tile
    sum+=rgba[(v*tile+u)*4+channel]
  }
  return sum/(count*count)
}

function surfaceDetail(layout,rgba,tile){
  const side=256,cells=layout?8:2,n=cells*side
  const normal=new PNG({width:n,height:n}),data=normal.data
  const period=layout?55*17*layout.span/layout.width/cells:80
  const {size,micro,dx,dy}=filmSlopes(side,period)
  function write(x,y,extraX=0,extraY=0,nose=0){
    const j=(y%side)*side+x%side,i=(y*n+x)*4
    const k=(y%size)*size+x%size
    const gain=layout ? .91 : .88
    const a=micro.dx[j]*gain+dx[k]*(1-nose)+extraX
    const b=micro.dy[j]*gain+dy[k]*(1-nose)+extraY
    const inv=.5/Math.sqrt(1+a*a+b*b)
    data[i]=bytes(.5+a*inv)
    data[i+1]=bytes(.5+b*inv)
    data[i+2]=bytes(.5+inv)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)write(x,y)
  if(layout){
    const {span,width,mask,patches}=layout
    const texel=span/n,scale=17*finish.noseTiles*tile/width
    for(const {x:u,y:v,nose:[l,t,r,b],id} of patches){
      for(let y=Math.max(0,Math.floor((t+v)/texel));y<Math.min(n,(b+v)/texel);y++)
        for(let x=Math.max(0,Math.floor((l+u)/texel));x<Math.min(n,(r+u)/texel);x++){
          const s=(x+.5)*texel-u,q=(y+.5)*texel-v
          const point=mask[Math.floor(q)*width+Math.floor(s)]
          if(!point||point>>>8!==id)continue
          const bump=c=>(filtered(rgba,tile,s*scale,q*scale,texel*scale,c)/127.5-1)*.218*(point&255)/255
          write(x,y,bump(0),bump(1),(point&255)/255)
        }
    }
    return texture('Hood relief',normal,1,0,{filterType:0,deflateStrategy:0})
  }
  // Expand the repeat period while retaining the original grain pitch.
  for(const name of ['Suit','Tail']){
    const uv=dense(name,'TEXCOORD_1')
    for(let i=0;i<uv.length;i++)uv[i]/=cells
  }
  const {index}=material('Bicolor').normalTexture
  views[doc.images[doc.textures[index].source].bufferView]=encode(normal)
  return {index,texCoord:1}
}

function print(){
  // Regenerate the iris layer before the ink and highlights are flattened.
  const source=fileURLToPath(new URL('./iris.py',import.meta.url))
  const image=PNG.sync.read(execFileSync('python3',[source])),{width,height,data}=image
  for(let i=0;i<data.length;i+=4){
    const u=(i/4%width+.5)/width,v=(Math.floor(i/4/width)+.5)/height
    const gain=u<.5?finish.amber:finish.blue
    const x=(2*u%1-.5)*39,y=(.5-v)*30+.14*x
    const ink=.52+.48*smooth(3.5,5.3,Math.hypot(x,y))
    for(let k=0;k<3;k++)data[i+k]=srgb(linear[data[i+k]]*gain[k]*ink)
  }
  views[imageView('Eyes')]=encode(image)
  pbr('Eyes').roughnessFactor=finish.pvc
  pbr('Enamel').roughnessFactor=.37
  pbr('Oral').roughnessFactor=.45
}
// A second UV set indexes a shared single-row occlusion lookup. The primary
// atlas only encodes ink. Use the least occluded sample across expressions,
// so a moving tongue or an eyelid never inherits the closed-pose shadow.
function occlusion(){
  const map=new PNG({width:256,height:1})
  for(let i=0;i<256;i++)map.data.set([255-i,255-i,255-i,255],4*i)
  const bufferView=views.push(encode(map))-1
  doc.bufferViews.push({buffer:0})
  const source=doc.images.push({name:'Accessibility',mimeType:'image/png',bufferView})-1
  const index=doc.textures.push({source,sampler:0})-1
  for(const mesh of doc.meshes){
    const p=mesh.primitives[0],m=doc.materials[p.material]
    if(!['Oral','Enamel','Eyes','Lids'].includes(m.name))continue
    const count=doc.accessors[p.attributes.POSITION].count
    const values=contactWeights(mesh.name,count)
    if(!values.some(v=>v>0)||p.attributes.TEXCOORD_1!==undefined)throw Error('Rebake visibility for '+mesh.name)
    const uv=new Uint16Array(2*count)
    for(let i=0;i<count;i++)uv.set([Math.round((.5+values[i]*255)*65535/256),32768],2*i)
    const bufferView=views.push(Buffer.from(uv.buffer))-1
    doc.bufferViews.push({buffer:0,target:34962})
    p.attributes.TEXCOORD_1=doc.accessors.push({bufferView,count,type:'VEC2',componentType:5123,normalized:true})-1
    m.occlusionTexture={index,texCoord:1}
  }
}

// Morph normals on the cylindrical eye print. Area-weighted face normals
// are recomputed only here, so a player's specular reflection stays fixed
// on the PVC when the printed pupil is driven by the four gaze channels.
function sheetNormals(){
  const mesh=doc.meshes.find(m=>m.name==='Eyes')
  const p=mesh.primitives[0],faces=dense('Eyes','indices')
  const pos=dense('Eyes','POSITION'),norm=dense('Eyes','NORMAL')
  for(const [i,target] of p.targets.entries()){
    const a=doc.accessors[target.POSITION],view=views[a.bufferView]
    if(a.sparse||a.count*3!==pos.length||a.componentType!==5126)throw Error('Unexpected eye layout')
    const delta=new Float32Array(view.buffer,view.byteOffset+(a.byteOffset??0),pos.length)
    const normals=mesh.extras.targetNames[i].startsWith('look')?
      gazeNormals(pos,norm,delta,faces):new Float32Array(norm.length)
    const bufferView=views.push(Buffer.from(normals.buffer))-1
    doc.bufferViews.push({buffer:0,target:34962})
    target.NORMAL=doc.accessors.push({bufferView,type:'VEC3',componentType:5126,count:a.count})-1
  }
}

// Keep the outsole on its existing skin and primitive. The hands still use Ink.
async function pawSole(){
  const p=part('Outsole')
  const fields={...p.attributes,indices:p.indices}
  const data={}
  for(const [name,i] of Object.entries(fields)){
    const a=doc.accessors[i]
    if(a.byteOffset||a.sparse||doc.bufferViews[a.bufferView].byteStride)throw Error('Unexpected outsole layout')
    data[name]=views[a.bufferView].toString('base64')
  }
  const script=fileURLToPath(new URL('./paw_sole.py',import.meta.url))
  const result=await new Promise((resolve,reject)=>{
    const proc=execFile('python3',[script],{maxBuffer:4*1024*1024},(e,out)=>e?reject(e):resolve(out))
    proc.stdin.on('error',reject)
    proc.stdin.end(JSON.stringify(data))
  })
  const baked=JSON.parse(result)
  const buffer=name=>Buffer.from(baked[name],'base64')
  const count=Buffer.byteLength(baked.POSITION,'base64')/12
  for(const [name,i] of Object.entries(fields)){
    const a=doc.accessors[i]
    const bytes=views[a.bufferView]=buffer(name)
    a.count=name==='indices'?bytes.length/2:count
  }
  const map=name=>texture(name,PNG.sync.read(buffer(name)))
  const baseColorTexture=map('Sole paint'),orm=map('Sole finish')
  p.material=doc.materials.push({name:'Paw sole',occlusionTexture:orm,pbrMetallicRoughness:{
    metallicFactor:0,baseColorTexture,metallicRoughnessTexture:orm
  }})-1
}

shell()
garment()
print()
occlusion()
sheetNormals()
await pawSole()

const bytesOut=packS18({doc,views})
await mkdir(dirname(output),{recursive:true})
await writeFile(output,bytesOut)
console.log(output,bytesOut.length,'bytes')
