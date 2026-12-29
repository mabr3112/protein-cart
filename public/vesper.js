import { Object3D, Quaternion, Vector3 } from 'three'
import { clamp, smooth, TAU, tunnelRings, wrap } from './track-math.js'

// Gallery indices for Badger, Hammerhead and Ironwatch.
export const stationFleet = { escort: 2, carrier: 1, dock: 1 }

export const CANNON_SPEED = 25
export const CANNON_SCALE = 0.86
const shellLifetime = 4.5
export const CHARGE = 1
export const SALVO = 7
export const TRAVERSE = 0.3
export const BEAM_RADIUS = 0.78
export const OUTER_BEAMS = 7
const beamClearance = BEAM_RADIUS + 0.9

// Keep the full set of anchors for brasswork, exit arrows and cysteine.
export function stationPads(helices) {
  let index = 0
  for (const h of helices) {
    if (h.crest) continue
    h.ringPads = h.pads
    h.pads = h.inside ? h.pads.filter(() => index++ % 2 === 0) : []
  }
}

export function stationLayout(track) {
  const lasers = [], cannons = []
  for (const { d, radius, angle } of track.orbits()) {
    lasers.push({ d, radius, angle, inside: false })
  }
  for (const h of track.helices) {
    if (!h.inside) continue
    let ring = 0
    for (const d of tunnelRings(h)) {
      if (++ring % 3 === 0) lasers.push({ d, radius: h.radius, angle: ring * 0.47, inside: true })
    }
  }
  lasers.sort((a, b) => a.d - b.d)
  for (const [first, last] of track.course.sheets) {
    for (let ca = first; ca <= last; ca++) {
      if (track.course.traits?.[ca - 1] !== 'T') continue
      const d = track.residues[ca - 1]
      if (track.section(d).slide) continue
      const span = track.sample(d, 'span')
      const offset = track.sample(d, 'offset')
      // Hang the bores clear of the chase camera, including a ramp launch.
      const high = [...track.itemsBetween(d - 170, d + 15)].some(o => o.kind === 'ramp')
      for (const side of [-1, 1]) {
        const x = offset + side * Math.min(12, span * 0.5)
        cannons.push({ id: cannons.length, ca, d, side, x, height: high ? 17 : 11.6, bank: offset + side * (span + 5.5) })
      }
    }
  }
  return { lasers, cannons }
}

// Positive angles turn clockwise from twelve o'clock in the chase view.
// A tunnel's driving surface starts at six and its x runs the other way.
export function laserAngle(site, time) {
  return site.angle + time * TAU / (site.inside ? 5 : 12)
}

export function laserGap(site, x, time) {
  const phase = laserAngle(site, time) * site.radius
  return wrap(x + (site.inside ? phase : -phase), site.radius / (site.inside ? 2 : OUTER_BEAMS))
}

// Look up only the hardware in reach, even on long imported circuits.
export function* stationBetween(track, sites, from, to) {
  let base = track.lapIndex(from) * track.length
  do {
    let a = 0, b = sites.length
    while (a < b) {
      const m = (a + b) >> 1
      if (sites[m].d + base <= from) a = m + 1
      else b = m
    }
    for (let i = a; i < sites.length && sites[i].d + base <= to; i++) yield sites[i]
    base += track.length
  } while (track.closed && base <= to)
}

export function laserContact({ track, time }, p, from, previousX, dt) {
  for (const site of stationBetween(track, track.station.lasers, from, p.d)) {
    const f = track.gap(from, site.d) / (p.d - from)
    const x = previousX + f * wrap(p.x - previousX, site.radius)
    if (Math.abs(laserGap(site, x, time - (1 - f) * dt)) < beamClearance) return true
  }
  return false
}

// Predict the opening at crossing time. A jump still intersects a radial beam.
export function laserLane({ track, time }, p, goal) {
  if (!track.station || p.fall || p.finish || p.auto) return
  const speed = Math.max(10, p.v * Math.cos(p.yaw))
  for (const site of stationBetween(track, track.station.lasers, p.d, p.d + speed * 1.15)) {
    const eta = track.gap(p.d, site.d) / speed
    if (eta < Math.max(p.shield, p.testosterone)) return
    const gap = laserGap(site, goal, time + eta)
    const clearance = beamClearance + 1.3
    if (Math.abs(gap) >= clearance) return
    const side = Math.sign(gap) || 1
    return goal + side * clearance - gap
  }
}

export function advanceShell(shot, dt) {
  shot.d -= CANNON_SPEED * dt
  shot.x += shot.slope * CANNON_SPEED * dt
}

export function shellHeight(track, shot, ahead = 0) {
  const gun = track.station.cannons[shot.gun]
  const travel = track.gap(shot.d, gun.d) + ahead
  return 1.35 + (gun.height - 1.35) * Math.max(0, 1 - travel / 33) ** 1.5
}

export const carrierFlight = { across: 79, along: 30, height: 40, lead: 3, ahead: 93 }
export const escortFlight = { across: 102, along: 50, height: 14, lead: 1.8, ahead: 40 }
export const RAID_SPEED = 62
export const FALL_SECONDS = 1.75
export const BLAST_SECONDS = 3.4
const spacing = 30

// Plan and render the same trajectory. +Z points into traffic on a raid.
// Keep the bays level until all three bombs have separated.
export function placeCarrier(ship, frame, pass, t) {
  const { raid, side, height } = pass
  const across = raid ? 0 : side * carrierFlight.across
  const along = raid ? RAID_SPEED : pass.along
  const climb = raid ? Math.sign(t) * Math.max(0, Math.abs(t) - 0.5) : t
  const rise = raid ? 5 : 4
  ship.position.copy(frame.pos).addScaledVector(frame.up, height + rise * climb * climb)
    .addScaledVector(frame.right, across * t).addScaledVector(frame.forward, -along * t)
  ship.quaternion.copy(frame.rotation)
  ship.rotateY(Math.atan2(across, along))
  ship.rotateX(-Math.atan2(2 * rise * climb, Math.hypot(across, along)))
  ship.rotateZ(side * (raid ? 0.06 * climb : -0.09))
}

// Check the full deck, including the approach under the ship and nearby folds.
// Sample every 6 m across and along the driving surface, midway up a ramp jump.
function fitCarrier(track, pass) {
  const frame = track.frame(pass.d)
  const view = track.frame(pass.d - 150, 0, 6)
  const ship = new Object3D(), inverse = new Quaternion(), local = new Vector3()
  const heights = []
  for (let h = carrierFlight.height; h <= 96; h += 8) {
    const sight = local.copy(frame.pos).addScaledVector(frame.up, h).sub(view.pos)
    if (!pass.raid || sight.angleTo(view.forward) < 0.78) heights.push(h)
  }
  if (!heights.length) return false
  // Only keep lanes within reach of the wings, including their bank.
  const side = frame.right.clone()
  if (!pass.raid) side.multiplyScalar(pass.along).addScaledVector(frame.forward, pass.side * carrierFlight.across).normalize()
  const road = [], sample = track.frame(pass.d)
  for (let i = 0; i < track.frames.length; i += 3) {
    const f = track.frames[i]
    if (f.pos.distanceToSquared(frame.pos) > 600 ** 2) continue
    if (Math.abs(local.subVectors(f.pos, frame.pos).dot(side)) > 70 + Math.abs(f.offset) + f.span + Math.abs(f.lift)) continue
    const n = Math.ceil(f.span / 3)
    for (let j = 0; j <= n; j++) {
      const x = f.offset + f.span * (2 * j / n - 1)
      const { pos } = track.frame(i * track.step, x, 5, sample)
      if (Math.abs(local.subVectors(pos, frame.pos).dot(side)) < 60) road.push(pos.clone())
    }
  }
  candidate: for (const height of heights) {
    pass.height = height
    for (let i = -10 * carrierFlight.lead; i <= 10 * carrierFlight.lead; i++) {
      placeCarrier(ship, frame, pass, i / 10)
      inverse.copy(ship.quaternion).invert()
      for (const p of road) {
        if (p.distanceToSquared(ship.position) > 160 ** 2) continue
        local.copy(p).sub(ship.position).applyQuaternion(inverse)
        // Hammerhead hull ±40 × ±14, bow +58 and stern −69. Leave 14 m
        // for lanes, jumps and camera, and extra travel between samples.
        if (Math.abs(local.x) < 54 && Math.abs(local.y) < 28 && local.z > -90 && local.z < 79) continue candidate
      }
    }
    return true
  }
  return false
}

// A fixed line of three drops. The side bay leaves a continuous lane
// open on the opposite side. Nobody gets retargeted after the approach.
export function bombRun(track, { d, side, cross, height = carrierFlight.height }) {
  return [1, 0, -1].map(i => {
    const site = d + spacing * i
    const span = track.sample(site, 'span')
    const x = track.sample(site, 'offset') + (i ? 0 : side * span * 0.54)
    const drop = cross - spacing * i / RAID_SPEED
    return { d: site, x, drop, hit: drop + FALL_SECONDS, radius: Math.min(6.6, span * 0.31), side, origin: d, height, bay: i ? 0 : side }
  })
}

export function bombRadius(bomb, time) {
  if (time <= bomb.hit || time >= bomb.hit + BLAST_SECONDS) return 0
  const age = time - bomb.hit
  return bomb.radius * smooth(0, 0.12, age) * smooth(BLAST_SECONDS, BLAST_SECONDS - 0.45, age)
}

export function bombContact({ track, station, time }, p) {
  const dd = p.d - p.from, dx = p.x - p.fromX
  for (const bomb of station.bombs) {
    if (bomb.struck?.has(p.id)) continue
    const radius = bombRadius(bomb, time)
    const gap = track.gap(p.from, bomb.d)
    if (!radius || gap < -radius || gap > dd + radius) continue
    const x = bomb.x - p.fromX
    const f = clamp((gap * dd + x * dx) / (dd * dd + dx * dx || 1), 0, 1)
    if (Math.hypot(gap - f * dd, x - f * dx) > radius) continue
    bomb.struck ??= new Set()
    bomb.struck.add(p.id)
    return true
  }
  return false
}

export function bombLane({ track, station, time }, p, goal) {
  if (!station || p.fall || p.finish || p.auto || p.stun) return
  const speed = Math.max(12, p.v * Math.cos(p.yaw))
  // The closest bomb drops last. Steer away from the loaded side bay.
  for (let i = station.bombs.length - 1; i >= 0; i--) {
    const b = station.bombs[i]
    const eta = track.gap(p.d, b.d) / speed
    if (eta < Math.max(p.shield, p.testosterone) || eta > 2.15 ||
        time + eta < b.hit - 0.15 || time + eta > b.hit + BLAST_SECONDS) continue
    if (Math.abs(goal - b.x) > b.radius + 1.25) continue
    const center = track.sample(b.d, 'offset')
    return center - b.side * (b.radius + 2.3)
  }
}

function clearEscort(track, d, side, along) {
  const { across, height } = escortFlight
  const frame = track.frame(d)
  const point = frame.pos.clone()
  const extent = 190
  for (let x = -extent; x <= extent; x += 16) {
    const t = x / across
    point.copy(frame.pos).addScaledVector(frame.up, height + 4 * t * t)
      .addScaledVector(frame.right, side * x).addScaledVector(frame.forward, -along * t)
    if (!track.hasSpace(point, 30, d, 90)) return false
  }
  return true
}

// Pick crossings once for the whole heat, across all laps. The carrier
// count has mean 1 and standard deviation 0.5, independent of track length.
export function flightPlan(track, random) {
  const roll = random()
  const carriers = roll < 0.125 ? 0 : roll < 0.875 ? 1 : 2
  const plan = [], candidates = [], runs = []
  for (const [a, b] of track.sheets) {
    if (b - a < 95) continue
    for (const f of [0.38, 0.57, 0.76]) candidates.push(a + f * (b - a))
    for (const f of [0.25, 0.35, 0.5, 0.55, 0.65, 0.75, 0.85]) {
      const d = a + f * (b - a)
      if (Math.min(d - a, b - d) < 40) continue
      if ([-40, 0, 40].every(x => !track.section(d + x).slide && !track.section(d + x).tube)) runs.push(d)
    }
  }
  // Fall back to the open road on imports without a clear stretch of sheet.
  const roads = []
  for (let d = 115; d < track.length - 40; d += 85) {
    const section = track.section(d)
    if (!section.tube && !section.slide) roads.push(d)
  }
  const count = carriers + 2 + Math.floor(random() * 3)
  for (let i = 0; i < count; i++) {
    const large = i < carriers
    const target = (large ? (i + 0.19 + random() * 0.62) / carriers : random()) * track.raceLength
    const side = random() < 0.5 ? -1 : 1
    const { along, across } = large ? carrierFlight : escortFlight
    let flight
    for (const options of large ? [runs, roads] : [candidates]) {
      const positions = []
      for (let lap = 0; lap < track.laps; lap++) {
        for (const local of options) positions.push(local + lap * track.length)
      }
      positions.sort((a, b) => Math.abs(target - a) - Math.abs(target - b))
      for (const d of positions) {
        if (plan.some(o => Math.abs(o.d - d) < 400)) continue
        if (!stationBetween(track, track.station.cannons, d - 140, d + 140).next().done) continue
        if (options === runs) {
          if ([...track.itemsBetween(d - 55, d + 55)].some(o => o.kind === 'ramp')) continue
          const pass = { d, large, side, raid: true }
          if (!fitCarrier(track, pass)) continue
          flight = pass
          break
        }
        for (const speed of [along, 0, across]) {
          const pass = { d, large, side, along: speed }
          if (large ? fitCarrier(track, pass) : clearEscort(track, d, side, speed)) {
            flight = pass
            break
          }
        }
        if (flight) break
      }
      if (flight) break
    }
    if (flight) {
      flight.model = large ? stationFleet.carrier : stationFleet.escort
      plan.push(flight)
    }
  }
  return plan.sort((a, b) => a.d - b.d)
}

export function cannonSlope({ track, racers }, gun) {
  let best = Infinity, slope = -gun.side * TRAVERSE
  let aimingAtPlayer = false
  for (const p of racers) {
    if (p.finish || p.fall || p.stun) continue
    const gap = track.gap(p.d, gun.d)
    if (gap <= 0 || gap > 540) continue
    const travel = gap * CANNON_SPEED / (CANNON_SPEED + p.v * Math.cos(p.yaw))
    const dx = p.x - gun.x
    const miss = Math.max(0, Math.abs(dx) - travel * TRAVERSE)
    // Give a player priority over a nearer CPU only if the round can
    // descend, reach the lane and arrive before burning out.
    const player = !p.bot && !miss && travel >= 25 && travel <= CANNON_SPEED * shellLifetime
    const score = travel + 12 * miss
    if (aimingAtPlayer && !player) continue
    if (player === aimingAtPlayer && score >= best) continue
    aimingAtPlayer = player
    best = score
    slope = clamp(dx / travel, -TRAVERSE, TRAVERSE)
  }
  return slope
}

export class Station {
  constructor(track, random) {
    this.plan = flightPlan(track, random)
    this.dock = stationFleet.dock
    this.passes = []
    this.bombs = []
    this.volleys = []
    this.next = new Map()
    this.check = 0
  }

  update(race) {
    const { track, time, racers } = race
    const { cannons } = track.station
    for (let i = this.volleys.length - 1; i >= 0; i--) {
      const volley = this.volleys[i]
      if (time < volley.fire - 1e-8) continue
      if (!volley.fired) {
        this.fire(race, volley.gun)
        volley.fired = true
      }
      if (time > volley.fire + 0.5) this.volleys.splice(i, 1)
    }
    if (time < this.check - 1e-8) return
    this.check = time + 0.05
    this.passes = this.passes.filter(o => time - o.cross < 3)
    this.bombs = this.bombs.filter(o => time < o.hit + BLAST_SECONDS)
    const drivers = racers.filter(p => !p.finish && !p.fall).sort((a, b) => b.d - a.d)
    if (!drivers.length) return
    const humans = drivers.filter(p => !p.bot)
    const group = humans.length ? humans : drivers
    const pack = group[Math.floor(group.length / 2)]
    while (this.plan.length) {
      const flight = this.plan[0]
      const path = flight.large ? carrierFlight : escortFlight
      const speed = Math.max(28, pack.v * Math.cos(pack.yaw))
      // Allow for a boost pad between the release and the last impact.
      const ahead = flight.raid ? spacing + speed * (FALL_SECONDS + spacing / RAID_SPEED + 0.7) : path.ahead
      const eta = (flight.d - pack.d - ahead) / speed
      if (eta > path.lead) break
      this.plan.shift()
      if (flight.d <= pack.d) continue
      const pass = { ...flight, cross: time + Math.max(0, eta) }
      if (pass.raid) pass.over = pass.cross + Math.min(ahead, flight.d - pack.d) / (speed + RAID_SPEED)
      this.passes.push(pass)
      if (pass.raid) this.bombs.push(...bombRun(track, pass))
    }
    for (const p of drivers) {
      const speed = Math.max(15, p.v * Math.cos(p.yaw))
      for (const gun of stationBetween(track, cannons, p.d, p.d + 520)) {
        const gap = track.gap(p.d, gun.d)
        if (gap <= 0) continue
        // Stagger the two banks so the second muzzle is still charging
        // in close view. Alternate the opening side down the sheet.
        const first = (gun.ca % 2 ? 1 : -1) === gun.side
        const reach = first ? (Math.abs(gun.x) + 1.8) / TRAVERSE : 25
        if (gap > Math.max(first ? 140 : 100, speed * CHARGE + reach * (1 + speed / CANNON_SPEED))) continue
        if (time < (this.next.get(gun) ?? 0) - 1e-8) continue
        this.next.set(gun, time + SALVO)
        this.volleys.push({ gun: gun.id, fire: time + CHARGE })
      }
    }
  }

  fire(race, index) {
    const { track } = race
    const gun = track.station.cannons[index]
    const slope = cannonSlope(race, gun)
    race.shots.push({ id: ++race.shotId, kind: 'mega', gun: index, slope, d: gun.d, x: gun.x,
      life: shellLifetime, warned: new Set() })
  }
}
