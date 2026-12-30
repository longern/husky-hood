// Offline only. The paired S18 exports share their paint, unwrap and vertex
// order. Keep a single published VRM 1.0 and use the uncoated paint in the
// compatibility export when generating another finish, Shiba or MToon.
import {readFile} from 'node:fs/promises'
import {PNG} from 'pngjs'

const live=file=>new URL('../../live/'+file,import.meta.url)
function unpack(bytes){
  const end=20+bytes.readUInt32LE(12)
  const doc=JSON.parse(bytes.subarray(20,end)),bin=bytes.subarray(end+8)
  const views=doc.bufferViews.map(({byteOffset=0,byteLength})=>bin.subarray(byteOffset,byteOffset+byteLength))
  return {doc,views}
}

export async function sourceS18(source=live('S18-Live-1.0.vrm')){
  const {doc,views}=unpack(await readFile(source))
  if(doc.extensions.VRMC_vrm.meta.name!=='S18 Husky • Live'||doc.buffers.length!==1)throw Error('Expected S18 Live')
  // Derived finishes get their own bindings when the release is packaged.
  if(doc.extras)delete doc.extras['men.pupplay.avatar']
  const cut=doc.images.findIndex(img=>img.name==='Hood finish')
  if(cut<0)return {doc,views}
  const stock=unpack(await readFile(live('S18-Live.vrm')))
  const attribute=(d,key,name='Suit')=>d.accessors[d.meshes.find(m=>m.name===name).primitives[0].attributes[key]].bufferView
  const indices=(d,name)=>d.accessors[d.meshes.find(m=>m.name===name).primitives[0].indices].bufferView
  const parts=['Suit','Tail','Hood']
  if(doc.images[cut-1]?.name!=='Suit AO'||cut!==stock.doc.images.length+1||
    !parts.every(name=>views[indices(doc,name)].equals(stock.views[indices(stock.doc,name)]))){
    throw Error('The two S18 exports must have the same base paint and topology')
  }
  // All newly baked maps, contact UVs and gaze normals are appended, never
  // interleaved with the geometry. Reject a mismatched export before reuse.
  const n=doc.images[cut].bufferView
  const count=doc.accessors.findIndex(a=>a.bufferView>=n)
  if(count<0||doc.accessors.slice(count).some(a=>!(a.bufferView>=n)))throw Error('Unexpected S18 layout')
  for(const {primitives:[part],name} of doc.meshes){
    if(part.attributes.TEXCOORD_1>=count)delete part.attributes.TEXCOORD_1
    if(name==='Eyes')for(const target of part.targets)if(target.NORMAL>=count)delete target.NORMAL
  }
  doc.accessors.length=count
  doc.bufferViews.length=views.length=n
  doc.images.length=doc.textures.length=cut
  views[attribute(doc,'TEXCOORD_0')]=stock.views[attribute(stock.doc,'TEXCOORD_0')]
  for(const name of parts)views[attribute(doc,'TEXCOORD_1',name)]=stock.views[attribute(stock.doc,'TEXCOORD_1',name)]
  for(const image of stock.doc.images){
    const dest=doc.images.find(i=>i.name===image.name)
    const data=stock.views[image.bufferView]
    if(image.name!=='Bicolor')views[dest.bufferView]=data
    else{
      // portable.py splits the final row of this palette from its AO ramp.
      const {width,data:rgba}=PNG.sync.read(data)
      views[dest.bufferView]=PNG.sync.write({width,height:1,data:rgba.subarray(-4*width)},{colorType:2})
    }
  }
  // The unpadded 0.x sole is the master for sibling exports. Undo its
  // half turn about Y to recover the 1.0 rest frame, including normals.
  const sole=d=>d.meshes.find(m=>m.name==='Outsole').primitives[0]
  const fields=p=>({...p.attributes,indices:p.indices})
  if(doc.materials[sole(doc).material].name==='Paw sole'){
    const base=fields(sole(stock.doc))
    for(const [key,i] of Object.entries(fields(sole(doc)))){
      const dst=doc.accessors[i],src=stock.doc.accessors[base[key]]
      const data=Buffer.from(stock.views[src.bufferView])
      if(key==='POSITION'||key==='NORMAL'){
        for(let offset=0;offset<data.length;offset+=12){
          data.writeFloatLE(-data.readFloatLE(offset),offset)
          data.writeFloatLE(-data.readFloatLE(offset+8),offset+8)
        }
      }
      dst.count=src.count
      views[dst.bufferView]=data
    }
    sole(doc).material=sole(stock.doc).material
  }
  doc.materials=stock.doc.materials
  for(const m of doc.materials){
    if(m.name==='Bicolor'||m.name==='Hood')m.pbrMetallicRoughness.baseColorFactor=[.85,.85,.85,1]
    if(m.name==='Bicolor'){
      m.pbrMetallicRoughness.roughnessFactor=.31
      m.occlusionTexture={index:cut-1}
    }
  }
  return {doc,views}
}

// Keep the original data order, including the suit bake boundaries. Raw
// attribute and sparse morph data pass through without reinterpretation.
export function packS18({doc,views}){
  function pad(buffer,fill=0){
    return Buffer.concat([buffer,Buffer.alloc((-buffer.length)&3,fill)])
  }
  const words=(...values)=>Buffer.from(Uint32Array.from(values).buffer)
  const order=views.map((_,i)=>i).sort((a,b)=>
    (doc.bufferViews[a].byteOffset??Infinity)-(doc.bufferViews[b].byteOffset??Infinity))
  let offset=0
  const payload=Buffer.concat(order.map(i=>{
    Object.assign(doc.bufferViews[i],{byteOffset:offset,byteLength:views[i].length})
    const data=pad(views[i])
    offset+=data.length
    return data
  }))
  doc.buffers[0].byteLength=payload.length
  const {flexBake,axillaBake}=doc.meshes.find(m=>m.name==='Suit').extras
  for(const block of [flexBake,axillaBake])block.bytes=doc.bufferViews[block.views].byteOffset
  const json=pad(Buffer.from(JSON.stringify(doc,(_,v)=>Object.is(v,-0)?JSON.rawJSON('-0'):v)),32)
  const header=words(0x46546c67,2,28+json.length+payload.length,json.length,0x4e4f534a)
  return Buffer.concat([header,json,words(payload.length,0x004e4942),payload])
}
