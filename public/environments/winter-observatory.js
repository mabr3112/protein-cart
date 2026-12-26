import { Batch, unlit } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'
import { pine } from './islands.js'

const polar = '#bddeec', frost = '#709abe', steel = '#31446a', navy = '#18253f'
const copper = '#af7452', patina = '#317d83', window = '#ffdc9b'

// A slit in a patinated dome and a long refractor with brass collars.
function observatory(b, lights, p, s, side) {
  lathe(b, p, 12, [
    [-0.12, 0.53, steel], [0.09, 0.52, navy], [0.13, 0.48, steel],
    [0.47, 0.44, copper], [0.51, 0.51, polar], [0.57, 0.49, navy],
    [0.64, 0.46, patina], [0.81, 0.425, '#4d8e9b'], [0.96, 0.31, frost],
    [1.035, 0.15, polar], [1.06, 0.06, polar],
  ])
  for (let j = 0; j < 12; j++) {
    const t = TAU * j / 12
    const a = (r, h) => p(Math.sin(t) * r, h, Math.cos(t) * r)
    b.rod(navy, a(0.5, 0.09), a(0.46, 0.47), s * 0.035, s * 0.028, 5)
    const pane = (u, h) => p(Math.sin(t + u) * 0.47, h, Math.cos(t + u) * 0.47)
    lights.quad(pane(0.15, 0.24), pane(0.38, 0.24), pane(0.38, 0.39), pane(0.15, 0.39),
      j % 4 === 1 ? '#628899' : window)
  }
  const along = (t, x) => p(side * (0.32 * Math.cos(t) + x), 0.64 + 0.453 * Math.sin(t), 0.34 * Math.cos(t) - x)
  for (let i = 0; i < 10; i++) {
    const u = Math.PI * i / 10, v = Math.PI * (i + 1) / 10
    b.quad(along(u, -0.083), along(u, 0.083), along(v, 0.083), along(v, -0.083), navy)
    for (const x of [-0.083, 0.083]) b.rod(copper, along(u, x), along(v, x), s * 0.018, s * 0.018, 4)
  }
  const q = t => p(side * t, 0.68 + 0.71 * t, 0.55 * t)
  b.rod(navy, q(0.2), q(0.98), s * 0.098, s * 0.127, 8)
  for (const t of [0.47, 0.79, 0.95]) b.rod(copper, q(t), q(t + 0.052), s * 0.146, s * 0.146)
  b.rod(navy, q(1), q(1.05), s * 0.14, s * 0.13)
  lights.rod('#659fac', q(1.05), q(1.055), s * 0.098)
}

function cornice(b, roll, p, depth) {
  const rim = ring(9, t => [Math.sin(t) * (0.83 + roll() * 0.35), Math.cos(t) * 0.71, roll()])
  const rimAt = (h, width, drape) => rim.map(([x, z, k]) => p(x * width, h - k * drape, z * width))
  const top = rimAt(0.045, 0.98, 0.08), lip = rimAt(-0.02, 1, 0.17)
  const stone = rimAt(-0.3, 0.9, 0.2), feet = rimAt(-depth, depth > 1 ? 1.65 : 0.59, 0.23)
  cap(b, top, p(0, 0.11), polar)
  band(b, top, lip, frost)
  band(b, lip, stone, i => i % 2 ? steel : '#455880')
  band(b, stone, feet, i => [navy, '#2b3056', steel][i % 3])
  cap(b, feet, p(0, -depth - 0.4), navy)
}

function viaduct(b) {
  b.box(steel, 35, -6.5, -55, 32, 1, 2.4)
  b.box(polar, 35, -5.85, -55, 32, 0.42, 2.63)
  for (let i = 0; i < 4; i++) {
    const q = local(23 + 8 * i, -11.2, -54)
    const arch = t => q(3.55 * Math.cos(t), 4.1 * Math.sin(t))
    for (let j = 0; j < 8; j++) {
      const t = Math.PI * j / 8, u = Math.PI * (j + 1) / 8
      b.quad(arch(t), arch(u), q(3.55 * Math.cos(u), 4.6), q(3.55 * Math.cos(t), 4.6), steel)
      b.rod(frost, arch(t), arch(u), 0.21, 0.21, 4)
    }
    b.rod(steel, q(-4, -26), q(-4, 4.5), 1.4, 0.86, 6)
    b.rod(frost, q(-4, -1), q(-4, -0.45), 1.14, 1.14, 6)
  }
}

export function far(group, roll) {
  const b = new Batch(), lights = new Batch()
  for (const [x, y, z, size, lens] of [
    [-47, -10, -63, 16], [-23, -10.7, -44, 9.5], [21, -6, -55, 7.2, -1],
    [49, -5.6, -55, 9.7, 1], [29, -11, -32, 6], [-8, -16, -32, 8],
  ]) {
    const p = local(x, y, z, size)
    cornice(b, roll, p, 3.4)
    if (lens) observatory(b, lights, p, size, lens)
    for (let j = 0; j < 10; j++) {
      const u = (j % 2 ? -1 : 1) * (0.42 + roll() * 0.48)
      pine(b, p(u, -0.01, roll() * 0.68 - 0.29), size * (0.19 + roll() * 0.48), roll, true)
    }
  }
  viaduct(b)
  // One night gondola traverses the pass below the painted summit.
  const cable = u => [-54 + 38 * u, 6 - 6 * u - 8 * u * (1 - u), -54 + 10 * u]
  for (let j = 0; j <= 12; j++) {
    const a = local(...cable(j / 12))
    if (j === 0 || j === 12) {
      b.rod(steel, a(0, -21), a(0, 0.7), 0.53, 0.24, 5)
      b.rod(polar, a(-0.88, 0.35), a(0.88, 0.35), 0.17, 0.17, 5)
    }
    if (j < 12) b.rod(navy, a(), local(...cable((j + 1) / 12))(), 0.074, 0.074, 4)
  }
  const car = new Batch(), p = local()
  car.rod(navy, p(), p(0, -1.75), 0.106, 0.1, 5)
  car.box(polar, 0, -1.73, 0, 3.8, 0.38, 2.4)
  car.box(navy, 0, -2.6, 0, 3.48, 1.63, 2.23)
  car.box(patina, 0, -3.76, 0, 3.37, 0.79, 2.16)
  for (let j = -1; j <= 1; j++) car.box(window, j * 1.12, -2.57, 1.13, 0.86, 1.01, 0.06)
  const tram = car.mesh(unlit)
  group.add(b.mesh(), lights.mesh(unlit), tram)
  return t => { tram.position.set(...cable(0.5 + 0.46 * Math.sin(TAU * t / 50))) }
}

export function near(b, variant, roll) {
  const p = local()
  cornice(b, roll, p, 0.81)
  for (let j = 0; j < 6; j++) {
    const u = (j % 2 ? -1 : 1) * (0.51 + roll() * 0.32)
    pine(b, p(u, -0.02, roll() * 0.64 - 0.32), 0.33 + roll() * (variant ? 0.4 : 0.98), roll, true)
  }
  if (variant === 2) observatory(b, b, p, 1, -1)
  if (variant === 1) {
    // An open armillary on a squat plinth.
    lathe(b, p, 8, [[0, 0.39, steel], [0.29, 0.29, copper], [0.39, 0.33, polar]])
    for (const a of [-0.85, 0.65]) {
      const hoop = ring(18, t => p(Math.sin(t) * 0.39, 0.76 + Math.cos(t) * 0.39 * Math.cos(a), Math.cos(t) * 0.39 * Math.sin(a)))
      hoop.forEach((v, i) => b.rod(a < 0 ? patina : copper, v, hoop[(i + 1) % hoop.length], 0.026, 0.026, 4))
    }
    b.rod(steel, p(0, 0.32), p(0, 0.81), 0.057, 0.028, 6)
    b.ball('#88b7c8', 0, 0.76, 0, 0.16)
  }
}

export const road = {
  mean: '#6169a4', loop: '#687e9f', curb: ['#9ec3d7', '#abcddf'], base: navy, joint: patina, trim: polar,

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.06, 0.47, steel], [0.31, 0.44, navy], [0.91, 0.28, patina],
      [1.08, 0.41, wick], [1.62, 0.41, steel], [1.7, 0.48, polar], [1.94, 0.19, polar],
    ])
    b.rod(copper, p(0.32, 0.9), p(0.32, 2.52), 0.061, 0.036, 4)
    b.rod(wick, p(0.32, 2.45), p(0.32, 2.57), 0.082, 0.065, 4)
  },

  pier(b, lights, p) {
    lathe(b, p, 8, [
      [-1.4, 1.52, steel], [1, 1.32, polar], [1.3, 1.36, navy], [7, 0.95, patina],
      [8.14, 1.52, steel], [10.98, 1.54, polar], [11.36, 1.85, polar],
    ])
    observatory(b, lights, (x = 0, h = 0, z = 0) => p(x * 3.2, 11.28 + h * 3.2, z * 3.2), 3.2, 1)
    for (const x of [-0.53, 0.53]) {
      b.rod(frost, p(x, 1, 1), p(x * 0.73, 7.84, 0.94), 0.26, 0.18, 5)
    }
    for (const h of [2.4, 5.2]) {
      lights.rod('#89e4de', p(0, h, 1.24), p(0, h + 1.09, 1.17), 0.16, 0.14, 5)
    }
    b.rod(patina, p(-0.6, 5.67), p(-3.23, 8.67), 0.46, 0.69, 6)
  },
}
