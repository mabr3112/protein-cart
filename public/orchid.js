import { clamp, MEDIUM_SHEET_WIDTH, RAMP_LENGTH, smooth } from './track.js'

export const BRANCH_RADIUS = MEDIUM_SHEET_WIDTH / 10
export const DIRT_TIME = 2
export const BRANCH_LIFE = DIRT_TIME + 4
export const SWAT_TIME = 0.68
const strike = 0.1
const lead = 3.2
const packLimit = lead + 0.8
const rampClearance = RAMP_LENGTH + 9
const rampApproach = RAMP_LENGTH + 60
const rampExit = 160
const steeringRoom = 1.65

// The dirt is harmless. Reach grows with the arm, independent of mound size.
export function branchGrowth(age) {
  return smooth(DIRT_TIME, DIRT_TIME + 0.32, age) * smooth(BRANCH_LIFE, BRANCH_LIFE - 0.24, age)
}

export function swatReach(track, b) {
  return 2 * track.sample(b.d, 'span') * 0.18
}

// Launch immediately. A pass on the inside of a bend can send the kart
// across most of the sheet, so leave enough speed to clear the far rail.
export function branchThrow(p, section, time) {
  const t = Math.max(0, time - p.branchStart)
  const edge = section.span - p.branchFall * (p.x - section.offset)
  return {
    x: p.branchFall * t * Math.max(32, (edge + 3) / 0.76),
    y: p.branchHeight + t * (19 - 23 * t),
    roll: -p.branchFall * t * 8.5,
  }
}

// Side-by-side karts can share one swat. Let followers through while
// the arm is away from its original lane.
function reaching(b, time) {
  return !b.swat || time - b.swat.start < strike || time - b.swat.start >= SWAT_TIME
}

// Leave space for the actual pickup, ramp or broken edge at the Cα.
// Stay on this residue's side of the midpoint, even on short imports.
function rootDistance(track, ca, last, ramp) {
  const d = track.residues[ca - 1]
  const side = ca === last ? -1 : 1
  const room = Math.abs(track.residues[ca - 1 + side] - d) * 0.4
  const cut = track.section(d).slide?.cutAt(d)
  const clearance = cut ? 18 : ramp && side < 0 ? rampClearance : 9
  return d + side * Math.min(room, clearance)
}

// A fast boosted jump travels about 130 m. Leave the full wedge clear
// on approach and give the driver room to steer after touching down.
function rootLane(track, site, lane) {
  const { d, slide } = site
  const center = track.sample(d, 'offset')
  const room = track.sample(d, 'span') - BRANCH_RADIUS - 0.5
  const x = center + clamp(lane, -room, room)
  const reach = Math.max(BRANCH_RADIUS, swatReach(track, site))
  let left = Infinity, right = -Infinity
  for (const ramp of track.itemsBetween(d - rampExit - reach, d + rampApproach)) {
    if (ramp.kind !== 'ramp') continue
    left = Math.min(left, ramp.x - ramp.halfWidth - reach)
    right = Math.max(right, ramp.x + ramp.halfWidth + reach)
  }
  if (x <= left - steeringRoom || x >= right + steeringRoom) return slide?.missing(d, x) ? undefined : x

  // Prefer the wider shoulder. On narrow roads use all available room,
  // and skip the warning if neither side can fit the claw's full reach.
  const lo = center - room, hi = center + room
  const a = Math.max(lo, left - steeringRoom), b = Math.min(hi, right + steeringRoom)
  const fitsLeft = a < left && !slide?.missing(d, a)
  const fitsRight = b > right && !slide?.missing(d, b)
  if (fitsLeft && (!fitsRight || left - lo >= hi - right)) return a
  if (fitsRight) return b
}

// Keep all mutable state in this heat. The same Track may be raced again.
export class OrchidBranches {
  constructor(track, roll = 0) {
    this.sites = new Map()
    this.active = []
    this.nextCheck = 0
    const candidates = []
    const ramps = new Set(track.items.filter(o => o.kind === 'ramp').map(o => o.ca))
    for (const [first, last] of track.course.sheets) {
      const sheet = {}
      for (let ca = first; ca <= last; ca++) {
        if (!'AVILMFYW'.includes(track.course.traits?.[ca - 1])) continue
        const d = rootDistance(track, ca, last, ramps.has(ca))
        const { arrow, tube, bridge, slide } = track.section(d)
        if (arrow && !tube && !bridge) candidates.push({ ca, d, sheet, slide })
      }
    }
    // Alternate roots once per heat so repeated polls of a pack can't reroll them.
    const first = candidates.length > 1 && roll >= 0.5 ? 1 : 0
    for (let i = first; i < candidates.length; i += 2) {
      const site = candidates[i]
      this.sites.set(site.ca, site)
    }
  }

  // Count pending warnings too. Check every overlapping five-residue window,
  // including ones across a lap gate or between two nearby sheets.
  crowded(track, ca) {
    if (this.active.some(b => b.ca === ca)) return true
    if (this.active.length < 3) return false
    const n = track.residues.length
    for (let start = ca - 4; start <= ca; start++) {
      let count = 0
      for (const other of this.active) {
        const delta = other.ca - start
        const index = track.closed ? (delta + n) % n : delta
        if (index >= 0 && index < 5 && ++count === 3) return true
      }
    }
    return false
  }

  update({ track, racers, time, random }, topSpeed, slideSpeed) {
    while (this.active.length && time - this.active[0].born >= BRANCH_LIFE - 1e-8) this.active.shift()
    for (const b of this.active) if (b.swat && time - b.swat.start >= SWAT_TIME) b.swat = null
    if (time < this.nextCheck || !this.sites.size) return
    this.nextCheck = time + 0.1
    // Draw from the approaching pack together. Waiting for the first kart
    // to be in range by itself would almost always pick the race leader.
    const draws = new Map()
    for (const p of racers) {
      if (p.finish || p.fall || p.stun || p.auto || p.v <= 0) continue
      // Include a sheet right off the grid while the driver accelerates.
      const speed = Math.max(p.v * Math.cos(p.yaw), topSpeed(p) * 0.6)
      const limit = Math.min(track.raceLength, p.d + speed * slideSpeed * packLimit)
      for (let lap = track.lapIndex(Math.max(0, p.d)); lap < track.laps && lap * track.length < limit; lap++) {
        const base = lap * track.length
        const first = track.residue(Math.max(base, p.d))
        for (let ca = first; ca <= track.residues.length && base + track.residues[ca - 1] <= limit + rampClearance; ca++) {
          const site = this.sites.get(ca)
          if (!site) continue
          const gap = base + site.d - p.d
          const descent = site.slide && p.d < base + site.slide.start ? site.d - site.slide.start : 0
          const eta = (gap - descent + descent / slideSpeed) / speed
          if (eta < DIRT_TIME + 0.5 || eta > packLimit) continue
          if (!draws.has(site)) draws.set(site, [])
          draws.get(site).push({ p, eta })
        }
      }
    }
    for (const [site, drivers] of draws) {
      const { ca, d, sheet } = site
      if (this.crowded(track, ca)) continue
      const eligible = drivers.filter(({ p }) => sheet.last !== p.id || sheet.count < 2)
      if (!eligible.some(driver => driver.eta <= lead)) continue
      const { p } = eligible[Math.floor(random() * eligible.length)]
      // Commit to a lane at the first grain of soil. Do not follow a dodge.
      const lane = p.x - track.sample(p.d, 'offset') + p.vx * 0.22
      const x = rootLane(track, site, lane)
      if (x === undefined) continue
      sheet.count = sheet.last === p.id ? sheet.count + 1 : 1
      sheet.last = p.id
      this.active.push({ ca, d, x, born: time, target: p.id })
    }
  }
}

// Test the whole step against the upstream half-disc. Stop at the trunk's
// cross-section so a kart already past the tree can't be hit from behind.
export function swat(race, p, from, previousX, height) {
  const dd = p.d - from, dx = p.x - previousX
  for (const b of race.branches) {
    const growth = branchGrowth(race.time - b.born)
    if (height + 0.4 >= 5.8 * growth || !reaching(b, race.time)) continue
    const gap = race.track.gap(from, b.d)
    const radius = swatReach(race.track, b) * growth
    if (gap < 0 || gap > dd + radius) continue
    const offset = previousX - b.x
    const end = dd > gap ? gap / dd : 1
    const t = clamp((gap * dd - offset * dx) / (dd * dd + dx * dx || 1), 0, end)
    const x = offset + t * dx
    if (x * x + (gap - t * dd) ** 2 > radius ** 2) continue
    // Two karts can split around the same tree on the same beat.
    b.swat ??= { start: race.time, victims: [] }
    b.swat.victims.push(p.id)
    return Math.sign(x) || Math.sign(dx) || Math.sign(b.x - race.track.sample(b.d, 'offset')) || 1
  }
  return 0
}

// The HUD and the two pilots choose the same open side of the nearest claw.
export function branchLane({ track, branches, time }, p, goal, seconds) {
  if (!branches?.length || p.auto || p.fall || p.finish) return
  const speed = Math.max(10, p.v * Math.cos(p.yaw))
  let nearest = speed * seconds, lane
  for (const b of branches) {
    const gap = track.gap(p.d, b.d)
    if (gap < 0 || gap > nearest) continue
    const radius = swatReach(track, b)
    const arrival = time + gap / speed
    const entry = Math.max(time, arrival - radius / speed)
    if (arrival < b.born + DIRT_TIME || entry >= b.born + BRANCH_LIFE || !reaching(b, entry)) continue
    const clear = radius + steeringRoom
    if (Math.abs(goal - b.x) >= clear) continue
    // Let the wheel start unwinding for the next fracture once the hull is clear.
    if (gap < speed * 0.48 && Math.abs(p.x - b.x) > radius + 0.4) continue
    const center = track.sample(b.d, 'offset')
    const room = track.sample(b.d, 'span') - 2
    const cut = track.section(b.d).slide?.cuts.find(c => c.side && Math.abs(c.d - b.d) < 26)
    // Keep an established line past a cluster instead of reversing mid-dodge.
    let side = cut && Math.abs(p.x - b.x) < 3 ? -cut.side : Math.sign(p.x - b.x) || Math.sign(center - b.x) || 1
    if (Math.abs(b.x + side * clear - center) > room) side *= -1
    nearest = gap
    lane = b.x + side * clear
  }
  return lane
}
