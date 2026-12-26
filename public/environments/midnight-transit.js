import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, lathe, local } from './forms.js'

const stone = '#282342', shade = '#161832', face = '#594058'
const rose = '#a35968', gold = '#e1b474', bronze = '#955653'

// Cut the dial into individual wedges so its fallen steps and detached
// fragments have the same curved trim and hour marks as the original.
function wedge(b, p, j, height = 0, depth = 0.19, broken = false) {
  const point = (angle, r, h) => {
    const t = TAU * (j + angle) / 12
    return p(r * Math.sin(t), height + h, r * Math.cos(t))
  }
  const rim = (r, h) => [point(0, 0.19, h), point(0, r, h),
    point(1, broken ? r * 0.67 : r, h), point(1, 0.19, h)]
  const top = rim(0.98, 0), lip = rim(1, -0.035), base = rim(0.95, -depth)
  b.quad(...top, j % 2 ? face : '#51394f')
  band(b, top, lip, i => i === 1 ? gold : bronze)
  band(b, lip, base, stone)
  b.quad(...base, shade)
  if (broken) return
  const mark = (u, r) => point(u, r, 0.009)
  b.quad(mark(0.45, 0.91), mark(0.55, 0.91), mark(0.57, 0.66), mark(0.43, 0.66), gold)
  b.quad(point(0, 1, -0.06), point(1, 1, -0.06), point(1, 0.99, -0.094), point(0, 0.99, -0.094), rose)
}

function fin(b, p, broken) {
  const h = broken ? 0.52 : 1.17
  const side = z => [p(-0.49, 0, z), p(0.52, 0, z), p(0.34, h, z),
    broken ? p(-0.13, h * 0.88, z) : p(0.25, h * 0.91, z)]
  const a = side(-0.06), c = side(0.06)
  b.quad(...a, face)
  b.quad(...c, bronze)
  band(b, a, c, i => i > 1 ? gold : '#753b52')
  b.tri(p(0.32, 0.14, 0.066), p(0.24, h * 0.85, 0.066), p(-0.32, 0.1, 0.066), rose)
}

export function far(group) {
  const b = new Batch(), moving = new Batch()
  const p = local(-28, 0.2, -54, 13.1, rot(0.39, -0.36, 0.16))
  lathe(b, p, 12, [
    [-0.71, 0.12, shade], [-0.51, 0.28, bronze], [-0.46, 0.29, stone],
    [-0.23, 0.56, shade], [-0.14, 0.84, face], [-0.12, 0.23, face], [0.02, 0.22, face],
  ])
  for (let j = 0; j < 12; j++) {
    if (j !== 2 && j !== 9) wedge(b, p, j, 0, 0.18, j === 1 || j === 8)
  }
  fin(b, p, false)
  b.tri(p(-0.49, 0.027, 0), p(0.5, 0.027, 0), p(-0.72, 0.027, 0.61), '#111128')
  for (let i = 0; i < 3; i++) {
    wedge(moving, local(0, 0, 0, 9.6), i, 0, 0.26, i === 2)
    wedge(b, local(27, -14, -43, 9, rot(0.52, -0.21, 0.43)), i, 0, 0.26, i === 0)
  }
  const shard = moving.mesh()
  shard.position.set(-23, -8, -37)
  shard.rotation.x = 0.81
  group.add(b.mesh(), shard)
  return t => { shard.rotation.z = -0.26 + 0.19 * Math.sin(TAU * t / 30) }
}

export function yaw(frame, side) {
  return side > 0 ? 0.29 : Math.PI - 0.4
}

export function near(b, variant) {
  const p = local()
  lathe(b, p, 8, [
    [-0.83, 0.27, shade], [-0.67, 0.3, bronze], [-0.6, 0.32, stone],
    [-0.24, 0.39, face], [-0.21, 0.64, shade], [-0.04, 0.69, bronze], [0, 0.68, stone],
  ])
  if (!variant) fin(b, local(0, 0, 0, 1.36), true)
  if (variant === 1) {
    for (let j = 0; j < 6; j++) wedge(b, p, j, j * 0.125, 0.19 + j * 0.11, j === 4)
  }
  if (variant === 2) {
    for (const [j, h] of [[-1, 0.47], [0, 1.04], [1, 0.69]]) {
      const q = local(j * 0.38, 0, 0, 1, rot(0, 0, -0.12 - 0.19 * j))
      lathe(b, q, 4, [
        [-0.04, 0.24, face], [h * 0.27, 0.21, bronze], [h * 0.83, 0.15, gold],
        [h * 0.93, 0.17, rose], [h, 0.13, gold],
      ])
    }
  }
}

export const road = {
  mean: '#322d5a', loop: '#414870', curb: ['#855368', '#6e435c'], base: shade, joint: bronze, trim: gold,

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.12, 0.48, stone], [0.34, 0.39, rose], [0.85, 0.17, stone], [1, 0.49, gold],
      [1.12, 0.42, wick], [1.53, 0.31, wick], [1.91, 0.08, gold],
    ])
    b.rod(rose, p(0.27, 0.84), p(0.72, 2.25), 0.19, 0.03, 4)
  },

  pier(b, lights, p) {
    lathe(b, p, 6, [
      [-1.33, 1.58, stone], [0.66, 1.43, gold], [1, 1.39, face], [1.72, 0.97, shade],
      [6.8, 0.78, rose], [8, 1.41, gold], [8.52, 1.59, stone], [11.4, 1.24, bronze],
    ])
    b.rod(gold, p(0, 1.2, 1.05), p(0, 7.87, 0.94), 0.17, 0.12, 5)
    fin(b, (x, y, z) => p(x * 3, 11.4 + y * 3, z * 3), false)
    for (let j = 0; j < 3; j++) {
      const x = 1.17 + 0.49 * j
      b.rod(rose, p(x, 8.44 - j * 0.68), p(x, 11.4 - j * 0.42), 0.58, 0.44, 4)
      lights.rod(gold, p(x, 11.3 - j * 0.42), p(x, 11.5 - j * 0.42), 0.45, 0.45, 4)
    }
  },
}
