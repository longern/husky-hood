// Stage lighting only. No avatar coordinates, pose channels, material names
// or extra views of the model. The input is ordinary scalar accessibility.
import * as T from 'three/webgpu'
import {float,Fn,materialColor,mix,normalView,normalWorldGeometry,PCFShadowFilter,positionView,
  positionWorld,smoothstep,texture,vec2,vec3,vertexStage} from 'three/tsl'
import {studioEnvironment} from './studio-light.mjs'

// Estimate the solid angle of a tapered capsule by the closest spherical
// section. Each endpoint is (world centre, radius). Evaluate on the skinned
// vertices, so the frame cost does not grow with the output resolution.
export function capsuleVisibility(segments,reach){
  return vertexStage(Fn(()=>{
    const blocked=float(0).toVar()
    for(const [a,b] of segments){
      const axis=b.xyz.sub(a.xyz).toVar()
      const offset=a.xyz.sub(positionWorld).toVar()
      const u=offset.dot(axis).negate().div(axis.dot(axis).max(1e-8)).clamp().toVar()
      const toCentre=offset.add(axis.mul(u)).toVar()
      const d=toCentre.length().max(.0001).toVar()
      const radius=mix(a.w,b.w,u).toVar()
      const cosine=toCentre.dot(normalWorldGeometry).div(d).toVar()
      // A fully visible sphere covers cos(theta) * (r/d)^2 of the
      // projected hemisphere. Approximate clipping at the horizon, with
      // the limit (1 + cos(theta))/2 when the surface touches the sphere.
      const area=radius.div(d).min(1).pow2().toVar()
      const projected=cosine.max(0).add(area.sub(cosine.abs()).max(0).mul(.5))
      const fade=d.sub(radius).div(reach).clamp().pow2().oneMinus().pow2()
      blocked.assign(blocked.max(projected.mul(area).mul(fade)))
    }
    return blocked.mul(.76).oneMinus()
  })())
}

// Approximate the visible hemisphere by a cone centred on the normal.
// Its cosine-weighted projected area is sin²(theta) = accessibility.
// An equal-area disc approximates each panel's angular size for visibility
// only. Three's LTC routine still integrates the original rectangle.
export function lightSurface(material,access){
  material.userData.panelVisibility=true
  material.setupEnvironment=studioEnvironment
  if(!access)return
  const visible=access.clamp(0,1)
  // Multi-bounce AO fit (Jimenez et al.). Nearby pale surfaces return
  // more diffuse light than dark cavities with the same solid angle.
  const rho=materialColor.rgb.dot(vec3(.2126,.7152,.0722)).clamp()
  const a=rho.mul(2.0404).sub(.3324)
  const b=rho.mul(-4.7951).add(.6417)
  const c=rho.mul(2.7552).add(.6903)
  const bounce=a.mul(visible).add(b).mul(visible).add(c).mul(visible)
  material.aoNode=bounce.max(visible).clamp()
  material.setupLightingModel=()=>{
    const model=new T.PhysicalLightingModel()
    const rect=model.directRectArea
    model.directRectArea=function(args,builder){
      const ray=args.lightPosition.sub(positionView)
      const facing=ray.normalize().dot(normalView).clamp()
      const radius2=args.halfWidth.length().mul(args.halfHeight.length()).mul(4/Math.PI)
      const extent2=radius2.div(ray.dot(ray).add(radius2)).max(.00001)
      const extent=extent2.sqrt()
      const blocked=visible.oneMinus()
      const edge=facing.sub(blocked.sqrt())
      const overlap=smoothstep(extent.negate(),extent,edge)
      const area=visible.div(extent2).min(1)
      const weight=smoothstep(.015,.51,blocked).mul(.87)
      const transmission=mix(float(1),overlap.mul(area),weight)
      rect.call(this,{...args,lightColor:args.lightColor.mul(transmission)},builder)
    }
    return model
  }
}

// On r180 the depth sampler is nearest. Sum four overlapping 3 x 3
// kernels with 16 taps and compensate for the receiver's own slope.
export function studioFilter(args){
  return Fn(builder=>{
    if(!builder.material.userData.panelVisibility)return PCFShadowFilter(args)
    const {shadowCoord,shadow,depthTexture}=args
    const size=vec2(shadow.mapSize.x,shadow.mapSize.y)
    const pixel=shadowCoord.xy.mul(size).sub(.5)
    const fraction=pixel.fract().toVar()
    const first=pixel.floor().sub(.5).div(size)
    const weights=[fraction.oneMinus(),vec2(1),vec2(1),fraction]
    const x=shadowCoord.dFdx(),y=shadowCoord.dFdy()
    const det=x.x.mul(y.y).sub(x.y.mul(y.x))
    const slope=vec2(x.z.mul(y.y).sub(y.z.mul(x.y)),x.x.mul(y.z).sub(y.x.mul(x.z)))
      .mul(det.sign()).div(det.abs().max(1e-14)).clamp(-.54,.54).toVar()
    let value=float(0)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const st=first.add(vec2(i,j).div(size))
      const dz=slope.dot(st.sub(shadowCoord.xy)).clamp(-.001,.001)
      const sample=texture(depthTexture,st).compare(shadowCoord.z.add(dz))
      value=value.add(sample.mul(weights[i].x).mul(weights[j].y))
    }
    return value.div(9)
  })()
}
