import { Batch, unlit } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local } from './forms.js'

const iron = '#17203d', slate = '#33447a', roof = '#293055', verdigris = '#327473'
const bronze = '#a46749', trim = '#d59a68', glass = '#ffca80'

function hull(b, windows, p, s) {
  lathe(b, p, 8, [
    [-1.04, 0.077, iron], [-0.71, 0.3, bronze], [-0.66, 0.36, '#283052'],
    [-0.38, 0.82, iron], [-0.22, 0.92, bronze], [-0.17, 1, iron],
    [0.01, 1, verdigris], [0.06, 0.94, '#525272'],
  ])
  for (let j = 0; j < 8; j++) {
    const t = TAU * j / 8
    const a = (r, y) => p(Math.sin(t) * r, y, Math.cos(t) * r)
    b.rod(verdigris, a(0.33, -0.74), a(0.94, -0.23), s * 0.014, s * 0.044, 5)
    b.rod(iron, a(0.88, 0.05), a(0.88, 0.17), s * 0.05, s * 0.032, 5)
    if (j === 3 || j === 6) continue
    for (const u of [0.19, 0.37, 0.74]) {
      const w = (v, y) => a(1.007, y).lerp(p(Math.sin(t + TAU / 8) * 1.007, y, Math.cos(t + TAU / 8) * 1.007), v)
      windows.quad(w(u, -0.12), w(u + 0.08, -0.12), w(u + 0.08, -0.045), w(u, -0.045), glass)
    }
  }
}

function cupola(b, windows, p, s) {
  lathe(b, p, 8, [
    [0, 0.46, iron], [0.22, 0.45, bronze], [0.25, 0.56, roof],
    [0.39, 0.34, verdigris], [0.59, 0.31, iron], [0.65, 0.42, slate],
    [0.78, 0.26, roof], [0.94, 0.14, bronze], [1.01, 0.05, trim],
  ])
  b.rod(trim, p(0, 0.96), p(0, 1.28), s * 0.038, s * 0.006, 5)
  for (let i = 0; i < 8; i++) {
    const t = TAU * (i + 0.5) / 8
    const w = (t, y) => p(Math.sin(t) * 0.322, y, Math.cos(t) * 0.322)
    windows.quad(w(t - 0.1, 0.43), w(t - 0.1, 0.55), w(t + 0.1, 0.55), w(t + 0.1, 0.43), glass)
    b.rod(iron, p(Math.sin(t) * 0.39, 0.64, Math.cos(t) * 0.39), p(0, 1.02), s * 0.018, s * 0.006, 4)
  }
}

function sail(b, p, s, side) {
  const high = p(side * 1.14, 1.25, -0.09), low = p(side * 1.52, 0.32, 0.13)
  const ridge = p(side * 1.27, 0.74, 0.26)
  b.tri(p(), high, ridge, slate)
  b.tri(p(), ridge, low, roof)
  b.tri(ridge, high, low, '#4e5990')
  for (const tip of [high, low]) b.rod(bronze, p(), tip, s * 0.048, s * 0.013, 5)
  b.rod(iron, high, low, s * 0.023, s * 0.016, 4)
  b.rod(trim, p(), ridge, s * 0.019, s * 0.008, 4)
}

// Triangulated davit with a short, fixed counterweight on the inboard side.
function crane(b, p, s, side) {
  const base = p(), elbow = p(0, 0.97), end = p(side * 1.05, 0.88)
  b.rod(iron, base, elbow, 0.14 * s, 0.089 * s, 6)
  b.rod(verdigris, p(0, 0.65), end, 0.075 * s, 0.036 * s, 5)
  b.rod(bronze, p(-0.4 * side, 1.01), end, 0.051 * s, 0.031 * s, 5)
  b.rod(trim, elbow, p(0, 1.29), 0.053 * s, 0.02 * s, 5)
  b.rod(iron, p(0, 1.26), end, 0.017 * s, 0.017 * s, 4)
  b.rod(iron, end, p(side * 1.05, 0.4), 0.015 * s, 0.015 * s, 4)
  b.rod(bronze, p(side * 1.05, 0.36), p(side * 1.05, 0.47), 0.047 * s, 0.081 * s, 6)
  b.rod(bronze, p(-0.32 * side, 0.66), p(-0.32 * side, 1.07), 0.126 * s, 0.091 * s, 6)
}

export function far(group) {
  const b = new Batch(), lights = new Batch(), moving = new Batch()
  let pivot
  for (const [x, y, z, s, side] of [[27, 1.2, -48, 7, 1], [46, -12, -67, 5.7, -1]]) {
    const p = local(x, y, z, s)
    hull(b, lights, p, s)
    cupola(b, lights, p, s)
    crane(b, (u = 0, h = 0) => p(side * 0.69 + u, h + 0.04, 0.16), s, side)
    const root = p(-side * 0.44, 0.53, -0.27)
    b.rod(verdigris, p(-side * 0.54, 0.02, -0.25), root, s * 0.095, s * 0.065)
    if (side > 0) {
      pivot = root
      sail(moving, local(0, 0, 0, s), s, -side)
    } else sail(b, local(root.x, root.y, root.z, s), s, -side)
  }
  const vane = moving.mesh()
  vane.position.copy(pivot)
  group.add(b.mesh(), lights.mesh(unlit), vane)
  return t => { vane.rotation.z = 0.095 * Math.sin(TAU * t / 24) }
}

export function near(b, variant) {
  const p = local(0, variant === 2 ? -0.5 : 0)
  const corners = [[0.7, 0.6], [0.94, 0.32], [0.94, -0.34], [0.68, -0.6]]
  const rim = (y, r) => [...corners, ...corners.map(([x, z]) => [-x, -z])].map(([x, z]) => p(x * r, y, z * r))
  const top = rim(0, 0.94), deck = rim(-0.08, 1), base = rim(-0.27, 0.94), keel = rim(-0.59, 0.45)
  cap(b, top, p(), '#465078')
  band(b, top, deck, bronze)
  band(b, deck, base, iron)
  band(b, base, keel, i => i % 2 ? '#2b3359' : verdigris)
  cap(b, keel, p(0, -0.75), iron)
  for (const a of [-0.72, 0.72]) {
    b.box(iron, a, p(0, 0.04).y, 0, 0.16, 0.14, 0.85)
    for (const z of [-0.37, 0.37]) {
      b.rod(verdigris, p(a, 0.09, z), p(a, 0.25, z), 0.058, 0.067, 6)
      b.rod(trim, p(a, 0.24, z), p(a, 0.29, z), 0.1, 0.091, 6)
    }
  }
  if (variant === 0) crane(b, p, 1, 1)
  if (variant === 1) cupola(b, b, p, 1)
  if (variant === 2) {
    b.rod(iron, p(), p(0, 0.51), 0.22, 0.11, 6)
    for (const side of [-1, 1]) {
      const q = local(0, p(0, 0.33).y, 0, 0.7)
      const spar = q(0.37 + side * 0.6, 1.42, side * 0.39)
      const foot = q(side * 1.15, 0.19, side * 0.13)
      const crease = spar.clone().lerp(foot, 0.64)
      crease.z += 0.09
      b.tri(q(), spar, crease, side < 0 ? '#3d5086' : '#58679a')
      b.tri(q(), crease, foot, side < 0 ? roof : slate)
      b.tri(foot, crease, spar, iron)
      b.rod(bronze, q(), spar, 0.047, 0.018, 6)
      b.rod(verdigris, q(), foot, 0.052, 0.022, 5)
      b.rod(trim, spar, foot, 0.009, 0.011, 4)
    }
    b.ball(trim, 0, p(0, 0.42).y, 0.04, 0.125, 0.125, 0.11, 0)
  }
}

export const road = {
  mean: '#333d4f', loop: '#424e6b', curb: ['#986749', '#79513e'], base: iron, joint: bronze, trim,

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.09, 0.53, iron], [0.56, 0.41, verdigris], [0.96, 0.35, bronze],
      [1.12, 0.44, wick], [1.6, 0.39, iron], [1.71, 0.49, trim],
      [1.78, 0.48, slate], [2, 0.21, bronze],
    ])
    for (const x of [-0.32, 0.32]) b.rod(iron, p(x, 1, 0.24), p(x, 1.7, 0.24), 0.059, 0.055, 4)
  },

  pier(b, lights, p) {
    lathe(b, p, 8, [
      [-1.3, 1.46, iron], [0.77, 1.34, bronze], [1, 1.38, slate], [2.4, 1.1, iron],
      [7.6, 0.82, verdigris], [8.44, 1.52, iron], [10.9, 1.4, bronze], [11.4, 1.6, roof],
    ])
    cupola(b, lights, (x = 0, h = 0, z = 0) => p(x * 3, 11.33 + h * 3, z * 3), 3)
    sail(b, (x = 0, h = 0, z = 0) => p(x * 2.7 + 0.8, 7.65 + h * 2.7, z * 2.7), 2.7, 1)
    for (const x of [-0.53, 0.53]) {
      b.rod(bronze, p(x, 1, 1), p(x, 8.3, 0.81), 0.17, 0.13, 5)
    }
    for (let i = 0; i < 3; i++) {
      const h = 3 + i * 0.97
      lights.quad(p(-0.2, h, 1.11), p(0.2, h, 1.11), p(0.2, h + 0.42, 1.11), p(-0.2, h + 0.42, 1.11), glass)
    }
    b.rod(verdigris, p(-0.6, 6), p(-3.2, 8.73), 0.34, 0.51, 6)
  },
}
