import { clamp, smooth } from './track-math.js'
import { rng } from './random.js'
import { PICKUP_RANGE } from './items.js'

export const COMET_TIME = 1.15
export const POOL_TIME = 5
export const ERUPTION_TIME = 11

// Keep the first aromatic ramp usable. A pool spans one third of the
// local road, even on a flared sheet tip or a custom-width course.
export function lavaSites(track, items) {
  const ramps = new Map(items.filter(o => o.kind === 'ramp').map(o => [o.ca, o]))
  const sites = new Map()
  for (const [first, last] of track.course.sheets) {
    for (let ca = first; ca <= last; ca++) {
      if (!'FYW'.includes(track.course.traits?.[ca - 1])) continue
      const d = track.residues[ca - 1]
      const center = track.sample(d, 'offset'), span = track.sample(d, 'span')
      const ramp = ramps.get(ca)
      const cut = track.section(d).slide?.cutAt(d)
      let radius = span / 3
      let lane = span * (ca % 2 ? -0.23 : 0.23)
      if (ramp) {
        const edge = ramp.halfWidth - Math.abs(ramp.x - center)
        radius = Math.min(radius, (span - edge - 0.5) / 2)
        lane = (ramp.x < center ? 1 : -1) * Math.max(span * 0.62, edge + radius + 0.25)
      } else if (cut?.side) lane = -cut.side * 0.51 * span
      sites.set(ca, { ca, d, x: center + lane, radius })
    }
  }
  return sites
}

// A normal interval with a 120-residue spread, capped at 2.5 standard
// deviations on both sides. Symmetric tails keep the mean at 350.
export function eruptionGap(random) {
  const normal = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  return 350 + 120 * clamp(normal, -2.5, 2.5)
}

export function ashCover(age) {
  return smooth(1.35, 3.2, age) * smooth(ERUPTION_TIME, 7, age)
}

// At half the normal pickup distance the road has 10% contrast left.
// FogExp2 measures from the chase camera.
export function ashDensity(cameraDistance) {
  return Math.sqrt(Math.LN10) / (cameraDistance + PICKUP_RANGE / 2)
}

export function poolRadius(pool, time) {
  const age = time - pool.hit
  return pool.radius * smooth(0, 0.22, age) * smooth(POOL_TIME, POOL_TIME - 0.6, age)
}

// The whole pack shares one clock. Use the furthest Cα reached, counting
// completed laps once. A fall or change of leader cannot repeat a blast.
export class Caldera {
  constructor(random) {
    this.random = rng(Math.floor(random() * 4294967296))
    this.lava = []
    this.nextCheck = 0
    this.progress = 0
    // Join an eruption cycle already in progress. Pick a point uniformly
    // across two complementary intervals so even short sprints see ash.
    const gap = eruptionGap(this.random), point = 700 * this.random()
    this.major = point < gap ? gap - point : 700 - point
    this.minor = 6 + this.random() * 9
  }

  update({ track, racers, time }, topSpeed) {
    if (time < this.nextCheck) return
    this.nextCheck = time + 0.08
    const n = track.residues.length
    const lead = Math.max(0, ...racers.map(p => p.d))
    const reached = track.local(lead) < track.residues[0] ? 0 : track.residue(lead)
    this.progress = Math.max(this.progress, track.lapIndex(lead) * n + reached)
    if (this.eruption && time - this.eruption.start >= ERUPTION_TIME) this.eruption = null
    if (this.progress >= this.major) {
      this.eruption = { level: 5, start: time }
      this.major += eruptionGap(this.random)
      this.minor = this.progress + 30
    } else if (this.progress >= this.minor && !this.eruption) {
      this.eruption = { level: 1 + Math.floor(this.random() * 4), start: time }
      this.minor = this.progress + 24 + this.random() * 30
    }

    if (!track.lavaSites.size) return
    this.lava = this.lava.filter(pool => time < pool.hit + POOL_TIME)
    for (const p of racers) {
      if (p.finish || p.fall || p.stun || p.v <= 0) continue
      const speed = Math.max(p.v * Math.cos(p.yaw), topSpeed(p) * 0.75)
      const limit = Math.min(track.raceLength, p.d + speed * 2.25)
      for (let lap = track.lapIndex(Math.max(0, p.d)); lap < track.laps && lap * track.length < limit; lap++) {
        const base = lap * track.length
        const first = track.residue(Math.max(base, p.d))
        for (let ca = first; ca <= n && base + track.residues[ca - 1] <= limit; ca++) {
          const site = track.lavaSites.get(ca)
          if (!site || this.lava.some(b => b.ca === ca)) continue
          const gap = base + site.d - p.d
          if (gap <= site.radius) continue
          // Short approaches at the grid still get a visible descent.
          this.lava.push({ ...site, hit: time + Math.min(COMET_TIME, 0.64 * gap / speed) })
        }
      }
    }
  }
}

// Test the swept path, including the seam of a lap. The kart centre must
// enter the glowing pool. A jump or an airborne ramp launch clears it.
export function inLava(race, p, from, previousX) {
  const dd = p.d - from, dx = p.x - previousX
  for (const pool of race.caldera.lava) {
    const radius = poolRadius(pool, race.time)
    const gap = race.track.gap(from, pool.d)
    if (!radius || gap < -radius || gap > dd + radius) continue
    const x = pool.x - previousX
    const t = clamp((gap * dd + x * dx) / (dd * dd + dx * dx || 1), 0, 1)
    if ((gap - dd * t) ** 2 + (x - dx * t) ** 2 < radius ** 2) return true
  }
  return false
}

export function lavaLane({ track, caldera, time }, p, goal) {
  if (!caldera || p.fall || p.finish || p.auto) return
  const speed = Math.max(12, p.v * Math.cos(p.yaw))
  let nearest = speed * 1.6, lane
  for (const { d, x, radius, hit } of caldera.lava) {
    const gap = track.gap(p.d, d)
    if (gap < -radius || gap > nearest || time + gap / speed > hit + POOL_TIME) continue
    if (Math.abs(goal - x) > radius + 1.5) continue
    const center = track.sample(d, 'offset')
    nearest = gap
    lane = x + (x > center ? -1 : 1) * (radius + 2.5)
  }
  return lane
}
