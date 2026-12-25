import {MeshStandardNodeMaterial, NoColorSpace, RepeatWrapping} from 'three/webgpu'
import {materialRoughness, normalLocal, output, positionLocal, smoothstep, texture,
        transformNormalToView, uniform, vec3, vertexColor} from 'three/tsl'
import {studioOutput} from './studio.js'

// The hood and the two optional patches have no UVs. Project the same 48 mm
// baked tile in three planes, then blend slopes in the surface tangent plane.
// Coordinates, vertex normals, paint attributes and shadow geometry stay intact.
export function shadeLatex(shell, map) {
  map.wrapS=map.wrapT=RepeatWrapping
  map.colorSpace=NoColorSpace
  map.anisotropy=4
  const material=new MeshStandardNodeMaterial({
    name:shell.material.name, vertexColors:true, roughness:.514, metalness:0,
    side:shell.material.side
  })
  const amount=uniform(1)
  const p=positionLocal.div(.048)
  const n=normalLocal.normalize()
  const w=n.pow2().pow2()
  const weights=w.div(w.x.add(w.y).add(w.z))
  const slope=uv=>{
    const t=texture(map,uv).xyz.mul(2).sub(1)
    return t.xy.div(t.z.max(.25))
  }
  const a=slope(p.yz), b=slope(p.zx), c=slope(p.xy)
  const grad=vec3(0,a.x,a.y).mul(weights.x)
    .add(vec3(b.y,0,b.x).mul(weights.y))
    .add(vec3(c.x,c.y,0).mul(weights.z))
  const tangent=grad.sub(n.mul(grad.dot(n)))
  // Restrict the stronger, glossier grain to dark paint at the tip of the muzzle.
  const nose=smoothstep(.161,.176,positionLocal.z).mul(smoothstep(.08,.38,vertexColor().r).oneMinus())
  const strength=nose.mul(.46).add(.34).mul(amount)
  material.normalNode=transformNormalToView(n.add(tangent.mul(strength))).normalize()
  material.roughnessNode=materialRoughness.mul(nose.mul(-.12).add(1))
  // Balance the ivory in the warmer bust studio before the highlight roll-off.
  // Keep the peach ear bowls, graphite and nose at their original exposure.
  const ivory=smoothstep(.09,.55,vertexColor().g)
    .mul(smoothstep(.215,.246,positionLocal.y).oneMinus())
  const balance=vec3(.112,.218,.332).mul(ivory).add(1)
  material.outputNode=studioOutput(output.rgb.mul(balance))
  shell.material=material
  return enabled=>{amount.value=Number(enabled)}
}
