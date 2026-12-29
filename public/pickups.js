import * as T from 'three'
import { Batch, glow } from './art.js'
import { LIPID_RADIUS, RADIUS, makeFrame, smooth, sulfurX } from './track.js'
import { crestSpikes } from './element-art.js'
import { MAX_PLAYERS } from './race.js'
import { compounds, molecules } from './chemistry.js'
import { molecule } from './molecule-art.js'
import { insulinDart, itemCase, shieldBadge } from './item-art.js'
import { sulfurCascade, sulfurColumn } from './sulfur.js'
import { BOX_START, PICKUP_RANGE } from './items.js'
import { bases } from './polymerase.js'

const V = T.Vector3
const palette = { oxygen: '#ff2643', sugar: '#ffc817', atp: '#61ff70', lipid: '#bc62ff', lipidPickup: '#f67cff',
  shield: '#55ffe5', box: '#47ffdf', insulin: '#ff5acd' }
const pickupScale = { oxygen: 1.37, sugar: 1.58, atp: 1.47, lipid: LIPID_RADIUS / 2, lipidPickup: 1.14,
  shield: 1.43, box: 1.13 }
const shapes = {}
const gloss = new T.MeshPhongMaterial({ vertexColors: true, specular: 0xaaa6bf, shininess: 32, side: T.DoubleSide })
gloss.userData.shared = true

function geometry(kind) {
  if (shapes[kind]) return shapes[kind]
  const b = new Batch()
  if (kind === 'box') itemCase(b)
  else if (kind === 'shield') shieldBadge(b)
  else if (kind === 'insulin') insulinDart(b)
  else if (kind === 'oxygen') {
    for (const sign of [-1, 1]) {
      b.ball('#ff122b', sign * 0.43, sign * 0.18, 0, 0.64, 0.64, 0.64, 2)
    }
  } else if (kind in compounds) {
    molecule(b, compounds[kind], kind === 'sugar' ? 0.29 : 0.205, kind === 'sugar' ? '#ffe367' : '#89ff9e')
  } else if (bases[kind]) {
    // Fit each free base to the lane, including the outer atom radii.
    const width = Math.max(...molecules[kind].atoms.map(([, x]) => Math.abs(x))) + 0.51
    molecule(b, kind, 1 / width, bases[kind].color)
  } else if (kind === 'lipidPickup') {
    // Upright, luminous phospholipid. The two tails lie flat on a slick.
    b.ball('#a240d1', 0, 0.64, 0, 0.73, 0.73, 0.73, 2)
    b.ball('#ffa5ff', -0.16, 0.84, 0.13, 0.59, 0.59, 0.59, 2)
    b.rod('#fff4dd', new V(-0.49, 0.17, 0), new V(0.49, 0.17, 0), 0.16, 0.16, 6)
    for (const side of [-1, 1]) {
      const atom = i => new V((0.32 + 0.15 * (i % 2) + 0.04 * i) * side, 0.16 - 0.34 * i, 0)
      for (let i = 0; i < 4; i++) {
        b.rod('#ffac2d', atom(i), atom(i + 1), 0.14, 0.14, 6)
        b.ball('#ffdf73', ...atom(i + 1), 0.16)
      }
    }
  } else {
    b.ball('#361863', 0, -0.08, 0, 2, 0.19, 2.45)
    b.ball('#7d36be', -0.18, 0, 0.35, 1.6, 0.13, 1.85)
    b.ball('#f4a2ff', 0, 0.49, -1, 0.55)
    for (let s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const p = n => new V((0.39 + 0.23 * (n % 2)) * s, 0.24, -0.77 + 0.65 * n)
      b.rod('#ffbb35', p(i), p(i + 1), 0.13, 0.13, 6)
    }
  }
  shapes[kind] = b.build()
  shapes[kind].userData.shared = true
  return shapes[kind]
}

const xAxis = new V(1, 0, 0)
const yAxis = new V(0, 1, 0)
const zAxis = new V(0, 0, 1)
const dummy = new T.Object3D()
const frame = makeFrame()

export function carriedLipid() {
  const lipid = new T.Mesh(geometry('lipidPickup'), gloss)
  lipid.scale.setScalar(0.58)
  lipid.visible = false
  return lipid
}

// One instance buffer per object type, including ammunition in flight.
export class Pickups {
  constructor(track, elementStyle) {
    this.track = track
    if (track.theme.atpRain) this.drops = new Map()
    this.group = new T.Group()
    this.meshes = {}
    this.lights = {}
    const colors = { ...palette }
    if (track.theme.polymerase) for (const [letter, base] of Object.entries(bases)) colors[letter] = base.color
    for (const [kind, tint] of Object.entries(colors)) {
      const mesh = new T.InstancedMesh(geometry(kind), gloss, 128)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      this.group.add(mesh)
      this.meshes[kind] = mesh
      if (kind === 'lipid') continue
      const light = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
        map: glow, color: tint, transparent: true, opacity: 0.95,
        depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      }), 128)
      light.instanceMatrix.setUsage(T.DynamicDrawUsage)
      light.frustumCulled = false
      this.lights[kind] = light
      this.group.add(light)
    }
    const vents = track.items.filter(o => o.kind === 'sulfur' && !o.arc && !o.spinRadius).length
    const spinners = track.items.filter(o => o.kind === 'sulfur' && o.spinRadius).length
    const arcs = track.items.filter(o => o.arc).length
    if (vents) {
      this.meshes.sulfur = sulfurColumn(vents)
      this.group.add(this.meshes.sulfur)
    }
    if (spinners) {
      this.meshes.spinner = sulfurColumn(spinners, true)
      this.group.add(this.meshes.spinner)
    }
    if (arcs) {
      this.meshes.cascade = sulfurCascade(arcs, RADIUS * track.widthScale)
      this.group.add(this.meshes.cascade)
    }
    if (track.raggedHelices.length && !track.polysome) {
      this.meshes.spike = crestSpikes(track, elementStyle)
      this.group.add(this.meshes.spike)
    }
    this.all = Object.values(this.meshes).concat(Object.values(this.lights))
  }

  update(d, time, hidden, shots, slicks, raceTime, fallingInPlace) {
    for (const mesh of this.all) mesh.count = 0
    if (this.meshes.sulfur) this.meshes.sulfur.material.uniforms.time.value = time
    if (this.meshes.spinner) this.meshes.spinner.material.uniforms.time.value = time
    if (this.meshes.cascade) this.meshes.cascade.material.uniforms.time.value = time
    for (const slick of slicks) {
      const gap = this.track.gap(d, slick.d)
      if (gap > -115 && gap < PICKUP_RANGE) this.place(slick, time)
    }
    for (const o of this.track.itemsBetween(d - 115, d + PICKUP_RANGE)) {
      if (o.kind === 'portal' || o.kind === 'pad' || o.kind === 'proline' || o.kind === 'ramp' || hidden.has(o.id)) continue
      // A passed pickup can fill the stationary camera during a fall.
      if (fallingInPlace && o.d < d && o.d > d - 15 && o.kind !== 'lipid') continue
      if (o.kind === 'box' && !o.overGap && raceTime < BOX_START) continue
      if (o.rain) this.drop(o, d, time)
      else this.place(o, time, false, raceTime)
    }
    if (this.drops) this.flyby(d, time)
    if (this.track.raggedHelices.length) this.crests(d, time, hidden, raceTime)
    for (const shot of shots) {
      if (shot.kind === 'mega' || shot.kind === 'tele') continue
      const gap = this.track.gap(d, shot.d)
      if (gap > -115 && gap < 220) this.place(shot, time, true)
    }
    for (const mesh of this.all) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
  }

  // Start the shower as it comes into view. Even a boosted kart sees the
  // molecules reach their shared pickup lanes before it can touch them.
  drop(o, d, time) {
    const gap = o.d - d
    if (gap > 86 + 8 * (o.id % 3)) {
      this.drops.delete(o.id)
      return
    }
    if (!this.drops.has(o.id)) this.drops.set(o.id, time)
    const age = Math.min(1, (time - this.drops.get(o.id)) / (1.03 + 0.09 * (o.id % 3)))
    const fall = Math.min(1 - age * age, smooth(16 + 6 * (o.id % 3), 85, gap))
    if (!fall) return this.place(o, time)
    this.place({ ...o, height: 1.85 + 27 * fall, x: o.x + 8 * fall * Math.sin(o.id * 2.4) }, time)
  }

  // These high passes never enter the collision list or cross a tunnel.
  flyby(d, time) {
    const wave = Math.floor(time / 4.3)
    const phase = time - wave * 4.3
    if (phase > 1.3) return
    for (let i = 0; i < 2; i++) {
      const progress = phase - i * 0.29
      if (progress < 0 || progress > 1) continue
      const at = d + 42 - progress * 35 + 12 * i
      if ((!this.track.closed && at > this.track.length) || this.track.section(at).tube) continue
      const direction = wave % 2 ? -1 : 1
      const x = (progress - 0.5) * 92 * direction
      const height = 8.7 + i * 3.4 + 22 * (progress - 0.5) ** 2
      this.place({ kind: 'atp', d: at, x, height }, time)
      const tail = this.lights.atp
      for (let j = 1; j <= 9 && tail.count < tail.instanceMatrix.count; j++) {
        this.track.frame(at + 0.43 * j, x - direction * j, height, frame)
        dummy.scale.setScalar(3.5 - j * 0.34)
        dummy.matrix.compose(frame.pos, frame.rotation, dummy.scale)
        tail.setMatrixAt(tail.count++, dummy.matrix)
      }
    }
  }

  crests(d, time, hidden, raceTime) {
    const spikes = this.meshes.spike
    // Keep the tip above jump height even at the handoff between sockets.
    const phase = raceTime <= 0 ? 0.5 : (raceTime + 1e-8) % 1
    const rise = 0.25 + 0.75 * smooth(0, 0.17, Math.min(phase, 1 - phase))
    for (const { crest } of this.track.raggedHelices) {
      for (const panel of crest.panels) {
        const gap = this.track.gap(d, panel.d)
        if (gap < -115 || gap > PICKUP_RANGE) continue
        const content = crest.content(panel, raceTime)
        if (content === 'spike') {
          this.track.frame(panel.d, panel.x, crest.height, frame)
          dummy.scale.set(1, rise, 1)
          dummy.matrix.compose(frame.pos, frame.rotation, dummy.scale)
          spikes.setMatrixAt(spikes.count++, dummy.matrix)
        } else if (content === 'oxygen' && !hidden.has(panel.id)) this.place(panel, time)
      }
    }
  }

  place(o, time, flying = false, raceTime = 0) {
    const kind = o.base ?? o.kind
    const mesh = o.arc ? this.meshes.cascade : o.spinRadius ? this.meshes.spinner : this.meshes[kind]
    if (mesh.count === mesh.instanceMatrix.count) return
    if (kind === 'sulfur') {
      const seg = this.track.section(o.d)
      const x = o.spinRadius ? sulfurX(o, raceTime) : o.x
      this.track.frame(o.d, x, o.arc ? -seg.radius : 0.06, frame)
      dummy.position.copy(frame.pos)
      dummy.quaternion.copy(frame.rotation)
      if (o.arc) dummy.scale.setScalar(1)
      else dummy.scale.set(o.halfWidth, o.spinRadius ? 2 * o.spinRadius - 0.12 : 14.5, Math.min(1.7, o.halfWidth))
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count++, dummy.matrix)
      return
    }
    const spin = time * 2.6 + (o.id ?? 0)
    const scale = o.base ? Math.min(1.87, o.halfWidth * 0.96) : flying ? (kind === 'insulin' ? 1.26 : 0.75) : pickupScale[kind]
    const height = o.overGap ? 4.5 : kind === 'shield' && !o.ground ? 3.75 : o.height ?? 1.85
    const h = kind === 'lipid' ? 0.22 : height + 0.13 * Math.sin(spin)
    this.track.frame(o.d, o.x, h, frame)
    dummy.position.copy(frame.pos)
    dummy.quaternion.copy(frame.rotation)
    const light = this.lights[kind]
    if (light) {
      dummy.scale.setScalar(flying ? 6 : 4.5 * scale)
      dummy.updateMatrix()
      light.setMatrixAt(light.count++, dummy.matrix)
      const badge = o.base || kind === 'box' || kind === 'shield'
      dummy.rotateOnAxis(yAxis, Math.sin(spin) * (badge ? 0.31 : flying ? 0.08 : 0.56))
      dummy.rotateOnAxis(zAxis, flying ? time * 16 : Math.cos(spin) * (badge ? 0.12 : 0.39))
      dummy.rotateOnAxis(xAxis, -0.12)
    }
    dummy.scale.setScalar(scale)
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count++, dummy.matrix)
  }
}

// A fixed pool of pickup sparks. Their local offsets follow the kart through
// bends so even a short flash stays visible at full speed.
const sparkColors = { ...palette, proline: '#ff8238', drift: '#ffb727', burst: '#ff4e84', sulfur: '#ffed27',
  crest: '#fff1aa', spike: '#ff5845', ribosome: '#ff5845', lysozyme: '#ff4762',
  ramp: '#4afcff', slam: '#78ffdc', wall: '#ff5883', slamHit: '#ff5883', wallBreak: '#ffcf7e',
  armorBlock: '#ffb65d', ramHit: '#ff6927', lipidBreak: '#bb73ff', lipidPop: '#ff82ff',
  hit: '#ff2643', bump: '#ff9e38', pad: '#ffec24', portal: '#cc7bff', return: '#45e8ff', finish: '#ffe843' }
const white = new T.Color('#ffffff')
const sparkColor = new T.Color()
const streaks = 14
const windStreaks = 12
const ice = new T.Color('#25d5ff'), fire = new T.Color('#ffa420'), hot = new T.Color('#ff3771')

export class Sparks {
  constructor(track) {
    this.track = track
    this.pool = Array.from({ length: 160 }, () => ({ until: -1 }))
    this.cursor = 0
    const capacity = this.pool.length + MAX_PLAYERS * (2 * (streaks + windStreaks) + 40)
    this.mesh = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial(), capacity)
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
  }

  emit(events, now) {
    for (const [kind, id, target, detail, x] of events) {
      const color = kind === 'base' ? bases[detail].color : sparkColors[kind]
      if (!color) continue
      // A shot can pop a slick far ahead of the firing kart.
      let impact
      if (kind === 'lipidPop') {
        const { pos, rotation } = this.track.frame(detail, x, target == null ? 0.55 : 1.5)
        impact = { position: pos, quaternion: rotation, visible: true }
      }
      const amount = kind === 'hit' || kind === 'finish' || kind === 'wallBreak' ? 26 : 13
      for (let n = 0; n < amount; n++) {
        const s = this.pool[this.cursor]
        this.cursor = (this.cursor + 1) % this.pool.length
        s.until = now + 0.41
        s.id = id
        s.impact = impact
        s.color = color
        s.angle = n * 2.4
        s.radius = 1.6 + Math.random() * 1.35
        s.speed = 2.4 + Math.random() * 5
      }
    }
  }

  // Two fans of sparks come off the skids. Phase each streak independently
  // so the fans stream continuously even at low frame rates.
  skid({ model, slide, stage }, now) {
    const mesh = this.mesh
    for (let side = -1; side <= 1; side += 2) {
      for (let n = 0; n < streaks; n++) {
        const age = (now * (4 + n % 4) + n * 0.618 + side * 0.19 + 1) % 1
        const spread = (n * 0.37) % 1
        const size = Math.abs(slide) * (1 - age * age) * (1 + stage * 0.24)
        const along = age * (2.3 + spread * 1.55)
        dummy.position.set(side * (1.21 + along * spread * 0.45),
          -0.75 + age * (0.25 + n % 5 * 0.18), 0.58 + along)
        dummy.position.multiply(model.scale).applyQuaternion(model.quaternion).add(model.position)
        dummy.quaternion.copy(model.quaternion)
        dummy.rotateY(side * spread * 0.45)
        dummy.rotateX(-0.15)
        dummy.scale.set(0.048 * size, 0.056 * size, (0.22 + spread * 0.3) * size)
        dummy.updateMatrix()
        mesh.setMatrixAt(mesh.count, dummy.matrix)
        mesh.setColorAt(mesh.count++, sparkColor.copy(stage === 2 ? hot : stage ? fire : ice).lerp(white, (1 - age) ** 3))
      }
    }
  }

  // Two short waves of air curl around the hull. The lower streaks pick
  // up a few flecks of gold as they skim the road.
  wind({ model }, age) {
    const mesh = this.mesh
    for (const side of [-1, 1]) {
      for (let i = 0; i < windStreaks; i++) {
        const f = age * 2.45 - (i * 0.37 + side * 0.09 + 1) % 1
        if (f <= 0 || f >= 1) continue
        const dust = i % 3 === 0
        const size = Math.sin(f * Math.PI)
        const x = 1.65 + 0.84 * size + (i % 5) * 0.31
        const y = dust ? -1.9 + f * 0.7 : -1.12 + (i % 7) * 0.43 + size * 0.42
        dummy.position.set(side * x, y, f * 10 - 4)
        dummy.position.multiply(model.scale).applyQuaternion(model.quaternion).add(model.position)
        dummy.quaternion.copy(model.quaternion)
        dummy.rotateY(side * 0.25 * Math.cos(f * Math.PI))
        dummy.rotateX(dust ? -0.07 : -0.13 * Math.cos(f * Math.PI))
        const width = (dust ? 0.054 : 0.031) * size
        dummy.scale.set(width, width, (dust ? 0.22 : 1.42) * size)
        dummy.updateMatrix()
        mesh.setMatrixAt(mesh.count, dummy.matrix)
        mesh.setColorAt(mesh.count++, sparkColor.copy(dust ? fire : ice).lerp(white, 0.38 + 0.54 * size))
      }
    }
  }

  // Two expanding rings of incandescent fragments shoot out of the jets.
  // Use the boost timer so a late network frame still sees the right phase.
  blast({ model, burst }) {
    const mesh = this.mesh
    for (let n = 0; n < 40; n++) {
      const angle = n * 2.4
      const spread = (n % 7) / 7
      const radius = 0.38 + (1 - burst) * (3.4 + spread * 4.5)
      const size = Math.min(1, burst * 2)
      dummy.position.set((n % 2 ? -1.32 : 1.32) + Math.cos(angle) * radius,
        Math.sin(angle) * radius * 0.72, 1.3 + (1 - burst) * (5 + 6 * spread))
      dummy.position.multiply(model.scale).applyQuaternion(model.quaternion).add(model.position)
      dummy.rotation.set(0, 0, angle)
      dummy.rotateY(0.61)
      dummy.quaternion.premultiply(model.quaternion)
      dummy.scale.set(0.061 * size, 0.061 * size, (0.48 + spread * 0.66) * size)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, sparkColor.copy(n % 3 ? hot : fire).lerp(white, burst ** 3))
    }
  }

  update(models, now) {
    const mesh = this.mesh
    mesh.count = 0
    for (const view of models.values()) {
      if (!view.model.visible) continue
      if (view.windAt != null && now - view.windAt < 0.82) this.wind(view, now - view.windAt)
      if (Math.abs(view.slide) > 0.08) this.skid(view, now)
      if (view.burst > 0) this.blast(view)
    }
    for (const s of this.pool) {
      if (s.until < now) continue
      const model = s.impact ?? models.get(s.id)?.model
      if (!model?.visible) continue
      const life = (s.until - now) / 0.41
      const r = s.radius * (1.3 - life)
      dummy.position.set(Math.cos(s.angle) * r, Math.sin(s.angle) * r * 0.7, (1 - life) * s.speed)
      dummy.position.applyQuaternion(model.quaternion).add(model.position)
      dummy.rotation.set(0, 0, s.angle)
      dummy.scale.set(0.13 * life, 0.081 * life, 0.32 * life)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, sparkColor.set(s.color).lerp(white, life * 0.58))
    }
    if (mesh.count) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor.needsUpdate = true
    }
  }
}
