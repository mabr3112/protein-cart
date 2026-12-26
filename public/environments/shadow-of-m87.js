import { MathUtils } from 'three'
import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, lathe, local } from './forms.js'

const iron = '#211923', coal = '#120e18', rust = '#7b3627', copper = '#cc6338', amber = '#fc9c4d'
const foil = ['#704139', '#975742', '#64313a', '#593039', '#9c5030', '#542f35']

// The panels and the loose fragment are sections of the same paraboloid.
// Darken the back, expose the broken ribs and let the rim catch the fire.
function panels(b, p, size, first, last, torn = false) {
  const panel = (u, r, dz = 0) => {
    const t = TAU * u / 24
    return p(r * Math.cos(t), r * Math.sin(t), 0.39 * r * r + dz)
  }
  for (let j = first; j < last; j++) {
    const tip = torn && j === first ? 0.72 : torn && j === last - 1 ? 0.82 : 1
    const radius = r => Math.min(r, tip)
    const rim = (r, dz) => [panel(j + 0.016, radius(r), dz), panel(j + 0.984, radius(r), dz)]
    for (const [k, r] of [0.19, 0.44, 0.66, 0.84].entries()) {
      if (r >= tip) break
      const end = [0.436, 0.656, 0.836, 1][k]
      const [a, c] = rim(r, 0), [d, e] = rim(end, 0)
      b.quad(a, c, e, d, foil[(j + 3 * k) % 6])
      const [f, g] = rim(r, -0.035), [h, i] = rim(end, -0.035)
      b.quad(f, h, i, g, iron)
      b.quad(f, a, d, h, j % 3 ? rust : copper)
      b.quad(c, g, i, e, iron)
    }
    const [a, c] = rim(1, 0), [d, e] = rim(1, -0.046)
    b.quad(a, c, e, d, rust)
    b.rod(j % 5 ? copper : amber, a, c, size * 0.013, size * 0.013, 4)
    if (j % 2 === 0) {
      const knee = panel(j, 0.61, -0.22)
      b.rod(rust, panel(j, 0.19, -0.15), knee, size * 0.02, size * 0.014, 4)
      b.rod(copper, knee, panel(j, tip), size * 0.014, size * 0.007, 4)
      b.rod(iron, knee, panel(j, 0.64), size * 0.016, size * 0.008, 4)
    }
  }
}

function dish(b, x, y, z, size, q, torn = false) {
  const p = local(x, y, z, size, q)
  const axial = (x, h, v) => p(x, v, h)
  panels(b, p, size, torn ? 10 : 0, torn ? 29 : 24, torn)
  lathe(b, axial, 10, [[-0.64, 0.11, coal], [-0.32, 0.18, rust], [-0.29, 0.29, iron],
    [-0.16, 0.31, copper], [-0.13, 0.29, coal], [0.016, 0.21, rust], [0.04, 0.16, iron]])
  for (const j of [2, 11, 19]) {
    const t = TAU * j / 24
    const anchor = p(0.88 * Math.cos(t), 0.88 * Math.sin(t), 0.3)
    b.rod(copper, anchor, p(0, 0, 1.04), size * 0.016, size * 0.011, 5)
    b.rod(iron, anchor, p(0, 0, 0.86), size * 0.012, size * 0.009, 4)
  }
  lathe(b, axial, 8, [[0.78, 0.117, copper], [0.82, 0.11, iron], [0.94, 0.061, rust],
    [1.01, 0.1, iron], [1.09, 0.087, amber], [1.12, 0.084, copper], [1.19, 0.036, iron]])
  if (!torn) return
  for (const [j, len] of [[5, 0.91], [6.8, 0.46], [9, 0.7]]) {
    const t = TAU * j / 24
    b.rod(rust, p(0, 0, -0.1), p(Math.cos(t) * len, Math.sin(t) * len, len * len * 0.32),
      size * 0.028, size * 0.012, 4)
  }
}

export function far(group) {
  const b = new Batch(), shard = new Batch()
  dish(b, 0, 0, 0, 11.6, rot(-0.74, 1.17, 0.1), true)
  const receiver = b.mesh()
  const fleet = new Batch()
  dish(fleet, -15.1, -15, -52, 4.9, rot(-0.94, 0.49, -0.24))
  dish(fleet, -3.2, -23.2, -68, 3.2, rot(-0.64, 0.91, -0.56))
  panels(shard, local(-0.3, -2.37, -0.68, 4.7), 4.7, 4, 9, true)
  const fragment = shard.mesh()
  group.add(receiver, fleet.mesh(), fragment)
  return (t, aspect) => {
    const wide = MathUtils.smoothstep(aspect, 0.46, 1.77)
    group.position.x *= 0.1 + 0.25 * wide
    group.position.y *= 0.55
    receiver.position.set(-8.3 - 18.8 * wide, 14.3 - 8.3 * wide, -51)
    receiver.scale.setScalar(0.42 + 0.58 * wide)
    fragment.position.set(-9.2 - 21.3 * wide, 19.4 - 3.2 * wide, -48)
    fragment.scale.setScalar(0.51 + wide * 0.49)
    fragment.rotation.set(0.58 + 0.083 * t, 0.28 * Math.sin(t * 0.16), -0.62 + 0.042 * t)
  }
}

export const solitary = true

export function near(b, variant) {
  if (variant === 2) {
    panels(b, local(-0.14, -1.32, -0.41, 1.56, rot(-0.2, 0.18, -0.38)), 1.56, 4, 11, true)
  } else if (variant === 1) {
    const q = rot(0.4, -0.55, -0.62)
    const p = local(0, -0.07, 0, 1, q)
    b.box(iron, ...p(), 1.13, 1.44, 0.99, q)
    for (const s of [-1, 1]) {
      b.box(rust, ...p(0, 0.59 * s), 1.23, 0.13, 1.09, q)
      b.rod(copper, p(0.46 * s, 0.61, 0.41), p(0.31 * s, 1.1 + 0.26 * s, 0.12), 0.036, 0.028, 5)
      b.rod(rust, p(0.54 * s, -0.54, 0.41), p(0.87 * s, -1.1, -0.12), 0.064, 0.037, 5)
    }
    for (let j = -2; j < 3; j++) b.box('#593336', ...p(0, j * 0.19, 0.53), 0.84, 0.07, 0.17, q)
  } else {
    const p = local(0, 0.06, 0, 1, rot(0.96, 0.31, -0.38))
    lathe(b, p, 10, [[-1.11, 0.31, iron], [-0.84, 0.34, rust], [-0.8, 0.38, iron],
      [-0.58, 0.26, copper], [-0.46, 0.24, coal], [-0.41, 0.29, '#563237'],
      [0.93, 0.89, copper], [1, 0.9, rust], [1, 0.79, '#371e26'], [0.21, 0.48, coal]])
    for (let j = 0; j < 5; j++) {
      const t = j * TAU / 5
      const at = (r, h) => p(Math.sin(t) * r, h, Math.cos(t) * r)
      b.rod(copper, at(0.34, -0.44), at(0.9, 0.95), 0.042, 0.02, 4)
    }
  }
}

export const road = {
  mean: '#332b29', loop: '#463849', curb: ['#864333', '#573338'],
  base: iron, joint: rust, trim: '#fc8638', edge: '#ef692c', wall: [iron, '#32212c'],

  lamp(b, p, wick) {
    lathe(b, p, 6, [[0.06, 0.48, iron], [0.34, 0.39, copper], [0.47, 0.38, coal],
      [0.93, 0.23, rust], [1.08, 0.48, wick], [1.48, 0.34, amber],
      [1.6, 0.46, iron], [1.94, 0.52, copper], [2, 0.52, rust]])
  },

  pier(b, lights, p) {
    // Two copper rails hold a suspended instrument above the basalt foot.
    lathe(b, p, 8, [[-1.35, 1.49, coal], [0.45, 1.56, copper], [0.64, 1.54, iron],
      [1.52, 1.08, rust], [1.71, 0.93, coal], [7.6, 0.42, rust], [8, 1.41, iron],
      [11.04, 1.26, copper], [11.3, 1.41, coal], [12.42, 0.74, rust]])
    for (const s of [-1, 1]) {
      b.rod(copper, p(s * 0.98, 0.58, 0.46), p(s * 1.16, 8.19, 0.47), 0.14, 0.18, 5)
      b.rod(iron, p(s * 1.18, 7.98, -0.52), p(-s * 0.97, 1.11, -0.52), 0.24, 0.15, 5)
      lights.rod(amber, p(s * 0.67, 1.27, 0.89), p(s * 0.38, 7.65, 0.43), 0.072, 0.041, 4)
    }
    for (const y of [2.4, 6.6, 7.1, 7.6]) b.rod(rust, p(-1.2, y, 0.53), p(1.2, y, 0.53), 0.103, 0.127, 5)
    const arc = (j, r, z) => p(0.41 + Math.cos(j * TAU / 20) * r, 13.3 + Math.sin(j * TAU / 20) * r, z)
    for (let i = 0; i < 20; i++) {
      if (i === 6 || i === 7) continue
      const face = z => [arc(i, 1.02, z), arc(i, 1.92, z), arc(i + 1, 1.92, z), arc(i + 1, 1.02, z)]
      band(b, face(-0.47), face(0.47), iron)
      lights.quad(...face(0.47), i < 10 ? rust : i === 13 || i === 17 ? amber : copper)
      b.quad(...face(-0.47), rust)
    }
  },
}
