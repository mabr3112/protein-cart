import * as T from 'three'
import { Batch, rot, unlit } from '../art.js'
import { lathe, local } from './forms.js'
import { readSurfaces } from './surfaces.js'

const petrol = '#12343e', teal = '#277273', mint = '#79d5b1', coral = '#d36e5c'
const gold = '#ffcb52', rose = '#ff7552', peach = '#ffbc87'
const V = T.Vector3

function strand(b, points, radius, color, segments) {
  const path = new T.CatmullRomCurve3(points)
  const tube = new T.TubeGeometry(path, segments, radius, 6)
  b.shape(tube, color, 0, 0, 0)
  tube.dispose()
  return path
}

// In 9R9O the growing chain runs N to C toward the tRNA. Extend only
// the free N end, with progressively more exposed peptide toward 3′.
function nascent(b, p, bound, size, i) {
  const tail = [[-7, 95, -50], [-10, 142, -68], [-28, 173, -60], [-64, 187, -34],
    [-82, 200, -2], [-68, 229, 21], [-33, 217, 39], [-26, 192, 51], [-56, 184, 71],
    [-78, 201, 88], [-65, 230, 109], [-21, 243, 96], [16, 215, 72]]
  const path = [...bound].reverse().concat(tail.slice(0, 5 + i * 4)).map(v => p(...v))
  const line = strand(b, path, size * 4.8, rose, path.length * 3)
  for (const [j, v] of line.getSpacedPoints(17 + i * 6).entries()) {
    const r = (j % 3 ? 7.3 : 8.5) * size
    b.ball(j % 3 ? rose : peach, ...v, r, r, r, 0)
  }
}

function polysome(data) {
  const { chains, traces } = readSurfaces(data, 2)
  const shells = chains.map(({ points, faces }) => {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(points, 3))
    geometry.setIndex(new T.BufferAttribute(faces, 1))
    geometry.computeVertexNormals()
    return geometry
  })
  const b = new Batch(), thread = new Batch()
  const message = [new V(-67, 8, -5), new V(-47, -6, -7)]
  const copies = [
    [-30, 4, -6, 0.055, rot(0.17, 0.12, 0.25)],
    [-12, 7.7, -12, 0.045, rot(-0.08, 0.1, -0.07)],
    [19.3, 0.03, 4, 0.059, rot(0.08, -0.38, -0.41)],
  ]
  for (const [i, [x, y, z, s, q]] of copies.entries()) {
    const p = local(x, y, z, s, q)
    b.shape(shells[0], '#ffad7e', x, y, z, s, s, s, q)
    b.shape(shells[1], '#3ebeb0', x, y, z, s, s, s, q)
    strand(b, traces.transfer.map(v => p(...v)), 3.4 * s, mint, 96)
    nascent(thread, p, traces.peptide, s, i)
    // Follow every measured phosphate. The exposed spans bow away
    // from the clefts before the thread enters the next small subunit.
    message.push(p(-111, -38, 21), ...traces.message.map(v => p(...v)), p(114, -35, 27))
    if (i === 0) message.push(new V(-21, 4, -2))
    if (i === 1) message.push(new V(3, 5.2, -5), new V(8, 7.8, 4))
  }
  for (const shell of shells) shell.dispose()
  message.push(new V(32, -9, 0), new V(43, 2, -9), new V(68, 3, -2))
  const line = strand(thread, message, 0.25, gold, 236)
  for (let j = 0; j < 108; j++) {
    const v = line.getPointAt((j + Math.floor(j / 3) * 0.45) / 124)
    thread.ball(j % 3 ? '#ffdb69' : '#ffae48', ...v, 0.34, 0.34, 0.34, 0)
  }
  return [b.mesh(), thread.mesh(unlit)]
}

export function far(group) {
  const chain = new T.Group()
  group.add(chain)
  new T.FileLoader().setResponseType('arraybuffer').load('./assets/ribosome.bin', data => {
    chain.add(...polysome(data))
  })
  return (t, aspect) => {
    const wide = T.MathUtils.smoothstep(aspect, 0.46, 1.76)
    group.position.x *= 0.09 + 0.29 * wide
    group.position.y *= 0.42
    chain.position.set(-2.1 * (1 - wide), 10.4 - 9.8 * wide + 0.5 * Math.sin(t * 0.32), -47)
    chain.scale.setScalar(0.37 + 0.63 * wide)
  }
}

// A folded tRNA silhouette with parallel stems, rounded elbows and
// a free acceptor end. Keep the high-contrast messenger on the horizon.
function transfer(b) {
  const p = local(0, 0.2, 0, 0.76, rot(0.1, -0.27, -0.47))
  const turn = [[-0.8, 0.62, 0.12], [0.07, 0.52, -0.16], [0.38, 0.69, -0.25],
    [0.51, 0.47, 0], [0.18, 0.11, 0.27], [0.39, -0.91, 0.19], [0.69, -1.06, 0.02],
    [0.86, -0.84, -0.04], [0.65, -0.23, -0.18], [0.45, 0.12, -0.29], [0.7, 0.6, -0.07],
    [0.66, 0.92, 0.16], [0.29, 1, 0.18], [-0.37, 0.83, 0.22], [-1.12, 0.86, 0]]
  strand(b, turn.map(v => p(...v)), 0.09, '#57a9a0', 46)
  for (let i = 0; i < 6; i++) {
    const x = -0.74 + i * 0.16, y = -0.79 + i * 0.15
    b.rod(teal, p(x, 0.59, 0.1), p(x, 0.85, 0.21), 0.037, 0.037, 4)
    b.rod(teal, p(0.19 - y * 0.22, y, 0.23), p(0.51 - y * 0.33, y, -0.13), 0.037, 0.037, 4)
  }
  b.ball('#c4826c', ...p(-1.18, 0.92, 0), 0.17, 0.15, 0.14)
}

export function near(b, variant, roll) {
  if (variant === 2) return transfer(b)
  if (variant === 1) {
    const p = local(0, -0.22, 0, 0.83)
    const trace = [[-1.3, 0.22, 0.26], [-0.66, 0.05, 0.33], [-0.32, 0.51, -0.28],
      [0.37, 0.29, -0.42], [0.52, -0.53, -0.05], [0.12, -0.6, 0.44], [-0.31, 0, 0.39],
      [-0.37, 0.94, 0.05], [0.22, 1.13, -0.18], [0.5, 0.55, 0.24], [0.03, 0.46, 0.73],
      [0.02, 0.03, 0.91], [0.65, 0.05, 0.63], [1.01, 0.12, -0.13]]
    const line = strand(b, trace.map(v => p(...v)), 0.089, '#a35f59', 48)
    for (const [j, v] of line.getSpacedPoints(28).entries()) {
      b.ball(j % 3 ? '#ba7068' : '#cc9276', ...v, 0.14, 0.15, 0.14, 0)
    }
    return
  }
  for (const sign of [-1, 1]) {
    const tint = sign === 1 ? '#b97968' : teal
    const r = sign === 1 ? 0.61 : 0.47
    const p = local(0, -0.16, 0, r, rot(-0.24, 0.28, 0.32))
    b.ball(tint, ...p(0, sign * 0.8), r, r * 0.71, r)
    for (let j = 0; j < 12; j++) {
      const t = j * Math.PI / 6, w = r * (0.34 + roll() * 0.28)
      b.ball(tint, ...p(0.77 * Math.sin(t), sign * (0.5 + roll() * 0.7), 0.79 * Math.cos(t)), w, w, w, 0)
    }
  }
}

export const road = {
  mean: '#274a41', loop: '#25635e', curb: ['#519583', '#b76f61'],
  base: petrol, joint: coral, trim: mint,

  lamp(b, p, wick) {
    b.rod(petrol, p(0, 0.1), p(0, 1.06), 0.42, 0.19, 6)
    b.rod(mint, p(0, 0.68), p(0, 0.77), 0.31, 0.28, 6)
    b.ball(teal, ...p(-0.17, 0.99), 0.46, 0.39, 0.42, 0)
    b.ball(coral, ...p(0.2, 1.62), 0.62, 0.5, 0.55, 0)
    b.rod(wick, p(0, 1.14), p(0, 1.47), 0.35, 0.41, 7)
  },

  pier(b, lights, p) {
    lathe(b, p, 8, [[-1.35, 1.52, petrol], [0.45, 1.41, coral], [0.84, 1.28, teal],
      [1.4, 0.86, petrol], [7.28, 0.95, teal], [8.14, 1.47, mint], [8.5, 1.41, petrol],
      [10.8, 1.24, teal], [11.4, 1.54, mint], [11.73, 1.1, mint]])
    for (const s of [-1, 1]) b.rod(teal, p(s * 0.68, 0.61, 0.52), p(s * 0.69, 8, 0.52), 0.22, 0.32, 6)
    for (let j = 0; j < 4; j++) {
      const h = 2 + j * 1.46
      for (let i = -1; i <= 1; i++) {
        const a = p(i * 0.44, h + i * 0.17, 0.97)
        lights.ball([mint, peach, coral][(i + j + 1) % 3], ...a, 0.19, 0.41, 0.15, 0)
      }
    }
    b.ball(teal, ...p(-0.21, 11.84), 1.29, 0.91, 1.21)
    b.ball(coral, ...p(0.41, 13.1), 1.72, 1.29, 1.57)
    lights.rod(mint, p(-0.46, 12.62, 1.01), p(0.86, 12.09, 1.16), 0.16, 0.16, 7)
  },
}
