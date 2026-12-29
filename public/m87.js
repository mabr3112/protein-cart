import { rng } from './random.js'
import { clamp, smooth } from './track-math.js'

const FIELD_RADIUS = 72
const WELL_SPACING = 68
export const CAPTURE_RADIUS = 2.73

// Keep the clock on the host. One real tick can yield zero, one or two
// physics steps. Durations, jumps and impacts still use the same fixed step.
export class TidalClock {
  constructor(random) {
    this.random = rng(Math.floor(random() * 4294967296))
    this.elapsed = this.credit = 0
    this.rate = 1
    this.start = -Infinity
    this.next = 20 + 20 * this.random()
    this.sign = 0
  }

  advance(dt) {
    this.elapsed += dt
    if (this.elapsed >= this.next) {
      this.start = this.next
      this.next += 20 + 20 * this.random()
      this.sign = this.random() < 0.5 ? -1 : 1
    }
    const age = this.elapsed - this.start
    this.rate = 1 + this.sign * 0.15 * smooth(0, 3, age) * smooth(16, 13, age)
    this.credit += this.rate
    const steps = Math.floor(this.credit + 1e-9)
    this.credit -= steps
    return steps
  }
}

// Keep the whole field on the physical lap and leave slide jumps clear.
function wellSite(track, d) {
  const f = track.section(d)
  if (d < 80 || d > track.length - FIELD_RADIUS || f.tube || f.bridge) return
  const cut = f.slide?.cuts.find(c => d >= c.start - 32 && d <= c.end + 22)
  if (cut && !cut.side) return
  return { d, bank: cut?.side, slide: f.slide }
}

// Keep the seeded wells in place. Find gaps between them on each sheet,
// including room at the ends of short sheets that only have one well.
function openSites(track, wells) {
  const sites = []
  for (const [a, b] of track.sheets) {
    let start = Math.max(a, 80, (sites.at(-1)?.d ?? -Infinity) + WELL_SPACING)
    let i = firstWell(wells, start - WELL_SPACING)
    while (start <= b) {
      const next = wells[i]?.d ?? Infinity
      const end = Math.min(b, track.length - FIELD_RADIUS, next - WELL_SPACING)
      if (start <= end) {
        // A slide jump can block the middle but leave one bank open.
        const site = wellSite(track, (start + end) / 2) ?? wellSite(track, end) ?? wellSite(track, start)
        if (site) {
          site.allowInside = !wells[i - 1]?.inside && !wells[i]?.inside
          sites.push(site)
        }
      }
      start = next + WELL_SPACING
      i++
    }
  }
  return sites
}

// Long strands switch sides. Roughly one well in nine sits over the paving.
export function singularities(track) {
  const random = rng(87001 + track.residues.length)
  const wells = []
  let side = random() < 0.5 ? -1 : 1
  let nextInside = 3 + Math.floor(random() * 4)
  function add({ d, bank, slide }, allowInside) {
    side = bank ?? -side
    const inside = allowInside && wells.length >= nextInside && !slide &&
      ![...track.itemsBetween(d - 28, d + 28)].some(o => o.kind === 'ramp' || o.kind === 'proline')
    if (inside) nextInside = wells.length + 7 + Math.floor(random() * 5)
    const span = track.sample(d, 'span')
    const x = track.sample(d, 'offset') + side * (inside ? span * 0.29 : span + 1.8 + random() * 1.6)
    const y = inside ? 2.35 : 1.9 + random() * 5.2
    wells.push({ d, x, y, inside, side })
  }
  for (const [a, b] of track.sheets) {
    const count = Math.max(1, Math.round((b - a) / 140))
    const stride = (b - a) / count
    for (let i = 0; i < count; i++) {
      let d = a + (i + 0.38 + random() * 0.24) * stride
      // Short slides may have jumps at both candidate locations. Use
      // clear space at the lip or the exit instead of crowding a jump.
      const gap = track.section(d).slide?.cuts.find(c => !c.side && d >= c.start - 32 && d <= c.end + 22)
      if (gap && i === 0) d = gap.start - 36
      else if (gap && i === count - 1) d = gap.end + 30
      if (d < a || d > b || (wells.length && d - wells.at(-1).d < WELL_SPACING)) continue
      const site = wellSite(track, d)
      if (site) add(site, count > 1)
    }
  }
  const sites = openSites(track, wells)
  const extra = Math.min(sites.length, Math.round(wells.length * 0.3))
  for (let i = 0; i < extra; i++) {
    const site = sites[Math.floor((i + 0.5) * sites.length / extra)]
    add(site, site.allowInside)
  }
  wells.sort((a, b) => a.d - b.d)
  wells.forEach((well, i) => { well.id = i + 1 })
  return wells
}

// Only inspect nearby wells on long imported tracks.
export function firstWell(wells, d) {
  let lo = 0, hi = wells.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (wells[mid].d < d) lo = mid + 1
    else hi = mid
  }
  return lo
}

// The outer field gives a gentle tug. Most of the force comes in close
// to the ring. At 68 m minimum spacing up to three fields can overlap.
export function attract(track, p, height, dt) {
  const d = track.local(p.d)
  const { wells } = track
  let forward = 0
  for (let i = firstWell(wells, d - FIELD_RADIUS); i < wells.length; i++) {
    const well = wells[i], dz = well.d - d
    if (dz >= FIELD_RADIUS) break
    const dx = well.x - p.x, dy = well.y - height
    const r2 = dx * dx + dy * dy + dz * dz
    if (r2 >= FIELD_RADIUS ** 2) continue
    const r = Math.sqrt(r2)
    const pull = 0.2 * smooth(FIELD_RADIUS, 28, r) + 0.8 * smooth(26, 8, r)
    const force = 9800 * pull / (r2 + 25) ** 1.5
    p.shove += dx * force * dt
    forward += dz * force
  }
  p.v = Math.max(0, p.v + forward * 0.16 * dt)
}

// Sweep the hull centre through the field even during a stacked boost.
export function capturedBy(track, p, from, x, height, endHeight) {
  const d = track.local(from)
  const well = track.wells[firstWell(track.wells, d - CAPTURE_RADIUS)]
  if (!well || well.d > d + (p.d - from) + CAPTURE_RADIUS) return
  const dx = p.x - x, dy = endHeight - height, dz = p.d - from
  const u = well.x - x, v = well.y - height, w = well.d - d
  const t = clamp((dx * u + dy * v + dz * w) / (dx * dx + dy * dy + dz * dz || 1), 0, 1)
  if (Math.hypot(u - dx * t, v - dy * t, w - dz * t) < CAPTURE_RADIUS) return well
}

export function escapeLane(track, p, goal) {
  if (p.shield || p.auto || p.stun || p.fall) return
  const d = track.local(p.d)
  const well = track.wells[firstWell(track.wells, d - 3)]
  if (!well || well.d > d + 14 + p.v * 0.94) return
  if (Math.abs(well.x - goal) > 12 && Math.abs(well.x - p.x) > 12) return
  const center = track.sample(well.d, 'offset')
  if (!well.inside) return center
  const span = track.sample(well.d, 'span')
  const away = (p.x - well.x) * well.side > 4 && span > 19 ? well.side : -well.side
  return center + away * span * (away === well.side ? 0.76 : 0.29)
}

// Reappear at the same distance, away from the core and the outer edge.
export function releaseLane(track, p) {
  const well = track.wells[p.captured - 1]
  return track.sample(p.d, 'offset') + track.sample(p.d, 'span') * well.side * (well.inside ? -0.18 : 0.48)
}
