// The server and renderer share the same distance and lateral coordinates.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three'
import { courses, courseStructure } from './circuits.js'
import { courseTheme } from './themes.js'
import { rng } from './random.js'
import { lavaSites } from './caldera.js'
import { singularities } from './m87.js'
import { addIceWalls, icebergs, iceRamp, ORBIT_SECTOR } from './ice.js'
import { stationLayout, stationPads } from './vesper.js'
import { polysomeLayout } from './polysome.js'
import { baseRow } from './polymerase.js'
import { energyPair, placeBoxes } from './items.js'
import { DEFAULT_LAPS } from './disulfides.js'
import { addElements } from './track-elements.js'
import { RADIUS, ROAD_SCALE, TAU, TRACK_WIDTH, clamp, skipSite, smooth, wrap } from './track-math.js'

export { RADIUS, TAU, TRACK_WIDTH, clamp, smooth, wrap }
export const TRACK_BEND = { min: 0, max: 150 }
export const INNER_RADIUS = 10.8 * ROAD_SCALE
export const RAMP_LENGTH = 12
export const RAMP_RISE = 1.2
// Maximum grounded overshoot. Keep lamp posts and signs outside this strip.
export const EDGE_LIMIT = 3
export const LIPID_RADIUS = 2.8
export const PORTAL_RADIUS = 3.5
export const ORBIT_HEIGHT = 9.8
export const EXIT_LANE = 3
export const EXIT_APPROACH = 120
export const EXIT_GUARD_RESIDUES = 3
// span measures one half of the circumference. The road side extends
// one quarter-turn in either direction from the centre of the exit.
export const exitLimit = span => span / 2
// Only the open road narrows. A tube keeps its physical circumference.
const EASY_WIDTH = 1.05 * ROAD_SCALE
const LOOP_TILT = 0.65
const easy = { name: 'Easy', bend: 80, width: EASY_WIDTH, proline: 1.85 }
// Keep the original three network IDs. The picker puts Boomer first.
export const trackLevels = [
  easy,
  { name: 'Medium', bend: 90, width: EASY_WIDTH * 0.95, proline: 2.2, strictExit: true },
  { name: 'Hard', bend: 100, width: EASY_WIDTH * 0.95, proline: 2.55, strictExit: true },
  { ...easy, name: 'Boomer', fullRails: true },
]
const V = Vector3
export const SCALE = 19
const LEAD = 100
const TAIL = 70
const TRANSITION = 32
const CELL = 64
const LOOP_SCALE = 1.3
const SHEET_SCALE = 1.5
const SHEET_BODY = 9.9
export const MEDIUM_SHEET_WIDTH = 2 * SHEET_SCALE * SHEET_BODY * trackLevels[1].width * TRACK_WIDTH.scale

// Compress backbone zigzags into a cartoon trace. A one-turn moving average
// removes the helical displacement while retaining the direction of the axis.
function centerLine(course) {
  const ca = course.ca.map(row => new V(...row).multiplyScalar(SCALE))
  const centers = ca.map(p => p.clone())
  const turns = []
  for (const [first, last] of course.helices) {
    const helix = ca.slice(first - 1, last)
    const n = helix.length
    const mid = helix.reduce((v, p) => v.add(p), new V()).divideScalar(n)
    const turn = Math.min(n - 1, n < 6 ? 3 : 4)
    const axis = new V()
    for (let i = turn; i < n; i++) axis.add(helix[i]).sub(helix[i - turn])
    if (axis.lengthSq() < 0.01) axis.subVectors(helix.at(-1), helix[0])
    axis.normalize()
    // Shorten the cylinder along its axis, retaining every radial Cα angle.
    const step = Math.max(15, 0.73 * helix.at(-1).clone().sub(helix[0]).dot(axis) / (n - 1))
    const radial = helix.map((p, i) => {
      const center = mid.clone().addScaledVector(axis, step * (i - (n - 1) / 2))
      centers[first - 1 + i] = center
      return p.clone().sub(center).projectOnPlane(axis).normalize()
    })
    turns.push(radial.map((v, i) => i ? Math.atan2(
      new V().crossVectors(radial[i - 1], v).dot(axis), v.dot(radial[i - 1])
    ) : 0))
  }

  const closed = !!course.route
  const anchors = [], sites = []
  let trace = centers
  if (closed) {
    // Put the grid halfway across the closing bond. Extra control points
    // keep the bridge straight through smoothing without adding fake Cα sites.
    trace = []
    let i = 0
    for (const [a, b] of course.route) {
      const end = i + Math.abs(a - b) + 1
      for (; i < end; i++) {
        sites.push(trace.length + 3)
        trace.push(centers[i])
      }
      anchors.push(i - 1)
      for (let k = 1; k < 6; k++) trace.push(centers[i - 1].clone().lerp(centers[i % centers.length], k / 6))
    }
    trace.unshift(...trace.splice(-3))
  }
  for (let k = 0; k < 4; k++) {
    trace = trace.map((p, i) => !closed && (i === 0 || i === trace.length - 1) ? p :
      p.clone().multiplyScalar(0.5).addScaledVector(trace.at(i - 1), 0.25).addScaledVector(trace[(i + 1) % trace.length], 0.25))
  }

  const curve = new CatmullRomCurve3(trace, closed)
  const steps = (closed ? trace.length : trace.length - 1) * 16
  const dist = curve.getLengths(steps)
  const residues = closed ? sites.map(i => dist[16 * i]) : trace.map((_, i) => LEAD + dist[16 * i])
  const length = closed ? dist.at(-1) : LEAD + dist.at(-1) + TAIL
  const bridges = anchors.map(i => ({
    start: residues[i], end: residues[i + 1] ?? length + residues[0], ca: i + 1,
  }))
  const at = (d, out) => {
    const u = closed ? d : d - LEAD
    if (u < 0 || u > dist.at(-1)) {
      const i = u < 0 ? 0 : 1
      return curve.getTangent(i, out).multiplyScalar(u - dist[i * steps]).add(trace.at(-i))
    }
    let lo = 0, hi = steps
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1
      if (dist[m] < u) lo = m
      else hi = m
    }
    return curve.getPoint((lo + (u - dist[lo]) / (dist[hi] - dist[lo] || 1)) / steps, out)
  }
  return { length, at, residues, turns, bridges, closed }
}

// Parallel transport avoids the sudden flips of a Frenet frame on a straight.
function buildFrames(line, step, count) {
  let points = Array.from({ length: count + 1 }, (_, i) => line.at(i * step, new V()))
  const point = i => points[line.closed ? ((i % count) + count) % count : clamp(i, 0, count)]
  // Round the tightest hairpins enough to fit a wide ribbon through the bend.
  for (let span = 10; span >= 1; span--) {
    points = points.map((p, i) => {
      if (!line.closed && (!points[i - span] || !points[i + span])) return p
      const a = point(i - span), b = point(i + span)
      const cosine = p.clone().sub(a).normalize().dot(b.clone().sub(p).normalize())
      return p.clone().lerp(a.clone().lerp(b, 0.5), 0.36 * (1 - smooth(0.45, 0.96, cosine)))
    })
  }
  const up = new V(0, 1, 0)
  const frames = points.map((pos, i) => {
    const forward = new V().subVectors(point(i + 2), point(i - 2)).normalize()
    if (!forward.lengthSq()) throw new Error('The path doubles back on itself. Choose another range.')
    if (Math.abs(up.dot(forward)) > 0.99) {
      if (Math.abs(forward.x) < 0.9) up.set(1, 0, 0)
      else up.set(0, 0, 1)
    }
    const right = new V().crossVectors(forward, up).normalize()
    up.crossVectors(right, forward).normalize()
    return { pos, forward, right, up: up.clone() }
  })
  if (line.closed) {
    // Parallel transport around a knot can return with a roll. Spread the
    // correction over the lap so both edges meet at the chequered line.
    const first = frames[0], last = frames[count]
    const twist = Math.atan2(last.right.dot(first.up), last.up.dot(first.up))
    for (const [i, f] of frames.entries()) {
      f.up.applyAxisAngle(f.forward, twist * i / count)
      f.right.applyAxisAngle(f.forward, twist * i / count)
    }
    last.pos.copy(first.pos)
  }
  return frames
}

// Prefer every other cylinder. A tunnel needs a clear approach and room for
// the ceiling, even if a different part of the fold crosses above it.
function makeHelices(track, turns) {
  const helices = track.course.helices.map(([a, b]) => ({
    start: track.residues[a - 1] - 6, end: track.residues[b - 1] + 6, inside: false,
  }))
  const { residues } = track
  let run = 0
  for (const [i, h] of helices.entries()) {
    h.enter = i ? Math.min(TRANSITION, (h.start - helices[i - 1].end - 3) / 2) : TRANSITION
    h.exit = i + 1 < helices.length ? Math.min(TRANSITION, (helices[i + 1].start - h.end - 3) / 2) : TRANSITION
    // Finish unrolling before the first plank of a disulfide deck.
    if (track.closed) {
      while (track.bridges[run].ca < track.course.helices[i][0]) run++
      const start = residues[run ? track.bridges[run - 1].ca : 0]
      h.enter = Math.min(h.enter, h.start - start - track.step)
      h.exit = Math.min(h.exit, track.bridges[run].start - h.end - track.step)
    }
    if (Math.min(h.enter, h.exit) < 3) throw new Error('Helices are too close. Choose another range.')
  }
  let remaining = Math.floor(helices.length / 2)
  for (const parity of [1, 0]) {
    for (let i = parity; i < helices.length && remaining; i += 2) {
      const h = helices[i]
      if (h.end - h.start < 85 || Math.min(h.enter, h.exit) < 22) continue
      let clear = true
      for (let d = h.start - 14; clear && d < h.end + 16; d += 8) {
        const f = track.section(d)
        clear = f.curve <= 0.045 && track.hasSpace(f.pos, 30, d, 48)
      }
      if (clear) {
        h.inside = true
        remaining--
      }
    }
  }
  for (const [i, h] of helices.entries()) {
    const first = track.course.helices[i][0]
    h.radius = (h.inside ? INNER_RADIUS : RADIUS) * track.widthScale
    const sign = h.inside ? -1 : 1
    let x = [0, -0.36, 0.42, 0.23][i % 4] * h.radius
    h.pads = turns[i].map((turn, j) => {
      // Reversing the driving normal also reverses the steering direction.
      x += sign * turn * h.radius
      return { kind: 'pad', d: residues[first - 1 + j], x: wrap(x, h.radius),
        unwrapped: x, ca: first + j, halfWidth: (h.inside ? 3.8 : 3.15) * ROAD_SCALE * track.widthScale }
    })
  }
  return helices
}

export function makeFrame() {
  return { pos: new V(), right: new V(), up: new V(), forward: new V(), rotation: new Quaternion() }
}
const basis = new Matrix4()
const back = new V()
const offset = new V()
const normal = new V()

export class Track {
  constructor(index = 0, course = courses[index], trackDifficulty = 0, trackWidth = TRACK_WIDTH.normal,
    trackBend = trackLevels[trackDifficulty].bend, laps = DEFAULT_LAPS, trial) {
    this.index = index
    this.course = course
    this.structure = courseStructure(course)
    this.trackDifficulty = trackDifficulty
    this.level = trackLevels[trackDifficulty]
    this.trackWidth = trackWidth
    this.theme = courseTheme(course, index)
    this.widthScale = TRACK_WIDTH.scale * (trackWidth / TRACK_WIDTH.normal) * (this.theme.spectrum?.width ?? 1)
    this.trackBend = trackBend
    const line = centerLine(this.course)
    this.residues = line.residues
    this.length = line.length
    this.closed = line.closed
    this.bridges = line.bridges
    this.setLaps(laps)
    const count = Math.min(100000, Math.ceil(line.length / 2))
    this.step = line.length / count
    this.frames = buildFrames(line, this.step, count)
    this.indexFrames()
    measureBends(this)
    this.helices = makeHelices(this, line.turns)
    this.sheets = this.course.sheets.map(([a, b]) => [line.residues[a - 1], line.residues[b - 1]])
    // Both span lists follow driving order, even on reversed circuits.
    // Walk them once so long uploads need no per-frame scan of the chain.
    let helix = 0, sheet = 0
    this.frames.forEach((f, i) => {
      const d = i * this.step
      let tube = 0, arrow = 0
      let width = LOOP_SCALE * (8.6 - 2.25 * smooth(48, 96, Math.min(d, this.length - d)))
      f.radius = RADIUS * this.widthScale
      f.inside = false
      let h = this.helices[helix]
      while (h && d > h.end + h.exit) h = this.helices[++helix]
      if (h && d >= h.start - h.enter) {
        tube = smooth(h.start - h.enter, h.start, d) * smooth(h.end + h.exit, h.end, d)
        f.helix = h
        f.radius = h.radius
        f.inside = h.inside
      }
      while (sheet < this.sheets.length && d > this.sheets[sheet][1] + 4) sheet++
      for (let j = sheet; j < this.sheets.length && d >= this.sheets[j][0] - 9; j++) {
        const [start, end] = this.sheets[j]
        arrow = smooth(start - 9, start, d) * smooth(end + 4, end - 6, d)
        const flare = smooth(end - 36, end - 33, d) * smooth(end, end - 33, d)
        width += arrow * (SHEET_SCALE * (SHEET_BODY + 3.2 * flare) - width)
      }
      f.tube = tube
      const signed = f.inside ? -tube : tube
      f.curvature = signed / f.radius
      f.lift = signed * f.radius
      f.width = width * this.level.width * this.widthScale
      f.offset = f.pinch = 0
      f.arrow = arrow
    })
    // Reserve the entire deck, including the part across the lap seam,
    // before fitting a slide and smoothing its approach into the road.
    for (const bridge of this.bridges) {
      for (let i = Math.ceil(bridge.start / this.step); i * this.step <= bridge.end; i++) {
        this.frames[i % count].bridge = bridge
      }
    }
    shapeRoad(this, trial?.flat)
    integrateTurns(this.frames)
    // Review scenes can audition the other surface. Race recipes only
    // carry a theme, so all peers derive the same layout.
    addElements(this, trial?.kind, trial?.grade)
    if (this.theme.station) stationPads(this.helices)
    if (this.theme.polysome) this.polysome = polysomeLayout(this)
    this.pads = this.helices.flatMap(h => h.pads)
    if (this.slides.length) {
      measureBends(this)
      integrateTurns(this.frames)
    }
    markCrests(this)
    guardLoops(this)
    for (const bridge of this.bridges) {
      for (let i = Math.ceil((bridge.start - 14) / this.step); i * this.step <= bridge.end + 14; i++) {
        const f = this.frames[(i + count) % count]
        const gap = Math.max(bridge.start - i * this.step, i * this.step - bridge.end)
        if (f.tube) continue
        f.guard = Math.max(f.guard, smooth(14, 0, gap))
      }
    }
    if (this.closed) {
      const { heading, pitch } = this.frames[count]
      Object.assign(this.frames[count], this.frames[0], { heading, pitch })
    }
    this.items = placeItems(this)
    if (this.theme.m87) this.wells = singularities(this)
    if (this.theme.station) this.station = stationLayout(this)
    // Crest ammo is collected on crossing the ridge, even when moving sideways.
    // Give each socket its own shared respawn timer after the ordinary pickup IDs.
    let id = this.items.length
    for (const { crest } of this.raggedHelices) for (const panel of crest.panels) panel.id = id++
    if (this.polysome) for (const site of this.polysome.sheets) site.id = id++
  }

  // The renderer, ice walls and laser gates share these brass rings.
  *orbits(items = this.items) {
    const spills = new Map(items.filter(o => o.arc).map(o => [o.ca, o]))
    for (const h of this.helices) {
      if (h.inside) continue
      const pads = h.ringPads ?? h.pads
      for (const [i, { d, ca, unwrapped }] of pads.entries()) {
        const spill = spills.get(ca)
        if (!spill && (i % 5 !== 1 || i === pads.length - 1 || spills.has(ca - 1) || spills.has(ca + 1))) continue
        const frame = this.frame(d)
        frame.pos.addScaledVector(frame.up, -h.radius)
        if (!spill && !this.hasSpace(frame.pos, 33, d, 42)) continue
        // On ice the middle of the first segment follows the racing line.
        const angle = this.theme.ice ? -ORBIT_SECTOR : unwrapped / h.radius
        yield { d, ca, frame, angle, radius: h.radius, spill }
      }
    }
  }

  indexFrames() {
    this.grid = new Map()
    this.frames.forEach(({ pos: { x, y, z } }, i) => {
      const key = [Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)].join()
      if (!this.grid.has(key)) this.grid.set(key, [])
      this.grid.get(key).push(i)
    })
  }

  // A lobby lap change reuses the physical lap, including on long uploads.
  setLaps(laps) {
    this.circuitLaps = laps
    this.laps = this.closed ? laps : 1
    this.raceLength = this.length * this.laps
  }

  // Drivers keep cumulative distance for ranking. Geometry and interactions
  // use the position on the one physical lap, including behind the grid.
  lapIndex(d) {
    if (!this.closed) return 0
    // Compare with the gate itself. Dividing an exact third crossing by
    // the lap length can round down to 2.9999999999999996.
    const nearest = Math.round(d / this.length)
    return d < nearest * this.length ? nearest - 1 : nearest
  }

  local(d) {
    return this.closed ? d - this.length * this.lapIndex(d) : d
  }

  lap(d) {
    return clamp(1 + this.lapIndex(d), 1, this.laps)
  }

  get lapLabel() {
    return this.laps + (this.laps === 1 ? ' lap' : ' laps')
  }

  gap(from, to) {
    const delta = to - from
    return this.closed ? delta - Math.round(delta / this.length) * this.length : delta
  }

  // Cheap lookup for physics. Use the interpolated frame for rendering.
  section(d) {
    return this.frames[clamp(Math.round(this.local(d) / this.step), 0, this.frames.length - 1)]
  }

  // The barrel opens around x = 0 on both surfaces. Use arc length rather
  // than the projected screen position, which can be behind the cylinder.
  exitGuide(d, x) {
    d = this.local(d)
    const f = this.section(d), h = f.helix
    if (!h || d < h.start || d >= h.end + h.exit) return null
    const distance = Math.max(0, this.residueDistance(d, h.end))
    const dx = f.tube === 1 ? wrap(-x, h.radius) : f.offset - x
    const direction = Math.abs(dx) <= exitLane(f) ? 'ahead' : dx < 0 ? 'left' : 'right'
    if (this.level.strictExit && h.end - d <= EXIT_APPROACH && Math.abs(dx) > f.exitSpan) {
      return { distance, direction, unsafe: true }
    }
    return { distance, direction }
  }

  sample(d, field) {
    const u = clamp(this.local(d) / this.step, 0, this.frames.length - 1)
    const i = Math.min(u | 0, this.frames.length - 2)
    const a = this.frames[i][field]
    const value = a + (this.frames[i + 1][field] - a) * (u - i)
    if (this.closed && (field === 'heading' || field === 'pitch')) {
      return value + this.lapIndex(d) * this.frames.at(-1)[field]
    }
    return value
  }

  // Resolve the change of course direction along the kart's own surface.
  // On the side of a helix a climb is a corner, and a quarter turn farther
  // round the barrel the same corner can be purely vertical.
  turn(from, to, x) {
    const bend = this.sample(to, 'heading') - this.sample(from, 'heading')
    const angle = x * this.sample((from + to) / 2, 'curvature')
    if (!angle) return bend
    const rise = this.sample(to, 'pitch') - this.sample(from, 'pitch')
    return bend * Math.cos(angle) - rise * Math.sin(angle)
  }

  // Nearby portions of a folded chain need not be neighbors in sequence.
  hasSpace(point, radius, d = -1, exclude = 0) {
    const lo = v => Math.floor((v - radius) / CELL)
    const hi = v => Math.floor((v + radius) / CELL)
    for (let x = lo(point.x); x <= hi(point.x); x++) {
      for (let y = lo(point.y); y <= hi(point.y); y++) {
        for (let z = lo(point.z); z <= hi(point.z); z++) {
          const cell = this.grid.get(x + ',' + y + ',' + z)
          if (!cell) continue
          for (const i of cell) {
            if (Math.abs(this.gap(d, i * this.step)) <= exclude) continue
            if (point.distanceToSquared(this.frames[i].pos) < radius * radius) return false
          }
        }
      }
    }
    return true
  }

  // Item rows are sorted. Jump straight to the visible or reachable slice,
  // regardless of the number of residues behind the kart.
  nextItem(d, base = 0) {
    let a = 0, b = this.items.length
    while (a < b) {
      const m = (a + b) >> 1
      if (base + this.items[m].d <= d) a = m + 1
      else b = m
    }
    return a
  }

  // Lift only the visible/reachable rows onto the driver's lap. The ID
  // stays the same so a collected pickup disappears for everyone.
  *itemsBetween(from, to) {
    let lap = this.lapIndex(from), base = lap * this.length
    do {
      for (let i = this.nextItem(from, base); i < this.items.length; i++) {
        const item = this.items[i]
        if (item.d + base > to) return
        yield base ? { ...item, d: item.d + base } : item
      }
      base = ++lap * this.length
    } while (this.closed && base <= to)
  }

  // The final edge of the wedge is also the takeoff line.
  rampLift(d, x) {
    for (const item of this.itemsBetween(d, d + RAMP_LENGTH)) {
      if (item.kind === 'ramp' && Math.abs(x - item.x) <= item.halfWidth) {
        return RAMP_RISE * (1 - (item.d - d) / RAMP_LENGTH)
      }
    }
    return 0
  }

  frame(d, x = 0, height = 0, out = makeFrame()) {
    d = this.local(d)
    const u = clamp(d / this.step, 0, this.frames.length - 1)
    const i = Math.min(u | 0, this.frames.length - 2)
    const a = this.frames[i], b = this.frames[i + 1], t = u - i
    // x is arc length along a cross section. Varying signed curvature through
    // zero unrolls either side of the cylinder into the flat approach.
    const k = a.curvature + (b.curvature - a.curvature) * t
    const angle = x * k
    const sin = Math.sin(angle), cos = Math.cos(angle)
    const { pos, up, right, forward } = out
    pos.lerpVectors(a.pos, b.pos, t)
    forward.lerpVectors(a.forward, b.forward, t).normalize()
    offset.lerpVectors(a.right, b.right, t).normalize()
    normal.crossVectors(offset, forward).normalize()
    pos.addScaledVector(offset, k ? sin / k : x)
    pos.addScaledVector(normal, a.lift + (b.lift - a.lift) * t + (k ? (cos - 1) / k : 0))
    up.copy(normal).multiplyScalar(cos).addScaledVector(offset, sin).normalize()
    right.crossVectors(forward, up).normalize()
    pos.addScaledVector(up, height)
    if (!this.closed && (d < 0 || d > this.length)) pos.addScaledVector(forward, d - u * this.step)
    out.rotation.setFromRotationMatrix(basis.makeBasis(right, up, back.copy(forward).negate()))
    return out
  }

  residue(d) {
    d = this.local(d)
    let a = 0, b = this.residues.length
    while (a + 1 < b) {
      const i = (a + b) >> 1
      if (this.residues[i] <= d) a = i
      else b = i
    }
    return a + 1
  }

  get raceResidues() { return this.residues.length * this.laps }

  // Interpolate between actual Cα sites. The closing bridge is one interval,
  // split at the gate. Extend the end spacings onto a sprint's grid and tail.
  residuePosition(d) {
    const sites = this.residues, n = sites.length
    const local = this.local(d), lap = this.lapIndex(d)
    if (this.closed && (local < sites[0] || local >= sites[n - 1])) {
      const gap = this.length + sites[0] - sites[n - 1]
      const untilFirst = sites[0] - local
      return lap * n + (local < sites[0] ? -untilFirst / gap : n - (untilFirst + this.length) / gap)
    }
    const i = Math.min(this.residue(d), n - 1) - 1
    return lap * n + i + (local - sites[i]) / (sites[i + 1] - sites[i])
  }

  residueDistance(from, to) {
    return this.residuePosition(to) - this.residuePosition(from)
  }

  // Helices are compressed relative to loops. In a race use the local
  // Cα interval, extending the end intervals onto the start and finish.
  // The garage uses the mean spacing along the selected backbone.
  residuesPerSecond(speed, d) {
    const sites = this.residues
    if (this.closed && d === undefined) return speed * sites.length / this.length
    if (d === undefined) return speed * (sites.length - 1) / (sites.at(-1) - sites[0])
    if (this.closed && (this.local(d) < sites[0] || this.local(d) >= sites.at(-1))) {
      return speed / (this.length + sites[0] - sites.at(-1))
    }
    const i = Math.min(this.residue(d), sites.length - 1)
    return speed / (sites[i] - sites[i - 1])
  }
}

export function exitLane(f) {
  return EXIT_LANE * f.tube + (f.width - 1.18) * (1 - f.tube)
}

function measureBends({ frames, closed, step }) {
  const count = frames.length - 1
  frames.forEach((f, i) => {
    const prev = frames[closed ? (i + count - 6) % count : Math.max(i - 6, 0)]
    const next = frames[closed ? (i + 6) % count : Math.min(i + 6, count)]
    f.bend = (next.forward.dot(f.right) - prev.forward.dot(f.right)) / (12 * step)
    f.rise = (next.forward.dot(f.up) - prev.forward.dot(f.up)) / (12 * step)
    f.curve = prev.forward.distanceTo(next.forward) / (12 * step)
  })
}

// A glycine shifts the pavement under the kart. Driver and projectile x
// coordinates stay in the original ribbon frame, even in a narrow chicane.
function shapeRoad(track, flat) {
  const { course, frames, step, residues } = track
  let side = 1, helix = 0
  for (let i = 0; i < course.traits?.length; i++) {
    if (course.traits[i] !== 'G') continue
    while (helix < course.helices.length && course.helices[helix][1] < i + 1) helix++
    if (helix < course.helices.length && course.helices[helix][0] <= i + 1) continue
    const d = residues[i]
    for (let j = Math.max(0, Math.ceil((d - 26) / step)); j < frames.length && j <= (d + 26) / step; j++) {
      const f = frames[j], delta = j * step - d
      const pinch = smooth(26, 2, Math.abs(delta)) * (1 - f.tube)
      // Overlapping glycines may lengthen a constriction but never stack.
      f.pinch = Math.max(f.pinch, pinch)
      f.offset = clamp(f.offset + side * pinch * (1 + 1.6 * Math.sin(delta * 0.15)), -1.9, 1.9)
    }
    side *= -1
  }
  // The trace has no prescribed sky. Choose a common starting orientation
  // that puts as much loop curvature as possible above the road.
  let across = 0, above = 0
  for (const f of frames) {
    if (f.tube || f.arrow) continue
    across += f.bend
    above += f.rise
  }
  const roll = Math.hypot(across, above) > 0.001 ? Math.atan2(across, above) : 0
  // Smooth the requested lean in both directions. The kart sees the
  // corner coming, without a sudden roll at a straight or an S-bend.
  const blend = 1 - Math.exp(-step / 32)
  let gap = 0, bank = 0
  for (const f of frames) {
    const side = f.bend * Math.cos(roll) - f.rise * Math.sin(roll)
    const target = clamp(side / Math.max(0.009, f.curve), -0.8, 0.8)
    bank += (target - bank) * blend
    f.bank = bank
    gap = f.tube || f.arrow ? 0 : gap + step
    f.loop = gap
  }
  gap = bank = 0
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i], d = i * step
    gap = f.tube || f.arrow ? 0 : gap + step
    bank += (f.bank - bank) * blend
    f.loop = Math.min(gap, f.loop, d - 65, track.length - d - 42)
    f.bank = bank * smooth(0, 64, f.loop)
  }
  tiltLoops(track, roll)
  for (const f of frames) {
    // Keep the practice oval horizontal. Auto-orienting a planar circuit
    // would rotate both turns into vertical loops.
    const angle = flat ? 0 : roll + f.bank
    f.right.applyAxisAngle(f.forward, angle)
    f.up.applyAxisAngle(f.forward, angle)
    const side = f.bend * Math.cos(angle) - f.rise * Math.sin(angle)
    f.rise = f.rise * Math.cos(angle) + f.bend * Math.sin(angle)
    f.bend = side
    f.width *= 1 - 0.34 * f.pinch
    f.span = f.width * (1 - f.tube) + Math.PI * f.radius * f.tube
    // The amber guides spread from a half-cylinder to the full open road.
    // Beyond them the pavement can run out as it unrolls.
    f.exitSpan = track.level.strictExit ? f.span - exitLimit(Math.PI * f.radius) * f.tube : f.span
  }
}

function integrateTurns(frames) {
  // Integrate both components through the mouths and cylinders, too.
  // Suppressing the turn here used to steer karts through bends for free.
  frames[0].heading = frames[0].pitch = 0
  for (let i = 1; i < frames.length; i++) {
    const prev = frames[i - 1], f = frames[i]
    const along = f.forward.dot(prev.forward)
    f.heading = prev.heading + Math.atan2(f.forward.dot(prev.right), along)
    f.pitch = prev.pitch + Math.atan2(f.forward.dot(prev.up), along)
  }
}

// Turn some of a climb or dip into a corner, without changing the trace.
// Smooth the lean along each loop and level out where it meets a sheet or
// barrel. Both steering and the mesh then follow the same rotated frame.
function tiltLoops({ frames, step, trackBend }, roll) {
  const strength = trackBend / 100
  const lean = new Float64Array(frames.length)
  const blend = 1 - Math.exp(-step / 12)
  let tilt = 0
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], a = roll + f.bank
    const side = f.bend * Math.cos(a) - f.rise * Math.sin(a)
    const rise = f.rise * Math.cos(a) + f.bend * Math.sin(a)
    const turn = Math.min(LOOP_TILT, Math.atan2(Math.abs(rise), Math.abs(side)))
    const target = -Math.sign((side || 1) * rise) * turn * smooth(0, 0.01, f.curve)
    tilt = f.loop > 0 ? tilt + (target - tilt) * blend : 0
    lean[i] = tilt
  }
  tilt = 0
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i]
    tilt = f.loop > 0 ? tilt + (lean[i] - tilt) * blend : 0
    if (f.loop > 0) f.bank += tilt * smooth(0, 32, f.loop) * strength
  }
}

// A tunnel mouth can hide the road even where the backbone is straight.
// Test the line from chase-camera height 24 m back to the road 32 m ahead
// against the lip's local plane, including the rise and fall of the barrel.
function blocksView(f, before, after) {
  const height = (p, h) => f.up.dot(p.pos) - f.up.dot(f.pos) + f.up.dot(p.up) * (p.lift + h) - f.lift
  return 4 * height(before, 5.55) + 3 * height(after, 0) < 0
}

function markCrests(track) {
  const { frames, step } = track
  let lastSign = -Infinity, lastCrest = -Infinity
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], d = i * step
    // Protect the entire outward curve, including gaps between warning signs.
    f.blind = f.tube < 0.6 && (f.rise <= -0.0025 ||
      (i >= 12 && i + 16 < frames.length && blocksView(f, frames[i - 12], frames[i + 16])))
    if (f.blind) lastCrest = d
    f.guard = smooth(42, 28, d - lastCrest)
    if (d < 65 || d < lastSign + 36 || d > track.length - 42 || f.tube || f.slide || f.rise > -0.0025) continue
    const turn = track.sample(d + 28, 'heading') - track.sample(d - 4, 'heading')
    f.airArrow = { direction: Math.abs(turn) < 0.095 ? 0 : Math.sign(turn), range: Math.min(84, d - lastSign + 5) }
    lastSign = d
  }
  // Lead into each rail on a blind bend.
  let nextCrest = Infinity
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i], d = i * step
    if (f.blind) nextCrest = d
    f.guard = Math.max(f.guard, smooth(28, 14, nextCrest - d))
  }
  // Keep the approaches and the entire unrolling road open. The curb
  // mesh and collision check both use this same tapered mask.
  for (const h of track.helices) {
    const from = h.start - h.enter - 12, to = h.end + h.exit + 24
    const first = Math.max(0, Math.ceil((from - 12) / step))
    for (let i = first; i < frames.length && i * step < to + 12; i++) {
      const d = i * step
      frames[i].guard *= smooth(0, 12, Math.max(from - d, d - to))
    }
  }
  // Once the ribbon is flat, protect both sides through the next three
  // Cα sites. Stop early at the next cylinder, even on a very short loop.
  for (const [index, h] of track.helices.entries()) {
    const start = h.end + h.exit
    const next = track.helices[index + 1]
    const end = Math.min(track.residues[track.residue(start) + EXIT_GUARD_RESIDUES - 1] ?? track.length,
      next ? next.start - next.enter : track.length)
    const fade = Math.min(9, (end - start) / 4)
    const first = Math.ceil(start / step)
    // Physics interpolates the beam between frames. Tag the start of
    // that ramp too, so no partial wall can catch a kart on the lip.
    frames[first - 1].exitGuard = start
    for (let i = first; i < frames.length && i * step <= end; i++) {
      const f = frames[i]
      f.exitGuard = start
      f.guard = Math.max(f.guard, i === first ? 1 : smooth(end, end - fade, i * step))
    }
  }
}

// Sample loop residues, not metres. Helix compression would inflate the
// loop share on a mixed course. Use a separate stream from pickup placement.
function guardLoops(track) {
  const { frames, course, residues, step } = track
  if (track.level.fullRails) {
    for (const f of frames) f.guard = f.tube === 1 ? 0 : 1
    return
  }
  const loop = new Uint8Array(residues.length).fill(1)
  for (const [a, b] of [...course.helices, ...course.sheets]) loop.fill(0, a - 1, b)
  for (const { ca } of track.bridges) loop[ca - 1] = loop[ca % loop.length] = 0
  const count = loop.reduce((n, value) => n + value, 0)
  // Linearly scale from no extra rails at 30% loops to every loop at 100%.
  const quota = Math.ceil(count * Math.max(0, 10 * count - 3 * loop.length) / (7 * loop.length))
  const random = rng(42), choices = []
  function protect(start, end, required = false) {
    for (let j = Math.max(0, Math.floor((start - 10) / step)); j < frames.length && j * step <= end + 10; j++) {
      const f = frames[j]
      if (f.tube === 1 || (!required && (f.tube || f.arrow))) continue
      const gap = Math.max(start - j * step, j * step - end)
      f.guard = Math.max(f.guard, smooth(10, 0, gap))
      if (required && gap <= 0) f.exitGuard = 0
    }
  }
  // Catch a wide line on the sharpest corners into and out of a descent.
  // Missing rim sections still remove both the beam and its collision.
  for (const { start, end } of track.slides) {
    if (Math.abs(track.turn(start - 55, start, 0)) > 0.65) protect(start - 60, start + 35, true)
    if (Math.abs(track.turn(end, end + 55, 0)) > 0.65) protect(end - 30, end + 75, true)
  }
  let run = 0
  for (const [i, d] of residues.entries()) {
    const gly = loop[i] && course.traits?.[i] === 'G'
    run = gly ? run + 1 : 0
    if (run >= 3) protect(residues[i - 2] - 26, d + 26, true)
    if (!quota || !loop[i]) continue
    const start = i ? (residues[i - 1] + d) / 2 : d - 26
    const end = i + 1 < residues.length ? (d + residues[i + 1]) / 2 : d + 26
    let bend = 0
    for (let j = Math.max(0, Math.ceil(start / step)); j < frames.length && j * step <= end; j++) {
      bend = Math.max(bend, frames[j].curve)
    }
    // Weighted sampling without replacement favors constrictions and hairpins.
    const weight = 1 + (gly ? 5 : 0) + Math.min(5, bend * 160)
    choices.push({ start, end, key: -Math.log(1 - random()) / weight })
  }
  choices.sort((a, b) => a.key - b.key)
  for (const { start, end } of choices.slice(0, quota)) protect(start, end)
}

// Both ends of the rotating diameter reach the road. One revolution takes
// six seconds on the race clock, including on paused or rejoined clients.
export function sulfurX(item, seconds) {
  return wrap(item.x + seconds * TAU / 6 * item.spinRadius, item.spinRadius)
}

export function sulfurGap(item, x, seconds) {
  return wrap(x - sulfurX(item, seconds), item.spinRadius / 2)
}

// Tighten the pickup radius where a glycine leaves too little room for
// separate lanes. Keep Caldera pairs clear of sugars and crest spikes.
function oxygenRow(items, track, d, ca, count, roll, sugarX) {
  const f = track.section(d)
  const room = track.sample(d, 'span') - 1.28
  let spacing = Math.min(f.inside && f.tube ? 5.2 : 4.85, 2 * room / (count - 1))
  const mid = (count - 1) / 2
  const offset = track.sample(d, 'offset')
  let center = offset + roll * Math.min(room - mid * spacing, f.tube ? 5 : 2.6)
  if (track.theme.caldera) {
    const cut = f.slide?.cutAt(d)
    if (f.ragged) {
      // Bisect the longer arc between the moving spike lane and the sugar.
      const ridge = f.ragged.x(f.ragged.phase(d))
      const gap = sugarX === undefined ? 0 : wrap(sugarX - ridge, f.radius)
      center = wrap(ridge + gap / 2 + Math.PI * f.radius, f.radius)
    } else if (cut?.hole) {
      // In the slide trial the middle is reserved for the jump reward.
      center = offset
      spacing = 1.8 * room
    } else if (cut) {
      // Fit the row between the broken edge and the opposite rail.
      const edge = (1 - cut.width(d, cut.side)) * (room + 1.28) - 1.28
      center = offset + cut.side * (edge - room) / 2
      spacing = Math.min(spacing, (edge + room) / (count - 1))
    } else if (sugarX !== undefined) {
      center = sugarX
      spacing = Math.min(17, 2 * room)
    }
  }
  const radius = Math.min(2.35, spacing * 0.495)
  for (let lane = 0; lane < count; lane++) {
    const x = center + (lane - mid) * spacing
    items.push({ d, ca, kind: 'oxygen', x: f.ragged ? wrap(x, f.radius) : x, halfWidth: radius })
  }
}

// Leave the outer fifth on each side clear of ramp centres. The whole
// wedge must fit, including where a glycine narrows the run-up.
function rampLane(track, d, halfWidth, roll) {
  let left = -Infinity, right = Infinity
  for (let i = Math.floor((d - RAMP_LENGTH) / track.step); i <= Math.ceil(d / track.step); i++) {
    const at = clamp(i * track.step, d - RAMP_LENGTH, d)
    const center = track.sample(at, 'offset'), span = track.sample(at, 'span')
    const room = Math.min(0.6 * span, span - halfWidth - 0.65)
    left = Math.max(left, center - room)
    right = Math.min(right, center + room)
  }
  if (track.ice) return iceRamp(track, d, left, right, halfWidth, roll)
  return left + roll * (right - left)
}

// Add showers only in free stretches. Keep the ordinary ATP locations,
// residue lanes and box rolls identical to the other ragged-helix themes.
function atpShowers(track, items, gaps) {
  const regular = items.filter(o => o.kind === 'atp')
  const boxes = items.filter(o => o.kind === 'box')
  let next = 120, sites = 0
  for (const d of gaps) {
    if (d < next || regular.some(o => Math.abs(o.d - d) < 140) ||
        boxes.some(o => Math.abs(o.d - d) < 11)) continue
    // Skip whole showers evenly. Reserve their space so later rows stay put.
    next = d + 360
    if (skipSite(sites++, 0.3)) continue
    const center = track.sample(d, 'offset'), span = track.sample(d, 'span')
    energyPair(items, { d, x: center, kind: 'atp', rain: true }, center, span)
  }
}

function placeItems(track) {
  const { course, residues } = track
  const items = [...track.pads, ...track.raggedHelices.flatMap(h => h.goods), ...track.slides.flatMap(s => s.goods)]
  const pads = new Map(track.pads.map(p => [p.ca, p]))
  const rings = (track.theme.station || track.polysome) && new Map(track.helices.flatMap(h => h.ringPads ?? []).map(o => [o.ca, o]))
  const crossings = new Set(track.bridges.map(b => b.ca))
  const bonded = new Set(track.bridges.flatMap(b => [b.ca, b.ca % residues.length + 1]))
  // Each stream is seeded by the protein. Theme-specific substitutions
  // must not reroll the rest of the track's lanes.
  const traits = course.traits ?? ''
  let seed = residues.length
  // Keep the original pickup lanes when revealing previously unmarked residues.
  for (const trait of traits) seed = (Math.imul(31, seed) + ('CFWRKHAM'.includes(trait) ? '-' : trait).charCodeAt(0)) | 0
  const rampRoll = rng(seed ^ 0x52414d50)
  if (track.theme.ice) track.ice = icebergs(track, items, seed)
  for (const [first, last] of course.sheets) {
    const index = traits.slice(first - 1, last).search(/[FYW]/)
    if (index < 0) continue
    const ca = first + index, d = residues[ca - 1]
    const roll = rampRoll()
    if (track.section(d).slide) continue
    // At a narrow sheet entrance the run-up can still be on a loop.
    // Fit a smaller wedge on the open bank if the full one won't fit.
    for (let size = 5; size >= 2.5; size -= 0.5) {
      const halfWidth = size * track.widthScale
      const x = rampLane(track, d, halfWidth, roll)
      if (x === undefined) continue
      items.push({ kind: 'ramp', ca, d, x, halfWidth })
      break
    }
  }
  let sugars
  if (track.theme.caldera) {
    track.lavaSites = lavaSites(track, items)
    // Keep the oxygen row clear of the midpoint of each ragged sugar pair.
    sugars = new Map()
    for (const o of items) if (o.kind === 'sugar') sugars.set(o.ca, (sugars.get(o.ca) ?? 0) + o.x / 2)
  }
  const random = rng(seed)
  const showers = track.theme.atpRain ? [] : null
  let nextATP = 180 + random() * 240
  for (let i = 0; i < residues.length; i++) {
    const ca = i + 1, d = residues[i]
    // Preserve the lane and ATP rolls of later residues. Only the
    // special stretch substitutes its own awards for native pickups.
    const { slide, ragged, helix, deck } = track.section(d)
    const portal = track.theme.spectrum && (traits[i] === 'S' || traits[i] === 'T') && deck?.cutAt(d)?.ca === ca
    const trait = slide || ragged ? '-' : traits[i] ?? '-'
    const anchor = rings && rings.get(ca)
    // Keep cysteine spills attached to their Cα even without a turbo.
    const pad = trait === 'C' && anchor ? anchor : pads.get(ca)
    const offset = track.sample(d, 'offset'), span = track.sample(d, 'span')
    const roll = random() * 2 - 1
    let sugarX = sugars?.get(ca)
    if (trait === 'P') {
      if (pad) pad.hurdle = true
      items.push({ d, ca, kind: 'proline', x: offset, halfWidth: span })
    } else if (trait === 'C' && !bonded.has(ca)) {
      const { inside, radius } = track.section(d)
      if (pad && !inside) {
        // The middle two segments are clear of the Cα turbo. Put the
        // spill on one of them, including when it crosses the wrap seam.
        const sector = roll < 0 ? 1 : 2
        const x = wrap(pad.x + radius * (ORBIT_SECTOR + sector * TAU / 4), radius)
        items.push({ d, ca, kind: 'sulfur', x, halfWidth: TAU * radius / 8, arc: true })
      } else if (pad) {
        const x = wrap(pad.x + radius * Math.PI / 2, radius)
        items.push({ d, ca, kind: 'sulfur', x, halfWidth: 3.7, spinRadius: radius })
      } else {
        const halfWidth = Math.min(3.7, span * (0.25 + 0.1 * Math.abs(roll)))
        const reach = Math.min(6.7, span - halfWidth)
        const x = offset + roll * reach
        items.push({ d, ca, kind: 'sulfur', x, halfWidth })
      }
    } else if (trait === 'V' || trait === 'L') {
      // Leave a clear lane around the slick, including on the pad spiral.
      const side = roll < 0 ? -1 : 1
      let x = offset + side * Math.min(span - LIPID_RADIUS - 0.35, 1.6 + Math.abs(roll) * 2.4)
      if (pad) {
        const clearance = LIPID_RADIUS + pad.halfWidth + 0.6
        if (Math.abs(x - pad.x) < clearance) x = pad.x > 0 ? -clearance : clearance
      }
      items.push({ d, ca, kind: 'lipid', x, halfWidth: LIPID_RADIUS })
      items.push({ d, ca, kind: 'shield', x, halfWidth: 3.9 })
    } else if (anchor && (track.polysome ? 'ST'.includes(trait) : !helix.inside && 'STYNQ'.includes(trait))) {
      energyPair(items, { d, ca, kind: 'sugar', x: offset }, offset, span)
    } else if (trait === 'T' && portal) {
      energyPair(items, { d, ca, kind: 'sugar', x: offset, overGap: true }, offset, span)
    } else if (trait === 'T' || trait === 'I') {
      const x = offset + roll * Math.min(span - 1.28, pad ? 5 : 2.6)
      if (trait === 'T') {
        // Caldera flanks the two sugars with oxygen on both sides.
        sugarX = energyPair(items, { d, ca, kind: 'sugar', x: track.theme.caldera ? offset : x },
          offset, track.theme.caldera ? span * 0.55 : span)
      } else items.push({ d, ca, kind: 'lipidPickup', x, halfWidth: 2.3 })
    }

    if (track.theme.polymerase) baseRow(items, track, ca, d, traits[i], roll, sugarX)

    // Keep the original suspended prizes and the reusable gate independent.
    if (portal) {
      items.push({ kind: 'portal', ca, d, x: offset, halfWidth: PORTAL_RADIUS, overGap: true })
    }

    // O₂ is additional to the usual rewards, including threonine sugar.
    // Lava Caldera also keeps these rows through its ragged helices.
    const oxygen = track.theme.caldera ? traits[i] : trait
    if (oxygen === 'D' || oxygen === 'E' || (track.theme.caldera && (oxygen === 'S' || oxygen === 'T'))) {
      oxygenRow(items, track, d, ca, oxygen === 'E' && !track.theme.caldera ? 3 : 2, roll, sugarX)
    }
    if (track.theme.caldera && traits[i] === 'K') {
      // Keep lysine badges on solid paving even in a ragged helix or slide trial.
      const cut = slide?.cutAt(d)
      let x = offset + roll * Math.min(span - 1.28, 2.6)
      if (ragged) x = wrap(ragged.x(ragged.phase(d)) + Math.PI * ragged.radius, ragged.radius)
      else if (cut) x = offset - cut.side * span * 0.5
      items.push({ d, ca, kind: 'shield', ground: true, x, halfWidth: 3.9 })
    }

    // ATP has no residue trigger. Place it in irregular gaps between
    // Cα sites so it never hides a wall or a row of smaller molecules.
    if (i + 1 === residues.length) break
    if (crossings.has(ca)) continue
    const mid = (d + residues[i + 1]) / 2
    if (mid - d < 11 || (!showers && mid < nextATP)) continue
    const road = track.section(mid)
    if (road.tube) continue
    if (mid >= nextATP) {
      const x = track.sample(mid, 'offset') + (random() * 2 - 1) * Math.min(3, track.sample(mid, 'span') - 1.5)
      if (!road.slide) energyPair(items, { d: mid, x, kind: 'atp' }, track.sample(mid, 'offset'), track.sample(mid, 'span'))
      nextATP = mid + 420 + random() * 260
    } else if (showers && !road.slide && !road.bridge) showers.push(mid)
  }
  placeBoxes(track, items, seed)
  if (track.ice) addIceWalls(track, items, seed)
  if (showers) atpShowers(track, items, showers)
  return items.sort((a, b) => a.d - b.d).map((obj, id) => ({ ...obj, id }))
}
