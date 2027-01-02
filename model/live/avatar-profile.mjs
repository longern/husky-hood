// Optional, data-only avatar graph. Resolve glTF indices before any material
// is replaced. No lookups by display name or model-specific URL at runtime.
export const profileKey='men.pupplay.avatar'
export const maxMotionBytes=16*1024*1024
export const maxAvatarBytes=128*1024*1024
const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
const list=(xs,max)=>Array.isArray(xs)&&xs.length>0&&xs.length<=max
const tuple=(xs,n,a,b)=>Array.isArray(xs)&&xs.length===n&&xs.every(x=>range(x,a,b))
const label=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(x)
const distinct=xs=>new Set(xs).size===xs.length
const armSections=new Set(['upperChest','chest','spine','hips'])
const physical=o=>o?.material?.isMeshStandardMaterial&&!o.material.isMeshPhysicalMaterial&&!o.material.isMToonMaterial
const materialList=o=>[o.material].flat()
const ink=m=>m?.isMToonMaterial||m?.isMToonNodeMaterial

export function validFibreCards(fur){
 return list(fur?.patches,24)&&tuple(fur.detail,2,1,8000)&&fur.detail[0]<fur.detail[1]&&
  (fur.range===undefined||fur.range==='prefix'||fur.range==='suffix')&&
  fur.patches.every(p=>tuple(p,2,0,65535)&&Number.isInteger(p[0])&&p[1]>=.1&&p[1]<=1)&&
  distinct(fur.patches.map(p=>p[0]))
}

export function validFibreTransport(t){
 return range(t?.span,.25,8)&&range(t.occlusion,0,1)&&range(t.scatter,0,1)
}

export function validPadding(p,vertices){
 return Number.isInteger(vertices)&&list(p?.panels,8)&&range(p.recovery,.02,.5)&&
  list(p.slide,16)&&p.slide.every(v=>tuple(v,3,-1,1)&&Math.hypot(...v)<=1)&&
  range(p.frequency,2,20)&&(p.floor===undefined||range(p.floor,-2,2))&&
  p.panels.every((panel,i)=>{
   const {start,cols,rows,samples,pile,travel,margins}=panel??{}
   return Number.isInteger(start)&&start>=0&&Number.isInteger(cols)&&range(cols,8,512)&&
    Number.isInteger(rows)&&range(rows,8,512)&&start+(cols+1)*(rows+1)<=vertices&&
    tuple(samples,2,6,18)&&samples.every(Number.isInteger)&&samples[0]<=cols&&samples[1]<=rows&&
    range(pile,.001,.06)&&range(travel,.001,.04)&&tuple(margins,2,.01,.5)&&
    p.panels.slice(0,i).every(prev=>prev.start+(prev.cols+1)*(prev.rows+1)<=start||
     start+(cols+1)*(rows+1)<=prev.start)
  })
}

function validGarment({sleeve,elbow,prefix}){
 if(!label(prefix)||!tuple(sleeve?.radius,4,.05,5)||!range(elbow?.offset,-1,1))return false
 const poses=Object.entries(sleeve.poses??{}),steps=Object.entries(elbow.profiles??{})
 const contact=elbow.contact
 return list(poses,24)&&poses.every(([k,v])=>label(k)&&tuple(v,4,-5,5))&&
  list(steps,12)&&steps.every(([k,v])=>label(k)&&tuple(v,3,-180,180)&&v[1]<v[2])&&
  list(contact,16)&&contact.length>=2&&contact.every((x,i)=>range(x,0,180)&&(!i||x>contact[i-1]))
}

function validClearance(e){
 return list(e.head,16)&&e.head.every(v=>tuple(v,4,-1,1)&&v[3]>0)&&
  list(e.torso,8)&&e.torso.every(v=>Array.isArray(v)&&armSections.has(v[0])&&range(v[1],.01,1))&&
  tuple(e.hand,4,.01,.5)&&range(e.thigh,.01,1)&&range(e.separation,0,.5)&&range(e.highSwing,0,2)
}

function framing(e){
 if(!tuple(e.across,3,.05,6)||!range(e.faceHeight,.05,3)||!range(e.faceDepth,-1,1)||
  !range(e.faceLift??0,-1,1)||!range(e.fullX??0,-2,2)||
  (e.faceY!==undefined&&!range(e.faceY,.1,5))||(e.hatExtra!==undefined&&!range(e.hatExtra,0,1)))return
 const {across,faceHeight,faceDepth,faceLift,fullX,faceY,hatExtra}=e
 return {across,faceHeight,faceDepth,faceLift,fullX,faceY,hatExtra}
}

// Version 1 uses a fixed DAG: surface -> eye/contact visibility -> lighting.
// Entries are independent and unordered. Ambiguous duplicates are disabled.
export function bindProfile(gltf,bone,complete){
 const {parser,scene}=gltf
 const data=parser.json.extras?.[profileKey]
 const result={}
 if(data?.version!==1||!list(data.effects,24))return result
 const effects=new Map(),nodes=new Map()
 for(const e of data.effects){
  if(e?.version===1&&label(e.id))effects.set(e.id,effects.has(e.id)?null:e)
 }
 let hasInk=false
 scene.traverse(o=>{
  if(!o.isMesh)return
  const n=parser.associations.get(o)?.nodes
  if(Number.isInteger(n))nodes.set(n,nodes.has(n)?null:o)
  if(materialList(o).some(ink))hasInk=true
 })
 const mesh=i=>nodes.get(i)
 const group=(ids,max=64)=>list(ids,max)&&distinct(ids)&&ids.every(i=>mesh(i))?ids.map(mesh):null
 const joint=n=>label(n)&&Object.hasOwn(gltf.userData.vrm.humanoid.normalizedHumanBones,n)&&bone(n)
 const endpoint=v=>list(v,5)&&(v.length===2||v.length===5)&&joint(v[0])&&range(v[1],.001,1)&&v.slice(2).every(x=>range(x,-1,1))
 const arm=effects.get('arm-clearance')
 if(complete&&arm&&validClearance(arm))result.arm=arm
 const camera=effects.get('framing')
 if(camera)result.camera=framing(camera)
 const hat=effects.get('headwear')
 if(hat&&tuple(hat.offset,3,-1,1)&&range(hat.scale,.0001,.005)&&range(hat.roll,-3.15,3.15))result.hat=hat
 const floor=effects.get('spring-floor')
 if(range(floor?.height,0,.3))result.floor=floor.height
 const suit=effects.get('garment'),body=mesh(suit?.node)
 const keys=body?.morphTargetDictionary
 if(complete&&suit&&validGarment(suit)&&body?.isSkinnedMesh&&keys?.leftAxilla!==undefined&&
    keys.rightAxilla!==undefined&&list(body.morphTargetInfluences,128)){
  result.garment={...suit,mesh:body}
  const strap=effects.get('strap-fit')
  result.strap=!!(strap&&mesh(strap.node)===body&&body.geometry.index&&
   body.geometry.attributes.position.count===strap.vertices&&body.geometry.morphAttributes.position)
 }
 const jaw=effects.get('morph-sequence'),parts=group(jaw?.nodes,16)
 if(parts&&list(jaw.targets,16)&&distinct(jaw.targets)&&jaw.targets.every(label)&&
   parts.every(o=>jaw.targets.every(t=>Number.isInteger(o.morphTargetDictionary?.[t]))))
  result.sequence={parts,targets:jaw.targets}
 result.curves=effects.get('joint-curves')?.curves
 result.kernel=effects.get('numeric-kernel')
 if(hasInk&&effects.get('illustration')){
  result.illustrated=true
  return result
 }
 const fur=effects.get('fibre-cards')
 if(validFibreCards(fur)){
  const patches=group(fur.patches.map(p=>p[0]))
  if(patches?.every(o=>o.material?.map&&o.geometry.attributes.color&&o.geometry.attributes.uv&&
   o.geometry.attributes.normal&&o.geometry.index?.count%6===0)){
   result.fur={detail:fur.detail,range:fur.range,patches:patches.map((o,i)=>[o,fur.patches[i][1]])}
   if(fur.coverage==='vertex-alpha'&&patches.every(o=>o.geometry.attributes.color.itemSize===4))result.fur.coverage=true
   const t=fur.transport
   if(validFibreTransport(t)&&(t.occlusion||t.scatter)&&patches.every(o=>o.isSkinnedMesh&&o.skeleton&&
       o.geometry.attributes.skinWeight?.itemSize===4&&o.geometry.attributes.skinIndex?.itemSize===4&&
       (o.morphTargetInfluences?.length??0)<=128)){
    result.fur.transport={span:t.span,occlusion:t.occlusion,scatter:t.scatter}
    const bed=group(t.undercoat,12)
    if(bed?.every(o=>!patches.includes(o)&&physical(o)&&o.geometry.attributes.color&&o.geometry.attributes.normal)){
     result.fur.undercoat=bed
     const p=fur.padding,base=mesh(p?.base),fringe=mesh(p?.fringe)
     if(bed.includes(base)&&patches.includes(fringe)&&[base,fringe].every(o=>{
      const {position,normal,_pile,skinIndex,skinWeight}=o.geometry.attributes
      return o.isSkinnedMesh&&o.skeleton&&position?.itemSize===3&&normal?.itemSize===3&&
       normal.count===position.count&&
       _pile?.itemSize===4&&_pile.count===position.count&&_pile.normalized&&
       _pile.array instanceof Uint8Array&&skinWeight?.itemSize===4&&skinIndex?.itemSize===4&&
       skinIndex.count===position.count&&skinWeight.count===position.count
     })&&validPadding(p,base.geometry.attributes.position.count)){
      result.fur.padding={...p,base,fringe}
     }
    }
   }
  }
 }
 const eye=id=>{
  const e=effects.get(id)
  const trio=e&&group([e.eyes,e.lids,e.hood])
  if(!trio?.every(physical))return
  const [eyes,lid,hood]=trio
  return {eyes,lid,hood,amber:e.amber===true}
 }
 const fibre=new Set(result.fur?.patches.map(([o])=>o))
 const pbr=group(effects.get('studio-pbr')?.nodes)
 const coat=effects.get('spray-coat')
 if(pbr?.every(o=>physical(o)&&!fibre.has(o))){
  result.pbr=pbr
  const contact=effects.get('contact-ao')
  if(contact&&pbr.includes(mesh(contact.node))&&range(contact.reach,.001,1)&&
    list(contact.segments,12)&&contact.segments.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(endpoint))){
   result.contact={...contact,mesh:mesh(contact.node)}
  }
  const sheet=eye('printed-eye')
  if(sheet&&pbr.includes(sheet.eyes))result.sheet=sheet
 }else if(complete&&coat&&tuple(coat.nose,3,0,1)&&coat.nose[0]<coat.nose[1]&&list(coat.body,8)){
  const panels=group([coat.hood,...coat.body])
  if(panels?.every(o=>physical(o)&&!fibre.has(o)&&o.material.map&&o.geometry.attributes.uv1)){
   result.coat={hood:panels[0],body:panels.slice(1),nose:coat.nose,cornea:eye('cornea')}
  }
 }
 return result
}
