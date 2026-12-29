import * as T from 'three'
import { tunnelRings } from './track-math.js'
import { Batch, Paving, glow, unlit, pavingMaterial } from './art.js'
import { EDGE_LIMIT, EXIT_APPROACH, EXIT_LANE, ORBIT_HEIGHT, RAMP_LENGTH, RAMP_RISE, TAU, clamp, exitLane, exitLimit, makeFrame, smooth, trackLevels } from './track.js'
import { gridStartIndex, wallHeight } from './race.js'
import { crestPanels, deck as slideDeck, DECK_REPEAT, deckTint, elementStyle } from './element-art.js'

const V = T.Vector3
const white = '#fff3d4', dark = '#151932', bronze = '#985639', gold = '#e6ae5b'
const stamp = makeFrame()
const slate = new T.Color(0.94, 0.81, 1.28)
const amber = new T.Color(14, 2.45, 0.38)
const ruby = new T.Color(8.7, 0.48, 0.34)
const garnet = new T.Color(4.35, 0.44, 0.69)
const mint = '#77ffae', sulfur = '#ffdb59'
const deckLight = new T.Color(1, 1, 1)
const deckShade = new T.Color(0.54, 0.67, 0.68)

function valleyLamp(b, p, wick) {
  b.rod(dark, p(0, 0.09), p(0, 0.88), 0.41, 0.24, 6)
  b.rod(bronze, p(0, 0.82), p(0, 1.03), 0.28, 0.38, 6)
  b.rod(wick, p(0, 1), p(0, 1.69), 0.25, 0.31, 6)
  b.rod('#664054', p(0, 1.69), p(0, 2.07), 0.46, 0.062, 6)
  b.rod(gold, p(0, 1.68), p(0, 1.74), 0.47, 0.43, 6)
}

function valleyPier(b, trim, p) {
  const col = (y, h, rad, r2, color) => b.rod(color, p(0, y), p(0, h), rad, r2, 8)
  col(-1.3, 0.6, 1.53, 1.34, '#534356')
  col(0.6, 0.94, 1.35, 1.24, gold)
  col(0.94, 7.7, 1.06, 0.91, '#6d6071')
  for (let j = 0; j < 5; j++) col(2.2 + j * 1.12, 2.32 + j * 1.12, 1.07, 1.09, '#403347')
  col(7.7, 8.5, 1.03, 1.42, '#6e5056')
  col(8.27, 8.52, 1.47, 1.54, gold)
  col(8.52, 11, 1.24, 1.18, '#47405a')
  col(10.98, 11.41, 1.5, 1.43, bronze)
  col(11.41, 13.74, 1.45, 0.14, '#8a3c48')
  col(13.71, 14.45, 0.19, 0.02, gold)
  trim.ball('#fff4ab', ...p(0, 13.75), 0.19)
  // Pennants on either side leave the entire road width open.
  const cloth = (x, y) => p(x, y, 1.24)
  trim.quad(cloth(-0.74, 8.17), cloth(0.74, 8.17), cloth(0.74, 4.26), cloth(-0.74, 4.26), '#992e3c')
  trim.tri(cloth(-0.74, 4.26), cloth(0.74, 4.26), cloth(0, 3.38), '#992e3c')
  trim.quad(p(0, 7.55, 1.29), p(0.49, 6.17, 1.29), p(0, 4.79, 1.29), p(-0.49, 6.17, 1.29), gold)
  trim.rod(gold, cloth(-1.08, 8.12), cloth(1.08, 8.12), 0.1)
  b.rod('#6d5059', p(-0.3, 5.9), p(-3.6, 8.9), 0.48, 0.78)
}

const valley = {
  curb: ['#554458', '#715469'], trim: gold, joint: bronze, base: '#23203d', wall: ['#35314e', '#2b2843'],
  lamp: valleyLamp, pier: valleyPier,
}

// Sheets and slides share the satin rainbow deck. The UV spans the full
// width even where a fracture cuts into one of the bands.
function spectrumPaving(material) {
  const hues = ['#fa315b', '#ff782d', '#ffd13f', '#23d998', '#26aaff', '#6555ee', '#ce49ed']
  material.onBeforeCompile = shader => {
    shader.uniforms.hues = { value: hues.map(c => new T.Color(c)) }
    shader.fragmentShader = 'uniform vec3 hues[7];\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float band = clamp(vMapUv.x * 8.0 - 1.0, 0.0, 6.0);
        int i = min(5, int(band));
        vec3 hue = mix(hues[i], hues[i + 1], band - float(i));
        hue *= 1.0 - 1.5 * pow(abs(vMapUv.x - 0.5), 2.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, hue, 0.55);
      `)
  }
}

// The source tiles have different average colors. Compensate in linear RGB
// so the sheet, helix and tunnel retain their race colors over every pattern.
function surface(theme, style) {
  if (!style) return { slate, amber, ruby, garnet, spill: theme.spill, ...valley }
  const mean = new T.Color(style.mean)
  const normalize = new T.Color(1 / mean.r, 1 / mean.g, 1 / mean.b)
  const correction = new T.Color('#365863').multiply(normalize)
  return {
    ...style, material: pavingMaterial('./assets/' + theme.id + '-road.webp'),
    slate: new T.Color(style.loop).multiply(normalize),
    bands: style.bands?.map(color => new T.Color(color).multiply(normalize)),
    amber: amber.clone().multiply(correction), ruby: ruby.clone().multiply(correction),
    garnet: garnet.clone().multiply(correction),
    spill: new T.Color(...theme.spill).multiply(correction).toArray(),
  }
}

// Bake broad pools of lamplight, edge shadows and the cylinder's shading
// directly into the vertices. Only the small corona at each wick is blended.
function lightAt(i, section, u, { slate, amber, ruby, garnet, spill, bands }) {
  const edge = Math.abs(u)
  const tube = section.tube
  const shade = 0.95 - 0.27 * edge + 0.09 * Math.cos(i * 0.18)
  let color
  if (bands) {
    // Keep each hue at the same fraction of the width, even as the sheet
    // flares or a loop narrows. Unrolling cylinders have a denser vertex grid.
    const index = T.MathUtils.clamp((u + 1) * (bands.length + 1) / 2 - 1, 0, bands.length - 1)
    const j = Math.floor(index)
    color = bands[j].clone().lerp(bands[Math.ceil(index)], index - j)
    color.multiplyScalar(0.82 + 0.61 * section.arrow)
  } else color = slate.clone().lerp(amber, section.arrow)
  color.lerp(section.inside ? garnet : ruby, tube)
  color.multiplyScalar(shade + tube * (0.25 * Math.cos(u * Math.PI) + (i % 7 === 0 ? 0.22 : 0)))
  if (!tube && edge >= 0.5) {
    const lamp = Math.max(0, 1 - Math.abs(i % 12 - 6) / 3) * Math.pow(edge, 2)
    color.r += lamp * spill[0]
    color.g += lamp * spill[1]
    color.b += lamp * spill[2]
  }
  return color
}

// A tiled diamond inlay lets the original paving and lamplight show through.
// Bake the fade into each vertex so it follows the actual glycine narrowing.
function makeInlay() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const ctx = tile.getContext('2d')
  ctx.fillStyle = '#0951565c'
  ctx.fillRect(0, 0, 256, 256)
  for (let y = -1; y <= 5; y++) for (let x = -1; x <= 2; x++) {
    ctx.save()
    ctx.translate(x * 128 + (y & 1) * 64, y * 64)
    ctx.rotate(Math.PI / 4)
    const rim = (r, width, color) => {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.strokeRect(-r, -r, 2 * r, 2 * r)
    }
    rim(45.25, 10, '#072332cb')
    rim(40, 4, '#73e6ceaa')
    if (y & 1) {
      ctx.fillStyle = '#062f44'
      ctx.fillRect(-18, -18, 36, 36)
      rim(13, 7, '#acffe3')
    }
    ctx.restore()
  }
  const map = new T.CanvasTexture(tile)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map, vertexColors: true, transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    side: T.DoubleSide, forceSinglePass: true })
  material.userData.shared = true
  return material
}

// Guide lines open out into the two curbs as the cylinder flattens.
function exitLines(b, at, d, e, a, c, strict) {
  const h = a.helix
  if (!h || d < Math.max(h.start, h.end - EXIT_APPROACH) || d > h.end + h.exit) return
  const remaining = h.end - d
  // Follow the guided lanes until they meet the actual curbs.
  if (strict) {
    for (const sign of [-1, 1]) {
      const x = sign * a.exitSpan, y = sign * c.exitSpan
      b.quad(at(d, x - sign * 0.38, 0.13), at(d, x, 0.13),
        at(e, y, 0.13), at(e, y - sign * 0.38, 0.13), Math.abs(remaining) % 8 < 4 ? '#ffb346' : '#9a2416')
    }
  }
  if (remaining > 56 && remaining % 10 < 4) return
  for (const sign of [-1, 1]) {
    const stripe = (r, lift, color) => {
      const x = sign * exitLane(a), y = sign * exitLane(c)
      b.quad(at(d, x - r, lift), at(d, x + r, lift), at(e, y + r, lift), at(e, y - r, lift), color)
    }
    stripe(0.35, 0.13, '#073644')
    stripe(0.18, 0.16, '#6dffec')
  }
}

let inlay
// Build each proline into the static road mesh. Shared edges close the ring
// on either side of a helix and the upward chevrons face the approaching kart.
function prolineWall(b, track, rock) {
  const { d, halfWidth } = rock
  const extra = track.level.proline - trackLevels[0].proline
  const pad = track.pads.find(p => p.d === d)
  // Split precisely at the edges of a coincident boost pad. A full ring
  // can start anywhere around its circumference, including across the seam.
  const goldWidth = pad ? 2 * pad.halfWidth : 0
  const plainWidth = halfWidth * 2 - goldWidth
  const goldCount = Math.ceil(goldWidth / 3.2), plainCount = Math.ceil(plainWidth / 3.2)
  let x = pad ? pad.x - pad.halfWidth : rock.x - halfWidth
  for (let i = 0; i < goldCount + plainCount; i++) {
    const boost = i < goldCount
    const width = boost ? goldWidth / goldCount : plainWidth / plainCount
    const pt = (u, y, z) => {
      track.frame(d, x + u * width, y + extra * clamp(y / trackLevels[0].proline, 0, 1), stamp)
      return stamp.pos.clone().addScaledVector(stamp.forward, z)
    }
    const band = (a, z, c, w, color) => b.quad(pt(0, a, z), pt(1, a, z), pt(1, c, w), pt(0, c, w), color)
    band(-0.2, -1.32, 0.39, -1.16, '#6d4242')
    band(0.39, -1.16, 1.65, -1.16, boost ? '#ffb714' : dark)
    band(1.65, -1.16, 1.85, -0.93, boost ? '#fff282' : '#ff793d')
    band(1.85, -0.93, 1.85, 0.84, '#493545')
    band(1.85, 0.84, -0.2, 1.26, '#392e40')
    // Chipped stone along the crown, with a bright lip on the leading edge.
    const peak = pt(i % 2 ? 0.34 : 0.65, 2.15 + i % 3 * 0.15, 0.02)
    const a = pt(0, 1.85, -0.93), c = pt(1, 1.85, -0.93)
    const e = pt(1, 1.85, 0.84), f = pt(0, 1.85, 0.84)
    b.tri(a, c, peak, boost ? '#ffda58' : '#bb7860')
    b.tri(c, e, peak, '#754653')
    b.tri(e, f, peak, '#614257')
    b.tri(f, a, peak, '#945956')
    for (const edge of [0.09, 0.91]) {
      b.quad(pt(0.5, 1.53, -1.21), pt(edge, 0.92, -1.21), pt(edge, 0.52, -1.21),
        pt(0.5, 1.13, -1.21), boost ? white : '#ffb12d')
    }
    x += width
  }
}

// Inset the arrows into the slope. Sample along the fold so the entrance
// stays flush even on a crest or the flared tip of a sheet.
function ramp(b, track, { d, x, halfWidth }) {
  const at = (u, t, lift = 0) => track.frame(d - (1 - t) * RAMP_LENGTH, x + u * halfWidth,
    0.1 + t * RAMP_RISE + lift, stamp).pos.clone()
  for (let i = 0; i < 6; i++) {
    const a = i / 6, c = (i + 1) / 6
    const lane = (l, r, color) => b.quad(at(l, a), at(r, a), at(r, c), at(l, c), color)
    lane(-0.83, 0.83, i % 2 ? '#183765' : '#152b5b')
    for (const s of [-1, 1]) {
      lane(s * 0.83, s * 0.89, '#061636')
      lane(s * 0.89, s * 0.95, i % 2 ? '#dbffff' : '#12e7ef')
      lane(s * 0.95, s, '#1168ab')
      b.quad(at(s, a), at(s, c), at(s, c, -1.5), at(s, a, -1.5), '#092459')
    }
  }
  b.quad(at(-1, 1), at(1, 1), at(1, 1, -1.6), at(-1, 1, -1.6), '#144683')
  for (const t of [0.05, 0.34, 0.63]) {
    for (const s of [-1, 1]) {
      const arrow = (y, h, color) => b.quad(at(0, t + 0.14, h), at(s * 0.72, t, h),
        at(s * 0.72, t + y, h), at(0, t + 0.14 + y, h), color)
      arrow(0.13, 0.045, '#25f6fa')
      arrow(0.042, 0.07, '#e3ffff')
    }
  }
  b.quad(at(-1, 0.95, 0.04), at(1, 0.95, 0.04), at(1, 1, 0.04), at(-1, 1, 0.04), '#85fff9')
}

// Each panel rises along its own road normal. A landing past the end of
// a sheet can put the barrier across a taper or all the way around a tube.
function risingWall(track, { d, kind }) {
  const mutation = kind === 'c14'
  const trim = mutation ? '#ffae13' : '#ff397c'
  const span = track.sample(d, 'span'), center = track.sample(d, 'offset')
  const count = Math.ceil(2 * span / 3.2)
  function panels(height) {
    const b = new Batch()
    for (let i = 0; i < count; i++) {
      const pt = (u, y, z) => {
        track.frame(d, center + span * (2 * (i + u) / count - 1), y * height, stamp)
        return stamp.pos.clone().addScaledVector(stamp.forward, z)
      }
      const band = (a, z, c, w, color) => b.quad(pt(0, a, z), pt(1, a, z), pt(1, c, w), pt(0, c, w), color)
      band(-0.12, -0.84, 0.15, -0.62, mutation ? '#b65308' : '#a51954')
      band(0.15, -0.62, 0.86, -0.62, mutation ? '#221d31' : i % 2 ? '#491444' : '#311544')
      band(0.86, -0.62, 1, -0.48, trim)
      band(1, -0.48, 1, 0.48, mutation ? '#fff399' : '#ffbbd0')
      band(1, 0.48, 0.84, 0.62, trim)
      band(0.84, 0.62, -0.12, 0.84, mutation ? '#7e410e' : '#641045')
      for (const u of [0.08, 0.92]) {
        b.quad(pt(0.5, 0.82, -0.65), pt(u, 0.5, -0.65), pt(u, 0.22, -0.65),
          pt(0.5, 0.54, -0.65), mutation ? '#ffdb52' : i % 2 ? '#fe7099' : '#fff3d4')
      }
    }
    return b
  }
  const geometry = panels(0).build()
  geometry.morphAttributes.position = [new T.Float32BufferAttribute(panels(track.level.proline).positions, 3)]
  return new T.Mesh(geometry, unlit)
}

// A pair of floating, bevelled gold chevrons.
function crestSign() {
  const b = new Batch()
  for (const center of [-1.04, 1.04]) {
    for (const [w, h, z, color] of [
      [0.98, 1.76, 0, dark], [0.81, 1.56, 0.06, '#ff982b'], [0.63, 1.38, 0.12, '#fff196'],
    ]) {
      for (const side of [-1, 1]) {
        b.quad(new V(center - w - 0.68, side * h, z), new V(center + w - 0.68, side * h, z),
          new V(center + w + 0.68, 0, z), new V(center - w + 0.68, 0, z), color)
      }
    }
  }
  return b.mesh(unlit)
}

// Show just the next sign. Other folds can cross the same patch of sky.
// Keep it between the mirror and kart on sharp climbs out of a tunnel.
function guideCrest(sign, track, d, camera) {
  sign.visible = false
  // A floating cue for a nearby blind corner can otherwise cover a
  // fracture or its reward, even when the sign is beyond the slide.
  if (track.slides.length || track.theme.spectrum) {
    for (const o of track.itemsBetween(d - 12, d + 100)) if (o.overGap) return
  }
  const { step, frames } = track
  const end = Math.min(frames.length, (d + 84) / step)
  for (let i = Math.max(0, Math.ceil((d + 5) / step)); i < end; i++) {
    const f = frames[i]
    if (!f.airArrow) continue
    const { direction, range } = f.airArrow
    const gap = i * step - d
    if (gap >= range) return
    const p = sign.position.copy(f.pos).addScaledVector(f.right, f.offset).addScaledVector(f.up, 7.05)
    p.applyMatrix4(camera.matrixWorldInverse)
    if (p.z >= 0) return
    const h = -p.z / camera.projectionMatrix.elements[5], w = h * camera.aspect
    p.x = clamp(p.x, -0.7 * w, 0.7 * w)
    p.y = clamp(p.y, 0.16 * h, 0.38 * h)
    // Keep the apparent size, but put the cue in front of a blind lip.
    const near = Math.min(1, 8 / -p.z)
    p.multiplyScalar(near).applyMatrix4(camera.matrixWorld)
    const size = near * Math.min(1, h * 0.07, w * 0.09) * smooth(5, 24, gap) * smooth(range, range - 14, gap)
    sign.quaternion.copy(camera.quaternion)
    sign.rotateZ(direction === 0 ? -Math.PI / 2 : direction < 0 ? Math.PI : 0)
    sign.scale.set(size * (direction ? 1 : 0.79), size, size)
    sign.visible = true
    return
  }
}

// Build the crash beams into the curb mesh. The reflective stripe follows
// both edges over the lip and stays readable against the sky or pavement.
function guardrail(b, at, i, d, e, a, c, side, road) {
  const edge = (s, f, x, y) => at(s, side * (f.span + x), 0.17 + y * f.guard)
  const beam = (x, y, x2, y2, color) => {
    b.quad(edge(d, a, x, y), edge(d, a, x2, y2), edge(e, c, x2, y2), edge(e, c, x, y), color)
  }
  beam(0.06, 0.47, 0, 0.68, dark)
  beam(0, 0.68, 0, 1.08, a.bridge ? mint : (i >> 1) & 1 ? '#ffb341' : '#fff1a4')
  beam(0, 1.08, 0.04, 1.28, dark)
  beam(0.04, 1.28, 0.49, 1.31, road.trim)
  beam(0.49, 1.31, 0.49, 0.47, road.base)
  beam(0.49, 0.47, 0.06, 0.47, dark)
  if (i % 3 === 0 && a.guard > 0) {
    const p = (h) => edge(d, a, 0.27, h)
    b.rod(road.joint, at(d, side * (a.span + 0.18), -0.46), p(1.43), 0.35, 0.27, 5)
    b.rod(white, p(1.39), p(1.48), 0.29, 0.2, 5)
  }
}

// Suspend a deck between two cysteines. Sample in road space so the
// cables follow the bend, even across the seam at the starting grid.
function suspension(b, at, track, { start, end }, lamps, road) {
  const length = end - start
  for (const side of [-1, 1]) {
    function point(t, y, out = EDGE_LIMIT + 1.8) {
      const d = start + length * t
      return at(d, (track.sample(d, 'span') + out) * side, y)
    }
    for (const t of [0.14, 0.86]) {
      b.rod(road.joint, point(t, -0.8, -0.5), point(t, -2.2), 0.68, 1.1, 6)
      b.rod(road.base, point(t, -2.6), point(t, 11.9), 1.26, 0.68, 6)
      for (const h of [0, 1.2, 10.1, 11.7]) {
        b.rod(h === 1.2 ? mint : gold, point(t, h), point(t, h + 0.35), 1.22, 1.1, 6)
      }
      // The paired sulfur atoms are visible against each sky.
      const head = point(t, 13)
      b.rod(white, head, point(t, 15.2), 0.26)
      b.ball(sulfur, ...head, 1.15)
      b.ball(sulfur, ...point(t, 15.2), 0.82)
      lamps.push(point(t, 15.2))
      b.rod(gold, point(t, 11.9), point(t < 0.5 ? 0.02 : 0.98, 0, 0.5), 0.23)
    }
    let prev
    for (let i = 0; i <= 20; i++) {
      const t = 0.14 + 0.72 * i / 20
      const h = 3.2 + 8.7 * ((i - 10) / 10) ** 2
      const p = point(t, h)
      if (i) b.rod(mint, prev, p, 0.19, 0.19, 6)
      if (i % 2 && i !== 9 && i !== 11) {
        b.rod(gold, p, point(t, -0.8, 0.05), 0.11, 0.11, 5)
        b.ball(white, ...p, 0.3, 0.3, 0.3, 0)
      }
      prev = p
    }
  }
}

// Build a distant section a few rows at a time. Only complete meshes enter
// the scene, so splitting the work costs no extra draw calls.
const ROWS_PER_FRAME = 22
function* roadChunk(track, from, to, road, lamp) {
  const lamps = []
  const b = new Batch(unlit), paving = new Paving(), deck = new Paving()
  const special = new Paving()
  for (const slide of track.slides) {
    const first = Math.max(from, Math.round(slide.start / track.step))
    const last = Math.min(to, Math.round(slide.end / track.step))
    for (let i = first; i < last; i += ROWS_PER_FRAME) {
      slideDeck(track, road, b, special, i, Math.min(i + ROWS_PER_FRAME, last), slide)
      yield
    }
  }
  const marks = [], uv = [], tint = []
  function stud(v, u, i, pinch) {
    marks.push(v.x, v.y, v.z)
    uv.push(u, i / 2)
    tint.push(1, 1, 1, Math.min(1, pinch * 1.65))
  }
  const at = (d, x, height = 0) => track.frame(d, x + track.sample(d, 'offset'), height, stamp).pos.clone()
  const { wick } = track.theme
  for (let i = track.nextItem(from * track.step); i < track.items.length; i++) {
    const item = track.items[i]
    if (item.d > to * track.step) break
    if (item.kind === 'proline') prolineWall(b, track, item)
    if (item.kind === 'ramp') ramp(b, track, item)
  }
  for (let i = from; i < to; i++) {
    if (i > from && (i - from) % ROWS_PER_FRAME === 0) yield
    const d = i * track.step, e = (i + 1) * track.step
    const a = track.section(d), c = track.section(e)
    // Nothing may span a gap or hang in midair over a missing edge.
    const cut = a.deck?.cutAt((d + e) / 2)
    if (a.slide || cut) {
      if (!a.slide) slideDeck(track, road, b, special, i, i + 1, a.deck)
      for (const s of [-1, 1]) {
        if (s !== cut?.side && (a.guard || c.guard)) guardrail(b, at, i, d, e, a, c, s, road)
      }
      continue
    }
    const w = a.span, w2 = c.span
    const h = Math.max(a.tube, c.tube)
    const tube = h > 0
    const bridge = !tube && a.bridge
    // Keep the pattern in register on the two halves of the grid bridge.
    const along = bridge ? d - bridge.start + (d < bridge.start ? track.length : 0) : 0
    if (bridge && along <= (bridge.end - bridge.start) / 2 && along + track.step > (bridge.end - bridge.start) / 2) {
      suspension(b, at, track, bridge, lamps, road)
    }
    const subdivisions = tube ? 32 : 8
    const sheet = a.arrow > 0.3
    let left = at(d, -w), far = at(e, -w2)
    let lc = lightAt(i, a, -1, road), fc = lightAt(i + 1, c, -1, road)
    // Keep the seams aligned along the whole circumference of the cylinder.
    const repeats = 2 + (a.inside || c.inside ? 5 : 3) * h
    for (let j = 0; j < subdivisions; j++) {
      const r = (j + 1) * 2 / subdivisions - 1
      const right = at(d, r * w), end = at(e, r * w2)
      const rc = lightAt(i, a, r, road), ec = lightAt(i + 1, c, r, road)
      if (a.ragged) {
        const l = 0.94 - 0.2 * Math.cos(j * TAU / subdivisions)
        const r = 0.94 - 0.2 * Math.cos((j + 1) * TAU / subdivisions)
        lc.setScalar(l)
        rc.setScalar(r)
        special.tile(left, right, end, far, j / 8, d / 22, (j + 1) / 8, e / 22, lc, rc, rc, lc)
      } else if (bridge) {
        const l = j === 0 ? deckShade : deckLight, r = j + 1 === subdivisions ? deckShade : deckLight
        deck.tile(left, right, end, far, j / subdivisions, along / 30,
          (j + 1) / subdivisions, (along + track.step) / 30, l, r, r, l)
      } else if (track.theme.spectrum && sheet && !tube) {
        const l = j * 2 / subdivisions - 1
        special.tile(left, right, end, far, j / subdivisions, d / DECK_REPEAT,
          (j + 1) / subdivisions, e / DECK_REPEAT, deckTint(d, l), deckTint(d, r), deckTint(e, r), deckTint(e, l))
      } else {
        paving.tile(left, right, end, far, j / subdivisions * repeats, i / 5,
          (j + 1) / subdivisions * repeats, (i + 1) / 5, lc, rc, ec, fc)
      }
      if (h < 0.5 && (a.pinch || c.pinch)) {
        const u = j * 2 / subdivisions, v = (j + 1) * 2 / subdivisions
        stud(left, u, i, a.pinch)
        stud(right, v, i, a.pinch)
        stud(end, v, i + 1, c.pinch)
        stud(end, v, i + 1, c.pinch)
        stud(far, u, i + 1, c.pinch)
        stud(left, u, i, a.pinch)
      }
      left = right
      far = end
      lc = rc
      fc = ec
    }
    exitLines(b, at, d, e, a, c, track.level.strictExit)
    if (a.tube === 1 && c.tube === 1) continue
    const signSide = !bridge && !tube && !a.blind && Math.abs(a.bend) > 0.009 && i % 10 === 0 ? -Math.sign(a.bend) : 0
    for (const s of [-1, 1]) {
      const strip = (x1, x2, y1, y2, color) => {
        b.quad(at(d, (w - x1) * s, y1), at(d, (w - x2) * s, y2),
          at(e, (w2 - x2) * s, y2), at(e, (w2 - x1) * s, y1), color)
      }
      const lip = (1 - h) * 0.21
      if (bridge) {
        strip(0, 0.64, lip, 0.1, road.trim)
        strip(0.64, 1.04, 0.1, 0.08, dark)
        strip(1.04, 1.38, 0.08, 0.08, mint)
        strip(0, 0, lip, -1.32, road.base)
        strip(-0.02, -0.02, -0.62, -0.89, gold)
        guardrail(b, at, i, d, e, a, c, s, road)
        continue
      }
      // Wrap the outer light over the lip, clear of the inner driving cue.
      const rim = road.edge ? 0.1 : 0
      const bevel = lip + (0.08 - lip) * (rim / 0.82)
      if (rim) strip(0, rim, lip, bevel, road.edge)
      strip(rim, 0.82, bevel, 0.08, road.curb[(i >> 1) & 1])
      strip(0.82, 1.03, 0.08, 0.07, dark)
      const line = sheet && road.bands ? 1.39 : 1.21
      strip(1.03, line, 0.07, 0.07, sheet ? '#ffeb97' : '#74d5d0')
      strip(line + 0.02, line + 0.09, 0.066, 0.062, '#27314d')
      strip(0, -0.07, lip, -0.08, (i >> 1) % 2 ? road.trim : road.joint)
      strip(-0.07, -0.04, -0.08, -0.32, road.edge ?? '#3c939c')
      strip(-0.04, 0.18, -0.32, -1.32, road.wall ? road.wall[i & 1] : road.base)
      if (a.guard || c.guard) guardrail(b, at, i, d, e, a, c, s, road)
      if (!tube && i % 6 < 3) strip(1.62, 1.7, 0.05, 0.05, sheet ? '#ffd976' : '#769ab4')
      // Mount decorations on brackets below the outside wall. Even a kart
      // hanging over the lip has wing clearance. Skip nearby crossing folds.
      if (!tube && s !== signSide && i % 12 === 6 && Math.abs(d - 28) > 5 && Math.abs(d - track.length) > 5) {
        const p = (x, y, z = 0) => at(d - z, s * (w + EDGE_LIMIT + 2.35 + x), y)
        const light = p(0, 1.42, 0.4)
        if (!track.hasSpace(light, 17, d, 30)) continue
        b.rod(road.joint, at(d, s * (w - 0.1), -0.97), p(0, -0.15), 0.23, 0.19, 5)
        b.rod(road.trim, p(0, -0.32), p(0, 0.13), 0.22, 0.56, 6)
        road.lamp(b, p, wick)
        lamps.push(light)
      }
    }
    if (!tube) b.quad(at(d, -w, -1.32), at(d, w, -1.32), at(e, w2, -1.32), at(e, -w2, -1.32), road.base)
    if (!bridge && !tube && !c.deck && i % 24 === 6) {
      for (const s of [-1, 1]) {
        const x = (sheet ? 5.5 : 1.6) * s
        b.quad(at(d, x, 0.11), at(d + 2.3, 0, 0.11), at(d + 3.3, 0, 0.11), at(d + 1, x, 0.11),
          sheet ? '#ffde78' : '#799daa')
      }
    }
    if (signSide) {
      const side = -signSide
      const frame = track.frame(d, a.offset + signSide * (w + EDGE_LIMIT + 3.45), 2.55)
      if (!track.hasSpace(frame.pos, 18, d, 30)) continue
      const pt = (x, y, z = 0) => frame.pos.clone().addScaledVector(frame.up, y)
        .addScaledVector(frame.right, side * x).addScaledVector(frame.forward, -z)
      b.rod(road.joint, at(d, signSide * (w - 0.1), -0.96), pt(0, -2.84, -0.21), 0.22, 0.17, 5)
      b.rod(bronze, pt(0, -2.93, -0.21), pt(0, 1.54, -0.21), 0.14)
      b.quad(pt(-1.6, -1.48), pt(1.6, -1.48), pt(1.6, 1.48), pt(-1.6, 1.48), gold)
      b.quad(pt(-1.52, -1.37, 0.04), pt(1.52, -1.37, 0.04), pt(1.52, 1.37, 0.04), pt(-1.52, 1.37, 0.04), dark)
      for (const yy of [-1.12, 1.12]) {
        b.quad(pt(-1.15, yy, 0.1), pt(0.12, yy, 0.1), pt(1.25, 0, 0.1), pt(0, 0, 0.1), '#ffdf76')
      }
    }
  }
  for (const { start, end, crest } of track.raggedHelices) {
    if (start >= to * track.step || end <= from * track.step) continue
    crestPanels(track, crest, b, from * track.step, to * track.step, road.elementStyle)
  }
  yield
  const meshes = [b.mesh()]
  if (special.positions.length) meshes.push(special.mesh(road.element))
  if (paving.positions.length) meshes.push(paving.mesh(road.material))
  if (deck.positions.length) meshes.push(deck.mesh(road.bridge))
  if (marks.length) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(marks, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(tint, 4))
    const pattern = new T.Mesh(geo, inlay ??= makeInlay())
    pattern.renderOrder = -1
    meshes.push(pattern)
  }
  const pads = spirals(track, from * track.step, to * track.step, road)
  if (pads) meshes.push(pads)
  if (lamps.length) meshes.push(new T.Points(new T.BufferGeometry().setFromPoints(lamps), lamp))
  return meshes
}

// From the far side of the barrel, the lane can be completely out of sight.
// Inward arrows run around both halves, in the gaps between the Cα pads.
function exitArrows(b, at, h, from, to, strict) {
  const { end, radius } = h
  const pads = h.crest ? h.pads : h.ringPads ?? h.pads
  if (end - EXIT_APPROACH >= to) return
  const arc = Math.PI * radius - EXIT_LANE
  const count = Math.ceil(arc / 7.5)
  for (let i = pads.length - 1; i > 0; i--) {
    const d = (pads[i].d + pads[i - 1].d) / 2
    if (d < from || d < end - EXIT_APPROACH) break
    if (d >= to) continue
    for (const side of [-1, 1]) for (let j = 0; j < count; j++) {
      const x = EXIT_LANE + (j + 0.5) * arc / count
      const p = (u, v, lift) => at(d + v, side * (x + u), lift)
      for (const s of [-1, 1]) {
        b.quad(p(-1.4, 0, 0.13), p(0.22, s * 1.92, 0.13), p(1.47, s * 1.92, 0.13), p(-0.15, 0, 0.13), '#063344')
        b.quad(p(-1.13, 0, 0.18), p(0.29, s * 1.68, 0.18), p(1, s * 1.68, 0.18), p(-0.42, 0, 0.18), '#80ffeb')
      }
    }
  }
  if (end < from || end >= to) return
  // A double stripe marks the exact point where the road starts to open.
  for (let j = 0; j < 64; j++) {
    const x = (j / 64 - 0.5) * TAU * radius, y = x + TAU * radius / 64
    const line = (d, w, color) => b.quad(at(d, x, 0.12), at(d, y, 0.12),
      at(d + w, y, 0.12), at(d + w, x, 0.12), color)
    if (strict && Math.abs((x + y) / 2) > exitLimit(Math.PI * radius)) {
      line(end - 5.8, 4.7, j % 2 ? '#42182a' : '#ff5730')
      line(end - 0.91, 0.81, '#ffb346')
    } else {
      line(end - 1.65, 0.26, '#56d5cf')
      line(end - 0.91, 0.81, j % 4 === 0 ? '#eefff4' : '#74ffea')
    }
  }
}

function spirals(track, from, to, road) {
  const b = new Batch(unlit)
  const at = (d, x, height) => track.frame(d, x, height, stamp).pos.clone()
  for (const h of track.helices) {
    const { pads, inside, radius, start, end } = h
    if (end < from || start >= to) continue
    exitArrows(b, at, h, from, to, track.level.strictExit)
    // Inlaid brass hoops and turquoise running lights on the tunnel wall.
    if (inside) {
      for (const d of tunnelRings(h)) {
        if (d < from || d >= to) continue
        for (let j = 0; j < 48; j++) {
          const x = j * TAU * radius / 48, y = (j + 1) * TAU * radius / 48
          const band = (a, c, z, tint) => b.quad(at(d + a, x, z), at(d + a, y, z),
            at(d + c, y, z), at(d + c, x, z), tint)
          band(-0.88, 0.88, 0.07, dark)
          band(-0.9, -0.75, 0.088, road.trim)
          band(0.75, 0.9, 0.088, road.joint)
          if (j % 6 < 4) band(-0.28, 0.28, 0.09, j % 6 === 1 ? '#dfffee' : '#4bc8ce')
        }
      }
    }
    for (let i = 0; i < pads.length; i++) {
      const { x, d, unwrapped } = pads[i]
      if (d < from || d >= to) continue
      if (i > 0) {
        const prev = pads[i - 1]
        const pt = (f, side) => at(prev.d + (d - prev.d) * f,
          prev.unwrapped + (unwrapped - prev.unwrapped) * f + side * 0.22, 0.12)
        for (let j = 0; j < 16; j++) {
          b.quad(pt(j / 16, -1), pt(j / 16, 1), pt((j + 1) / 16, 1), pt((j + 1) / 16, -1), '#ffad41')
        }
      }
      // Curved strips follow the cylinder rather than cutting through it.
      for (let j = -6; j < 6; j++) {
        const step = pads[i].halfWidth / 6
        const l = j * step, r = l + step
        function band(y, width, offset, rise, color) {
          const left = d + y - Math.abs(l) * rise
          const right = d + y - Math.abs(r) * rise
          b.quad(at(left, x + l, offset), at(right, x + r, offset),
            at(right + width, x + r, offset), at(left + width, x + l, offset), color)
        }
        band(-4, 8, 0.22, 0, j === -6 || j === 5 ? '#fffe83' : '#ffba05')
        if (j >= -5 && j < 5) {
          band(-1.25, 1.38, 0.33, 0.65, '#fffde2')
          band(1.9, 1.38, 0.33, 0.65, '#fffde2')
        }
      }
    }
  }
  return b.positions.length ? b.mesh() : null
}

// Broken brass orbits outside the drivable cylinder. Leave clearance for
// the chase camera, jumps, bends and adjacent strands.
function orbits(track, road) {
  const b = new Batch()
  const point = (angle, radius, z = 0) => new V(radius * Math.sin(angle), radius * Math.cos(angle), z)
  const { enamel } = track.theme
  for (let i = 0; i < 48; i++) {
    if (i % 12 === 11) continue
    const u = i * TAU / 48, v = (i + 1) * TAU / 48
    const face = (r, z, r2, z2, color) => b.quad(point(u, r, z), point(v, r, z),
      point(v, r2, z2), point(u, r2, z2), color)
    face(15, -0.5, 15, 0.52, '#773f34')
    face(15, 0.52, 15.26, 0.66, enamel)
    face(15.26, 0.66, 16.3, 0.66, i % 2 ? '#37314b' : '#2c2942')
    face(16.3, 0.66, 16.55, 0.46, road.joint)
    face(16.55, 0.46, 16.55, -0.5, dark)
    if (i % 12 === 5) {
      const a = (u + v) / 2
      const cut = (r, width, tint, z) => b.quad(point(a, 15.7 - r, z), point(a - width, 15.7, z),
        point(a, 15.7 + r, z), point(a + width, 15.7, z), tint)
      cut(2, 0.112, gold, 0.75)
      cut(1.63, 0.095, dark, 0.8)
      cut(1.13, 0.061, enamel, 0.85)
    }
  }
  const gates = []
  for (const { frame, angle, radius } of track.orbits()) {
    const gate = new T.Object3D()
    gate.position.copy(frame.pos)
    gate.quaternion.copy(frame.rotation)
    gate.rotateZ(-angle)
    // Preserve room for the chase camera above a jumping kart.
    gate.scale.setScalar((radius + ORBIT_HEIGHT) / 15)
    gate.updateMatrix()
    gates.push(gate.matrix)
  }
  const rings = new T.InstancedMesh(b.build(), unlit, gates.length)
  gates.forEach((m, i) => rings.setMatrixAt(i, m))
  return rings
}

function arch(track, finish, road) {
  const group = new T.Group()
  const d = finish ? track.length : 28
  const frame = track.frame(d)
  const b = new Batch(), trim = new Batch()
  group.position.copy(frame.pos)
  group.quaternion.copy(frame.rotation)
  group.scale.x = track.sample(d, 'span') / 8.6
  for (const s of [-1, 1]) {
    const p = (x, y, z = 0) => new V(s * (9.4 + x), y, z)
    road.pier(b, trim, p, s)
  }
  b.box(dark, 0, 9.67, 0, 17.73, 2.8, 1.72)
  for (const y of [8.18, 11.13]) {
    b.box(road.joint, 0, y, 0, 17.9, 0.27, 1.84)
    trim.box(road.trim, 0, y, 0.93, 17.5, 0.077, 0.09)
  }
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < 18; k++) {
      const color = (j + k) % 2 ? dark : white
      trim.box(color, (k - 8.5) * 0.79, 0.038, j - 1, 0.79, 0.06, 1)
      if (k < 5 || k >= 13) trim.box(color, (k - 8.5) * 0.924, 8.85 + j * 0.82, 0.9, 0.924, 0.82, 0.12)
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 144
  const ctx = canvas.getContext('2d')
  ctx.font = '900 124px Alegreya, Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffdb8d'
  const map = new T.CanvasTexture(canvas)
  let current
  group.setLabel = label => {
    if (label === current) return
    current = label
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillText(label, 256, 116, 481)
    map.needsUpdate = true
  }
  group.setLabel(finish ? 'FINISH' : 'START')
  map.colorSpace = T.SRGBColorSpace
  const title = new T.Mesh(new T.PlaneGeometry(7.7, 2.58), new T.MeshBasicMaterial({ map, transparent: true }))
  title.scale.x = track.closed ? 1 : 1 / group.scale.x
  title.position.set(0, 9.67, 0.96)
  group.add(b.mesh(), trim.mesh(unlit), title)
  return group
}

// The cyan beams belong to the viewed kart. Cache them separately so a
// pickup or a spectator switch never rebuilds the permanent road mesh.
function glycineRails(track, from, to) {
  const b = new Batch(unlit)
  for (let i = from; i < to; i++) {
    const d = i * track.step, e = (i + 1) * track.step
    const a = track.section(d), c = track.section(e)
    if ((a.tube === 1 && c.tube === 1) || (a.guard === 1 && c.guard === 1)) continue
    for (const side of [-1, 1]) {
      if (a.slide?.cutAt((d + e) / 2)?.side === side) continue
      const edge = (s, f, height) => track.frame(s, f.offset + side * (f.span - 0.06), height, stamp).pos.clone()
      b.quad(edge(d, a, 0.58), edge(d, a, 1.26), edge(e, c, 1.26), edge(e, c, 0.58), i & 2 ? '#0cb5bd' : '#63fff5')
      b.quad(edge(d, a, 1.26), edge(d, a, 1.43), edge(e, c, 1.43), edge(e, c, 1.26), '#deffff')
    }
  }
  return b.mesh()
}

// Keep nearby stretches of the folded track resident, including other
// strands visible across the valley. Build them before they reach the fog.
export class Road extends T.Group {
  constructor(track, style) {
    super()
    this.track = track
    this.surface = surface(track.theme, style)
    if (track.slides.length || track.raggedHelices.length || (track.theme.spectrum && track.sheets.length)) {
      const path = track.preview ? './variants/textures/' + track.theme.id + '-' + track.preview.kind
        : './assets/variants/' + track.theme.id
      this.surface.element = pavingMaterial(path + '.webp')
      if (track.theme.spectrum) spectrumPaving(this.surface.element)
      this.surface.element.map.wrapT = T.MirroredRepeatWrapping
      this.surface.elementStyle = elementStyle(track.theme, this.surface)
    }
    if (track.closed) {
      this.surface.bridge = pavingMaterial('./assets/bridges/' + track.theme.id + '.webp')
      this.surface.bridge.map.wrapT = T.MirroredRepeatWrapping
    }
    if (track.theme.m87) {
      for (const material of [this.surface.material, this.surface.element, this.surface.bridge]) {
        material?.color.setRGB(0.8, 0.8, 0.8, T.SRGBColorSpace)
      }
    }
    this.sign = crestSign()
    this.add(this.sign)
    this.chunks = []
    this.walls = new Map()
    this.lamp = new T.PointsMaterial({
      size: track.theme.m87 ? 9.2 : 6.6, map: glow, color: track.theme.halo, opacity: 0.81,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    })
    const n = track.frames.length - 1 + (track.closed ? 0 : 11)
    for (let i = gridStartIndex(track); i < n; i += 110) {
      const end = Math.min(n, i + 110)
      const center = track.section((i + end) / 2 * track.step).pos
      this.chunks.push({ start: i, end, center })
    }
    this.gate = arch(track, true, this.surface)
    this.add(orbits(track, this.surface), this.gate)
    if (!track.closed) this.add(arch(track, false, this.surface))
    this.last = -Infinity
    this.update(0)
  }

  update(d, camera, walls = [], time = 0, glycine = false) {
    const { track } = this
    if (track.closed) {
      const lap = track.lap(d)
      this.gate.setLabel(time <= 0 || d <= 0 ? 'START' : lap === track.laps ? 'FINISH' : 'LAP ' + (lap + 1))
    }
    if (camera) guideCrest(this.sign, track, track.local(d), camera)
    for (const [site, mesh] of this.walls) {
      if (walls.some(w => w.d === site && w.until > time)) continue
      this.remove(mesh)
      mesh.geometry.dispose()
      this.walls.delete(site)
    }
    for (const wall of walls) {
      if (wall.until <= time) continue
      let mesh = this.walls.get(wall.d)
      if (!mesh) {
        mesh = risingWall(this.track, wall)
        this.walls.set(wall.d, mesh)
        this.add(mesh)
      }
      mesh.morphTargetInfluences[0] = wallHeight(this.track, wall, time) / this.track.level.proline
    }
    const travel = Math.abs(this.last - d)
    if (!this.pending && travel < 24 && glycine === this.glycine) return
    this.glycine = glycine
    this.last = d
    this.pending = false
    const pos = track.section(d).pos
    for (const chunk of this.chunks) {
      const { start, end, center } = chunk
      const distance2 = pos.distanceToSquared(center)
      if (chunk.objects) {
        if (distance2 > 1150 ** 2) {
          this.remove(...chunk.objects)
          for (const obj of chunk.objects) obj.geometry.dispose()
          chunk.objects = null
          chunk.rails = null
        }
      } else if (distance2 >= 980 ** 2) {
        chunk.build = null
      } else {
        // A fold can bring several sections into range at once. Share one
        // slice per frame. Finish the grid, camera jumps and nearby road
        // immediately, allowing for the distance from the center to an end.
        const urgent = travel >= 120 || distance2 <= (730 + (end - start) * track.step / 2) ** 2
        if (!urgent && this.pending) continue
        chunk.build ??= roadChunk(track, start, end, this.surface, this.lamp)
        let part = chunk.build.next()
        while (urgent && !part.done) part = chunk.build.next()
        if (!urgent) this.pending = true
        if (!part.done) continue
        chunk.build = null
        chunk.objects = part.value
        this.add(...chunk.objects)
      }
      if (glycine && chunk.objects && !chunk.rails && distance2 < 500 ** 2) {
        chunk.rails = glycineRails(track, start, end)
        this.add(chunk.rails)
        chunk.objects.push(chunk.rails)
      }
      if (chunk.rails) chunk.rails.visible = glycine
    }
  }
}
