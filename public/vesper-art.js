import * as T from 'three'
import { Batch, halo, rot, unlit } from './art.js'
import { lathe, local } from './environments/forms.js'
import { ORBIT_HEIGHT, TAU, clamp, makeFrame, smooth } from './track.js'
import { BEAM_RADIUS, CHARGE, OUTER_BEAMS, cannonSlope, laserAngle, stationBetween } from './vesper.js'
import { DockTraffic, flyShips } from './vesper-ships.js'
import { BombField } from './vesper-bombs.js'

const iron = '#17203d', steel = '#424e73', jade = '#398887'
const copper = '#b66641', brass = '#efaf68', gold = '#ffe097'
const v = (x, y, z) => new T.Vector3(x, y, z)
const frame = makeFrame()

// A rotating contact shoe carries the beam around the fixed brass hoop.
function gate(radius, inside) {
  const b = new Batch(unlit), glow = new Batch(unlit)
  const ends = inside ? 2 : OUTER_BEAMS
  const rim = inside ? radius : radius + ORBIT_HEIGHT
  for (let i = 0; i < ends; i++) {
    const p = local(0, 0, 0, 1, rot(0, 0, -TAU * i / ends))
    const base = (x, y, z) => p(x, rim - y, z)
    lathe(b, base, 8, [
      [-0.16, 1.65, iron], [0.26, 1.77, brass], [0.46, 1.61, steel],
      [0.73, 1.35, iron], [0.84, 1.27, '#ff2840'], [1.01, 1.24, gold],
      [1.19, 1.08, '#771533'], [1.34, 0.96, '#ff3b34'],
    ])
    const a = inside ? 0 : radius - 0.08
    const end = rim - 1.32
    b.rod('#ff092c', p(0, a), p(0, end), BEAM_RADIUS, BEAM_RADIUS, 8)
    for (const front of [-1, 1]) {
      const strip = (mesh, w, z, tint) => mesh.quad(p(-w, a, front * z), p(w, a, front * z),
        p(w, end, front * z), p(-w, end, front * z), tint)
      strip(b, 0.45, 0.78, '#ff5450')
      strip(b, 0.19, 0.8, '#fff0bd')
      for (const w of [1.04, 1.45, 2.12]) strip(glow, w, 0.82, '#ff0622')
    }
    if (!inside) {
      // A red footprint marks the lane on the rounded road itself.
      b.rod('#ff2535', p(0, radius - 0.16), p(0, radius + 0.12), 1.63, 1.1, 8)
      b.rod('#ffba76', p(0, radius + 0.12), p(0, radius + 0.3), 1.1, 0.8, 8)
    }
  }
  const mesh = b.mesh()
  mesh.add(glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.18,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })))
  return mesh
}

// A counterweighted loading arm supports the barrel above the shoulder.
function mount() {
  const b = new Batch(), lights = new Batch(unlit)
  lathe(b, local(16, 0, -9), 8, [
    [-9, 1, iron], [-5, 3.8, jade], [-3.6, 4.8, copper], [-2.7, 5, iron],
    [0.4, 5, brass], [0.9, 4.6, steel], [1.8, 4, iron], [10, 3.7, jade],
    [10.8, 4.4, copper], [11.4, 4.6, steel], [15.3, 3.9, brass], [15.9, 3.4, iron], [17.6, 1.6, copper],
  ])
  for (const z of [-11.4, -6.6]) {
    const foot = v(16, 2.2, z), elbow = v(12, 12.6, z)
    b.rod(steel, foot, elbow, 1.85, 1.2, 6)
    b.rod(copper, v(14, 14.8, z), v(3, 14.8, z), 1.48, 1.16, 6)
    b.rod(iron, elbow, v(4, 13, z), 1.8, 1.6, 6)
    b.rod(brass, v(15, 16.3, z), v(3, 16.3, z), 0.29, 0.29, 5)
    b.rod(jade, v(19, -4.5, z), v(19, 16.5, z), 1.3, 0.7, 6)
    lights.rod('#8cffff', v(19, 16.5, z), v(19, 17.4, z), 0.62, 0.55, 6)
  }
  b.rod(iron, v(-3, 14, -9), v(5, 14, -9), 2.4, 2.4, 8)
  b.box(steel, 16, -0.5, -9, 13, 1.7, 11)
  for (let i = 0; i < 4; i++) {
    b.box(jade, 16, 3.2 + i * 1.68, -5.3, 5.3, 1.25, 1.4)
    lights.box('#ffcb74', 16, 3.2 + i * 1.68, -4.56, 3.9, 0.34, 0.14)
  }
  const root = b.mesh()
  root.add(lights.mesh())
  return root
}

// Local +Z points into oncoming traffic. The bore is the launch origin.
function barrel() {
  const b = new Batch(), trim = new Batch(unlit), charge = new Batch(unlit)
  const axis = (x, z, y) => v(x, y, z)
  lathe(b, axis, 10, [
    [-16, 1.9, iron], [-14.6, 3.6, jade], [-13, 4.1, copper], [-12.5, 4.35, iron],
    [-8, 4.35, steel], [-7.3, 3.7, jade], [-5.9, 3.3, iron], [-2, 3.1, copper],
    [-1.6, 3.8, steel], [-0.4, 3.8, brass], [0, 3.38, iron], [0.07, 2.78, copper],
    [0.12, 2.61, iron], [0.12, 2, steel], [-1.8, 1.92, '#270f28'],
  ])
  trim.rod('#a82a24', v(0, 0, -1.7), v(0, 0, -1.55), 1.32, 1.2, 10)
  trim.rod('#360f21', v(0, 0, -1.52), v(0, 0, -1.4), 1, 0.9, 10)
  trim.ball('#ff7932', 0, 0, -1.2, 0.4)
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10
    const p = local(0, 0, 0, 1, rot(0, 0, angle))
    const lug = (mesh, color, y, z, w, h, l) => mesh.box(color, ...p(0, y, z).toArray(), w, h, l, rot(0, 0, angle))
    lug(b, i % 2 ? jade : steel, 4.08, -10.5, 1.75, 1.42, 4.7)
    lug(b, brass, 4.06, -8.13, 1.75, 1.48, 0.43)
    lug(b, iron, 3.55, -0.98, 1.06, 0.75, 2.34)
    lug(trim, '#ff9b4b', 3.56, 0.23, 0.6, 0.32, 0.1)
    lug(trim, '#eb4922', 2.35, 0.13, 1.22, 0.34, 0.15)
    for (let j = 0; j < 3; j++) lug(trim, gold, 3.25, -5.25 + j * 1.22, 0.61, 0.38, 0.52)
    lug(charge, '#ffdf63', 2.35, 0.24, 1.22, 0.34, 0.13)
    charge.rod('#ffffbe', p(0, 1.6, 0.3), p(0.65, 2.12, 0.38), 0.32, 0.042, 4)
  }
  charge.ball('#ff7618', 0, 0, 0.17, 1.66)
  charge.ball('#fff384', 0, 0, 0.91, 1.28)
  charge.ball('#ffffff', 0, 0, 1.49, 0.94)
  const mesh = b.mesh(), core = charge.mesh()
  const flare = halo('#ff5c0e', 18)
  flare.position.z = 2.6
  mesh.add(trim.mesh(), core, flare)
  return mesh
}

function cannon() {
  const group = new T.Group()
  group.add(mount(), barrel())
  return group
}

function aim(model, gun, race, flash) {
  const { time } = race
  const [base, tube] = model.children, [, core, flare] = tube.children
  const age = time - flash
  const heat = clamp(1 + age / CHARGE, 0, 1) * smooth(0.19, 0, age)
  const kick = smooth(0, 0.05, age) * smooth(0.49, 0.05, age)
  const turn = smooth(-CHARGE, -0.12, age) * smooth(0.5, 0.12, age)
  let slope = 0
  if (turn) slope = age < 0 ? cannonSlope(race, gun) : race.shots.find(s => s.gun === gun.id)?.slope ?? 0
  base.scale.set(Math.abs(gun.bank - gun.x) / 16, gun.height / 11.6, 1)
  tube.rotation.set(0.27, -0.15 * (1 - turn) + Math.atan(slope * gun.side) * turn, 0, 'YXZ')
  tube.position.set(0, gun.height, 0)
  tube.translateZ(-1.55 * kick)
  core.visible = flare.visible = heat > 0
  core.rotation.z = time * 4 + heat * heat * 3
  core.scale.setScalar(heat * (1 + kick * 0.72))
  flare.material.opacity = 0.35 + heat * 0.6
  flare.scale.setScalar(heat * (21 + kick * 14))
}

// Clone only visible hardware. All copies share the same faceted geometry.
export class StationArt extends T.Group {
  constructor(world) {
    super()
    this.track = world.track
    this.docks = new DockTraffic()
    world.distant.add(this.docks)
    this.ships = new T.Group()
    this.bombs = new BombField()
    this.add(this.ships, this.bombs)
    this.pools = { outer: [], inner: [], guns: [] }
  }

  update(world, race, focus) {
    const { track, pools } = this
    const { lasers, cannons } = track.station
    const { time, station } = race
    this.docks.update(world, time, station?.dock)
    flyShips(this.ships, track, station?.passes ?? [], time)
    this.bombs.update(track, station?.bombs ?? [], time)
    const from = focus.d - 150, to = focus.d + 350
    for (const pool of Object.values(pools)) for (const o of pool) o.visible = false
    for (const site of stationBetween(track, lasers, from, to)) {
      const { inside, radius, d } = site
      // The chase camera trails the driver. Don't sweep a beam through it.
      const gap = track.gap(focus.d, d)
      if (gap < -1.2 && gap > -17) continue
      const pool = inside ? pools.inner : pools.outer
      let ring = pool.find(o => !o.visible)
      if (!ring) {
        ring = pool.length ? pool[0].clone() : gate(radius, inside)
        pool.push(ring)
        this.add(ring)
      }
      track.frame(d, 0, inside ? radius : -radius, frame)
      ring.visible = true
      ring.position.copy(frame.pos)
      ring.quaternion.copy(frame.rotation)
      ring.rotateZ(-laserAngle(site, time))
    }
    let count = 0
    for (const gun of stationBetween(track, cannons, from, to)) {
      let model = pools.guns[count++]
      if (!model) {
        model = pools.guns.length ? pools.guns[0].clone() : cannon()
        if (pools.guns.length) {
          const flare = model.children[1].children[2]
          flare.material = flare.material.clone()
        }
        pools.guns.push(model)
        this.add(model)
      }
      track.frame(gun.d, gun.x, 0, frame)
      model.visible = true
      model.position.copy(frame.pos)
      model.quaternion.copy(frame.rotation)
      model.scale.x = gun.side
      const volley = station?.volleys.find(v => cannons[v.gun] === gun)
      aim(model, gun, race, volley?.fire ?? Infinity)
    }
  }
}
