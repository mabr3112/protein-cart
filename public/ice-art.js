import * as T from 'three'
import { Batch, unlit } from './art.js'
import { rng } from './random.js'
import { ORBIT_HEIGHT, smooth, wrap } from './track.js'
import { BERG_SHAPES, iceBetween } from './ice.js'

const V = T.Vector3
const snow = '#eeffff', frost = '#a8f4ff', blue = '#479ada'
const deep = '#174578', shelf = '#2176ac', seam = '#17406d'

// The outline of each ridge runs from one foot to the other. The
// shoulders, blue core and snow cap all follow the same broken skyline.
const ridges = [
  [0.12, 0.27, 0.3, 0.84, 1.08, 0.68, 0.57, 0.24, 0.11],
  [0.08, 0.56, 1, 0.73, 0.39, 0.61, 0.88, 0.34, 0.13],
  [0.19, 0.8, 0.83, 0.86, 0.79, 0.85, 0.74, 0.34, 0.17],
  [0.13, 0.28, 0.5, 0.42, 0.61, 0.7, 1.13, 0.96, 0.14],
  [0.09, 0.36, 0.81, 0.51, 1.04, 0.4, 0.74, 0.59, 0.11],
  [0.2, 1.03, 0.99, 0.42, 0.45, 0.23, 0.35, 0.18, 0.1],
  [0.08, 0.41, 0.48, 0.91, 0.93, 0.64, 0.64, 0.53, 0.07],
]

function facet(b, a, c, d, e, one, two, flip) {
  if (flip) {
    b.tri(a, c, e, one)
    b.tri(c, d, e, two)
  } else {
    b.tri(a, c, d, one)
    b.tri(a, d, e, two)
  }
}

function bergGeometry(index) {
  const b = new Batch(unlit), random = rng(671 * (1 + index))
  let prev
  for (const [i, h] of ridges[index].entries()) {
    const x = i / 8 - 0.5
    const width = 0.26 * (1 - 2.8 * x * x)
    const summit = new V(x * 0.94, h, random() * width * 0.4)
    for (const side of [-1, 1]) {
      const field = (level, depth) => new V(x * (1 - level * 0.06), level * h, width * side * depth)
      const row = [field(0, 1), field(0.18 + random() * 0.16, 0.86 + random() * 0.12),
        field(0.63 + random() * 0.16, 0.53 + random() * 0.2),
        field(0.84 + random() * 0.12, 0.33), summit]
      row[0].y = -0.07
      const a = prev?.[side]
      if (!a) { prev ??= {}; prev[side] = row; continue }
      const strip = (j, c1, c2) => facet(b, a[j], row[j], row[j + 1], a[j + 1], c1, c2, random() < 0.5)
      const lit = (a[4].y < h) === (side > 0)
      strip(0, lit ? deep : seam, lit ? shelf : '#215797')
      strip(1, lit ? '#309acd' : '#1f659d', lit ? '#81e2ed' : '#3785c3')
      strip(2, lit ? '#79cfe4' : blue, lit ? frost : '#9cd8ef')
      strip(3, lit ? snow : '#bce6f6', lit ? '#d6ffff' : '#daedff')
      // Split the face with long creases and slivers of reflected light.
      const ridge = row[2].clone().lerp(row[1], 0.28)
      const glint = a[2].clone().lerp(row[2], 0.85)
      const tip = row[1].clone().lerp(row[0], 0.55)
      for (const v of [ridge, glint, tip]) v.z += side * 0.009
      b.tri(glint, ridge, tip, i % 3 ? frost : deep)
      prev[side] = row
    }
    if (!i || i === 8) for (let k = 0; k < 4; k++) {
      b.quad(prev[1][k], prev[-1][k], prev[-1][k + 1], prev[1][k + 1], [deep, shelf, blue, frost][k])
    }
  }
  for (let i = 0; i < 13; i++) {
    const x = (random() - 0.5) * 0.89, size = 0.025 + random() * 0.034
    b.ball(i % 3 ? blue : frost, x, 0.012, 0.22 * (1 - 2.8 * x * x), size, size * 1.5, size * 0.69, 0)
  }
  return b.build()
}

// Build the wall from solid wedges. When it shatters, these exact
// triangles separate, including the dark internal fracture faces.
function frozenArc({ radius, halfWidth }) {
  const halfAngle = halfWidth / radius
  const b = new Batch(unlit), random = rng(817)
  const pieces = []
  const point = (angle, height, z) => new V(Math.sin(angle) * (radius + height),
    Math.cos(angle) * (radius + height) - radius, z)
  const columns = Array.from({ length: 10 }, (_, i) => {
    const edge = !i || i === 9
    return Array.from({ length: 4 }, (_, j) => {
      const angle = halfAngle * (2 * (i + (edge ? 0 : (random() - 0.5) * 0.64)) / 9 - 1)
      const h = j === 0 ? -0.29 : j === 3 ? ORBIT_HEIGHT : ORBIT_HEIGHT * (j + (random() - 0.5) * 0.68) / 3
      return [point(angle, h, 0.67 + random() * 0.58), point(angle, h, -0.72)]
    })
  })
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
    const start = b.positions.length / 3
    const corners = [columns[i][j], columns[i + 1][j], columns[i + 1][j + 1], columns[i][j + 1]]
    const front = corners.map(pair => pair[0]), back = corners.map(pair => pair[1])
    const center = front.reduce((v, p) => v.add(p), new V()).multiplyScalar(0.25)
    const lit = random() < 0.5
    facet(b, ...front, [shelf, blue, '#8ee9f2'][j], lit ? ['#5bbbd8', '#78dcf4', frost][j] :
      ['#2561a8', '#3685c4', '#61b1dc'][j], lit)
    b.quad(...back, deep)
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4
      b.quad(front[k], front[n], back[n], back[k], k % 2 ? '#80def5' : '#387aba')
      if (k === 1 || k === 2) continue
      const rim = (k === 3 && !i) || (!k && !j)
      const lip = (a, c) => a.clone().lerp(c, rim ? 0.11 : 0.024).add(new V(0, 0, 0.025))
      b.quad(front[k], front[n], lip(front[n], center), lip(front[k], center), rim ? snow : frost)
    }
    if (j === 2) {
      const a = front[3], c = front[2]
      // Point toward the cylinder axis so the tips stay inside the ice.
      const tip = a.clone().lerp(c, random())
      tip.lerp(new V(0, -radius, tip.z), (0.5 + random() * 1.6) / (radius + ORBIT_HEIGHT))
      tip.z += 0.35
      b.tri(a, c, tip, snow)
    }
    if (lit) b.tri(front[0], front[0].clone().lerp(front[1], 0.15), front[2].clone().lerp(center, 0.32).add(new V(0, 0, 0.32)), '#c5ffff')
    center.z = 0
    pieces.push({ center, start, end: b.positions.length / 3 })
  }
  return { geometry: b.build(), pieces }
}

const pose = new T.Object3D(), vertex = new V()

export class IceField extends T.Group {
  constructor(track) {
    super()
    this.track = track
    this.bursts = []
    this.meshes = new Map()
    const counts = new Map()
    for (const { variant = BERG_SHAPES } of track.ice) counts.set(variant, (counts.get(variant) ?? 0) + 1)
    for (const [shape, count] of counts) {
      if (shape === BERG_SHAPES) this.arc = frozenArc(track.ice.find(o => o.kind === 'iceWall'))
      const geometry = shape === BERG_SHAPES ? this.arc.geometry : bergGeometry(shape)
      const mesh = new T.InstancedMesh(geometry, unlit, count)
      mesh.frustumCulled = false
      mesh.count = 0
      this.add(mesh)
      this.meshes.set(shape, mesh)
    }
  }

  clearBursts() {
    for (const { mesh } of this.bursts) {
      this.remove(mesh)
      mesh.geometry.dispose()
    }
    this.bursts.length = 0
  }

  emit(events, now) {
    for (const [kind, , ca, d, x, speed] of events) {
      if (kind !== 'iceBreak') continue
      const wall = this.track.ice.find(o => o.ca === ca)
      const frame = this.track.frame(d, wall.x)
      const mesh = new T.Mesh(this.arc.geometry.clone(), unlit)
      mesh.frustumCulled = false
      mesh.position.copy(frame.pos)
      mesh.quaternion.copy(frame.rotation)
      this.add(mesh)
      const impact = wrap(x - wall.x, wall.radius)
      const random = rng(ca * 73)
      const parts = this.arc.pieces.map(({ center, start, end }) => {
        const side = Math.sign(center.x - impact) || 1
        const radial = new V(center.x, center.y + wall.radius, 0).normalize()
        const velocity = new V(radial.y, -radial.x, 0).multiplyScalar(side * (5 + 13 * random()))
        velocity.addScaledVector(radial, 3 + random() * 12)
        velocity.z = -speed * (0.46 + 0.62 * random()) - 6
        const axis = new V(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
        return { center, start, end, velocity, axis, spin: side * (2 + 5 * random()) }
      })
      this.bursts.push({ mesh, parts, now })
    }
  }

  update(d, race) {
    for (const mesh of this.meshes.values()) mesh.count = 0
    const { track } = this
    const far = track.closed ? Math.min(490, track.length - 120) : 490
    for (const o of iceBetween(track, d - 115, d + far)) {
      if (race.brokenIce?.has(o.ca)) continue
      const mesh = this.meshes.get(o.variant ?? BERG_SHAPES)
      const frame = track.frame(o.d, o.x)
      pose.position.copy(frame.pos)
      pose.quaternion.copy(frame.rotation)
      pose.scale.setScalar(o.radius ? 1 : 2 * o.halfWidth)
      pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++, pose.matrix)
    }
    for (const mesh of this.meshes.values()) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const { mesh, parts, now } = this.bursts[i]
      const age = Math.max(0, race.time - now)
      if (age >= 1.24) {
        this.remove(mesh)
        mesh.geometry.dispose()
        this.bursts.splice(i, 1)
        continue
      }
      const positions = mesh.geometry.attributes.position
      for (const { center, start, end, velocity, axis, spin } of parts) {
        pose.position.copy(center).addScaledVector(velocity, age)
        pose.position.y -= 16 * age * age
        pose.quaternion.setFromAxisAngle(axis, spin * age)
        pose.scale.setScalar(1 - smooth(0.75, 1.24, age))
        pose.updateMatrix()
        for (let j = start; j < end; j++) {
          vertex.fromBufferAttribute(this.arc.geometry.attributes.position, j).sub(center).applyMatrix4(pose.matrix)
          positions.setXYZ(j, vertex.x, vertex.y, vertex.z)
        }
      }
      positions.needsUpdate = true
    }
  }
}
