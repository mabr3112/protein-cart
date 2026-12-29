import * as T from 'three'
import { Batch, unlit } from './art.js'
import { makeFrame, TAU } from './track.js'
import { RIDGE_HALF, RIDGE_HEIGHT } from './track-elements.js'

const styles = {
  'glass-tide': {
    edge: '#a9fcfc', metal: '#5085ab', base: '#123553', light: '#eaffff', lacquer: '#2286b5',
    ridge: ['#3683ae', '#87dee5', '#effff3'], blade: ['#26418a', '#599aed', '#99fcff', '#ffffff'],
  },
  'caldera-of-bells': {
    edge: '#ffac48', metal: '#b04a30', base: '#261834', light: '#fff3a7', lacquer: '#8f353a',
    ridge: ['#b7461b', '#fc892a', '#ffe994'], blade: ['#551d3b', '#b52c18', '#ff8311', '#fff48c'],
  },
  'orchid-flood': {
    edge: '#f99ab3', metal: '#b37668', base: '#182940', light: '#fff8c0', lacquer: '#297f71',
    ridge: ['#257962', '#82daad', '#e4ffa6'], blade: ['#821e5f', '#ee4473', '#ff9c73', '#fff9ae'],
  },
}
const ink = '#0c111f', alarm = '#df594d', sun = '#e8b966'

// The fixtures come from the same world as the connecting road. Accent
// colors keep the crest legible against each of the darker deck materials.
const ridges = {
  'moonlit-valley': ['#465d65', '#b69e68', '#ffdfa3', '#a8d6d1'],
  'winter-observatory': ['#375079', '#6b9fbb', '#c4f6e5', '#a7c7f7'],
  mitochondrion: ['#843765', '#e27887', '#fff4bd', '#ffbc68'],
  'crown-of-storms': ['#614763', '#c78b83', '#f3d9b1', '#caadff'],
  'nuclear-tides': ['#474076', '#8e88ce', '#dccee6', '#90ced6'],
  'polysome-passage': ['#2b5b54', '#75a690', '#d2e7a9', '#ecbc8c'],
}
export function elementStyle(theme, road) {
  if (styles[theme.id]) return styles[theme.id]
  const ridge = ridges[theme.id]
  return {
    edge: theme.enamel, light: theme.wick, base: road.base, metal: road.trim, lacquer: road.joint,
    ridge, blade: ridge && [road.base, ridge[0], ridge[3], ridge[2]],
  }
}
const frame = makeFrame()

function crystal(b, p, colors, height, radius, lean, curve = 0) {
  const ring = (t, r, phase) => Array.from({ length: 5 }, (_, i) => {
    const a = i * TAU / 5 + phase
    return p(lean * t + Math.sin(t * Math.PI) * curve + Math.cos(a) * r, height * t, Math.sin(a) * r)
  })
  const foot = ring(0, radius, 0), waist = ring(0.5, radius * 0.69, 0.17)
  const tip = p(lean, height, 0)
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5
    b.quad(foot[i], foot[j], waist[j], waist[i], colors[[0, 1, 2, 1, 0][i]])
    b.tri(waist[i], waist[j], tip, colors[[1, 2, 3, 2, 1][i]])
  }
}

// Reuse the environment's own lantern, with a different mount on each slide.
function beacon(b, p, style, road, theme) {
  b.rod(style.base, p(0, -1.32), p(2.2, -0.75), 0.38, 0.28, 5)
  b.rod(style.metal, p(2.2, -0.96), p(2.2, 0.12), 0.5, 0.7, 6)
  if (theme.id === 'glass-tide' || theme.id === 'last-spectrum') {
    const facets = style.blade ?? ['#38284c', '#807497', '#b46567', '#a5d0c9']
    crystal(b, (x, y, z) => p(x + 2.6, y - 0.8, z), facets, 4.9, 0.82, 1.22)
    crystal(b, (x, y, z) => p(x + 2.8, y - 0.7, z + 0.82), facets, 3.1, 0.49, 1.95)
  } else if (theme.id === 'caldera-of-bells' || theme.id === 'shadow-of-m87') {
    for (let i = 0; i < 3; i++) {
      const x = 2.45 + i * 0.7, z = (i - 1) * 0.83, y = [2.4, 3.15, 1.63][i]
      b.rod(style.base, p(x, -2.72, z), p(x, y, z), 0.66, 0.79, 6)
      b.rod(style.metal, p(x, y - 0.42, z), p(x, y - 0.1, z), 0.81, 0.81, 6)
      b.rod(style.edge, p(x, y - 0.12, z), p(x, y + 0.03, z), 0.82, 0.64, 6)
    }
  } else if (theme.id === 'orchid-flood') {
    for (let i = -2; i <= 2; i++) {
      const a = i * Math.PI / 3
      const leaf = (x, y, z) => p(2.2 + x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a))
      const bud = leaf(0, -0.16, 0), vein = leaf(1.37, 1.6, 0), tip = leaf(3.2, 2.35 + Math.cos(a), 0)
      for (const s of [-1, 1]) {
        const side = leaf(1.4, 1.2, 0.82 * s)
        b.tri(bud, side, vein, s < 0 ? style.lacquer : '#50b48d')
        b.tri(vein, side, tip, s < 0 ? '#ef7f9c' : '#ffbd9d')
      }
    }
  }
  road.lamp(b, (x, y, z = 0) => p(1.7 + x, y, z), theme.wick)
}

export const DECK_REPEAT = 42
export const deckTint = (d, u) => new T.Color().setScalar((0.93 - 0.33 * u * u) * (1 + 0.04 * Math.cos(d * 0.33)))

export function deck(track, road, b, paving, from, to, slide) {
  const { step } = track
  const style = road.elementStyle
  const at = (d, x, h = 0) => track.frame(d, track.sample(d, 'offset') + x, h, frame).pos.clone()
  const top = (d, u, h) => at(d, track.sample(d, 'span') * u, h)
  const uv = (d, u) => [(u + 1) * 0.5, (d - slide.start) / DECK_REPEAT]
  for (let i = from; i < to; i++) {
    const d = i * step, e = (i + 1) * step
    const cut = slide.cutAt((d + e) / 2)
    const w = track.section(d).span, w2 = track.section(e).span
    // Two paving strips meet in the centre of an intact road. On a
    // broken side the strip ends at the teeth of the fracture instead.
    for (const s of [-1, 1]) {
      const broken = cut && cut.side === s
      const interval = at => cut?.hole ? [cut.width(at, s), 1] : [0, broken ? 1 - cut.width(at, s) : 1]
      const [l, r] = interval(d), [l2, r2] = interval(e)
      const point = (a, c, t) => s * (a + (c - a) * t)
      for (let k = 0; k < 5; k++) {
        const a = point(l, r, k / 5), c = point(l, r, (k + 1) / 5)
        const g = point(l2, r2, k / 5), f = point(l2, r2, (k + 1) / 5)
        // Keep UVs fixed in road space as the rim recedes.
        paving.quad(top(d, a), top(d, c), top(e, f), top(e, g),
          deckTint(d, a), deckTint(d, c), deckTint(e, f), deckTint(e, g))
        paving.uv.push(...uv(d, a), ...uv(d, c), ...uv(e, f), ...uv(e, g))
      }
      b.quad(top(d, s * l, -1.7), top(d, s * r, -1.7), top(e, s * r2, -1.7), top(e, s * l2, -1.7), style.base)
      function rim(x, y, sign, danger) {
        const strip = (a, h, c, z, color) => b.quad(
          at(d, x + a * sign, h), at(d, x + c * sign, z), at(e, y + c * sign, z), at(e, y + a * sign, h), color)
        const trim = danger ? (i % 2 ? alarm : sun) : style.edge
        strip(0, -1.7, 0, -0.18, style.base)
        strip(0.02, -0.45, 0.02, -0.82, danger ? alarm : style.metal)
        strip(0, -0.18, -0.15, 0.18, trim)
        strip(-0.15, 0.18, -0.74, 0.11, danger ? ink : style.metal)
        strip(-0.74, 0.11, -1.15, 0.07, danger ? trim : style.light)
        if (!danger && !cut?.hole) {
          strip(-1.16, 0.07, -1.29, 0.07, ink)
          if (i % 8 < 6) strip(-1.68, 0.075, -1.83, 0.075, style.edge)
        }
        if (danger) {
          const shade = i % 2 ? style.metal : style.lacquer
          const shard = at((d + e) / 2, (x + y) / 2 + sign * (0.25 + i % 3), -2.3 - (i * 3) % 5)
          b.tri(at(d, x, -0.6), at(e, y, -0.6), shard, shade)
          b.tri(at(d, x, -1.57), at(d, x, -0.61), shard, style.edge)
        }
      }
      rim(s * w * r, s * w2 * r2, s, broken)
      if (cut?.hole) rim(s * w * l, s * w2 * l2, -s, true)
      if (!cut && i % 16 === 0 && !slide.cutAt(d + 4) && !slide.cutAt(d - 4)) {
        const local = (x, y, z = 0) => at(d - z, s * (w + 1.8 + x), y)
        if (!track.hasSpace(local(2, 1.5), 14, d, 30)) continue
        b.rod(road.joint, at(d, s * (w - 0.1), -0.97), local(0, -1.32), 0.24, 0.36, 5)
        beacon(b, local, style, road, track.theme)
      }
    }
  }
}

export function crestSpikes(track, style) {
  const b = new Batch()
  const p = (x, y, z) => new T.Vector3(x, y, z)
  // Two smaller fangs bracket one tall blade. The silhouettes follow the
  // theme, while the red warning collar is the same on every course.
  const thorn = ['orchid-flood', 'nuclear-tides'].includes(track.theme.id)
  const ice = ['glass-tide', 'winter-observatory', 'crown-of-storms'].includes(track.theme.id)
  b.rod(ink, p(0, -0.65, 0), p(0, 0.26, 0), 2.75, 2.65, 8)
  b.rod(alarm, p(0, 0.26, 0), p(0, 0.41, 0), 2.65, 2.08, 8)
  b.rod('#fff8c0', p(0, 0.41, 0), p(0, 0.6, 0), 2.08, 1.8, 8)
  for (const s of [-1, 0, 1]) {
    const at = (x, y, z) => p(x + s * 1.23, y + 0.6, z - s * 1.24)
    const height = s ? 6.4 + (ice ? s * 1.05 : 0) : 14
    crystal(b, at, style.blade, height, s ? 0.96 : 1.62, s * 1.24 + (thorn ? 2 : 0), thorn ? -1.7 : 0)
    if (!thorn && !ice) {
      for (let i = 0; i < 3; i++) {
        const y = 0.9 + i * 0.77
        const base = y / height * s * 1.24
        const r = (s ? 1.06 : 1.69) - 0.15 * i
        b.rod(i === 1 ? sun : style.metal, at(base, y, 0), at(base, y + 0.29, 0), r, r - 0.05, 5)
      }
    }
  }
  const count = track.raggedHelices.reduce((n, h) => n + 2 * h.crest.turns, 0)
  const mesh = new T.InstancedMesh(b.build(), unlit, count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  return mesh
}

export function crestPanels(track, crest, b, from, to, style) {
  const at = (d, x, height) => track.frame(d, x, height, frame).pos.clone()
  const first = Math.max(0, Math.floor(crest.phase(from)))
  for (let i = first; i < crest.panels.length; i++) {
    const panel = crest.panels[i]
    if (panel.start >= to) break
    if (panel.start < from) continue
    const { start, end, index } = panel
    const p = (u, w, h) => at(start + (end - start) * u, crest.x(index + u) + w, h * RIDGE_HEIGHT)
    const strip = (a, c, w, h, v, k, color) =>
      b.quad(p(a, w, h), p(c, w, h), p(c, v, k), p(a, v, k), color)
    const cap = style.ridge[2]
    for (let j = 0; j < 5; j++) {
      const a = j / 5, c = (j + 1) / 5
      strip(a, c, -3.76, 0.068, 3.76, 0.068, ink)
      for (const s of [-1, 1]) {
        const face = (w, h, v, k, color) => strip(a, c, s * w, h, s * v, k, color)
        face(RIDGE_HALF, 0.09, 2.34, 0.53, style.ridge[0])
        face(2.34, 0.53, 1.94, 0.59, cap)
        face(1.94, 0.59, 0.79, 0.86, style.ridge[s < 0 ? 0 : 1])
        face(0.79, 0.86, 0.0, 1, style.ridge[1])
      }
    }
    // A dark cross-joint and a bright stud make the fourteen plates
    // readable even when the kart meets the helix almost side-on.
    for (const s of [-1, 1]) {
      strip(0, 0.065, s * RIDGE_HALF, 0.17, s * 1.85, 0.73, ink)
      strip(0, 0.065, s * 1.85, 0.73, 0, 1.02, ink)
    }
    const mid = c => p(c, 0, 1.08)
    b.quad(mid(0.17), p(0.5, 1.4, 1.04), mid(0.83), p(0.5, -1.4, 1.04), cap)
  }
}
