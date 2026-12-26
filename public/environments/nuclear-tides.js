import { CatmullRomCurve3 } from 'three'
import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'

const envelope = '#151836', fluid = '#292b55', plum = '#693954', shade = '#514067'
const lilac = '#8870a3', mist = '#aca1c8', dusk = '#635484'

// Carry a ridged outline around a loose chromatin curl. The small clusters
// share the strand's batch, so there are no detached particles or glints.
function fiber(b, p, route, radius, beads) {
  const path = new CatmullRomCurve3(route.map(pos => p(...pos)))
  const n = (route.length - 1) * 5
  const { normals, binormals } = path.computeFrenetFrames(n, false)
  const points = path.getSpacedPoints(n)
  let prev
  for (let i = 0; i <= n; i++) {
    const a = points[i]
    const w = radius * (0.62 + 0.41 * Math.min(1, i / 5, (n - i) / 5) + 0.127 * Math.sin(i * 2.4))
    const rim = ring(7, t => a.clone().addScaledVector(normals[i], w * Math.cos(t + i * 0.24))
      .addScaledVector(binormals[i], w * Math.sin(t + i * 0.24)))
    if (i > 0) band(b, prev, rim, j => j === 0 || j === 3 ? lilac : j > 4 ? shade : dusk)
    if (!i || i === n) cap(b, rim, a, shade)
    if (beads && i % 6 === 3) {
      b.ball(i % 4 === 1 ? plum : dusk, a.x, a.y, a.z, w * 1.53, w * 1.64, w * 1.4, 0)
      const knot = rim[i % 7]
      b.ball(lilac, knot.x, knot.y, knot.z, w * 0.81, w * 0.68, w * 0.91, 0)
    }
    prev = rim
  }
}

function pore(b) {
  const p = local(32, 14.7, -48, 0.87, rot(0.13, 0, 0.23))
  const halo = (r, y) => ring(24, t => p(Math.cos(t) * r, y + 0.036 * r * Math.cos(t), Math.sin(t) * r))
  const outer = ring(24, t => p(Math.cos(t) * 29, 6 - 6.6 * Math.cos(t), Math.sin(t) * 16))
  band(b, outer, halo(8, 0), '#373458')
  band(b, halo(8, 0), halo(6.7, -0.95), shade)
  band(b, halo(6.7, -0.95), halo(4.5, 0.27), fluid)
  cap(b, halo(4.5, 0.27), p(0, 1.6), envelope)
  for (let i = 0; i < 8; i++) {
    const t = TAU * i / 8
    const a = p(5.35 * Math.cos(t), -1.02, 5.35 * Math.sin(t))
    b.ball(i % 2 ? lilac : dusk, a.x, a.y, a.z, 2.1, 1.09, 2.31)
  }
}

export function far(group) {
  const b = new Batch(), moving = new Batch(), p = local()
  pore(b)
  fiber(b, p, [[62, -5, -63], [45, -14, -58], [36, -7, -56], [24, -10, -63], [22, -19, -51],
    [33, -18, -57], [29, -29, -60], [20, -35, -53]], 2.24, false)
  fiber(moving, p, [[-69, 13, -46], [-48, 1, -56], [-34, -3, -48], [-20, 2, -42],
    [-14, -3.4, -45], [-18, -10, -48], [-28, -10, -39], [-29, -4.1, -36],
    [-37, -2.9, -35], [-34, -14, -38], [-16, -24, -41], [-12, -32, -40]], 1.43, true)
  const curl = moving.mesh()
  group.add(b.mesh(), curl)
  return t => { curl.position.y = 1.54 * Math.sin(t * TAU / 20) }
}

const curls = [
  [[-0.7, -0.87, -0.29], [-1, -0.26, 0.06], [-0.74, 0.24, 0.29], [-0.33, -0.22, 0.31],
    [0.14, -0.37, 0.19], [0.47, 0.24, -0.16], [0.02, 0.55, -0.42], [-0.52, 0.37, -0.14],
    [-0.13, 0.11, 0.29], [0.78, 0.08, 0.11], [0.82, -0.65, -0.35], [0.43, -0.78, -0.23]],
  [[-0.31, -0.71, 0.57], [-0.5, -0.1, 0.38], [0.02, 0.37, 0.48], [0.65, 0.22, 0.09],
    [0.21, -0.08, -0.46], [-0.3, 0.41, -0.39], [-0.57, 0.22, 0], [0.05, -0.26, 0.41],
    [0.23, -0.04, 0.49], [0.07, 0.54, 0.16], [-0.33, 0.21, -0.43], [-0.12, -0.43, -0.4], [0.52, -0.66, 0.13]],
  [[-0.67, -0.7, 0.24], [-0.51, 0.22, 0.07], [0, -0.17, 0.41], [0.52, -0.01, 0.17],
    [0.44, 0.34, -0.14], [-0.31, 0.39, -0.36], [-0.76, 0.77, -0.17], [-0.98, 0.31, 0.26],
    [-0.42, -0.19, 0.47], [0.63, -0.37, 0.32], [1.01, 0.41, 0.04], [0.76, 0.74, -0.33],
    [0.51, 0.02, -0.5], [0.35, -0.67, -0.24]],
]

export function near(b, variant, roll) {
  b.ball(plum, 0, 0, 0, 0.44, 0.31, 0.37)
  for (let i = 0; i < 8; i++) {
    const t = TAU * i / 8
    b.ball(i % 3 ? shade : '#804f70', 0.24 * Math.sin(t), roll() * 0.32 - 0.16, 0.26 * Math.cos(t),
      0.17 + roll() * 0.07, 0.127, 0.18, 0)
  }
  fiber(b, local(), curls[variant], variant === 1 ? 0.089 : 0.078, true)
}

export const road = {
  mean: '#535488', loop: '#4d6084', curb: [shade, dusk], base: envelope, joint: '#875572', trim: '#d09992',

  lamp(b, p, wick) {
    lathe(b, p, 8, [
      [0.05, 0.39, fluid], [0.47, 0.28, dusk], [0.89, 0.38, shade], [1.06, 0.23, wick],
      [1.4, 0.38, wick], [1.71, 0.19, lilac], [1.86, 0.26, shade],
    ])
    for (const v of [-1, 1]) b.rod(lilac, p(0, 0.63, v * 0.17), p(0, 1.51, v * 0.52), 0.19, 0.04, 5)
  },

  pier(b, lights, p) {
    lathe(b, p, 9, [
      [-1.34, 1.39, fluid], [0.62, 1.14, shade], [4.1, 0.76, fluid], [8.14, 1.15, plum],
      [10.6, 1.33, shade], [11.77, 1, dusk], [12.87, 0.47, lilac],
    ])
    const path = [[0, -1.2, 0.6], [1.29, 1.23, 0.34], [0.67, 2.38, -1.08], [-0.89, 3.16, -0.55],
      [-0.84, 4.61, 0.41], [0.12, 5.4, 1.17], [1.66, 6.62, 0.57], [2.67, 10.1, 0],
      [1.52, 12.64, -0.29], [-0.25, 12.99, -0.12], [-1.15, 11.57, 0.45], [0.09, 10.62, 1.08]]
    fiber(b, p, path, 0.49, true)
    for (let i = 0; i < 3; i++) {
      const h = 2.05 + i * 2.5
      lights.rod(mist, p(0.31, h, 0.86), p(0.92, h + 0.64, 0.84), 0.13, 0.32, 6)
    }
  },
}
