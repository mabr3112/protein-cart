import { Batch, rot, unlit } from '../art.js'
import { band, cap, lathe, local, ring } from './forms.js'

const night = '#090c20', shadow = '#1c1a37', glass = '#33345b', rim = '#464067'
const spectral = ['#bd394e', '#d46b3a', '#dcac48', '#36a37a', '#3988c3', '#514c98', '#9959ad']

// The narrow bevel is a single fixed hue. Everything else is unlit night
// or a broad dim face that won't flash as a shard passes the camera.
function tooth(b, p, color) {
  const foot = [p(-0.88, 0, -0.46), p(-1, 0, 0.34), p(-0.31, 0, 0.85),
    p(-0.15, 0, 0.91), p(0.94, 0, 0.15), p(0.62, 0, -0.72)]
  const cut = [p(-0.63, 0.41, -0.32), p(-0.72, 0.38, 0.3), p(-0.24, 0.54, 0.58),
    p(-0.13, 0.48, 0.62), p(0.51, 0.55, 0.16), p(0.56, 0.34, -0.46)]
  const planes = [night, shadow, color, glass, night, shadow]
  band(b, foot, cut, i => planes[i])
  cap(b, cut, p(-0.42, 1, 0.21), i => i === 3 ? shadow : planes[i])
  cap(b, foot, p(0.13, -0.08, -0.1), night)
}

export function far(group) {
  // Stage two rows on the same sightline, at unequal depths. The bend
  // moves the nearer row further across the painting than the second.
  const b = new Batch()
  const upper = [6.8, 3.3, 5.7, 4.2, 1.4, 5.6, 3.1], lower = [-0.8, 1.6, 3.4, -2.1, 0.37, 3.11, -1.6]
  for (let i = 0; i < 7; i++) {
    const x = 26 + 3.38 * i
    const a = local(x, 26, -42 + i * 0.47)
    const c = local(1.38 * x, -42, -58 + i * 0.65)
    tooth(b, (u, h, v) => a(u * 3.47 + h * (2.9 * Math.sin(i * 5)), h * (upper[i] - 26), v * 3.1), spectral[6 - i])
    tooth(b, (u, h, v) => c(u * 5.21 + h * (4.11 * Math.cos(i * 3)), h * (42 + lower[i]), v * 4.65), spectral[i])
  }
  group.add(b.mesh(unlit))
}

function socket(b, p) {
  const edge = ring(9, (t, i) => p(0.84 * Math.sin(t), i === 2 ? -0.33 : 0.02 * Math.sin(3 * t), 0.67 * Math.cos(t)))
  const heel = ring(9, t => p(0.62 * Math.sin(t), -0.48, 0.56 * Math.cos(t)))
  cap(b, edge, p(-0.05, 0.03), i => i % 3 === 1 ? rim : shadow)
  band(b, edge, heel, i => i % 2 ? night : glass)
  cap(b, heel, p(0.26, -0.76, 0.11), night)
}

export function near(b, variant) {
  socket(b, local())
  const shard = (x, z, tilt, w, height, bevel) => {
    const p = local(x, -0.22, z, 1, rot(0.04, 0.24, tilt))
    tooth(b, (u, h, v) => p(u * w, h * height, v * w), bevel)
  }
  if (variant === 0) {
    shard(0.23, -0.17, -0.19, 0.37, 1.39, '#74506c')
    shard(-0.26, 0.07, 0.11, 0.29, 1.15, '#74506c')
  } else if (variant === 1) {
    for (let i = -2; i < 3; i++) {
      if (i !== 1) shard(i * 0.17, Math.cos(i) * 0.22, i * -0.37, 0.21, 0.92 + 0.23 * Math.cos(i * 2.8), '#365988')
    }
  } else {
    shard(0.16, -0.09, 0.39, 0.41, 1.63, '#396661')
    shard(0.42, 0.19, -0.73, 0.23, 0.67, '#396661')
    shard(-0.13, 0.4, 0.05, 0.19, 0.41, '#396661')
  }
}

export const road = {
  mean: '#262e40', loop: '#414f79', curb: [glass, rim], base: night, joint: '#875572', trim: '#a67c8f',
  bands: spectral,

  lamp(b, p, wick) {
    lathe(b, p, 5, [
      [0.06, 0.41, night], [0.31, 0.46, glass], [0.97, 0.21, wick], [1.48, 0.41, wick], [2, 0.035, wick],
    ])
    for (const z of [-1, 1]) tooth(b, (u, y, v) => p(u * 0.21 + 0.27 * y, 0.18 + y * 1.99, z * 0.27 + v * 0.18), rim)
  },

  pier(b, lights, p) {
    tooth(b, (u, h, v) => p(u * 1.64 + h * 0.63, h * 16.8 - 1.23, v * 1.77), '#4a7b93')
    tooth(b, (u, h, v) => p(u * 1.16 + 1.18 + h * 1.86, h * 14.16 - 1.13, v * 1.16), '#806791')
    tooth(b, (u, h, v) => p(u * 0.94 - h * 1.23, h * 9.84 - 1.37, v * 1.38 + 0.12), '#94435c')
    // Seven pieces of the spectrum are caught in the side of each pier.
    for (let i = 0; i < 7; i++) {
      const h = 2.2 + i * 0.73, x = 0.17 * i
      lights.quad(p(x - 0.73, h, 1.29), p(x + 0.43, h - 0.62, 1.33),
        p(x + 0.36, h - 0.46, 1.33), p(x - 0.6, h + 0.33, 1.29), spectral[i])
    }
  },
}
