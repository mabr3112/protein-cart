import { Batch, rot } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'

const fluid = '#0a2830', shadow = '#194743', green = '#38746b', jade = '#68a38b'
const coral = '#ac6161', peach = '#dd9774', dusk = '#66445a'

// Five transverse ribs. The center is a narrow pinch in a broader, curled
// sheet, so its lit edge catches only a sliver of light between adjacent sacs.
function sac(b, p, warm) {
  const rim = warm ? peach : jade, side = warm ? coral : green
  const colors = [rim, side, side, warm ? dusk : shadow, shadow, fluid, fluid, fluid, shadow, side, side, rim]
  let prev
  for (const [x, y, h, w] of [[-1, 0.18, 0.143, 0.31], [-0.71, 0.077, 0.185, 0.49],
    [0, -0.07, 0.073, 0.59], [0.74, 0.04, 0.17, 0.45], [1.01, 0.17, 0.152, 0.28]]) {
    const next = ring(12, t => {
      const z = Math.sin(t)
      return p(x + 0.055 * z, y + h * Math.cos(t) + 0.078 * z * z, w * z + 0.18 * x * x)
    })
    if (!prev) cap(b, next, p(-1.16, 0.2, 0.13), i => colors[i])
    else band(b, prev, next, i => colors[i])
    prev = next
  }
  cap(b, prev, p(1.16, 0.19, 0.23), i => colors[i])
}

function vesicle(b, p, warm) {
  const rim = warm ? peach : jade
  let prev
  for (const [h, r, color] of [
    [0, 0.081, shadow], [0.14, 0.093, green], [0.29, 0.218, green], [0.47, 0.314, warm ? coral : green],
    [0.62, 0.327, warm ? coral : green], [0.77, 0.237, rim], [0.82, 0.18, warm ? coral : green],
  ]) {
    const next = ring(12, t => p(r * Math.cos(t) + h * 0.29, h + 0.06 * r * Math.cos(3 * t), 0.94 * r * Math.sin(t)))
    if (!prev) cap(b, next, p(), shadow)
    else band(b, prev, next, i => i === 6 || (i === 7 && h > 0.5) ? rim : i > 8 ? shadow : color)
    prev = next
  }
  cap(b, prev, p(0.23, 0.861), warm ? coral : green)
}

export function far(group) {
  const b = new Batch()
  for (const [x, y, z, s, tilt] of [[-38, -14.1, -48, 9.35, -0.27], [35, -8, -47, 10.1, 0.33]]) {
    for (let i = -1; i <= 1; i++) {
      const p = local(x - i * 0.117 * s, y + i * 0.42 * s, z + i * 0.079 * s,
        s * (1 + i * 0.083), rot(0.17, i * 0.15 - 0.23, tilt + 0.018 * i))
      sac(b, p, tilt > 0 ? i === 0 : i === 1)
    }
  }
  const b2 = new Batch()
  vesicle(b2, local(0, -3.2, 0, 7.94, rot(0, 0, -0.59)), false)
  const bud = b2.mesh()
  group.add(b.mesh(), bud)
  return t => {
    const a = TAU * t / 18
    bud.position.set(20.3 + Math.cos(a) * 1.17, 3.91 + Math.sin(a) * 1.25, -44)
  }
}

export function near(b, variant) {
  const p = local(0, 0, 0, 1, [rot(-0.74, 0.1, 0.29), rot(0.77, -0.35, -0.41), rot(0.46, 0.39, 0.22)][variant])
  sac(b, p, variant !== 0)
  sac(b, (x, y, z) => p(x * 0.86 - 0.12, y * 0.91 - 0.39, z + 0.078), variant === 0)
  if (variant === 2) {
    vesicle(b, (x = 0, y = 0, z = 0) => p(x + 0.56, 0.11 + y, 0.13 + z), true)
  } else if (variant === 1) {
    lathe(b, (x, y, z = 0) => p(x - 0.81 - y * 0.28, 0.18 + y, 0.11 + z), 9,
      [[0, 0.19, shadow], [0.22, 0.071, green], [0.39, 0.22, green], [0.53, 0.13, jade]])
  }
}

export const road = {
  mean: '#194c47', loop: '#32616c', curb: [green, '#437d71'], base: fluid, joint: coral, trim: peach,

  lamp(b, p, wick) {
    lathe(b, p, 7, [
      [0.04, 0.38, shadow], [0.4, 0.44, green], [0.65, 0.29, coral],
      [0.84, 0.083, peach], [1.01, 0.12, wick], [1.32, 0.41, wick],
      [1.55, 0.35, peach], [1.68, 0.18, coral],
    ])
  },

  pier(b, lights, p) {
    lathe(b, p, 10, [[-1.17, 1.12, fluid], [2, 0.91, shadow], [8, 0.69, green], [11.34, 1.28, coral]])
    for (let i = 0; i < 7; i++) {
      const r = 1.75 + 0.21 * Math.sin(2.6 * i)
      sac(b, (x, y, z) => p(x * r + 0.68, 0.31 + i * 1.74 + 3.63 * y + x * 0.3, z * 2.92), i % 3 === 0)
      lights.rod('#ffc795', p(0.34, 0.92 + i * 1.74, 0.96), p(0.66, 1.27 + i * 1.74, 0.89), 0.132, 0.21, 5)
    }
    vesicle(b, (x = 0, y = 0, z = 0) => p(1.38 + x * 3.9, 10.77 + y * 4.73, z * 3.9), true)
  },
}
