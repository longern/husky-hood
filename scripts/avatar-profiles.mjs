// Authoring only. Resolve exporter labels once, against this exact glTF.
// The player never imports this file or uses an avatar's display name.
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import sleeve from '../model/live/arm-poses.json' with {type:'json'}
import elbow from '../model/live/elbow-poses.json' with {type:'json'}
import {profileKey,validFibreCards,validFibreTransport,validPadding} from '../model/live/avatar-profile.mjs'

const tiger={
 torso:[['upperChest',.298],['chest',.271],['spine',.262],['hips',.287]],
 thigh:.227,hand:[.087,.092,.078,.099],highSwing:1.35,separation:.14,
 head:[[0,.076,-.002,.210],[0,.018,.130,.117],[0,-.030,.202,.077],
       [-.135,.036,.004,.121],[.135,.036,.004,.121],
       [-.164,.253,-.014,.094],[.164,.253,-.014,.094]]
}
const dog={
 torso:[['upperChest',.236],['chest',.22],['spine',.21],['hips',.288]],
 thigh:.256,hand:[.08,.08,.069,.095],highSwing:1.35,separation:.134,
 head:[[0,.098,-.005,.197],[0,.015,.121,.126],[0,-.011,.218,.081],
       [-.155,.049,.015,.098],[.155,.049,.015,.098],
       [-.148,.272,-.015,.10],[.148,.272,-.015,.10]]
}
const fitted={
 torso:[['upperChest',.218],['chest',.196],['spine',.194],['hips',.229]],
 thigh:.179,hand:[.054,.055,.052,.066],highSwing:.44,separation:.078,
 head:[[0,.068,-.004,.124],[0,.002,.115,.09],[0,.005,.184,.062],
       [-.062,.184,-.018,.063],[.062,.184,-.018,.063],
       [-.076,.241,-.026,.043],[.076,.241,-.026,.043]]
}
function occluders(){
 return [['left',1],['right',-1]].flatMap(([side,s])=>[
  [[side+'UpperArm',.062],[side+'LowerArm',.048]],
  [['chest',.102,s*.044,-.05,-.006],['upperChest',.105,s*.071,.036,.021]],
  [[side+'UpperLeg',.091],[side+'LowerLeg',.061]]
 ])
}

// The groom exporter owns the display ranges and optical parameters.
// Check its references against the current glTF without rewriting the effect.
function exportedGroom(doc){
 const profile=doc.extras?.[profileKey]
 const entries=profile?.effects?.filter(e=>e.id==='fibre-cards')
 const fur=entries?.[0]
 if(profile?.version!==1||entries?.length!==1||fur.version!==1||!validFibreCards(fur))
  throw Error('Missing or invalid fibre-cards profile. Rebuild the groom before packaging.')
 const primitive=i=>doc.meshes[doc.nodes[i]?.mesh]?.primitives[0]
 for(const [i] of fur.patches){
  const p=primitive(i),a=p?.attributes
  if(!a||!doc.accessors[a.COLOR_0]||!doc.accessors[a.TEXCOORD_0]||!doc.accessors[a.NORMAL]||
     doc.accessors[p.indices]?.count%6!==0||
     (fur.coverage==='vertex-alpha'&&doc.accessors[a.COLOR_0].type!=='VEC4'))
   throw Error('Invalid fibre patch at node '+i)
 }
 const t=fur.transport,bed=t?.undercoat
 if(t&&!validFibreTransport(t))throw Error('Invalid fibre transport')
 if(bed&&(!Array.isArray(bed)||!bed.length||bed.length>12||new Set(bed).size!==bed.length||
    bed.some(i=>!Number.isInteger(i)||fur.patches.some(p=>p[0]===i)||
     !doc.accessors[primitive(i)?.attributes.COLOR_0])))
  throw Error('Invalid undercoat nodes')
 const pad=fur.padding
 if(pad&&(!bed?.includes(pad.base)||!fur.patches.some(([i])=>i===pad.fringe)||
    !validPadding(pad,doc.accessors[primitive(pad.base).attributes.POSITION]?.count)||
    [pad.base,pad.fringe].some(i=>{
     const a=primitive(i).attributes,binding=doc.accessors[a._PILE]
     return binding?.type!=='VEC4'||!binding.normalized||binding.componentType!==5121||
      binding.count!==doc.accessors[a.POSITION]?.count
    })))throw Error('Invalid padding profile')
 return fur
}

export function authorProfile(doc,style){
 const effects=[]
 const add=(id,data={})=>effects.push({id,version:1,...data})
 const node=name=>{
  const n=doc.nodes.findIndex(o=>o.name===name&&o.mesh!=null)
  if(n<0)throw Error('Missing mesh '+name)
  return n
 }
 const meshes=doc.nodes.flatMap(({mesh},i)=>mesh==null?[]:[i])
 const mesh=i=>doc.meshes[doc.nodes[i].mesh]
 if(style==='tiger'){
  add('arm-clearance',tiger)
  add('framing',{across:[.742,1.28,.595],faceHeight:.674,faceLift:.012,faceDepth:.084})
  effects.push(exportedGroom(doc))
  add('spring-floor',{height:.047})
 }else if(style==='graydog'){
  add('arm-clearance',{...dog,fitPreview:true})
  add('framing',{across:[.84,1.52,.56],fullX:.15,faceHeight:.575,faceY:1.679,faceDepth:.042,hatExtra:.12})
  add('headwear',{scale:.0009,offset:[.027,.123,-.023],roll:.19})
  add('illustration')
 }else{
  const suit=node('Suit')
  const eye={eyes:node('Eyes'),lids:node('Eyelids'),hood:node('Hood')}
  add('arm-clearance',fitted)
  add('garment',{node:suit,prefix:'s18_',sleeve,elbow})
  const targets=['jaw25','jaw50','jaw75','open']
  add('morph-sequence',{targets,nodes:meshes.filter(i=>targets.every(k=>mesh(i).extras?.targetNames?.includes(k)))})
  if(style!=='legacy')add('strap-fit',{node:suit,vertices:doc.accessors[mesh(suit).primitives[0].attributes.POSITION].count})
  if(style==='toon')add('illustration')
  else if(style==='pbr'){
   add('studio-pbr',{nodes:meshes})
   add('contact-ao',{node:suit,reach:.104,segments:occluders()})
   add('printed-eye',eye)
  }else{
   add('spray-coat',{body:[suit,node('Tail')],hood:eye.hood,
    nose:style==='shiba'?[.212,.227,.226]:[.225,.244,.242]})
   add('cornea',{...eye,amber:style==='shiba'})
  }
 }
 return {version:1,effects}
}

// Rewrite only the JSON chunk. All buffers, offsets, and VRM extensions survive.
export function withProfile(bytes,profile,edited){
 const end=20+bytes.readUInt32LE(12)
 const source=bytes.toString('utf8',20,end).trimEnd()
 const doc=edited??JSON.parse(source)
 if(!edited&&JSON.stringify(doc.extras?.[profileKey])===JSON.stringify(profile))return bytes
 // Preserve original number spellings (including negative zero) and key order.
 // Appending avoids re-serializing the exporter JSON for fresh releases.
 const append=!edited&&!Object.hasOwn(doc,'extras')
 doc.extras??={}
 doc.extras[profileKey]=profile
 const json=Buffer.from(append
  ? source.slice(0,-1)+',"extras":'+JSON.stringify(doc.extras)+'}'
  : JSON.stringify(doc,(_,v)=>Object.is(v,-0)?JSON.rawJSON('-0'):v))
 const aligned=(json.length+3)&~3
 const result=Buffer.concat([bytes.subarray(0,20),json,Buffer.alloc(aligned-json.length,32),bytes.subarray(end)])
 result.writeUInt32LE(result.length,8)
 result.writeUInt32LE(aligned,12)
 return result
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const avatars=[]
 for(const [file,style,id,label] of [
  ['S18-Live-1.0','pbr','husky','哈士奇'],
  ['S18-Husky2-1.0','toon','husky2','哈士奇2'],
  ['S18-Shiba-1.0','shiba','shiba','柴犬'],
  ['S18-Tiger-1.0','tiger','tiger','白虎'],
  ['GrayDog-1.0','graydog','graydog','灰犬'],
  ['S18-Live','legacy']
 ]){
  const path=new URL('../live/'+file+'.vrm',import.meta.url)
  const raw=await readFile(path)
  const doc=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)))
  const updated=withProfile(raw,authorProfile(doc,style))
  if(!updated.equals(raw))await writeFile(path,updated)
  console.log(file,updated.length-raw.length)
  if(id)avatars.push({id,label,portrait:'./portraits/'+id+'.webp',filename:file+'.vrm',url:'./'+file+'.vrm',bytes:updated.length,
   sha256:createHash('sha256').update(updated).digest('hex')})
 }
 const catalog=JSON.stringify({version:1,avatars},null,2)+'\n'
 await writeFile(new URL('../live/avatars.json',import.meta.url),catalog)
}
