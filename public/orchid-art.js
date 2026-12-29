import * as T from 'three'
import { Batch, halo, rng, rot } from './art.js'
import { band, cap, ring } from './environments/forms.js'
import { BRANCH_LIFE, BRANCH_RADIUS, branchGrowth, DIRT_TIME, SWAT_TIME, swatReach } from './orchid.js'
import { jumpHeight } from './race.js'
import { makeFrame, smooth, TAU } from './track.js'

const V = T.Vector3
const soil = ['#331c29', '#4d2630', '#73362a', '#9c4a31', '#bc633e', '#e89855']
const bark = ['#592839', '#bc5b38', '#ffc16d', '#a95130', '#803646', '#421f35', '#783331', '#c06939']
const thorn = ['#471026', '#a40d32', '#ff3334', '#ff7845', '#ac1239', '#630e2f']
const tip = ['#ff3435', '#ff9659', '#fff9cf', '#fff2cd', '#ff5a37', '#9c1231']
const frame = makeFrame()

// Keep the loose grains in the same footprint as the knuckles.
function earth(roll) {
  const b = new Batch()
  const size = BRANCH_RADIUS
  const rim = ring(44, angle => {
    const r = size * (0.78 + 0.19 * roll())
    return new V(Math.cos(angle) * r, 0.07, Math.sin(angle) * r * 0.82)
  })
  const crown = rim.map(p => new V(p.x * 0.52, 0.32 + roll() * 0.32, p.z * 0.52))
  band(b, rim, crown, i => soil[i % 3])
  cap(b, crown, new V(0, 0.84, 0), i => soil[1 + i % 3])
  const pebble = new T.OctahedronGeometry()
  for (let i = 0; i < 840; i++) {
    const a = i * 2.4, r = Math.sqrt(roll()), radius = (0.04 + roll() ** 2 * 0.23) * (1.2 - r * 0.58)
    const h = Math.max(0.055, 0.95 * (1 - r)) + 0.09 * roll()
    b.shape(pebble, soil[Math.floor(roll() * soil.length)], size * r * Math.cos(a), h,
      size * 0.82 * r * Math.sin(a), radius, radius * 0.84, radius * 1.24, rot(a, a * 2, i))
  }
  pebble.dispose()
  return b.mesh()
}

// Run continuous bark ridges around the bends, then taper to a hooked tip.
function limb(b, sections, thickness = 1, claw = false) {
  const axis = new V(1, 0, 0)
  const path = sections.map(([x, y, z]) => new V(x, y, z))
  let prev
  for (let i = 0; i < path.length; i++) {
    const tangent = new V().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]).normalize()
    axis.projectOnPlane(tangent).normalize()
    const across = new V().crossVectors(axis, tangent)
    const rim = ring(6, (a, j) => {
      const r = sections[i][3] * thickness * (j % 2 ? 0.87 : 1)
      return path[i].clone().addScaledVector(axis, Math.cos(a) * r).addScaledVector(across, Math.sin(a) * r)
    })
    const end = path.length - 1
    const colors = !claw || i < end - 1 ? bark : i === end ? tip : thorn
    if (i) band(b, prev, rim, j => colors[j % colors.length])
    else cap(b, rim, path[i], bark[0])
    if (i === end) cap(b, rim, path[i], claw ? '#ffe4a0' : bark[1])
    prev = rim
  }
}

// Folded leaves and a small cluster of pink petals at a fork.
function sprig(b, start, sign, size) {
  for (let i = -2; i <= 2; i++) {
    const a = 0.68 + i * 0.56, flower = Math.abs(i) < 2
    const tip = new V(sign * Math.cos(a), Math.sin(a), 0.33).multiplyScalar(size * (flower ? 0.74 : 1.2)).add(start)
    const mid = start.clone().lerp(tip, 0.56)
    const vein = mid.clone().add(new V(0, 0, size * 0.15))
    for (const s of [-1, 1]) {
      const edge = mid.clone().addScaledVector(new V(-sign * Math.sin(a), Math.cos(a), 0), size * 0.2 * s)
      b.tri(start, edge, vein, flower ? '#df366a' : '#167c5e')
      b.tri(vein, edge, tip, flower ? s < 0 ? '#ff7098' : '#ffccac' : s < 0 ? '#31b58a' : '#98df85')
    }
  }
  b.ball('#ffcf60', start.x, start.y, start.z + 0.12, size * 0.15, size * 0.13, size * 0.12, 0)
}

const shoulder = new V(0, 0.86, 0)
const boneLength = 3.4
const vertical = new V(0, 1, 0)
const elbow = new V(), direction = new V()

// Knots cover the two ends as the elbow folds.
function bone(upper) {
  const b = new Batch()
  const sign = upper ? 1 : -1
  limb(b, [[0, 0, 0, upper ? 0.83 : 1.08], [0.26 * sign, 0.83, -0.07, 0.76],
    [0, 1.48, 0.04, 0.61], [-0.16 * sign, 2.46, 0.22, 0.57], [0, boneLength, 0, 0.77]])
  b.ball(bark[3], 0, boneLength, 0, 0.87, 0.85, 0.84, 0)
  const bud = new V(1.13 * sign, 1.85, 0.32)
  b.rod(bark[6], new V(0, 1.18, 0), bud, 0.32, 0.08, 5)
  sprig(b, bud, sign, 0.88)
  return b.mesh()
}

function arm() {
  const trunk = new Batch()
  limb(trunk, [[0, 0, 0, 1.48], [0, 0.8, 0, 1.24], [0, 1.28, 0, 0.78]])
  for (let i = 0; i < 7; i++) {
    const a = TAU * i / 7, x = Math.cos(a), z = Math.sin(a)
    limb(trunk, [[0, 1.04, 0, 0.55], [1.31 * x, 0.83, z, 0.38],
      [2.4 * x + z * 0.4, 0.52, 1.85 * z, 0.18], [3.7 * x, 0.09, 2.8 * z, 0.03]])
  }
  sprig(trunk, new V(0.97, 0.93, 0.32), 1, 1.54)
  const roots = trunk.mesh()
  roots.add(bone(false), bone(true), hand())
  return roots
}

// Local +Z points back up the road. The thumb opposes the four taller forks.
function hand() {
  const thickness = 1.15
  const pad = new Batch()
  limb(pad, [[0, -0.3, 0, 0.84], [-0.15, 0.25, -0.08, 1.08],
    [0, 0.93, 0, 1.41], [0.08, 1.58, 0.06, 0.96]], thickness)
  sprig(pad, new V(-0.92, 0.53, 0.78), -1, 1.15)
  const palm = pad.mesh()
  // Enlarge the whole claw about the wrist, keeping the arm joints in place.
  palm.scale.setScalar(1.3)
  for (const [x, y, spread, h] of [[-1.06, 0.89, -2.02, 2.45], [-0.48, 1.25, -0.82, 3.08],
    [0.33, 1.25, 0.87, 3.39], [1.03, 0.81, 2.47, 2.37], [-0.72, 0.1, -2.97, 0.63]]) {
    const b = new Batch()
    limb(b, [[0, -0.2, 0, 0.6], [spread * 0.63, h * 0.45, 0.12, 0.48],
      [spread * 0.72, h * 0.78, 0.42, 0.34], [spread, h, 0.76, 0.39],
      [spread * 1.03, h * 1.03, 1.69, 0.32], [spread * 0.86, h * 0.89, 2.68, 0.24],
      [spread * 0.54, h * 0.57 - 0.26, 3.08, 0.018]], thickness, true)
    const fork = new V(spread * 0.63, h * 0.45, 0.12)
    const bud = fork.clone().add(new V(Math.sign(x) * 0.81, 0.3, 0.45))
    b.rod(bark[3], fork, bud, 0.19, 0.06, 5)
    if (h > 2) sprig(b, bud, Math.sign(x), 0.84)
    const finger = b.mesh()
    finger.position.set(x, y, 0.12)
    palm.add(finger)
  }
  return palm
}

// Cock the wrist just before contact. A last-second dodge still gets away.
// After impact, use the frozen position of the swatted kart on every client.
function swingAt(track, b, racers, focus, time, growth) {
  if (b.swat) {
    const { victims } = b.swat
    const p = victims.includes(focus?.id) ? focus : racers.find(p => p.id === victims[0])
    if (p) return { t: time - p.branchStart, side: p.branchFall, x: p.x - b.x,
      z: track.gap(p.d, b.d), height: p.branchHeight }
    return
  }
  const radius = swatReach(track, b) * growth
  let soonest = 0.26, swing
  for (const p of racers) {
    if (p.fall || p.finish || p.stun || p.auto || p.shield || p.v <= 0) continue
    const x = p.x - b.x
    const miss = Math.max(0, Math.abs(x) - radius)
    if (miss >= 2.5) continue
    const gap = track.gap(p.d, b.d)
    const z = Math.sqrt(Math.max(0, radius * radius - x * x))
    // Ease back to idle when a last-second turn clears the fingertips.
    const eta = Math.max(0, gap - z, -gap) / p.v + miss * 0.11
    if (eta >= soonest) continue
    soonest = eta
    const side = Math.sign(x) || Math.sign(p.vx) || Math.sign(b.x - track.sample(b.d, 'offset')) || 1
    swing = { t: -eta, side, x, z, height: jumpHeight(p) }
  }
  return swing
}

function poseArm(roots, b, age, growth, swing) {
  const [base, forearm, palm] = roots.children
  const t = swing?.t ?? SWAT_TIME, side = swing?.side ?? 0
  const reach = smooth(-0.26, -0.035, t) * smooth(SWAT_TIME, 0.23, t)
  const slap = smooth(-0.1, 0.12, t)
  const phase = (age - DIRT_TIME) * 5
  const sway = Math.sin(phase * 0.72)
  const wrist = palm.position
  wrist.set(0.55 * sway, 4.28 + 0.46 * Math.sin(phase), 0.36 + 0.22 * Math.cos(phase * 0.72))
  if (swing) {
    // Swing through a wider arc around the same point of contact.
    wrist.x += reach * (swing.x + side * (7 * slap - 4.82) - wrist.x)
    wrist.y += reach * (1.25 + swing.height + 1.95 * slap - wrist.y)
    wrist.z += reach * (Math.max(0.36, swing.z - 2.1) - wrist.z)
  }

  // Solve the elbow halfway along the reach. For a wide pass, grow the
  // two wooden segments together so the wrist never detaches.
  direction.subVectors(wrist, shoulder)
  const halfSq = direction.lengthSq() / 4
  const radius = Math.sqrt(Math.max(0.8, boneLength ** 2 - halfSq))
  base.scale.y = forearm.scale.y = Math.sqrt(halfSq + radius ** 2) / boneLength
  elbow.set(b.x < 0 ? 1 : -1, 1.1, -0.88).projectOnPlane(direction).setLength(radius)
    .add(shoulder).addScaledVector(direction, 0.5)
  base.position.copy(shoulder)
  base.quaternion.setFromUnitVectors(vertical, direction.subVectors(elbow, shoulder).normalize())
  forearm.position.copy(elbow)
  forearm.quaternion.setFromUnitVectors(vertical, direction.subVectors(wrist, elbow).normalize())

  palm.rotation.set(0.12 * Math.sin(phase) * (1 - reach) + 0.92 * reach,
    side * reach * (0.96 + 0.62 * slap), -0.1 * sway * (1 - reach) - side * reach * 0.14)
  palm.children.forEach((finger, i) => {
    const idle = smooth(-0.5, 0.9, Math.sin(phase - 2.9 + i * 0.24))
    const curl = idle * (1 - reach)
    finger.rotation.x = (i === 4 ? -0.34 : 0.58) * curl - 0.62 * reach
    finger.rotation.z = -(1 - growth) * finger.position.x * 0.52 + curl * finger.position.x * 0.18
  })
}

const grain = new T.Object3D()

// Use the race clock for each ballistic arc, including after a pause or late join.
function erupt(mesh, grains, age) {
  const burst = 1.8 * smooth(0, DIRT_TIME, age) + 2.8 * smooth(0.46, 0, Math.abs(age - DIRT_TIME - 0.18))
  mesh.visible = age < DIRT_TIME + 1
  if (!mesh.visible) return
  const fade = smooth(DIRT_TIME + 1, DIRT_TIME + 0.38, age)
  grains.forEach(({ x, z, size, phase, speed }, i) => {
    const t = (age * speed + phase) % 1
    const r = 0.16 + 0.84 * t
    grain.position.set(x * r, 0.24 + 4 * t * (1 - t) * (0.92 + burst * phase), z * r)
    grain.rotation.set(i, t * 9, i + t * 5)
    grain.scale.setScalar(size * fade)
    grain.updateMatrix()
    mesh.setMatrixAt(i, grain.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
}

// The slap shakes loose a fan of petals at the point of impact.
function scatter(mesh, swing) {
  const age = swing?.t
  mesh.visible = age > 0 && age < 0.42
  if (!mesh.visible) return
  const size = smooth(0, 0.06, age) * smooth(0.42, 0.21, age)
  for (let i = 0; i < mesh.count; i++) {
    const a = i * 2.4
    const x = (11 + i * 0.96) * age
    grain.position.set(swing.x + swing.side * x,
      swing.height + 2 + age * (12 + 11 * Math.sin(a) - 25 * age), swing.z + age * 10 * Math.cos(a))
    grain.rotation.set(a + age * 17, i + age * 9, age * 5 + a)
    grain.scale.set(0.38 * size, 0.15 * size, 0.05 * size)
    grain.updateMatrix()
    mesh.setMatrixAt(i, grain.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}

export class OrchidGarden extends T.Group {
  constructor(track) {
    super()
    this.track = track
    const roll = rng(track.theme.seed)
    this.grains = Array.from({ length: 192 }, (_, i) => {
      const r = (0.35 + roll() * 0.61) * BRANCH_RADIUS
      return { x: Math.cos(i * 2.4) * r, z: Math.sin(i * 2.4) * r * 0.84,
        size: 0.05 + roll() ** 3 * 0.16, phase: roll(), speed: 1.1 + roll() }
    })
    const rain = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial(), this.grains.length)
    rain.frustumCulled = false
    rain.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.grains.forEach((g, i) => rain.setColorAt(i, new T.Color(i % 5 ? soil[2 + i % 4] : '#ffe997')))
    const petals = new T.InstancedMesh(rain.geometry, rain.material, 18)
    petals.frustumCulled = false
    petals.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const colors = ['#ff4a80', '#ffd176', '#ff97b2', '#8ee774']
    for (let i = 0; i < petals.count; i++) petals.setColorAt(i, new T.Color(colors[i % colors.length]))
    const root = new T.Group()
    const glow = halo('#ff613d', 7)
    glow.position.y = 0.98
    root.add(earth(roll), rain, arm(), glow, petals)
    root.visible = false
    this.add(root)
  }

  update(d, branches, time, racers = [], focus) {
    let index = 0
    for (const b of branches) {
      const gap = this.track.gap(d, b.d), age = time - b.born
      if (gap < -160 || gap > 340 || age < 0 || age >= BRANCH_LIFE) continue
      if (!this.children[index]) this.add(this.children[0].clone())
      const root = this.children[index++]
      this.track.frame(b.d, b.x, 0, frame)
      root.visible = true
      root.position.copy(frame.pos)
      root.quaternion.copy(frame.rotation)
      const [mound, rain, roots, glow, petals] = root.children
      const growth = branchGrowth(age)
      const spread = smooth(0, 0.44, age) * smooth(BRANCH_LIFE, BRANCH_LIFE - 0.22, age)
      mound.scale.set(spread, spread * (1 + 0.14 * Math.sin(age * 21) * (1 - growth)), spread)
      glow.scale.setScalar(spread * (1 - growth) * (6 + age + 1.5 * Math.sin(age * 13)))
      erupt(rain, this.grains, age)
      const swing = growth > 0 ? swingAt(this.track, b, racers, focus, time, growth) : null
      scatter(petals, swing)
      roots.visible = growth > 0
      if (!roots.visible) continue
      roots.scale.setScalar(growth)
      poseArm(roots, b, age, growth, swing)
    }
    for (; index < this.children.length; index++) this.children[index].visible = false
  }
}
