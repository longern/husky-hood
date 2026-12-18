import {BufferAttribute, CanvasTexture, DirectionalLight, HemisphereLight, Mesh,
        MeshBasicMaterial, MeshStandardMaterial, MeshStandardNodeMaterial,
        PlaneGeometry, RectAreaLight, RectAreaLightNode, Vector3} from 'three/webgpu'
import {RectAreaLightTexturesLib} from 'three/addons/lights/RectAreaLightTexturesLib.js'
import {attribute, output, uniform, vec4} from 'three/tsl'

// Coordinates in metres. The rig stays fixed to the head while the camera orbits.
export function lightStudio(scene, renderer) {
  const centre = new Vector3(0, .17, .03)
  const cpu = renderer.backend.isCPU
  if (!cpu) RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())
  function beam(position, colour, intensity) {
    const l = new DirectionalLight(colour, intensity)
    l.position.copy(position)
    l.target.position.copy(centre)
    scene.add(l, l.target)
    return l
  }
  function panel(position, width, height, colour, radiance) {
    const box = new RectAreaLight(colour, radiance, width, height)
    box.position.copy(position)
    box.lookAt(centre)
    if (!cpu) {
      scene.add(box)
      return
    }
    // Four-point quadrature of the panel at head centre for the CPU renderer.
    const area = width*height/4
    const normal = centre.clone().sub(position).normalize()
    const offset = 1/Math.sqrt(12)
    for (const x of [-offset,offset]) for (const y of [-offset,offset]) {
      const p = new Vector3(x*width,y*height,0).applyQuaternion(box.quaternion).add(position)
      const ray = centre.clone().sub(p)
      const distance2 = ray.lengthSq()
      beam(p, colour, radiance*area*normal.dot(ray.normalize())/distance2)
    }
  }

  // A broad key and bounce keep the ivory paint readable. Tall stripboxes
  // draw out the satin surface across the ears, temple and outside of the jaw.
  panel(new Vector3(-.44,.82,.84), 1.03, 1.02, 0xfff3ea, 2.14)
  panel(new Vector3(.72,.26,.85), 1.22, 1.14, 0xfff8f3, 1.18)
  panel(new Vector3(-.81,.53,-.54), .47, 1.11, 0xf5f6ff, 3.25)
  panel(new Vector3(.53,.54,-.96), .70, .98, 0xf1f5ff, 2.75)
  scene.add(new HemisphereLight(0xfffdfb,0xffe2d0,.72))
  beam(new Vector3(-3,2,-5), 0xf8f8ff, .13)

  // RectAreaLight does not generate a depth map. The key's directional
  // component supplies real-time occlusion at the eye rims and under the jaw.
  const key = beam(new Vector3(-4.6,5.8,6.1), 0xfff8f3, .34)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-.245,right:.245,top:.245,bottom:-.245,near:8.75,far:10.15})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(768,768)
  key.shadow.bias=-.00014
  key.shadow.normalBias=.00125
  key.shadow.radius=3.2
  key.shadow.intensity=.79
}

// Compress the brightest reflections without flattening the paint midtones.
export function studioOutput(rgb=output.rgb) {
  const excess=rgb.sub(.66).max(0)
  const highlight=excess.div(excess.div(.34).add(1))
  return vec4(rgb.min(.66).add(highlight),output.a)
}

export function shadeHead(geometry,occlusion,mask,shell) {
  const options={vertexColors:true,roughness:.41}
  if(occlusion?.byteLength!==geometry.attributes.position.count)return new MeshStandardMaterial(options)
  const mat=new MeshStandardNodeMaterial(options)
  const level=uniform(0).onRenderUpdate(()=>mask.visible&&!shell.material.wireframe?shell.material.opacity:0)
  const shade=Float32Array.from(new Uint8Array(occlusion),v=>v/255)
  geometry.setAttribute('hoodShadow',new BufferAttribute(shade,1))
  const transmission=attribute('hoodShadow','float').mul(level).mul(.86).oneMinus()
  mat.outputNode=studioOutput(output.rgb.mul(transmission))
  return mat
}

// Project the bottom of the actual bust onto a transparent plane. Separate
// the narrow contact at its edge from the broad penumbra opposite the key.
export function contactShadow(geometry) {
  const tex=document.createElement('canvas')
  tex.width=1024
  tex.height=768
  const ctx=tex.getContext('2d')
  const p=geometry.attributes.position,index=geometry.index
  const footprint=new Path2D()
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))>.001)continue
    footprint.moveTo(512+2000*p.getX(a),384+2000*(p.getZ(a)+.045))
    for(const v of [b,c])footprint.lineTo(512+2000*p.getX(v),384+2000*(p.getZ(v)+.045))
    footprint.closePath()
  }
  for(const [dx,dy,radius,alpha] of [[55,-36,88,.29],[10,-8,28,.38],[0,0,7,.88]]){
    ctx.setTransform(1,0,0,1,dx,dy)
    ctx.globalAlpha=alpha
    ctx.filter='blur('+radius+'px)'
    ctx.fill(footprint)
  }
  const mat=new MeshBasicMaterial({map:new CanvasTexture(tex),transparent:true,depthWrite:false})
  const shadow=new Mesh(new PlaneGeometry(.512,.384),mat)
  shadow.rotation.x=-Math.PI/2
  shadow.position.set(0,-.00015,-.045)
  return shadow
}
