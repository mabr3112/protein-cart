import { Batch, rot, unlit } from '../art.js'
import { TAU } from '../track.js'
import { band, cap, lathe, local, ring } from './forms.js'
import { waterfalls } from './islands.js'

const dark = '#102434', deep = '#123940', teal = '#12504d', jade = '#357668'
const bark = '#543344', lichen = '#477764', blush = '#d3919c', wine = '#8b435b', rock = '#464258'

// A central crease under the rib, a bite out of one side and a turned tip.
function leaf(b, p, left = teal, right = jade) {
  const root = p(), mid = p(0.43, 0.26), end = p(0.77, 0.23), tip = p(1.05, -0.02, 0.08)
  const a = p(0.28, 0.27, -0.17), c = p(0.68, 0.33, -0.21), d = p(0.91, 0.2, -0.1)
  b.tri(root, mid, a, right)
  b.quad(a, mid, end, c, right)
  b.quad(c, end, tip, d, left)
  const e = p(0.29, 0.31, 0.26), f = p(0.57, 0.32, 0.28)
  const g = p(0.67, 0.28, 0.22), split = p(0.61, 0.27, 0.056)
  b.tri(root, e, mid, left)
  b.quad(e, f, split, mid, left)
  b.tri(mid, split, end, right)
  b.tri(end, split, g, left)
  b.quad(end, g, p(0.94, 0.16, 0.17), tip, right)
  b.tri(root, mid, p(0.45, 0.286, -0.036), right)
}

function fan(b, p, size) {
  for (let i = 0; i < 5; i++) {
    const pose = rot(0, i * 2.45, i * 0.23 - 0.4)
    const v = local(0, 0, 0, size * (1 - 0.052 * i), pose)
    leaf(b, (...args) => {
      const q = v(...args)
      return p(q.x, q.y, q.z)
    }, i < 2 ? deep : teal, i < 2 ? teal : jade)
  }
}

function bud(b, p) {
  const profile = (r, h) => ring(9, t => p(Math.sin(t) * r - h * h * 0.23, h, r * Math.cos(t)))
  const base = profile(0.082, 0), heart = profile(0.37, 0.29), lip = profile(0.27, 0.61)
  band(b, base, heart, i => i % 3 ? wine : teal)
  band(b, heart, lip, i => i % 3 ? blush : wine)
  cap(b, lip, p(-0.2, 0.94, -0.12), i => i % 3 ? '#f6c2bf' : blush)
  cap(b, base, p(0, -0.08), deep)
}

function canopy(b, roll, x, y, z, s) {
  const p = local(x, y, z, s)
  b.rod(dark, p(-0.11, -2.04), p(0.22, -0.94), 0.22 * s, 0.16 * s, 7)
  b.rod(deep, p(-0.19, -4.9), p(-0.11, -2.04), 0.4 * s, 0.22 * s, 7)
  for (const sign of [-1, 1]) {
    const elbow = p(sign * 0.58, -2.27, 0.19)
    b.rod(dark, p(-0.09, -1.73), elbow, 0.114 * s, 0.075 * s, 5)
    b.rod(deep, elbow, p(sign * 0.83, -4.66, 0.14), 0.078 * s, 0.026 * s, 5)
  }
  b.rod(bark, p(0.22, -0.96), p(0, -0.14), 0.16 * s, 0.12 * s, 7)
  for (const [u, h, r] of [[-0.64, -0.17, 0.61], [0.71, 0.07, 0.57], [-0.08, 0.29, 0.82]]) {
    b.rod(dark, p(0.15, -0.79), p(u, h), s * 0.094, s * 0.045, 6)
    const rim = ring(15, t => p(u + Math.sin(t) * r * (0.89 + 0.28 * roll()), h + roll() * 0.11, Math.cos(t) * r))
    const top = rim.map(a => a.clone().lerp(p(u, h + 0.48), 0.4))
    cap(b, top, p(u, h + 0.27), jade)
    band(b, rim, top, i => i % 3 ? teal : deep)
    cap(b, rim, p(u, h - 0.19), dark)
    for (let i = 0; i < 6; i++) {
      const a = top[i * 2]
      b.ball(i % 2 ? '#235a50' : '#204f4c', a.x, a.y, a.z, 0.32 * s, 0.13 * s, s * 0.26, 0)
    }
    for (let i = 0; i < 4; i++) {
      const v = rim[i * 3]
      b.rod(deep, v, v.clone().add(p(0.047, -0.25 - roll() * 0.64).sub(p())), s * 0.019, s * 0.004, 4)
    }
  }
}

function drowned(b, lights, x, y, z, s) {
  const p = local(x, y, z, s)
  lathe(b, p, 8, [
    [0, 0.17, rock], [0.16, 0.19, bark], [0.25, 0.23, wine], [0.73, 0.027, '#bc805c'], [0.83, 0.008, bark],
  ])
  lights.rod('#e39553', p(0, 0.02, 0.185), p(0, 0.11, 0.19), s * 0.025)
  // Broken glints of water beside each base, then the reflected roof.
  for (let i = -3; i < 7; i++) {
    const w = 0.35 + Math.cos(i * 3.74) * 0.31, h = i * 0.053
    const u = Math.sin(i * 4.1) * 0.23
    lights.quad(p(u - w, 0, h), p(u + w * 0.7, 0, h), p(u + w, 0, h + 0.033),
      p(u - w * 0.7, 0, h + 0.037), i % 2 ? '#286685' : '#164865')
  }
  for (let i = 0; i < 8; i++) {
    const a = 0.11 + i * 0.105, w = 0.18 - i * 0.018
    const u = Math.sin(i * 6.97) * 0.046
    lights.quad(p(u - w, 0.007, a), p(u + w, 0.007, a), p(u + w, 0.007, a + 0.067),
      p(u - w, 0.007, a + 0.067), i === 2 ? '#915b4d' : '#20384c')
  }
}

export function far(group, roll) {
  const b = new Batch(), lights = new Batch(), fronds = new Batch()
  for (const pos of [[-57, 5, -63, 10.1], [-30, -0.4, -40, 6.2], [-19, -9, -52, 5.2],
    [21, -11, -47, 5.9], [42, -4.1, -52, 8], [48, 4, -41, 6.6], [60, 9.2, -68, 8]]) {
    canopy(b, roll, ...pos)
  }
  drowned(b, lights, -18.3, -9.4, -34, 8.5)
  drowned(b, lights, 26.1, -12, -38, 6.7)
  fan(fronds, local(), 4.9)
  const cluster = fronds.mesh()
  cluster.position.set(-25.5, 0.3, -38.6)
  const p = local(-28.5, 0.13, -35.8)
  const stream = waterfalls([p(), p(1.06), p(0.93, -18, 1.04), p(-0.1, -18, 0.9),
    p(-0.6), p(-0.39), p(-0.44, -14, 0.95), p(-0.68, -14, 0.82)])
  group.add(b.mesh(), lights.mesh(unlit), stream, cluster)
  return t => {
    stream.material.uniforms.time.value = t
    cluster.rotation.z = 0.068 * Math.sin(t * TAU / 10) - 0.15
  }
}

export function near(b, variant, roll) {
  const p = local()
  lathe(b, p, 9, [[-0.98, 0.16, dark], [-0.47, 0.33, bark], [0.04, 0.27, deep], [0.25, 0.16, teal]])
  for (let i = 0; i < 7; i++) {
    const t = TAU * i / 7, reach = 0.64 + roll() * 0.29
    const q = (r, h, d = 0) => p(r * Math.cos(t + d), h, r * Math.sin(t + d))
    const elbow = q(reach * 0.86, -0.27), toe = q(reach, -0.88 - roll() * 0.46)
    b.rod(bark, q(0.05, 0.1), elbow, 0.16, 0.091, 5)
    b.rod(dark, elbow, toe, 0.092, 0.012, 5)
    b.tri(q(0.2, 0.24), elbow, q(0.16, -0.62, 0.19), i % 2 ? '#704658' : deep)
    if (i > 3) continue
    for (const side of [-1, 1]) {
      const v = j => q(reach * 0.8, -0.27 - j * 0.091, 0.089 * Math.cos(j) * side)
      for (let j = 0; j < 8; j++) b.rod(j % 3 ? teal : lichen, v(j), v(j + 1), 0.019, 0.016, 4)
    }
  }
  fan(b, local(-0.1, 0.12), 0.93)
  if (variant === 2) {
    b.rod(lichen, p(), p(0.17, 0.59), 0.063, 0.034, 6)
    bud(b, local(0.17, 0.53, 0, 0.72, rot(0, 0.2, -0.67)))
  } else if (variant === 1) {
    const rim = ring(10, (t, i) => p(0.38 * Math.sin(t), i === 3 ? 0.41 : 0.59, 0.38 * Math.cos(t)))
    band(b, ring(10, t => p(0.28 * Math.sin(t), 0, 0.28 * Math.cos(t))), rim, rock)
    cap(b, rim, p(0, 0.55), '#65858a')
  } else {
    lathe(b, p, 10, [[0.08, 0.16, teal], [0.31, 0.34, jade], [0.41, 0.41, '#659fb9']])
  }
}

export const road = {
  mean: '#1c4645', loop: '#335c67', curb: ['#497068', '#34625d'], base: dark, joint: '#87534a', trim: '#e29975',

  lamp(b, p, wick) {
    b.rod(bark, p(0, 0.04), p(0, 1.2), 0.29, 0.15, 5)
    lathe(b, p, 6, [[0.77, 0.24, teal], [1.09, 0.4, wick], [1.53, 0.33, blush], [1.94, 0.046, wine]])
    for (const s of [-1, 1]) b.tri(p(0, 0.54), p(0, 0.97, 0.3 * s), p(0, 1.46, 0.68 * s), jade)
  },

  pier(b, lights, p) {
    lathe(b, p, 8, [
      [-1.4, 1.46, dark], [2.4, 1.18, bark], [8.14, 0.92, lichen], [9.07, 1.36, deep], [11.4, 1.43, teal],
    ])
    for (const s of [-1, 1]) {
      const vine = h => p(1.26 * Math.sin(0.88 * h) * s, h, 1.23 * Math.cos(h * 0.88) * s)
      for (let i = 0; i < 16; i++) b.rod(teal, vine(i * 0.7), vine(i * 0.7 + 0.7), 0.18, 0.165, 5)
      b.rod(bark, p(0.1, 4, s * 0.44), p(1.9, -1.12, s * 0.92), 0.54, 0.22, 6)
    }
    const crown = (x, y, z) => p(x, 11.09 + y, z)
    fan(b, crown, 4.36)
    bud(b, (x = 0, h = 0, z = 0) => p(x * 2.95 + 0.61 * h, 11.31 + h * 3.84, z * 2.95))
    for (const h of [2.72, 5.43, 8.14]) {
      lights.rod('#ffbb78', p(0, h, 1.19), p(0, h + 0.71, 1.18), 0.14, 0.08, 5)
      leaf(b, (x = 0, y = 0, z = 0) => p(0.76 + x * 2.26, h + y * 2.54, z * 2.58 + 0.17))
    }
  },
}
