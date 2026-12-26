import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'

const shadow = '#1c2237', stone = '#494459', iron = '#88574a', cut = '#c79a72'
const flint = ['#353344', '#252941', stone, '#2b3045', '#565167']

// A long flake, a wedge with one pinched end and a hollow impact basin.
function rock(b, roll, p, kind) {
  const rim = ring(kind === 2 ? 11 : 8, t => {
    const r = 0.81 + roll() * 0.31
    const x = Math.sin(t) * r * (kind ? 1 : 1.45)
    const z = Math.cos(t) * r * (kind === 1 ? 0.63 + 0.36 * x : 0.79)
    return [x, z, roll()]
  })
  const tier = (h, width, offset, rough) => rim.map(([x, z, k]) => {
    const height = (h + rough * k) * [0.47, 1 + x * 0.55, 1][kind]
    return p(x * width + offset, height, z * width)
  })
  const foot = tier(-0.49, 0.65, -0.02, -0.31), belly = tier(-0.17, 1, 0, -0.17)
  const split = tier(0.16, 0.99, -0.06, 0.24), brow = tier(0.4, 0.72, 0.05, 0.2)
  cap(b, foot, p(0.18, kind ? -0.91 : -0.46, 0.13), shadow)
  band(b, belly, foot, i => i % 3 ? shadow : '#262941')
  band(b, split, belly, i => flint[(i + 1) % flint.length])
  band(b, brow, split, i => i === 1 ? iron : i === 2 ? cut : flint[i % flint.length])
  for (let i = 1; i < rim.length; i += 3) {
    const j = (i + 1) % rim.length
    const tongue = split[i].clone().lerp(belly[j], 0.65)
    const [x, z] = rim[i]
    const ledge = p(x * 1.04 - 0.09, 0.08, z * 1.1)
    b.tri(split[i], ledge, split[j], i === 1 ? iron : stone)
    b.tri(split[i], ledge, tongue, '#191c33')
    b.tri(tongue, ledge, split[j], shadow)
  }
  if (kind !== 2) {
    cap(b, brow, p(0.14, kind ? 0.62 : 0.28, 0.2), i => i < 3 ? '#a9795c' : flint[i % 5])
    return
  }
  const lip = tier(0.59, 0.51, 0.08, 0.08), wall = tier(0.58, 0.437, 0.07, 0.06)
  const floor = tier(0.32, 0.31, 0.11, 0)
  band(b, brow, lip, i => i < 3 ? '#a67960' : '#554859')
  band(b, lip, wall, i => i < 4 ? cut : '#786052')
  band(b, wall, floor, i => i < 5 ? shadow : iron)
  cap(b, floor, p(0.11, 0.32), '#13182a')
}

export function far(group, roll) {
  const b = new Batch(), spinner = new Batch()
  for (const [x, y, z, s, tilt, bank, type] of [
    [-34, -4.5, -52, 7.7, 0.89, 0.53, 2], [-46, -8, -66, 3.2, 0.2, 0.78, 1],
    [-42, 3, -57, 2, 1, -0.26, 0], [-32, 7, -68, 0.96, 0.28, -0.1, 1],
    [31, -15, -57, 6.3, 0.72, -0.55, 2], [33, -10, -45, 2.8, 0.17, 0.71, 1],
    [22, -9, -38, 1.05, 0.33, -0.29, 0], [52, -11, -63, 1.6, -0.6, -0.75, 1],
  ]) rock(b, roll, local(x, y, z, s, rot(tilt, 0.29, bank)), type)
  rock(spinner, roll, local(0, 0, 0, 3.3), 0)
  const slab = spinner.mesh()
  slab.position.set(-19, 3.8, -44)
  slab.rotation.x = 0.44
  group.add(b.mesh(), slab)
  return t => { slab.rotation.y = TAU * t / 100 }
}

// Pass a single rock at a time, low and on the outer side of a bend.
export const solitary = true

export function near(b, variant, roll) {
  const turn = [rot(-0.46, 0.2, 0.36), rot(0.24, 0.09, 0.71), rot(0.85, 0.33, -0.36)]
  rock(b, roll, local(0, -0.32, 0, variant === 2 ? 1.38 : 0.91, turn[variant]), variant)
}

export const road = {
  mean: '#4f464d', loop: '#4a5065', curb: ['#6c534d', '#564742'], base: shadow, joint: iron, trim: cut,

  lamp(b, p, wick) {
    lathe(b, p, 5, [
      [0.03, 0.52, shadow], [0.39, 0.41, stone], [0.84, 0.32, iron],
      [1.01, 0.48, wick], [1.44, 0.38, shadow], [1.57, 0.49, iron], [1.68, 0.31, stone],
    ])
  },

  pier(b, lights, p) {
    // Faulted monoliths held together with two bands of ochre metal.
    const level = (h, r, lean, jag) => ring(7, (t, i) => p(lean + r * Math.sin(t),
      h + jag * Math.cos(i * 5), r * Math.cos(t)))
    const base = level(-1.3, 1.52, 0, 0), seam = level(5.5, 1.25, 0.11, 1.1)
    const lip = level(5.75, 1.28, 0.14, 1.1), crown = level(11.9, 1.33, 0.29, 0.64)
    band(b, base, seam, i => flint[i % 5])
    band(b, seam, lip, shadow)
    band(b, lip, crown, i => flint[(i + 2) % 5])
    cap(b, crown, p(0.8, 13.18), iron)
    cap(b, base, p(0, -1.32), shadow)
    for (const h of [1, 8.18]) {
      b.rod(iron, p(0.08, h - 0.36), p(0.08, h + 0.35), 1.57, 1.59, 7)
      lights.rod(cut, p(0.08, h), p(0.08, h + 0.08), 1.61, 1.61, 7)
    }
    b.rod(stone, p(0.52, -1.14, 0.5), p(2.15, 6.8, 0.47), 1.02, 0.44, 5)
  },
}
