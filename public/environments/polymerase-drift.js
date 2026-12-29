import * as T from 'three'
import { Batch, rot } from '../art.js'
import { bases } from '../assets/bases.js'
import { doubleHelix, FORK_PERIOD } from './duplex.js'
import { ReplicationFork } from './replication-fork.js'
import { bases as pickups } from '../polymerase.js'
import { lathe, local } from './forms.js'

const V = T.Vector3
const indigo = '#192444', steel = '#386382', brass = '#bd8048', jade = '#49c5ba'
const rail = ['#52d5bf', '#eda556']
const atomColors = { C: '#74748a', N: '#548bdd', O: '#df736b' }

// Free bases have no sugar or phosphate. Show the CCD heavy atoms and
// individual double bonds. Rotate the completed molecules as rigid bodies.
function floatingBase(b, letter, x, y, z, size, rotation) {
  const { atoms, bonds } = bases[letter]
  const p = local(x, y, z, size, rotation)
  const points = atoms.map(([name, ...pos]) => {
    const v = p(...pos)
    const r = (name[0] === 'C' ? 0.41 : 0.38) * size
    b.ball(atomColors[name[0]], v.x, v.y, v.z, r, r, r, 0)
    return v
  })
  const normal = new V(0, 0, 1).applyQuaternion(rotation)
  for (const [i, j, order] of bonds) {
    const a = points[i], c = points[j]
    if (order === 1) b.rod('#a49cb0', a, c, size * 0.125, size * 0.125, 5)
    else {
      const d = c.clone().sub(a).cross(normal).setLength(size * 0.165)
      for (const s of [-1, 1]) b.rod('#c3b4b1', a.clone().addScaledVector(d, s),
        c.clone().addScaledVector(d, s), size * 0.081, size * 0.081, 4)
    }
  }
}

export function far(group) {
  const fork = new ReplicationFork()
  group.add(fork)
  return (time, aspect, intro) => {
    const t = time % FORK_PERIOD
    const phase = t * 2 * Math.PI / FORK_PERIOD
    const wide = T.MathUtils.smoothstep(aspect, 0.46, 1.77)
    const portrait = aspect <= 1
    group.position.x *= 0.08 + 0.15 * wide
    group.position.y *= 0.28
    if (intro) {
      fork.position.set(portrait ? -1 : aspect * 7.6, portrait ? 13 : 6, -42)
      fork.scale.setScalar(Math.min(1.04, aspect * (portrait ? 0.77 : 0.46)))
      fork.rotation.z = portrait ? -0.1 : -0.22
    } else {
      fork.position.set(1.6 * wide, 9.2, -42)
      fork.scale.setScalar(0.37 + 0.53 * wide)
      fork.rotation.z = -0.12 * wide
    }
    fork.rotation.x = 0.09 * Math.cos(phase)
    fork.rotation.y = 0.12 * Math.sin(phase)
    fork.position.y += 0.46 * Math.sin(phase)
    fork.update(t)
  }
}

export function near(b, variant) {
  if (variant === 0) {
    floatingBase(b, 'A', -0.32, 0.29, -0.08, 0.255, rot(0.16, 0.23, 1))
    floatingBase(b, 'T', 0.7, -0.39, 0.22, 0.168, rot(0.42, 0.1, -0.43))
  } else if (variant === 1) {
    floatingBase(b, 'C', -0.21, 0.15, 0.14, 0.387, rot(0.21, -0.22, -0.68))
  } else {
    floatingBase(b, 'G', 0, -0.71, 0, 0.225, rot(0.08, 0.11, 0.21))
  }
}

export const road = {
  mean: '#313b4e', loop: '#325977', curb: [steel, '#4d7b85'], base: indigo, joint: '#855054', trim: brass,

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.07, 0.39, indigo], [0.49, 0.22, steel], [0.91, 0.36, brass],
      [1, 0.34, wick], [1.32, 0.45, wick], [1.73, 0.19, jade], [1.94, 0.03, steel],
    ])
    for (const v of [-1, 1]) b.rod(brass, p(0, 0.72, v * 0.18), p(0, 1.43, v * 0.48), 0.13, 0.064, 5)
  },

  pier(b, lights, p, s) {
    lathe(b, p, 10, [[-1.36, 1.48, indigo], [0.7, 1.37, steel], [1.02, 1.24, brass], [1.27, 1.17, brass]])
    lathe(b, p, 10, [[8.11, 1.29, brass], [8.52, 1.37, indigo], [10.86, 1.38, brass],
      [11.41, 1.12, steel], [12.69, 0.57, jade], [13.52, 0.12, steel]])
    // Rotate the helical inlay to stand upright. Cancel the left pier's
    // reflection so both copies retain the same right-handed twist.
    const at = ([x, y, z]) => p(s * x * 0.119, 1.12 + z * 0.119, -y * 0.119)
    const pairs = doubleHelix('ATGCTAACTAGTTGCGACT', 0)
    for (const [i, pair] of pairs.entries()) {
      for (const [k, nt] of pair.entries()) {
        const a = at(nt[2])
        if (i) b.rod(rail[k], at(pairs[i - 1][k][2]), a, 0.23, 0.23, 7)
        lights.rod(pickups[nt[0]].color, a, at(nt[5]), 0.106, 0.085, 5)
      }
    }
  },
}
