import { BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, Vector3 } from 'three'
import { TAU } from '../track.js'

// Place a hand-built profile in a batch without adding a scene node.
export function local(x = 0, y = 0, z = 0, size = 1, rotation) {
  const base = new Vector3(x, y, z)
  return (u = 0, h = 0, v = 0) => {
    const point = new Vector3(u, h, v)
    if (rotation) point.applyQuaternion(rotation)
    return point.multiplyScalar(size).add(base)
  }
}

export function ring(n, point) {
  return Array.from({ length: n }, (_, i) => point(TAU * i / n, i))
}

// Join two matching section outlines. Allow a different paint per facet.
export function band(b, a, c, color) {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length
    b.quad(a[i], c[i], c[j], a[j], typeof color === 'function' ? color(i) : color)
  }
}

export function cap(b, rim, center, color) {
  for (let i = 0; i < rim.length; i++) {
    b.tri(center, rim[i], rim[(i + 1) % rim.length], typeof color === 'function' ? color(i) : color)
  }
}

// A small, localized current. Stagger the wrap so only single flecks leave
// the stream at a time. No particles or lights are attached to a kart.
export function drift(group, roll, [x, y, z], [w, h, d], color) {
  const points = new Float32BufferAttribute(new Float32Array(18 * 3), 3)
  const data = Array.from({ length: points.count }, () => [roll(), roll(), roll()])
  const geo = new BufferGeometry()
  geo.setAttribute('position', points)
  const flecks = new Points(geo, new PointsMaterial({ color, size: 0.105 }))
  flecks.position.set(x, y, z)
  flecks.frustumCulled = false
  group.add(flecks)
  return t => {
    for (let i = 0; i < data.length; i++) {
      const [a, phase, speed] = data[i]
      const v = (phase + t * (0.055 + speed * 0.04)) % 1
      points.setXYZ(i, w * (a - 0.5 + 0.19 * Math.sin(6 * v)), h * v, d * (speed - 0.5))
    }
    points.needsUpdate = true
  }
}

// Turn a stack of painted sections around the local vertical. The color of
// each rim carries up to the next rim. The end rims also paint the caps.
export function lathe(b, p, sides, sections, aspect = 1) {
  let prev
  for (const [i, [h, r, color]] of sections.entries()) {
    const rim = ring(sides, t => p(Math.sin(t) * r, h, Math.cos(t) * r * aspect))
    if (i === 0 || i === sections.length - 1) cap(b, rim, p(0, h), color)
    if (prev) band(b, prev, rim, sections[i - 1][2])
    prev = rim
  }
}
