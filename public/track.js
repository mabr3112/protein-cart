// The server and renderer share the same distance and lateral coordinates.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three'
import { courses } from './circuits.js'
import { courseTheme } from './themes.js'
import { rng } from './random.js'
import { placeBoxes } from './items.js'

export const TAU = Math.PI * 2
// The previous 130% width is now the centre of the developer slider.
export const TRACK_WIDTH = { min: 75, max: 125, normal: 100, scale: 1.3 }
export const TRACK_BEND = { min: 0, max: 150 }
const ROAD_SCALE = 1.1
export const RADIUS = 7.6 * ROAD_SCALE
export const INNER_RADIUS = 10.8 * ROAD_SCALE
// Maximum grounded overshoot. Keep lamp posts and signs outside this strip.
export const EDGE_LIMIT = 3
export const LIPID_RADIUS = 2.8
export const ORBIT_HEIGHT = 9.8
// Each brass orbit has four eleven-panel segments with a gap between them.
const ORBIT_SECTOR = TAU * 5.5 / 48
export const EXIT_LANE = 3
export const EXIT_APPROACH = 120
export const EXIT_GUARD_RESIDUES = 3
// span measures one half of the circumference. The road side extends
// one quarter-turn in either direction from the centre of the exit.
export const exitLimit = span => span / 2
// Only the open road narrows. A tube keeps its physical circumference.
const EASY_WIDTH = 1.05 * ROAD_SCALE
const LOOP_TILT = 0.65
export const trackLevels = [
  { name: 'Easy', bend: 80, width: EASY_WIDTH, proline: 1.85 },
  { name: 'Medium', bend: 90, width: EASY_WIDTH * 0.95, proline: 2.2 },
  { name: 'Hard', bend: 100, width: EASY_WIDTH * 0.95, proline: 2.55 },
]
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const wrap = (x, radius = RADIUS * TRACK_WIDTH.scale) => x - Math.round(x / (TAU * radius)) * TAU * radius
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const V = Vector3
export const SCALE = 19
const LEAD = 100
const TAIL = 70
const TRANSITION = 32
const CELL = 64
const LOOP_SCALE = 1.3
const SHEET_SCALE = 1.5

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

  let trace = centers
  for (let k = 0; k < 4; k++) {
    trace = trace.map((p, i) => i === 0 || i === trace.length - 1 ? p :
      p.clone().multiplyScalar(0.5).addScaledVector(trace[i - 1], 0.25).addScaledVector(trace[i + 1], 0.25))
  }

  const curve = new CatmullRomCurve3(trace)
  const steps = (trace.length - 1) * 16
  const dist = curve.getLengths(steps)
  const residues = trace.map((_, i) => LEAD + dist[16 * i])
  const length = LEAD + dist.at(-1) + TAIL
  const at = (d, out) => {
    const u = d - LEAD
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
  return { length, at, residues, turns }
}

// Parallel transport avoids the sudden flips of a Frenet frame on a straight.
function buildFrames(line, step, count) {
  let points = Array.from({ length: count + 1 }, (_, i) => line.at(i * step, new V()))
  // Round the tightest hairpins enough to fit a wide ribbon through the bend.
  for (let span = 10; span >= 1; span--) {
    points = points.map((p, i) => {
      if (!points[i - span] || !points[i + span]) return p
      const a = points[i - span], b = points[i + span]
      const cosine = p.clone().sub(a).normalize().dot(b.clone().sub(p).normalize())
      return p.clone().lerp(a.clone().lerp(b, 0.5), 0.36 * (1 - smooth(0.45, 0.96, cosine)))
    })
  }
  const up = new V(0, 1, 0)
  return points.map((pos, i) => {
    const forward = new V().subVectors(points[Math.min(count, i + 2)], points[Math.max(0, i - 2)]).normalize()
    if (!forward.lengthSq()) throw new Error('The path doubles back on itself. Choose another range.')
    if (Math.abs(up.dot(forward)) > 0.99) {
      if (Math.abs(forward.x) < 0.9) up.set(1, 0, 0)
      else up.set(0, 0, 1)
    }
    const right = new V().crossVectors(forward, up).normalize()
    up.crossVectors(right, forward).normalize()
    return { pos, forward, right, up: up.clone() }
  })
}

// Prefer every other cylinder. A tunnel needs a clear approach and room for
// the ceiling, even if a different part of the fold crosses above it.
function makeHelices(track, turns) {
  const helices = track.course.helices.map(([a, b]) => ({
    start: track.residues[a - 1] - 6, end: track.residues[b - 1] + 6, inside: false,
  }))
  const { residues } = track
  for (const [i, h] of helices.entries()) {
    h.enter = i ? Math.min(TRANSITION, (h.start - helices[i - 1].end - 3) / 2) : TRANSITION
    h.exit = i + 1 < helices.length ? Math.min(TRANSITION, (helices[i + 1].start - h.end - 3) / 2) : TRANSITION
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
      const pad = { kind: 'pad', d: residues[first - 1 + j], x: wrap(x, h.radius),
        unwrapped: x, ca: first + j, halfWidth: (h.inside ? 3.8 : 3.15) * ROAD_SCALE * track.widthScale }
      track.pads.push(pad)
      return pad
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
    trackBend = trackLevels[trackDifficulty].bend) {
    this.index = index
    this.course = course
    this.trackDifficulty = trackDifficulty
    this.level = trackLevels[trackDifficulty]
    this.trackWidth = trackWidth
    this.widthScale = TRACK_WIDTH.scale * (trackWidth / TRACK_WIDTH.normal)
    this.trackBend = trackBend
    this.theme = courseTheme(course, index)
    const line = centerLine(this.course)
    this.residues = line.residues
    this.length = line.length
    const count = Math.ceil(line.length / 2)
    this.step = line.length / count
    this.frames = buildFrames(line, this.step, count)
    this.grid = new Map()
    this.frames.forEach((f, i) => {
      const { x, y, z } = f.pos
      const key = [Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)].join()
      if (!this.grid.has(key)) this.grid.set(key, [])
      this.grid.get(key).push(i)
      const prev = this.frames[Math.max(i - 6, 0)]
      const next = this.frames[Math.min(i + 6, count)]
      f.bend = (next.forward.dot(f.right) - prev.forward.dot(f.right)) / (12 * this.step)
      f.rise = (next.forward.dot(f.up) - prev.forward.dot(f.up)) / (12 * this.step)
      f.curve = prev.forward.distanceTo(next.forward) / (12 * this.step)
    })
    this.pads = []
    this.helices = makeHelices(this, line.turns)
    this.sheets = this.course.sheets.map(([a, b]) => [line.residues[a - 1], line.residues[b - 1]])
    this.frames.forEach((f, i) => {
      const d = i * this.step
      let tube = 0, arrow = 0
      let width = LOOP_SCALE * (8.6 - 2.25 * smooth(48, 96, Math.min(d, this.length - d)))
      f.radius = RADIUS * this.widthScale
      f.inside = false
      for (const h of this.helices) {
        if (d < h.start - h.enter || d > h.end + h.exit) continue
        tube = smooth(h.start - h.enter, h.start, d) * smooth(h.end + h.exit, h.end, d)
        f.helix = h
        f.radius = h.radius
        f.inside = h.inside
        break
      }
      for (const [start, end] of this.sheets) {
        if (d >= start - 9 && d <= end + 4) {
          arrow = smooth(start - 9, start, d) * smooth(end + 4, end - 6, d)
          const flare = smooth(end - 36, end - 33, d) * smooth(end, end - 33, d)
          width += arrow * (SHEET_SCALE * (9.9 + 3.2 * flare) - width)
        }
      }
      f.tube = tube
      const signed = f.inside ? -tube : tube
      f.curvature = signed / f.radius
      f.lift = signed * f.radius
      f.width = width * this.level.width * this.widthScale
      f.offset = f.pinch = 0
      f.arrow = arrow
    })
    shapeRoad(this)
    markCrests(this)
    this.items = placeItems(this)
  }

  // Cheap lookup for physics. Use the interpolated frame for rendering.
  section(d) {
    return this.frames[clamp(Math.round(d / this.step), 0, this.frames.length - 1)]
  }

  // The barrel opens around x = 0 on both surfaces. Use arc length rather
  // than the projected screen position, which can be behind the cylinder.
  exitGuide(d, x) {
    const f = this.section(d), h = f.helix
    if (!h || d < h.start || d >= h.end + h.exit) return null
    const distance = Math.max(0, Math.ceil(h.end - d))
    const dx = f.tube === 1 ? wrap(-x, h.radius) : f.offset - x
    const direction = Math.abs(dx) <= exitLane(f) ? 'ahead' : dx < 0 ? 'left' : 'right'
    if (this.trackDifficulty && distance <= EXIT_APPROACH && Math.abs(dx) > f.exitSpan) {
      return { distance, direction, unsafe: true }
    }
    return { distance, direction }
  }

  sample(d, field) {
    const u = clamp(d / this.step, 0, this.frames.length - 1)
    const i = Math.min(u | 0, this.frames.length - 2)
    const a = this.frames[i][field]
    return a + (this.frames[i + 1][field] - a) * (u - i)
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
            if (Math.abs(i * this.step - d) <= exclude) continue
            if (point.distanceToSquared(this.frames[i].pos) < radius * radius) return false
          }
        }
      }
    }
    return true
  }

  // Item rows are sorted. Jump straight to the visible or reachable slice,
  // regardless of the number of residues behind the kart.
  nextItem(d) {
    let a = 0, b = this.items.length
    while (a < b) {
      const m = (a + b) >> 1
      if (this.items[m].d <= d) a = m + 1
      else b = m
    }
    return a
  }

  frame(d, x = 0, height = 0, out = makeFrame()) {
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
    if (d < 0 || d > this.length) pos.addScaledVector(forward, d - u * this.step)
    out.rotation.setFromRotationMatrix(basis.makeBasis(right, up, back.copy(forward).negate()))
    return out
  }

  residue(d) {
    let a = 0, b = this.residues.length
    while (a + 1 < b) {
      const i = (a + b) >> 1
      if (this.residues[i] <= d) a = i
      else b = i
    }
    return a + 1
  }

  // Helices are compressed relative to loops. In a race use the local
  // Cα interval, extending the end intervals onto the start and finish.
  // The garage uses the mean spacing along the selected backbone.
  residuesPerSecond(speed, d) {
    const sites = this.residues
    if (d === undefined) return speed * (sites.length - 1) / (sites.at(-1) - sites[0])
    const i = Math.min(this.residue(d), sites.length - 1)
    return speed / (sites[i] - sites[i - 1])
  }
}

export function exitLane(f) {
  return EXIT_LANE * f.tube + (f.width - 1.18) * (1 - f.tube)
}

// A glycine shifts the pavement under the kart. Driver and projectile x
// coordinates stay in the original ribbon frame, even in a narrow chicane.
function shapeRoad(track) {
  const { course, frames, step, residues } = track
  let side = 1
  for (let i = 0; i < course.traits?.length; i++) {
    if (course.traits[i] !== 'G' || course.helices.some(([a, b]) => i + 1 >= a && i + 1 <= b)) continue
    const d = residues[i]
    for (let j = Math.ceil((d - 26) / step); j <= (d + 26) / step; j++) {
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
    const angle = roll + f.bank
    f.right.applyAxisAngle(f.forward, angle)
    f.up.applyAxisAngle(f.forward, angle)
    const side = f.bend * Math.cos(angle) - f.rise * Math.sin(angle)
    f.rise = f.rise * Math.cos(angle) + f.bend * Math.sin(angle)
    f.bend = side
    f.width *= 1 - 0.34 * f.pinch
    f.span = f.width * (1 - f.tube) + Math.PI * f.radius * f.tube
    // The amber guides spread from a half-cylinder to the full open road.
    // Beyond them the pavement can run out as it unrolls.
    f.exitSpan = track.trackDifficulty ? f.span - exitLimit(Math.PI * f.radius) * f.tube : f.span
  }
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
    if (d < 65 || d < lastSign + 36 || d > track.length - 42 || f.tube || f.rise > -0.0025) continue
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

// Only the two acidic side chains carry oxygen. Tighten the pickup
// radius where a glycine leaves too little room for separate lanes.
function oxygenRow(items, track, d, ca, count, roll) {
  const f = track.section(d)
  const room = track.sample(d, 'span') - 1.28
  const spacing = Math.min(f.inside && f.tube ? 5.2 : 4.85, 2 * room / (count - 1))
  const radius = Math.min(2.35, spacing * 0.495)
  const mid = (count - 1) / 2
  const center = track.sample(d, 'offset') + roll * Math.min(room - mid * spacing, f.tube ? 5 : 2.6)
  for (let lane = 0; lane < count; lane++) {
    items.push({ d, ca, kind: 'oxygen', x: center + (lane - mid) * spacing, halfWidth: radius })
  }
}

function placeItems(track) {
  const { course, residues } = track
  const items = [...track.pads]
  const pads = new Map(track.pads.map(p => [p.ca, p]))
  // Only the protein sets the layout. Changing skies or reloading a saved
  // course must preserve both pickup lanes and network item IDs.
  const traits = course.traits ?? ''
  let seed = residues.length
  // Cysteines used to be unmarked. Keep the existing lanes on those
  // courses when revealing the new vents.
  for (const trait of traits) seed = (Math.imul(31, seed) + (trait === 'C' ? '-' : trait).charCodeAt(0)) | 0
  const random = rng(seed)
  let nextATP = 180 + random() * 240
  for (let i = 0; i < residues.length; i++) {
    const ca = i + 1, d = residues[i], trait = traits[i] ?? '-'
    const pad = pads.get(ca)
    const offset = track.sample(d, 'offset'), span = track.sample(d, 'span')
    const roll = random() * 2 - 1
    if (trait === 'P') {
      if (pad) pad.hurdle = true
      items.push({ d, ca, kind: 'proline', x: offset, halfWidth: span })
    } else if (trait === 'C') {
      if (pad && !track.section(d).inside) {
        // The middle two segments are clear of the Cα turbo. Put the
        // spill on one of them, including when it crosses the wrap seam.
        const radius = track.section(d).radius
        const sector = roll < 0 ? 1 : 2
        const x = wrap(pad.x + radius * (ORBIT_SECTOR + sector * TAU / 4), radius)
        items.push({ d, ca, kind: 'sulfur', x, halfWidth: TAU * radius / 8, arc: true })
      } else {
        // Keep vents off the Cα pads and leave a continuous escape lane.
        const halfWidth = Math.min(3.7, span * (0.25 + 0.1 * Math.abs(roll)))
        const reach = Math.min(6.7, span - halfWidth)
        let x = offset + roll * reach
        if (pad && Math.abs(x - pad.x) < halfWidth + pad.halfWidth + 0.4) {
          x = offset + (pad.x > offset ? -1 : 1) * (halfWidth + pad.halfWidth + 0.4)
        }
        items.push({ d, ca, kind: 'sulfur', x, halfWidth })
      }
    } else if (trait === 'V' || trait === 'L') {
      // Leave a clear lane around the slick, including on the pad spiral.
      const side = roll < 0 ? -1 : 1
      let x = offset + side * Math.min(span - LIPID_RADIUS - 0.35, 1.6 + Math.abs(roll) * 2.4)
      if (pad && Math.abs(x - pad.x) < LIPID_RADIUS + pad.halfWidth + 0.6) {
        x = (pad.x > 0 ? -1 : 1) * (LIPID_RADIUS + pad.halfWidth + 0.6)
      }
      items.push({ d, ca, kind: 'lipid', x, halfWidth: LIPID_RADIUS })
      items.push({ d, ca, kind: 'shield', x, halfWidth: 3.9 })
    } else if (trait === 'D' || trait === 'E') {
      oxygenRow(items, track, d, ca, trait === 'E' ? 3 : 2, roll)
    } else if (trait === 'T' || trait === 'I') {
      const x = offset + roll * Math.min(span - 1.28, pad ? 5 : 2.6)
      items.push({ d, ca, kind: trait === 'T' ? 'sugar' : 'lipidPickup', x, halfWidth: trait === 'T' ? 3 : 2.3 })
    }

    // ATP has no residue trigger. Place it in irregular gaps between
    // Cα sites so it never hides a wall or a row of smaller molecules.
    if (i + 1 === residues.length) break
    const mid = (d + residues[i + 1]) / 2
    if (mid >= nextATP && mid - d >= 11 && !track.section(mid).tube) {
      const x = track.sample(mid, 'offset') + (random() * 2 - 1) * Math.min(3, track.sample(mid, 'span') - 1.5)
      items.push({ d: mid, x, kind: 'atp', halfWidth: 3.25 })
      nextATP = mid + 420 + random() * 260
    }
  }
  placeBoxes(track, items, seed)
  return items.sort((a, b) => a.d - b.d).map((obj, id) => ({ ...obj, id }))
}
