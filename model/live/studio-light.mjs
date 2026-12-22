// Cycles sees the empty, neutral studio. Its area emitters are hidden to
// primary rays because Three supplies the four direct lights at runtime.
import * as T from 'three/webgpu'
import {cameraViewMatrix,materialEnvIntensity,normalView,normalWorldGeometry,pmremTexture,
  positionViewDirection,positionWorld,roughness,texture3D,vec3,vec4,vertexStage} from 'three/tsl'
import bake from './studio-bake.json' with {type:'json'}

const {size,lo,hi,panels}=bake
const [nx,ny,nz]=size
const volumes=new WeakMap()

// Pack neutral second-order SH as three adjacent slabs. GPU trilinear
// filtering interpolates eight probes with no per-frame CPU lookup.
export function probeVolume(){
 const count=nx*ny*nz,data=new Uint16Array(count*12)
 for(let i=0;i<count;i++){
  for(let k=0;k<9;k++){
   data[4*(i+(k>>2)*count)+(k&3)]=T.DataUtils.toHalfFloat(bake.sh[i][k])
  }
 }
 const volume=new T.Data3DTexture(data,nx,ny,3*nz)
 volume.type=T.HalfFloatType
 volume.minFilter=volume.magFilter=T.LinearFilter
 volume.needsUpdate=true
 return volume
}

function bounce(volume){
 // Clamp before remapping to texel centres so the slices never bleed.
 const bounds=vec3(...hi).sub(vec3(...lo))
 const unit=positionWorld.sub(vec3(...lo)).div(bounds).clamp()
 const uvw=unit.mul(vec3(nx-1,ny-1,nz-1)).add(.5).div(vec3(nx,ny,3*nz)).toVar()
 const sample=i=>texture3D(volume,uvw.add(vec3(0,0,i/3))).level(0)
 const {x,y,z}=normalWorldGeometry
 const linear=sample(0).dot(vec4(1,x,y,z))
 const quadratic=sample(1).dot(vec4(x.mul(y),y.mul(z),z.mul(x),x.mul(x).sub(z.mul(z))))
 return linear.add(quadratic).add(sample(2).r.mul(y.mul(y).mul(3).sub(1))).max(0)
}

class StudioLighting extends T.LightingNode {
 setup({scene,context}){
  // Use the grid in place of PMREM's diffuse lookup. Keep the original
  // GGX reflection vector and multi-scattering path for the latex.
  const reflected=positionViewDirection.negate().reflect(normalView)
  const dir=roughness.mul(roughness).mix(reflected,normalView).normalize().transformDirection(cameraViewMatrix)
  const specular=pmremTexture(scene.environment,dir,roughness)
  // This low-frequency field can be interpolated across the skinned
  // triangles. The grain and the glossy lobe still run per fragment.
  const diffuse=vertexStage(bounce(volumes.get(scene.environment)))
  context.radiance.addAssign(specular.mul(materialEnvIntensity))
  context.iblIrradiance.addAssign(vec3(diffuse.mul(Math.PI).mul(materialEnvIntensity)))
 }
}

export function studioEnvironment(builder){
 if(volumes.has(builder.scene?.environment))return new StudioLighting()
 return T.MeshPhysicalNodeMaterial.prototype.setupEnvironment.call(this,builder)
}

function reflections(renderer){
 const bytes=atob(bake.env)
 const data=new Uint16Array(4*bytes.length)
 const white=T.DataUtils.toHalfFloat(1)
 for(let i=0;i<bytes.length;i++){
  const value=T.DataUtils.toHalfFloat(bake.peak*(bytes.charCodeAt(i)/255)**2)
  data[4*i]=data[4*i+1]=data[4*i+2]=value
  data[4*i+3]=white
 }
 const map=new T.DataTexture(data,bake.width,bake.width/2,T.RGBAFormat,T.HalfFloatType)
 map.mapping=T.EquirectangularReflectionMapping
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const generator=new T.PMREMGenerator(renderer)
 try{return generator.fromEquirectangular(map)}
 finally{generator.dispose();map.dispose()}
}

// A single perspective shadow map covers the working volume from the
// standing fingertips down to the floor, without following any bone.
export function studioLights(scene){
 for(const [name,position,aim,w,h,power] of panels){
  const lamp=new T.RectAreaLight(0xffffff,power,w,h)
  lamp.name=name
  lamp.position.fromArray(position)
  lamp.lookAt(...aim)
  scene.add(lamp)
 }
 const key=scene.getObjectByName('Key')
 const shadow=new T.SpotLight(0xffffff,0,4.5,.77)
 shadow.name='Key visibility'
 shadow.position.copy(key.position)
 shadow.target.position.set(0,1.02,.49)
 scene.add(shadow.target)
 shadow.updateMatrixWorld()
 shadow.target.updateMatrixWorld()
 return {key,shadow}
}

export function lightRoom(renderer,scene){
 const probe=reflections(renderer)
 const volume=probeVolume()
 volumes.set(probe.texture,volume)
 scene.environment=probe.texture
 scene.environmentIntensity=1
 return ()=>{
  volumes.delete(probe.texture)
  volume.dispose()
  probe.dispose()
 }
}
