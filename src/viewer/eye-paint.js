import { MathUtils } from 'three/webgpu'

// AM-056 stores skin first, followed by the two eyes (see model/skin.py).
// Restrict painting to skin even where the eyelids overlap the eyeballs.
const skinCount = 71315
const {smoothstep, lerp} = MathUtils

function paintEyelids(position, color) {
  const painted = color.clone()
  for (let i = 0; i < skinCount; i++) {
    // Mirrored local coordinates in mm. The outer corner sits higher.
    const x = Math.abs(position.getX(i)) * 1000
    const y = position.getY(i) * 1000
    if (x < 7 || x > 56 || y < 155 || y > 195 || position.getZ(i) < .07) continue
    const u = x - 31
    const v = y - (175.5 + .12 * u)
    const radius = Math.hypot(u / 23, v / 15)
    const coverage = 1 - smoothstep(radius, .69, 1)
    if (!coverage) continue

    // Charcoal follows the lid margins and tapers towards the temples.
    // Soften to a lighter grey below the eye, keeping the baked skin relief.
    const rim = Math.max(0, 3.4 - .024 * u * u)
    const distance = Math.abs(v) - rim
    const lower = smoothstep(-v, 0, 3)
    // Keep a narrow charcoal line at the lashes and fade to ivory below.
    const fade = smoothstep(distance, -.1, lerp(4.5, 3.3, lower))
    const light = .014 + fade * lerp(.42, .81, lower)
    const r = color.getX(i), g = color.getY(i), b = color.getZ(i)
    const tone = light * r / .53
    const warmth = smoothstep(light, .015, .32)
    painted.setXYZ(i, lerp(r, tone * lerp(.95, 1.08, warmth), coverage),
      lerp(g, tone, coverage), lerp(b, tone * lerp(1.06, .94, warmth), coverage))
  }
  return painted.array
}

export function createEyePaint(geometry) {
  const {position, color} = geometry.attributes
  let original, painted
  return enabled => {
    if (!enabled && !original) return
    original ??= color.clone()
    painted ??= paintEyelids(position, original)
    color.array.set(enabled ? painted : original.array)
    color.needsUpdate = true
  }
}
