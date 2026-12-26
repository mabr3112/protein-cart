import { Color } from 'three'
import { Batch, unlit } from '../art.js'
import { band, cap, lathe, local, ring } from './forms.js'

const basalt = '#201b31', ash = '#483044', cinder = '#a93c28', ember = '#fc7632'
const rock = ['#35283e', '#29253d', basalt, '#572f3b', '#753b38', '#563040']

function column(b, p, depth) {
  const rim = (r, h) => ring(6, t => p(Math.sin(t) * r, h + 0.057 * Math.sin(t), Math.cos(t) * r))
  const top = rim(0.88, 0), lip = rim(1, -0.12), heel = rim(0.94, -depth), base = rim(0.72, -depth - 0.34)
  cap(b, top, p(0, 0.02), '#534055')
  band(b, top, lip, i => i < 3 ? '#624359' : '#a05942')
  band(b, lip, heel, i => rock[i])
  band(b, heel, base, '#864130')
  cap(b, base, p(0, -depth - 0.34), ash)
}

// Flow over successive shelves. The dark crust at the edges narrows and
// cracks on the falls, opening a hot yellow seam down the middle.
const molten = [cinder, '#e24e21', ember, '#ffbe50', '#ef6728', '#c23822'].map(c => new Color(c))
const hot = molten.map(c => c.clone().multiplyScalar(1.7))

function spill(b, p, profile, colors) {
  let rim
  for (const [i, [x, y, z, w]] of profile.entries()) {
    const next = [-1, -0.78, -0.42, -0.28, 0.13, 0.71, 1].map((r, k) =>
      p(x + w * (r + 0.097 * Math.cos(i * 5 + k)), y, z))
    if (rim) {
      for (let j = 0; j < colors.length; j++) b.quad(rim[j], rim[j + 1], next[j + 1], next[j], colors[j])
    }
    rim = next
  }
}

// The molten ribbon goes over two lips. Darken a broad traveling patch in
// its vertex colors. The red banks and flecks around the fall stay still.
function cascade(group) {
  const b = new Batch()
  const profile = [
    [28, -5.8, -47, 2], [27.9, -6.3, -44, 1.97], [27.8, -10.7, -43.7, 1.37],
    [26, -11.5, -42, 1.85], [25.8, -15.1, -41.7, 1.42], [25.1, -15.36, -39.7, 1.76],
    [25, -19.1, -39, 1.14], [24.9, -21.2, -38.7, 0.32],
  ]
  const rim = [-1, -0.8, -0.63, -0.04, 0.23, 0.54, 1]
  const mist = new Color('#56384a')
  let previous
  for (let i = 0; i + 1 < profile.length; i++) {
    const [x, y, z, w] = profile[i], [u, h, v, width] = profile[i + 1]
    for (let j = 0; j <= 4; j++) {
      const t = j / 4
      const p = local(x + t * (u - x), y + t * (h - y), z + t * (v - z), w + t * (width - w))
      const row = rim.map((r, k) => p(r + Math.sin(i + t + k * 3) * 0.086))
      if (j) {
        const fade = Math.max(0, (i + t - 5) * 0.5)
        for (let k = 0; k < molten.length; k++) {
          b.quad(previous[k], previous[k + 1], row[k + 1], row[k], molten[k].clone().lerp(mist, fade))
        }
      }
      previous = row
    }
  }
  const sheet = b.mesh(unlit)
  group.add(sheet)
  const { position, color } = sheet.geometry.attributes
  const paint = color.array.slice()
  return t => {
    const level = -3 - 22 * (t % 6) / 6
    for (let i = 0; i < color.count; i++) {
      const d = Math.max(0, 1 - Math.abs(position.getY(i) - level) / 2.4)
      const k = 1 - 0.72 * d * d * (3 - 2 * d)
      color.setXYZ(i, k * paint[3 * i], k * paint[3 * i + 1], k * paint[3 * i + 2])
    }
    color.needsUpdate = true
  }
}

export function far(group, roll) {
  const b = new Batch(), glow = new Batch()
  for (const [x, y, z, n, r] of [[-48, -9, -62, 7, 3.8], [-27, -13, -38, 5, 2.9],
    [16, -12, -56, 5, 2.6], [38, -7, -52, 7, 2.7]]) {
    for (let i = 0; i < n; i++) {
      const u = i - Math.floor(n / 2)
      column(b, local(x + u * r * 1.42, y + r * (roll() * 2.4 - 0.8), z - i % 2 * r, r), 9)
    }
  }
  for (const [x, y, z] of [[28, -5.92, -46.6], [26.9, -11, -44.62], [25.7, -15.2, -42.28]]) {
    column(b, local(x, y, z, 2.44), 8)
  }
  spill(glow, local(-27, -10.5, -35), [
    [-0.5, 0, -3, 0.92], [0, -0.9, 0.3, 0.84], [0.2, -4.5, 0.9, 0.77],
    [0.6, -5, 2, 1.1], [1, -8, 2.2, 0.66], [0.7, -13, 2.2, 0.41],
  ], molten)
  column(b, local(-27, -11.2, -38, 3.2), 5)
  column(b, local(-26.5, -15.65, -35.6, 2.4), 5)
  for (let i = 0; i < 34; i++) {
    const p = local(19 + roll() * 14, -11 - roll() * 11, -36 - roll() * 2)
    glow.tri(p(), p(0.12), p(0.06, 0.08 + roll() * 0.23), i % 2 ? '#ce663a' : '#b24e34')
  }
  group.add(b.mesh(), glow.mesh(unlit))
  return cascade(group)
}

function vent(b, p) {
  const rim = ring(12, (t, i) => p(0.64 * Math.cos(t), 0.38 + Math.cos(i * 4) * 0.08, 0.62 * Math.sin(t)))
  const lip = ring(12, t => p(0.48 * Math.cos(t), 0.36, 0.46 * Math.sin(t)))
  const base = ring(12, t => p(1.08 * Math.cos(t), -0.43, 0.95 * Math.sin(t)))
  band(b, base, rim, i => rock[i % rock.length])
  band(b, rim, lip, i => hot[i % 3])
  cap(b, lip, p(0, 0.39), hot[3])
  cap(b, base, p(0, -0.73), basalt)
  spill(b, p, [[0, 0.4, 0.39, 0.24], [0, 0.46, 0.64, 0.22], [-0.15, 0.06, 0.81, 0.16],
    [0, -0.41, 1, 0.24], [0.01, -0.8, 1, 0.074], [0, -1.04, 1, 0.016]], hot)
}

export function near(b, variant, roll) {
  if (variant === 0) {
    vent(b, local(-0.15, 0, 0, 0.88))
    column(b, local(0.76, 0.65, -0.24, 0.25), 5)
    column(b, local(0.47, 0.36, -0.39, 0.19), 4)
    return
  }
  for (let i = -2; i <= 2; i++) {
    const h = variant === 1 ? 0.16 + 0.39 * Math.sin(2 * i) : -0.18 + Math.abs(i) * 0.28
    column(b, local(i * 0.4, h + roll() * 0.24, -0.11 + i % 2 * 0.12, 0.32), 3 + roll() * 1.8)
  }
  if (variant === 1) {
    // Tall broken fingers of basalt lit from below through fissures.
    for (const x of [-0.56, 0.38]) {
      const p = local(x, 0.27, 0.28, 0.22)
      column(b, p, 4)
      spill(b, p, [[0.24, 0.08, -0.13, 0.43], [0.02, 0.1, 1.04, 0.28],
        [-0.14, -1.2, 1.05, 0.21], [0.28, -1.58, 1.07, 0.28],
        [-0.09, -2.96, 1.08, 0.15], [0.09, -4.5, 1.08, 0.06]], hot)
    }
  } else {
    column(b, local(-0.1, 0.26, 0, 0.38), 3.35)
    column(b, local(0.12, -0.17, 0.29, 0.36), 2.45)
    column(b, local(0.17, -0.6, 0.49, 0.33), 1.8)
    spill(b, local(), [[-0.18, 0.3, -0.23, 0.18], [-0.11, 0.31, 0.41, 0.22],
      [-0.08, -0.12, 0.44, 0.13], [0.13, -0.12, 0.68, 0.23], [0.14, -0.56, 0.7, 0.18],
      [0.18, -0.55, 0.87, 0.23], [0.21, -1.13, 0.9, 0.07], [0.21, -1.35, 0.9, 0.01]], hot)
  }
}

export const road = {
  mean: '#322f3b', loop: '#414459', curb: ['#923927', '#b44625'], base: basalt, joint: cinder, trim: ember,
  wall: ['#52263a', '#5d2b37'],

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.05, 0.47, basalt], [0.61, 0.39, ember], [0.72, 0.37, ash], [1.01, 0.34, wick],
      [1.68, 0.22, basalt], [1.8, 0.33, ash], [2.05, 0.13, ash],
    ])
    b.rod(basalt, p(0.25, 0.05), p(0.26, 1.74), 0.21, 0.11, 6)
  },

  pier(b, lights, p) {
    for (const [x, h, r] of [[0, 12.5, 1.33], [1.6, 9.91, 0.89], [2.4, 6, 0.71], [0.6, 3.1, 1.02]]) {
      column(b, (u, y, v = 0) => p(x + u * r, h + y * r, v * r), (h + 0.84) / r)
    }
    spill(lights, p, [[0, 12.68, -1.03, 0.54], [0.09, 12.64, 1.45, 0.62],
      [0.32, 9.72, 1.47, 0.49], [-0.14, 8.19, 1.49, 0.51], [0.09, 5.18, 1.5, 0.38],
      [0.66, 3.2, 1.54, 0.56], [0.72, 1.12, 1.58, 0.37], [0.51, -1.3, 1.58, 0.23]], molten)
    spill(lights, p, [[0.38, 12.66, -0.54, 0.34], [1.54, 12.56, 0.06, 0.41],
      [1.61, 10.02, 0.23, 0.24], [1.84, 10.03, 0.99, 0.45], [1.85, 6.28, 1.02, 0.36],
      [2.47, 5.99, 1.08, 0.31], [2.71, -1, 1.09, 0.14]], molten)
  },
}
