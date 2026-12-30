// Course geometry and collision data shared by the browser and the host.
import { Quaternion, Vector3 } from 'three'
import { energyPair } from './items.js'
import { TAU, clamp, smooth, wrap } from './track-math.js'

export const SLIDE_GRADE = 40
const SLIDE_ENTRY = 56
export const PANELS = 14
export const RIDGE_HEIGHT = 1.38
export const RIDGE_HALF = 3.45
const polar = 'STNQC', brittle = 'DEKRHFYW'

// Demand a real steering corner beyond the sheet. A change of pitch alone
// doesn't count. Leave room for both lips without cutting into a bridge.
export function slideSites(track) {
  const options = []
  const { step, course, frames } = track
  for (const [i, [start, end]] of track.sheets.entries()) {
    if (end - start < 92 || start < 32 || end + 72 > track.length) continue
    if (Math.abs(track.turn(end, end + 72, 0)) < Math.PI / 12) continue
    const a = Math.floor((start - 14) / step), b = Math.ceil((end + 14) / step)
    // Very long uploaded circuits can have widely spaced frames.
    if (a < 1 || b + 1 >= frames.length) continue
    let clear = true
    for (let j = a - 1; j <= b + 1; j++) {
      if (frames[j].tube || frames[j].bridge) { clear = false; break }
    }
    if (!clear) continue
    // At downhill speed a turn over 60° into the lip can carry a kart
    // across the broken rim before half-strength steering can recover.
    const axis = frames[b].pos.clone().sub(frames[a].pos)
    const straight = axis.length() / ((b - a) * step)
    if (straight < 0.6 || axis.normalize().dot(frames[a].forward) < 0.5) continue
    const [first, last] = course.sheets[i]
    const sequence = course.traits?.slice(first - 1, last) ?? ''
    const holes = [...sequence].some(c => polar.includes(c))
    const edges = [...sequence].some(c => brittle.includes(c))
    // Favour a straight run-up and both kinds of damage.
    const penalty = (1 - straight) * 120 + (holes ? 0 : 44) + (edges ? 0 : 22)
    options.push({ start, end, first, last, a, b, penalty })
  }
  return spreadSites(options, track.residues.length, track.theme.ice ? 50 : 75, 110)
}

// Aim for evenly spaced residue positions, taking the best available stretch
// near each one. Slides need extra room for the approach and exit bends.
function spreadSites(options, residues, spacing, clearance = 0) {
  const n = Math.min(options.length, Math.max(1, Math.round(residues / spacing)))
  const sites = []
  for (let i = 0; i < n && options.length; i++) {
    const target = (i + 0.5) * residues / n
    const cost = site => Math.abs((site.first + site.last) / 2 - target) + site.penalty
    const closest = options.reduce((a, b) => cost(a) <= cost(b) ? a : b)
    sites.push(closest)
    for (let j = options.length - 1; j >= 0; j--) {
      if (options[j].start < closest.end + clearance && options[j].end > closest.start - clearance) options.splice(j, 1)
    }
  }
  return sites.sort((a, b) => a.first - b.first)
}

// Two different fracture profiles leave a drivable rim on both sides.
// Their widest combined opening is about two thirds of the whole road.
// All vertices are on mesh stations. The simulation interpolates the
// very same heights, including the thin teeth on a crumbled edge.
const left =  [0, 0.35, 0.28, 0.66, 0.46, 0.74, 0.57, 0.6, 0.31, 0.38, 0]
const right = [0, 0.18, 0.5, 0.39, 0.72, 0.58, 0.76, 0.45, 0.52, 0.16, 0]
const chip =  [0, 0.24, 0.13, 0.49, 0.32, 0.66, 0.49, 0.74, 0.35, 0.51, 0.14, 0.26, 0]

function openings(track, site, portalsOnly = false) {
  const { residues, step, course } = track
  const cuts = []
  // Keep the outside of a fast entrance intact for drivers coming
  // around a hairpin. Alternate the remaining fractures down the sheet.
  let side = Math.sign(track.turn(site.start - 65, site.start, 0)) || 1
  for (let ca = site.first; ca <= site.last; ca++) {
    const residue = course.traits?.[ca - 1] ?? '-'
    if (portalsOnly && residue !== 'S' && residue !== 'T') continue
    // Keep an intact shelf under the iceberg and its sugar lanes.
    if (track.theme.ice && 'FYW'.includes(residue)) continue
    const hole = polar.includes(residue)
    if (!hole && !brittle.includes(residue)) continue
    const d = residues[ca - 1], mid = Math.round(d / step)
    const gap = Math.min(d - (residues[ca - 2] ?? 0), (residues[ca] ?? track.length) - d)
    // Amides leave the larger fractures. The shorter openings still
    // have a pair of torn lips and enough room for the suspended reward.
    const amide = residue === 'Q' || residue === 'N'
    const extent = Math.floor(Math.min(!hole ? 12.1 : amide ? 10.1 : 7, gap * 0.46) / step)
    const n = Math.min(portalsOnly ? Math.max(1, extent) : extent, mid - site.a, site.b - mid)
    if (n < 1) continue
    const lo = mid - n, start = lo * step, end = (mid + n) * step
    // Leave the entire curved entry and at least one jump run-up intact.
    // Test the near lip, not the centre of a fracture. Ordinary portal
    // sheets have no downhill entrance and keep their original gaps.
    if (!portalsOnly && start < site.a * step + SLIDE_ENTRY) continue
    const large = amide && end - start >= 16
    const profile = sign => !hole ? chip : ((ca % 2 ? sign : -sign) < 0 ? left : right)
    const widths = [-1, 1].map(sign => {
      const row = profile(sign)
      return Array.from({ length: 2 * n + 1 }, (_, j) => {
        const index = Math.round(j / (2 * n) * (row.length - 1))
        return row[ca % 3 ? index : row.length - index - 1] * (hole && !large ? 0.71 : 1)
      })
    })
    cuts.push({ ca, residue, d, start, end, hole, large, side: hole ? 0 : side,
      width(at, sign) {
        const row = widths[sign > 0 ? 1 : 0]
        const u = clamp(at / step - lo, 0, 2 * n)
        const i = Math.min(Math.floor(u), 2 * n - 1)
        return row[i] + (u - i) * (row[i + 1] - row[i])
      } })
    if (!hole) side *= -1
  }
  return cuts
}

function damage(track, site, grade) {
  const { step } = track
  const cuts = openings(track, site)
  const goods = cuts.filter(c => c.hole).map(({ ca, d, large, residue }) => ({
    ca, d, overGap: true, x: track.sample(d, 'offset'), halfWidth: 3.2,
    kind: large ? 'box' : residue === 'T' ? 'shield' : 'oxygen',
  }))
  return {
    start: site.a * step, end: site.b * step, first: site.first, last: site.last, grade, goods,
    ...brokenDeck(track, cuts),
  }
}

function brokenDeck(track, cuts) {
  return {
    cuts,
    cutAt(d) { return cuts.find(c => d >= c.start && d < c.end) },
    restart(d) {
      // Rewinding from a broken edge can put the kart inside the previous
      // hole. Walk back until there is room to accelerate into the jump.
      let reset = d - 70
      for (let i = cuts.length - 1; i >= 0; i--) {
        const c = cuts[i]
        if (c.hole && reset <= c.end && reset > c.start - 42) reset = c.start - 42
      }
      return reset
    },
    missing(d, x) {
      const cut = this.cutAt(d)
      if (!cut) return false
      const lane = (x - track.sample(d, 'offset')) / track.sample(d, 'span')
      const width = cut.width(d, lane)
      return cut.hole ? Math.abs(lane) < width : cut.side * lane > 1 - width
    },
  }
}

// Ordinary Spectrum sheets only lose the floor below Ser and Thr.
// Group nearby holes so a restart never lands inside the preceding one.
function portalGaps(track) {
  const { course, frames, step } = track
  for (const [first, last] of course.sheets) {
    const start = track.residues[first - 1]
    if (track.section(start).slide) continue
    const cuts = openings(track, { first, last, start, a: 0, b: frames.length - 1 }, true)
    if (!cuts.length) continue
    const deck = { start: 0, ...brokenDeck(track, cuts) }
    for (const cut of cuts) {
      // Include both lips because section() rounds to the closest frame.
      for (let i = Math.round(cut.start / step); i <= Math.round(cut.end / step); i++) frames[i].deck = deck
    }
  }
}

// Blend the new lip into the adjacent road with an endpoint-tangent
// correction. At the far end both the displacement and its derivative are
// zero. Never move a barrel, a disulfide deck or the seam of a lap.
function joinLip(track, index, sign, oldForward, scale) {
  const { frames, step } = track
  const lip = frames[index]
  const change = lip.forward.clone().multiplyScalar(scale).sub(oldForward)
  let count = 1
  while (count * step < 40) {
    const f = frames[index + count * sign]
    if (!f || f.bridge || f.tube || f.slide || index + count * sign <= 1 || index + count * sign >= frames.length - 2) break
    count++
  }
  for (let j = 1; j < count; j++) {
    const f = frames[index + j * sign], t = j / count
    f.pos.addScaledVector(change, sign * j * step * (1 - t) ** 2)
    f.forward.addScaledVector(change, (1 - t) * (1 - 3 * t)).normalize()
    f.up.lerp(lip.up, smooth(1, 0, t)).normalize()
    f.right.crossVectors(f.forward, f.up).normalize()
    f.up.crossVectors(f.right, f.forward).normalize()
  }
}

function downhill(track, site, grade) {
  const { step, frames } = track
  const { a, b } = site
  const slide = damage(track, site, grade)
  const { start, end } = slide
  const ease = Math.min(SLIDE_ENTRY, (end - start) * 0.27)
  const origin = frames[a].pos.clone(), destination = frames[b].pos.clone()
  const entering = frames[a].forward.clone(), leaving = frames[b].forward.clone()
  const axis = destination.clone().sub(origin).normalize()
  const vertical = frames[a].up.clone().add(frames[b].up).projectOnPlane(axis)
  if (vertical.lengthSq() < 0.01) vertical.copy(frames[a].up).projectOnPlane(axis)
  if (vertical.lengthSq() < 0.01) vertical.copy(frames[a].right).cross(axis)
  vertical.normalize()
  const side = axis.clone().cross(vertical)
  // Half grip at downhill speed puts a limit on how sharply the track
  // can turn. Round kinks before fitting the two anchors.
  const headings = frames.slice(a, b + 1).map(f =>
    clamp(Math.atan2(f.forward.dot(side), Math.max(0.35, f.forward.dot(axis))), -0.78, 0.78))
  const limit = 0.0032 * step
  for (let i = 1; i < headings.length; i++) {
    const delta = headings[i] - headings[i - 1]
    headings[i] = headings[i - 1] + clamp(delta, -limit, limit)
  }
  // Lay out a ramp at the specified grade in its own local horizontal
  // plane. Retain the sheet's changes of heading but round its tightest
  // turns so a kart with half steering can still use the full surface.
  const path = new Vector3()
  for (let i = a; i <= b; i++) {
    const f = frames[i], d = i * step
    if (i < b) {
      f.deck = f.slide = slide
      const wide = 1 + 0.15 * smooth(start, site.start, d) * smooth(end, site.end, d)
      f.width *= wide
      f.span *= wide
      f.exitSpan *= wide
    }
    const slope = smooth(start, start + ease, d) * smooth(end, end - ease, d)
    f.descent = Math.atan(slope * grade / 100)
    f.forward.copy(axis).applyAxisAngle(vertical, -headings[i - a])
    f.right.crossVectors(f.forward, vertical).normalize()
    f.forward.applyAxisAngle(f.right, -f.descent)
    f.up.crossVectors(f.right, f.forward)
    if (i > a) path.addScaledVector(frames[i - 1].forward, step / 2).addScaledVector(f.forward, step / 2)
    f.pos.copy(path)
  }
  // Fit the two original anchors with one rigid rotation and a uniform
  // scale. Neither changes the grade. All other parts of the fold stay
  // in place, including the starting gate of a closed circuit.
  const scale = origin.distanceTo(destination) / path.length()
  const rotation = new Quaternion().setFromUnitVectors(path.normalize(), axis)
  for (let i = a; i <= b; i++) {
    const f = frames[i]
    f.pos.multiplyScalar(scale).applyQuaternion(rotation).add(origin)
    for (const v of [f.forward, f.up, f.right]) v.applyQuaternion(rotation)
  }
  frames[b].pos.copy(destination)
  joinLip(track, a, -1, entering, scale)
  joinLip(track, b, 1, leaving, scale)
  return slide
}

// A long helix can bend around its own axis. If the end-to-end projection
// doubles back, measure the rotation of consecutive Cα bonds around a
// local four-residue axis instead. This keeps coiled coils winding.
function winding(h, ca) {
  const { pads, radius } = h
  const increments = pads.slice(1).map((p, i) => (p.unwrapped - pads[i].unwrapped) / radius)
  let sign = Math.sign(increments.reduce((s, x) => s + x, 0))
  if (increments.every(x => sign * x > 0.6 && sign * x < 2.85)) return increments
  const points = pads.map(pad => new Vector3(...ca[pad.ca - 1]))
  const last = points.length - 1
  const local = []
  for (let i = 1; i < last; i++) {
    const axis = points[Math.min(last, i + 2)].clone().sub(points[Math.max(0, i - 2)]).normalize()
    const prev = points[i].clone().sub(points[i - 1]).projectOnPlane(axis)
    const next = points[i + 1].clone().sub(points[i]).projectOnPlane(axis)
    local.push(Math.atan2(prev.clone().cross(next).dot(axis), prev.dot(next)))
  }
  if (last > 3) sign = Math.sign(local.reduce((s, x) => s + x, 0)) || sign
  sign ||= 1
  return increments.map((x, i) => {
    const angle = local[Math.min(i, local.length - 1)]
    if (sign * angle > 0.6 && sign * angle < 2.85) return angle
    return sign * x > 0.6 && sign * x < 2.85 ? x : sign * TAU / 3.6
  })
}

// The plate boundaries are also the collision and kart-height stations.
class Crest {
  constructor(h, ca) {
    const increments = winding(h, ca)
    const angles = [0]
    for (const delta of increments) angles.push(angles.at(-1) + Math.abs(delta))
    const sweep = angles.at(-1)
    this.turns = Math.max(1, Math.round(sweep / TAU))
    this.pitch = Math.sign(increments[0]) * TAU * h.radius / PANELS
    this.radius = h.radius
    this.height = RIDGE_HEIGHT
    const length = this.turns * PANELS
    const stations = [h.pads[0].d]
    for (let i = 1, j = 1; i < length; i++) {
      const t = sweep * i / length
      while (j < angles.length - 1 && angles[j] < t) j++
      const f = (t - angles[j - 1]) / (angles[j] - angles[j - 1])
      stations.push(h.pads[j - 1].d + (h.pads[j].d - h.pads[j - 1].d) * f)
    }
    stations.push(h.pads.at(-1).d)
    this.start = stations[0]
    this.end = stations.at(-1)
    this.panels = []
    for (let index = 0; index < length; index++) {
      const start = stations[index], end = stations[index + 1]
      this.panels.push({ start, end, index, d: (start + end) / 2, x: wrap(this.x(index + 0.5), this.radius),
        kind: 'oxygen', height: this.height + 1.85 })
    }
  }

  // The moving ribosomes are half a turn apart. Leave their current
  // sockets free of oxygen while they travel between panel centres.
  motor(time) { return 3.5 + Math.max(0, time) }

  content(panel, time) {
    const turn = Math.floor(panel.index / PANELS)
    const step = Math.floor(Math.max(0, time) + 1e-8)
    const first = (this.ribosomes ? Math.floor(this.motor(time)) : 3 + 2 * turn + step) % PANELS
    const second = (first + (this.ribosomes || turn % 2 ? 7 : 6)) % PANELS
    const slot = panel.index % PANELS
    if (slot === first || slot === second) return this.ribosomes ? 'ribosome' : 'spike'

    // Leave the first spike's pair empty. Each of the other six pairs
    // carries one O₂, switching sides only if the second spike covers it.
    if (Math.floor(slot / 2) === Math.floor(first / 2)) return null
    return slot % 2 === 0 || slot - 1 === second ? 'oxygen' : null
  }

  spiked(panel, time) {
    return this.content(panel, time) === 'spike'
  }

  // Start just past the crown. The racing line meets the crest late
  // in the first turn, giving the driver time to settle on the barrel.
  x(t) { return (t + 1.5) * this.pitch }

  phase(d) {
    let a = 0, b = this.panels.length
    while (a + 1 < b) {
      const m = (a + b) >> 1
      if (this.panels[m].start <= d) a = m
      else b = m
    }
    const panel = this.panels[a]
    return a + (d - panel.start) / (panel.end - panel.start)
  }

  lift(d, lane) {
    if (d < this.start || d > this.end) return 0
    const gap = wrap(lane - this.x(this.phase(d)), this.radius)
    return this.height * smooth(RIDGE_HALF, 0, Math.abs(gap))
  }

  // Check only the plates the driver is about to pass. Use the same
  // seam and pitch as the collision test, including negative windings.
  spikeAhead(d, lane, reach, time, speed) {
    if (d >= this.end || d + reach < this.start) return
    const first = Math.max(0, Math.floor(this.phase(d)))
    for (let i = first; i < this.panels.length; i++) {
      const panel = this.panels[i]
      if (panel.start > d + reach) return
      const arrival = speed > 0 ? Math.max(0, panel.d - d) / speed : 0
      if (!this.spiked(panel, time + arrival)) continue
      const dx = wrap(lane - panel.x, this.radius)
      const clear = Math.abs(this.pitch) / 2 + 2.2
      if (Math.abs(dx) < clear) return (dx < 0 ? -clear : clear) - dx
    }
  }

  crossing(from, lane, to, nextLane) {
    if (to < this.start || from > this.end) return
    const u = this.phase(from), v = this.phase(to)
    const a = wrap(lane - this.x(u), this.radius), b = wrap(nextLane - this.x(v), this.radius)
    // Crossing the reverse side of the wrap is not a second crest.
    if (a * b > 0 || !a || Math.abs(a - b) >= Math.PI * this.radius) return
    const t = u + (v - u) * a / (a - b)
    return this.panels[Math.floor(t)]
  }
}

function raggedSites(track) {
  const options = []
  for (const h of track.helices) {
    const { start, end, pads } = h
    if (h.inside || end - start < 44) continue
    if (!pads.some(p => Math.abs(p.unwrapped - pads[0].unwrapped) > 0.01)) continue
    // Prefer a longer spiral when two cylinders are close to the same target.
    options.push({ h, start, end, first: pads[0].ca, last: pads.at(-1).ca, penalty: -pads.length })
  }
  return spreadSites(options, track.residues.length, 50)
}

function ragged(track, { h, first, last }) {
  h.crest = new Crest(h, track.course.ca)
  const goods = []
  for (const [i, pad] of h.pads.entries()) {
    const residue = track.course.traits?.[pad.ca - 1] ?? '-'
    const shield = 'LV'.includes(residue)
    if (!shield && !'STNQY'.includes(residue)) continue
    // Put the pick-ups on open paving, away from the spine sockets.
    const center = h.crest.x(h.crest.phase(pad.d))
    let x = Math.sin(i * 1.71) * 0.53 * h.radius
    const delta = wrap(x - center, h.radius)
    if (Math.abs(delta) < 9) x += (delta < 0 ? -9 : 9) - delta
    const site = { ground: true, ca: pad.ca, d: pad.d, x: wrap(x, h.radius) }
    if (shield) goods.push({ ...site, kind: 'shield', halfWidth: 3.9 })
    else energyPair(goods, { ...site, kind: 'sugar' }, 0, Math.PI * h.radius)
  }
  if (track.theme.ice) h.ringPads = h.pads
  h.pads = []
  for (let i = Math.ceil(h.start / track.step); (i + 1) * track.step <= h.end; i++) {
    track.frames[i].ragged = h.crest
  }
  return { start: h.start, end: h.end, first, last, crest: h.crest, goods }
}

export function addElements(track, kind = track.theme.element, grade = SLIDE_GRADE) {
  track.slides = []
  track.raggedHelices = kind === 'ragged' ? raggedSites(track).map(site => ragged(track, site)) : []
  if (kind !== 'slide' && !track.theme.ice) return
  const sites = slideSites(track)
  if (sites.length) {
    for (const f of track.frames) f.descent = 0
    track.slides = sites.map(site => downhill(track, site, grade))
    track.indexFrames()
  }
  if (track.theme.spectrum) portalGaps(track)
}
