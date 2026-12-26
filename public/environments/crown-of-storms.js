import { Vector3 } from 'three'
import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'

const dusk = '#352a51', violet = '#544368', copper = '#b66d50', blush = '#ab635d'
const rope = '#5a3c50', cloth = '#697ca1', light = '#e5a06d', metal = '#242542'

// Spread the three layers of shadow under each sunlit crest.
function bank(b, roll, x, y, z, s) {
  for (let j = -4; j <= 4; j++) {
    const size = s * (0.48 + roll() * 0.63)
    const p = local(x + j * 0.81 * s, y + 1.5 * roll() - Math.abs(j) * 0.36, z - roll() * 5, size)
    const layer = (r, h) => ring(14, t => p(1.77 * r * Math.cos(t) + h, h + 0.07 * Math.cos(t), r * Math.sin(t)))
    const crest = layer(0.39, 0.31), cheek = layer(0.83, 0.18)
    const rim = layer(1, 0), base = layer(0.82, -0.23)
    cap(b, crest, p(0.15, 0.38), blush)
    band(b, crest, cheek, i => i === 5 ? '#c17865' : '#905675')
    band(b, cheek, rim, '#684567')
    band(b, rim, base, violet)
    cap(b, base, p(-0.29, -0.32), dusk)
    // Thin streaks peel off the overlapping lobes in the prevailing wind.
    for (const [u, h, r] of [[-0.68, 0.23, 0.62], [0.61, 0.26, 0.46], [0.23, 0.39, 0.26]]) {
      const ridge = ring(12, t => p(u + r * Math.cos(t), h + 0.05 * Math.cos(t), 0.26 + r * Math.sin(t)))
      cap(b, ridge, p(u - r * 0.2, h + r * 0.32, 0.26), i => i > 3 && i < 7 ? '#c57c6b' : '#945674')
      cap(b, ridge, p(u - r * 0.75, h - r * 0.21, 0.28), '#764867')
      b.tri(ridge[0], ridge[3], p(u + r * 2.8, h - 0.05, 0.44), '#a45d6b')
    }
  }
}

function pennant(b, p) {
  const high = p(0.46, 0.08, 0.13), low = p(0.46, -0.44, 0.11)
  b.quad(p(), high, low, p(0, -0.56), '#405783')
  b.quad(high, p(0.92, -0.06), p(0.78, -0.31), low, cloth)
  b.quad(low, p(0.78, -0.31), p(1.29, -0.44, -0.07), p(1.31, -0.57, -0.07), '#33446c')
  b.quad(p(0.92, -0.06), p(1.44, 0.02, 0.09), p(1.46, -0.14, 0.1), p(0.78, -0.31), '#8195ab')
  b.quad(p(0, 0.01, 0.01), high, p(0.46, 0.04, 0.14), p(0, -0.056, 0.01), '#c1c3ba')
}

function float(b, p, s) {
  lathe(b, p, 12, [
    [-0.77, 0.12, metal], [-0.59, 0.19, '#324064'], [-0.27, 0.45, '#404777'],
    [0.07, 0.56, cloth], [0.31, 0.52, '#a35b62'], [0.57, 0.31, copper],
    [0.64, 0.14, light], [0.72, 0.07, copper],
  ])
  for (let i = 0; i < 8; i++) {
    const t = i * TAU / 8
    const a = (r, h) => p(Math.sin(t) * r, h, Math.cos(t) * r)
    const rib = [a(0.16, -0.75), a(0.52, -0.26), a(0.65, 0.07), a(0.55, 0.38), a(0.125, 0.7)]
    for (let j = 1; j < rib.length; j++) b.rod(copper, rib[j - 1], rib[j], s * 0.023, s * 0.024, 4)
    b.rod(rope, rib[1], a(0.18, -1.13), s * 0.009, s * 0.016, 4)
  }
  b.rod(light, p(0, 0.04), p(0, 0.1), 0.632 * s, 0.632 * s, 8)
  b.rod(metal, p(0, -1.43), p(0, -1.12), s * 0.15, s * 0.22, 6)
  b.rod(copper, p(0, -1.16), p(0, -1.1), s * 0.24, s * 0.24, 6)
}

export function far(group, roll) {
  const clouds = new Batch(), buoy = new Batch()
  bank(clouds, roll, -38, -14.6, -55, 8.6)
  bank(clouds, roll, 33, -11.9, -40, 6.4)
  float(buoy, local(0, 0, 0, 5), 5)
  buoy.rod(metal, new Vector3(0, 3.3, 0), new Vector3(0, 6.4, 0), 0.13, 0.085)
  pennant(buoy, local(0, 6.1, 0, 4.2))
  const balloon = buoy.mesh()
  balloon.position.set(30, 2.4, -51)
  group.add(clouds.mesh(), balloon)
  return t => { balloon.rotation.z = -0.065 + 0.081 * Math.sin(TAU * t / 14) }
}

const wind = new Vector3(0.84, 0.07, -0.52)
// Project the same wind onto each tangent plane. Rotate only the ballast
// when building the three templates, independently of the vanes above it.
export function yaw(frame) {
  return Math.atan2(wind.dot(frame.forward), wind.dot(frame.right))
}

export function near(b, variant, roll) {
  const p = local(), base = local(0, 0, 0, 1, rot(0, TAU * roll(), 0))
  lathe(b, base, 6, [
    [-0.54, 0.14, metal], [-0.41, 0.28, rope], [-0.13, 0.55, metal],
    [-0.02, 0.56, copper], [0.02, 0.51, violet],
  ], 0.7)
  const h = [0.88, 1.08, 1.35][variant]
  b.rod(metal, p(), p(0, 0.4), 0.14, 0.094, 6)
  b.rod(copper, p(0, 0.31), p(0, h), 0.075, 0.043, 6)
  b.rod(light, p(0, h - 0.08), p(0, h), 0.093, 0.068, 6)
  for (const x of [-1, 1]) b.rod(rope, base(x * 0.46, 0), p(0, h * 0.64), 0.013, 0.013, 4)
  if (variant === 0) {
    b.rod(copper, p(-0.22, h), p(0.18, h), 0.04)
    b.rod(cloth, p(0, h), p(0, h + 0.22), 0.085, 0.04, 6)
  } else if (variant === 1) {
    const rim = ring(8, t => p(-0.44, h + Math.sin(t) * 0.31, Math.cos(t) * 0.31))
    const throat = ring(8, t => p(0.17, h + Math.sin(t) * 0.12, Math.cos(t) * 0.12))
    band(b, rim, throat, i => i % 2 ? copper : '#835451')
    rim.forEach((v, i) => b.rod(light, v, rim[(i + 1) % rim.length], 0.02, 0.02, 4))
  } else pennant(b, local(0, h, 0, 0.89))
}

export const road = {
  mean: '#585c71', loop: '#4b5c82', curb: ['#82536c', '#9c696d'], base: dusk, joint: copper, trim: light,

  lamp(b, p, wick) {
    lathe(b, p, 8, [
      [0.06, 0.49, metal], [0.76, 0.17, copper], [1, 0.23, wick], [1.29, 0.41, wick],
      [1.55, 0.38, copper], [1.63, 0.42, rope], [1.89, 0.19, light], [2, 0.06, light],
    ])
    for (const x of [-0.39, 0.39]) b.rod(copper, p(x * 0.54, 0.84), p(x, 1.63), 0.059, 0.059, 5)
  },

  pier(b, lights, p) {
    lathe(b, p, 8, [
      [-1.3, 1.48, metal], [0.9, 1.12, copper], [1.25, 1.17, violet], [7, 0.46, metal],
      [7.85, 1.28, copper], [8.37, 1.46, violet], [11.36, 1.07, light],
    ])
    float(b, (x = 0, h = 0, z = 0) => p(x * 2.9, 12.5 + h * 2.9, z * 2.9), 2.9)
    for (const x of [-1, 1]) {
      b.rod(copper, p(0.8 * x, 1), p(1.34 * x, 8.12), 0.11, 0.18, 6)
      b.rod(metal, p(x * 0.48, 5.1), p(x * 1.41, 8.08), 0.16, 0.18, 5)
    }
    b.rod(rope, p(1.03, 7.72), p(2.42, 10.77), 0.13, 0.13)
    pennant(b, (x = 0, h = 0, z = 0) => p(2.34 + 2.38 * x, 10.64 + 2.38 * h, z + 0.1))
  },
}
