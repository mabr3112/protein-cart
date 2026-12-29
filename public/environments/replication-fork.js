import * as T from 'three'
import { Batch, glow, halo, rng } from '../art.js'
import { bases } from '../polymerase.js'
import { forkPair, LEADING_SITE, PRIMER_SITE, readComplex, replication, template } from './duplex.js'

const V = T.Vector3
const tau = 2 * Math.PI
const rise = 0.58, radius = 1.43, twist = tau / 10.5
const teal = '#43efda', copper = '#ffa452', fresh = '#f9f2ae', primer = '#fc7ace'
const smooth = T.MathUtils.smoothstep
const axis = new V(), center = new V(), normal = new V(), radial = new V()
const near = new V(), far = new V(), a = new V(), b = new V()
const yAxis = new V(0, 1, 0), delta = new V(), stamp = new T.Object3D()

// A bent stem and two splayed arms. Use a right-handed local frame on
// every arm, even where synthesis goes against the direction of travel.
function frame(n, side) {
  const d = rise * n
  if (!side) {
    center.set(5 * (1 - Math.cos(d * 0.097)), -d, 0)
    axis.set(0.485 * Math.sin(d * 0.097), -1, 0).normalize()
  } else {
    center.set(side * 0.87 * d, -0.49 * d - 1.58 * Math.sin(d * 0.13), 0)
    axis.set(side * 0.87, -0.49 - 0.2054 * Math.cos(d * 0.13), 0).normalize()
  }
  normal.set(axis.y, -axis.x, 0)
}

// Template sugar positions and the two free ends of the rungs. Fade out
// the helix on the single strands and keep the two parental rails separate.
function pair(n, side, feed, paired) {
  frame(n, side)
  const angle = (n - feed) * twist
  const c = Math.cos(angle), s = Math.sin(angle)
  radial.copy(normal).multiplyScalar(c).setZ(-s)
  center.addScaledVector(normal, -0.43 * s * paired).z -= 0.43 * c * paired
  near.copy(center).addScaledVector(radial, radius)
  far.copy(center).addScaledVector(radial, -radius)
  if (side && paired < 1) {
    const strand = side < 0 ? near : far
    const tip = side < 0 ? far : near
    center.x += side * 1.32 * (1 - smooth(n, 0, 6))
    center.z += 0.32 * Math.sin(n * 0.51)
    strand.lerp(center, 1 - paired)
    tip.lerp(center.addScaledVector(normal, side * 2.45), 1 - paired)
  }
}

function pool(parent, geometry, material, count) {
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return mesh
}

function place(mesh, color) {
  stamp.updateMatrix()
  mesh.setMatrixAt(mesh.count, stamp.matrix)
  mesh.setColorAt(mesh.count++, color)
}

function rod(mesh, from, to, r, color) {
  delta.subVectors(to, from)
  stamp.position.lerpVectors(from, to, 0.5)
  stamp.scale.set(r, delta.length() + 0.015, r)
  stamp.quaternion.setFromUnitVectors(yAxis, delta.normalize())
  place(mesh, color)
}

function bead(mesh, at, r, color) {
  stamp.position.copy(at)
  stamp.scale.setScalar(r)
  stamp.quaternion.identity()
  place(mesh, color)
}

const colors = new Map()
function paint(hex) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
  return colors.get(hex)
}

// One draw each for the phosphate links, sugars, bases and hydrogen bonds.
// The same indexed base moves down the stem and onto both templates.
class Strands extends T.Group {
  constructor() {
    super()
    const lacquer = new T.MeshPhongMaterial({ specular: 0x8ca3b1, shininess: 28 })
    const bright = new T.MeshBasicMaterial()
    this.links = pool(this, new T.CylinderGeometry(1, 1, 1, 7, 1, true), lacquer, 800)
    this.sugars = pool(this, new T.IcosahedronGeometry(1), lacquer, 800)
    this.plates = pool(this, new T.CylinderGeometry(1, 1, 1, 6), bright, 800)
    this.bonds = pool(this, new T.CylinderGeometry(1, 1, 1, 3, 1, true), bright, 1200)
    this.last = [new V(), new V()]
    this.split = [new V(), new V()]
  }

  link(index, point, color) {
    const prev = this.last[index]
    if (Number.isFinite(prev.x)) rod(this.links, prev, point, 0.21, paint(color))
    bead(this.sugars, point, 0.29, paint(color))
    prev.copy(point)
  }

  strand(side, state) {
    const { feed, primer: start, tip, previous } = state
    const leading = side === -1
    const [left, right] = this.last
    left.x = right.x = NaN
    if (leading) left.copy(this.split[0])
    if (side === 1) right.copy(this.split[1])
    const shift = Math.floor(feed)
    for (let i = side ? 0 : -86; i < (side ? 140 : 0); i++) {
      const index = i - shift, n = index + feed
      const letters = forkPair(index)
      const active = index >= PRIMER_SITE && n <= tip
      const paired = !side ? 1 : leading ? smooth(n, LEADING_SITE - 4, LEADING_SITE)
        : Math.max(smooth(n, previous - 3, previous), smooth(n, start - 3, start) * (1 - smooth(n, tip, tip + 3)))
      pair(n, side, feed, paired)
      const first = side !== 1 || active || index >= PRIMER_SITE + template.length
      const second = !leading || n >= LEADING_SITE
      if (first) this.link(0, near, side === 1 ? (active && index < PRIMER_SITE + 3 ? primer : fresh) : teal)
      else left.x = NaN
      if (second) this.link(1, far, leading ? fresh : copper)
      else right.x = NaN
      const purine = letters[0] === 'A' || letters[0] === 'G'
      const mid = purine ? 0.56 : 0.44
      a.lerpVectors(near, far, mid - 0.065)
      b.lerpVectors(near, far, mid + 0.065)
      if (first) rod(this.plates, near, a, 0.175, paint(bases[letters[0]].color))
      if (second) rod(this.plates, far, b, 0.175, paint(bases[letters[1]].color))
      if (!first || !second) continue
      const gc = letters[0] === 'G' || letters[0] === 'C'
      for (let j = -1; j <= 1; j += gc ? 1 : 2) {
        rod(this.bonds, a.addScaledVector(axis, j * 0.11), b.addScaledVector(axis, j * 0.11), 0.03, paint('#fff9dc'))
        a.addScaledVector(axis, -j * 0.11)
        b.addScaledVector(axis, -j * 0.11)
      }
    }
    if (!side) {
      this.split[0].copy(left)
      this.split[1].copy(right)
    }
  }

  // Incoming nucleotides follow the next exposed letter. The base leads,
  // followed by the sugar and the three smaller phosphates.
  incoming(site, letter, u, side) {
    const size = Math.min(1, u * 4, (1 - u) * 6)
    if (size <= 0) return
    const arc = Math.sin(u * Math.PI)
    const point = delta => center.copy(site).add(a.set(
      -side * (2.6 + 7 * delta), -0.7 - 11 * delta * delta, 2 + 3 * arc + 0.6 * delta))
    const head = near.copy(point(u))
    const sugar = far.copy(point(u + 0.08 * size))
    rod(this.plates, head, sugar, 0.32 * size, paint(bases[letter].color))
    bead(this.sugars, sugar, 0.39 * size, paint(fresh))
    for (let i = 0; i < 3; i++) {
      bead(this.sugars, point(u + (0.13 + i * 0.045) * size), 0.2 * size, paint(copper))
    }
  }

  update(state, leading, lagging) {
    for (const mesh of this.children) mesh.count = 0
    this.strand(0, state)
    this.strand(-1, state)
    this.strand(1, state)
    if (leading) {
      const { feed, primer, tip } = state
      const progress = tip - primer
      this.incoming(leading.position, forkPair(LEADING_SITE - 1 - Math.floor(feed))[1], 1 - feed % 1, -1)
      if (tip < state.previous) this.incoming(lagging.position, forkPair(PRIMER_SITE + 1 + Math.floor(progress))[0],
        1 - progress % 1, 1)
    }
    for (const mesh of this.children) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
}

// The 6TNY subunits share a frame with the primer terminus. Use the same
// silhouette for the leading polymerase, with a different coat. The clamp
// always faces the new duplex and reverses direction on the lagging arm.
function polymerase({ chains, dna }, leading) {
  const b = new Batch()
  const paint = leading
    ? ['#ff955b', '#d85371', '#faaf7d', '#ffd39a', '#2ec8cd', '#62ede4', '#269cb6']
    : ['#b688fb', '#5266c5', '#fc7eb5', '#f7a164', '#21b0be', '#86eee8', '#5bcfd9']
  const active = new V(...dna.bound[0][0][3]).lerp(new V(...dna.bound[0][1][3]), 0.5)
  for (const [i, { points, faces }] of chains.entries()) {
    const vertices = Array.from({ length: points.length / 3 }, (_, k) => new V().fromArray(points, 3 * k).sub(active))
    for (let j = 0; j < faces.length; j += 3) {
      b.tri(vertices[faces[j]], vertices[faces[j + 1]], vertices[faces[j + 2]], paint[i])
    }
  }
  const model = b.mesh()
  model.scale.setScalar(0.082)
  return model
}

function helicase() {
  const b = new Batch()
  const roll = rng(622)
  for (let i = 0; i < 6; i++) {
    const angle = i * tau / 6
    const lobe = (t, h, r, size, color) => {
      const point = [r * Math.sin(t), h, r * Math.cos(t)]
      b.ball(color, ...point, size, size * 1.11, size, 0)
    }
    lobe(angle, 0.35, 2.45, 1.42, i % 2 ? '#fbb151' : '#f48551')
    lobe(angle + 0.14, -0.67, 2.15, 1.19, i % 2 ? '#b05668' : '#ce6760')
    lobe(angle - 0.25, 1.25, 2.47, 0.83, '#ffdc85')
    lobe(angle + 0.31, 0.25, 3.21, 0.49, '#ffdf86')
    for (let j = 0; j < 19; j++) {
      const u = roll() * tau
      lobe(angle + (roll() - 0.5) * 0.72, 0.2 + 1.26 * Math.cos(u), 2.26 + 1.2 * Math.sin(u),
        0.43 + roll() * 0.5, ['#ffe19a', '#f8aa46', '#ed7c44', '#e67164'][j % 4])
    }
  }
  return b.mesh()
}

const zAxis = new V(0, 0, 1)
function dock(model, n, side, roll) {
  frame(n, side)
  model.position.copy(center)
  model.quaternion.setFromUnitVectors(zAxis, axis.multiplyScalar(-side))
  model.rotateZ(roll)
}

export class ReplicationFork extends T.Group {
  constructor() {
    super()
    this.strands = new Strands()
    this.motor = helicase()
    this.motor.rotation.x = 0.53
    const light = new T.PointLight(0xffeed2, 410, 56)
    light.position.set(-2, 4, 13)
    this.add(light)
    const roll = rng(445)
    const dust = new T.BufferGeometry().setFromPoints(Array.from({ length: 240 }, () =>
      new V((roll() - 0.5) * 73, (roll() - 0.5) * 50, roll() * 26 - 12)))
    this.motes = new T.Points(dust, new T.PointsMaterial({ size: 0.32, map: glow, color: '#b3ffff',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending }))
    this.add(this.motes)
    this.add(this.strands, this.motor)
    this.flash = [halo('#ffcf7e', 10, 0.42), halo('#c0ffff', 11), halo('#ffc3ff', 11)]
    this.flash[0].position.z = 4
    this.add(...this.flash)
    new T.FileLoader().setResponseType('arraybuffer').load('./assets/polymerase.bin', data => {
      const complex = readComplex(data)
      this.leading = polymerase(complex, true)
      this.lagging = polymerase(complex, false)
      this.add(this.leading, this.lagging)
    })
  }

  update(t) {
    const state = replication(t)
    const { phase, feed, tip, recycle } = state
    const angle = tau * phase
    this.motor.rotation.y = -angle
    this.motes.position.set(1.7 * Math.cos(angle), 1.4 * Math.sin(angle), 0)
    this.flash[0].material.opacity = 0.38 + 0.1 * Math.cos(angle * 6)
    if (!this.leading) return this.strands.update(state)
    dock(this.leading, LEADING_SITE, -1, -0.9 + 0.05 * Math.sin(angle * 3))
    dock(this.lagging, T.MathUtils.lerp(tip, PRIMER_SITE, smooth(recycle, 0, 1)), 1, 1.55)
    if (recycle) {
      this.lagging.position.y += 6 * Math.sin(Math.PI * recycle)
      this.lagging.position.z -= 11 * Math.sin(Math.PI * recycle)
    }
    this.strands.update(state, this.leading, this.lagging)
    for (const [i, pol] of [this.leading, this.lagging].entries()) {
      const spark = this.flash[i + 1]
      spark.position.copy(pol.position)
      spark.position.z += 4.2
      spark.material.opacity = (0.4 + 0.2 * Math.cos(tau * feed)) * (i ? 1 - Math.sin(Math.PI * recycle) : 1)
    }
  }
}
