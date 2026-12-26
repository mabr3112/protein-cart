import { Color } from 'three'
import { Batch, rot } from '../art.js'
import { band, cap, drift, local, ring } from './forms.js'

const deep = '#101a3a', ice = '#235375', frost = '#afd6e4', split = '#4e91a3'

// A crust, a band of trapped air, then dark ice tapering to a ragged keel.
function raft(b, roll, p, cut = false, keel = 0.8) {
  const rim = ring(7, t => {
    const r = 0.84 + roll() * 0.24
    return [Math.sin(t) * r, Math.cos(t) * r * 0.78, roll()]
  })
  if (cut) rim.splice(1, 0, [0.09, 0.13, 0.6], [0.36, 0.72, 0.2])
  const layer = (r, h, jag) => rim.map(([x, z, k]) => p(x * r, h + jag * k, z * r))
  const top = layer(0.96, 0, 0.05), lip = layer(1, -0.035, 0.02)
  const crack = layer(0.95, -0.13, -0.11), base = layer(0.79, -0.28, -0.15)
  cap(b, top, p(0, 0.025), i => ['#5b87ac', '#487599', '#6d99b2'][i % 3])
  band(b, top, lip, i => i % 3 === 1 ? '#80b4c6' : frost)
  band(b, lip, crack, i => cut && i < 2 ? '#284362' : i % 2 ? '#34748e' : split)
  band(b, crack, base, i => i % 3 ? ice : '#223860')
  cap(b, base, p(-0.15, -keel), deep)
  for (let i = 0; i < rim.length; i++) {
    const [x, z, k] = rim[i]
    if (cut && i === 1) continue
    const tip = p(x * 0.69 - 0.09, -keel * (0.85 + k * 0.69), z * 0.65)
    const mid = base[i].clone().lerp(base[(i + 1) % rim.length], 0.6)
    b.tri(crack[i], tip, mid, i % 2 ? '#183455' : '#1f4063')
    const back = base[(i + rim.length - 1) % rim.length]
    b.tri(crack[i], back, tip, deep)
    b.tri(back, p(0, -0.4), tip, deep)
    b.tri(mid, tip, p(0, -0.4), '#121e3d')
    if (k > 0.58) {
      const start = top[i].clone().lerp(top[(i + 1) % rim.length], 0.24)
      b.tri(start, start.clone().lerp(top[i], 0.17), p(x * 0.3, 0.066, z * 0.22), '#9bc4d6')
    }
  }
}

export function far(group, roll) {
  const b = new Batch()
  for (const [x, y, z, size, pitch, bank, cut, keel] of [
    [-49, -10, -63, 12, 0.18, 0.11], [-19, -10, -60, 9.2, 0.04, -0.14],
    [37, -14, -57, 8, 0.22, -0.18], [22, -10, -34, 6, 0.22, -0.13],
    [-26, -6.4, -39, 10.1, 0.26, 0.92, false, 1.21],
    [-9, -11.2, -31, 12.6, 0.17, 0.09, true],
  ]) raft(b, roll, local(x, y, z, size, rot(pitch, -0.3, bank)), cut, keel)
  group.add(b.mesh())
  return drift(group, roll, [-11, -11, -27], [2, 7, 1], '#bddbec')
}

function soundingPole(b) {
  const p = local()
  const bronze = '#a76945', brass = '#da9c5e', iron = '#202c45'
  const joint = p(0.08, 0.76), elbow = p(-0.07, 1.13), hook = p(0.39, 1.24)
  b.rod(iron, p(0, -0.06), p(0, 0.17), 0.19, 0.12)
  b.rod(brass, p(0, 0.14), p(0, 0.18), 0.14, 0.14)
  b.rod(bronze, p(), joint, 0.084, 0.05, 6)
  b.rod(bronze, joint, elbow, 0.06, 0.052, 6)
  b.rod(iron, joint, p(0.28, 1.21), 0.021, 0.021, 5)
  b.rod(iron, p(-0.25, 1.08), hook, 0.046, 0.033, 6)
  b.rod(brass, joint, p(0.085, 0.81), 0.081, 0.075, 6)
  for (let i = 0; i < 4; i++) {
    const h = 0.26 + 0.093 * i
    b.rod('#e0b78b', p(h * 0.105, h), p(h * 0.105, h + 0.019), 0.08 - i * 0.003)
  }
  const lamp = (h, dx = 0) => p(0.36 + dx, h)
  b.rod(brass, lamp(1.05), lamp(1.25), 0.028)
  b.rod(iron, lamp(1.04), lamp(1.16), 0.185, 0.054)
  b.rod(brass, lamp(1.02), lamp(1.05), 0.177, 0.19)
  b.rod(new Color('#ffbb78').multiplyScalar(2.4), lamp(0.84), lamp(1.02), 0.081, 0.11, 6)
  for (const s of [-1, 1]) b.rod(iron, lamp(0.84, 0.09 * s), lamp(1.04, 0.13 * s), 0.013, 0.013, 4)
  b.rod(bronze, lamp(0.79), lamp(0.85), 0.063, 0.118, 6)
}

export function near(b, variant, roll) {
  if (variant === 0) {
    raft(b, roll, local(-0.62, 0, 0, 0.72, rot(0.06, -0.46, 0.23)), true)
    raft(b, roll, local(0.65, 0.07, -0.14, 0.68, rot(0.3, 0.29, -0.31)))
  } else if (variant === 1) {
    for (let i = 0; i < 4; i++) {
      raft(b, roll, local(i * 0.4 - 0.63, -0.1, -i * 0.11, [0.46, 0.82, 0.57, 0.67][i],
        rot(0.15, -0.35, 1.25 - i * 0.63)), false, 0.55)
    }
  } else {
    raft(b, roll, local(), true)
    soundingPole(b)
  }
}

export const road = {
  mean: '#1d6e85', loop: '#326990', curb: ['#6b9db3', '#557f9d'],
  base: '#153255', joint: '#43849c', trim: frost,

  lamp(b, p, wick) {
    b.rod(ice, p(0, 0.06), p(0.13, 1.04), 0.52, 0.29, 5)
    b.rod(split, p(0.25, 0.11), p(0.67, 1.96), 0.37, 0.06, 4)
    b.rod('#a96b4a', p(0, 0.94), p(0, 1.09), 0.39, 0.32, 6)
    b.rod(wick, p(0, 1.09), p(0, 1.68), 0.24, 0.33, 6)
    b.rod('#643f43', p(0, 1.68), p(0.11, 1.93), 0.49, 0.13, 6)
  },

  pier(b, lights, p) {
    const foot = p(0, -1.3)
    b.rod(ice, foot, p(0, 11), 1.44, 1.08, 6)
    for (const [x, z, h, lean] of [[0, 0.1, 15, 0.56], [0.83, -0.5, 12, 1.65], [-0.42, 0.7, 7.5, -0.08]]) {
      const rim = ring(5, t => p(x + Math.sin(t) * 0.81 + lean * 0.64, h * 0.66, z + Math.cos(t) * 0.8))
      cap(b, rim, p(x, -1.15, z), i => [ice, split, '#347593', ice, '#32658a'][i])
      cap(b, rim, p(x + lean, h, z - 0.25), i => i % 2 ? frost : '#75b5ca')
    }
    b.rod('#a56844', p(0, 0.8), p(0, 1.2), 1.57, 1.53)
    b.rod('#a56844', p(0, 7.72), p(0, 8.44), 1.46, 1.65)
    lights.rod('#9fdbeb', p(0, 1.2), p(0, 1.34), 1.47, 1.44)
    for (const [x, len] of [[-1.6, 1.9], [-2.2, 1.2], [-2.8, 0.68]]) {
      b.rod('#79afca', p(x, 8.18), p(x - 0.13, 8.18 - len), 0.42, 0.02, 4)
    }
  },
}
