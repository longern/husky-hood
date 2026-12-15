import {DirectionalLight, HemisphereLight, RectAreaLight, RectAreaLightNode, Vector3} from 'three/webgpu'
import {RectAreaLightTexturesLib} from 'three/addons/lights/RectAreaLightTexturesLib.js'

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

  // Broad warm key above camera-left, a cooler front fill, and a high rear
  // strip to separate the dark ears from the background in profile.
  panel(new Vector3(-.56,.85,.81), .94, .82, 0xfff6ed, 1.80)
  panel(new Vector3(.72,.36,.83), .79, .98, 0xf3f7ff, 1.04)
  panel(new Vector3(.48,.76,-.78), .54, 1.04, 0xf5f8ff, 2.86)
  scene.add(new HemisphereLight(0xfffcfa,0xf9e4d5,.87))
  beam(new Vector3(-3,1,-5), 0xfff7f0, .53)

  // RectAreaLight does not generate a depth map. The key's directional
  // component supplies real-time occlusion at the eye rims and under the jaw.
  const key = beam(new Vector3(-4.6,5.8,6.1), 0xfff8f3, 1.34)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-.245,right:.245,top:.245,bottom:-.245,near:8.75,far:10.15})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(768,768)
  key.shadow.bias=-.00014
  key.shadow.normalBias=.00125
  key.shadow.radius=3.2
  key.shadow.intensity=.55
}
