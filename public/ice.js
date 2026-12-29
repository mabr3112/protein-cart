import { rng } from './random.js'
import { clamp, smooth, TAU, wrap } from './track-math.js'

// Eleven brass panels per quadrant, then one open panel.
export const ORBIT_SECTOR = TAU * 5.5 / 48
const iceHalfAngle = 0.8 * ORBIT_SECTOR
export const BERG_SHAPES = 7
const flight = 180
const margin = 1

export function frozenSegment(roll) {
  return roll < 0.4 ? 0 : roll < 0.65 ? 1 : roll < 0.9 ? -1 : 2
}

export function addIceWalls(track, items, seed) {
  const random = rng(seed ^ 0x494345)
  for (const { ca, d, radius, spill } of track.orbits(items)) {
    const segment = frozenSegment(random())
    const x = segment * radius * TAU / 4
    track.ice.push({ kind: 'iceWall', ca, d, x, radius, segment, halfWidth: radius * iceHalfAngle, depth: 0 })
    // Keep an outward cysteine on a different, visible brass segment.
    if (spill) {
      const side = Math.sign(spill.x) || 1
      spill.x = (segment === side ? -side : side) * radius * TAU / 4
    }
  }
  track.ice.sort((a, b) => a.d - b.d)
}

export function icebergs(track, items, seed) {
  const random = rng(seed ^ 0x42455247)
  const sites = []
  let side = random() < 0.5 ? -1 : 1
  const start = Math.floor(random() * BERG_SHAPES)
  for (const [first, last] of track.course.sheets) {
    const narrowLaunch = /[FYW]/.test(track.course.traits?.[first - 1])
    for (let ca = first; ca <= last; ca++) {
      if (!/[FYW]/.test(track.course.traits?.[ca - 1])) continue
      const d = track.residues[ca - 1]
      // Keep consecutive aromatics on one bank through the entire jump.
      if (sites.length && d - sites.at(-1).d > flight + 20) side *= -1
      const span = track.sample(d, 'span'), center = track.sample(d, 'offset')
      const halfWidth = 0.4 * span
      // Stagger the peaks across the racing line. On a slide keep the
      // centre open for jumping gaps, and don't split a narrow entrance.
      const bank = track.section(d).slide || (narrowLaunch && d - track.residues[first - 1] <= flight + 12)
      const x = center + side * span * (bank ? 0.6 : 0.22)
      const variant = (start + sites.length) % BERG_SHAPES
      sites.push({ kind: 'iceberg', ca, d, x, halfWidth, depth: 0.52 * halfWidth, variant, side })
      // Mark both routes. If the peak reaches the rail, put both sugars
      // in the single opening, one near the centre and one farther out.
      for (const lane of bank ? [0.08, 0.69] : [0.59, -0.81]) {
        items.push({ kind: 'sugar', iceSugar: true, ca, d, x: center - side * lane * span,
          halfWidth: Math.min(3, (lane < 0 ? 0.17 : 0.24) * span) })
      }
    }
  }
  return sites
}

// Query the physical lap in distance order, including across the seam.
export function* iceBetween(track, from, to) {
  const sites = track.ice
  if (!sites?.length) return
  let base = track.lapIndex(from) * track.length
  do {
    let a = 0, b = sites.length
    while (a < b) {
      const m = (a + b) >> 1
      if (sites[m].d + base < from) a = m + 1
      else b = m
    }
    for (; a < sites.length && sites[a].d + base <= to; a++) {
      yield base ? { ...sites[a], d: sites[a].d + base } : sites[a]
    }
    base += track.length
  } while (track.closed && base <= to)
}

// Intersect the legal ramp interval with the open bank, including the
// run-up, kart hull and a boosted landing several residues downstream.
export function iceRamp(track, d, left, right, halfWidth, roll) {
  for (const berg of iceBetween(track, d - 24, d + flight + 12)) {
    const clearance = berg.halfWidth + halfWidth + margin + 0.6
    if (berg.side > 0) right = Math.min(right, berg.x - clearance)
    else left = Math.max(left, berg.x + clearance)
  }
  if (left <= right) return left + roll * (right - left)
}

const relative = (site, dx) => site.radius ? wrap(dx, site.radius) : dx

// Super boost steers itself. Ease across to the wider sugar lane and
// hold that line until the whole footprint is behind the driver.
export function autoIceOffset(track, d) {
  for (const o of iceBetween(track, d - 12, d + 56)) {
    if (o.radius || o.d + o.depth < d || track.section(o.d).slide) continue
    const goal = o.x - o.side * 2 * o.halfWidth - track.sample(o.d, 'offset')
    const limit = 0.7 * track.sample(d, 'span')
    return clamp(goal, -limit, limit) * smooth(56, 20, o.d - d)
  }
  return 0
}

// Sweep the kart through the whole footprint. Interpolate on the short
// arc when a driver crosses behind the cylinder between physics ticks.
export function iceContact(race, p, from, previousX) {
  for (const site of iceBetween(race.track, from - 12, p.d + 12)) {
    if (race.brokenIce.has(site.ca)) continue
    const a = site.d - site.depth, b = site.d + site.depth
    if (p.d < a || from > b || (!site.depth && from === b)) continue
    const dx = relative(site, p.x - previousX)
    const lane = d => previousX + dx * clamp((d - from) / (p.d - from || 1), 0, 1)
    const left = lane(a), right = lane(b)
    const offset = relative(site, (left + right) / 2 - site.x)
    if (Math.abs(offset) <= site.halfWidth + margin + Math.abs(left - right) / 2) return site
  }
}

// Compute a steering target in the driver's current lateral coordinates.
export function iceLane(race, p, goal, clearance = 3) {
  if (!race.track.ice) return
  const reach = Math.max(46, p.v * 1.15)
  for (const site of iceBetween(race.track, p.d - 12, p.d + reach)) {
    if (site.d + site.depth <= p.d || race.brokenIce?.has(site.ca)) continue
    if (site.radius && p.testosterone * p.v > site.d - p.d) continue
    const space = site.halfWidth + clearance
    const dx = relative(site, p.x - site.x)
    if (Math.abs(dx) >= space && Math.abs(relative(site, goal - site.x)) >= space) continue
    if (!site.radius) {
      // Drivers already on the narrow side can stay there. Steer toward
      // that sugar instead of sending them back through the obstacle.
      const span = race.track.sample(site.d, 'span')
      const center = race.track.sample(site.d, 'offset')
      if (dx * site.side >= site.halfWidth && Math.abs(site.x - center) < 0.4 * span) {
        return center + site.side * span * 0.81
      }
      return site.x - site.side * (site.halfWidth + Math.max(clearance, site.halfWidth))
    }
    const side = Math.sign(dx) || Math.sign(goal - site.x) || 1
    return p.x + side * space - dx
  }
}
