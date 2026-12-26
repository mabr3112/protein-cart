import * as T from 'three'
import { Batch, rot } from '../art.js'
import { bases } from '../assets/bases.js'
import { doubleHelix, readComplex } from './duplex.js'
import { band, cap, lathe, local } from './forms.js'

const V = T.Vector3
const indigo = '#192444', steel = '#386382', brass = '#bd8048', jade = '#49c5ba'
const rail = ['#52d5bf', '#eda556']
const baseColors = { A: '#fbce75', T: '#7fa0f0', G: '#eb8082', C: '#90deb8' }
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

function backbone(b, strand, color) {
  // Follow P → C4' in 5' to 3' order. Soften the zigzag into one ribbon.
  const path = strand.flatMap(n => [new V(...n[1]), new V(...n[2])])
  const curve = new T.CatmullRomCurve3(path.map((v, i) => v.clone().multiplyScalar(0.52)
    .addScaledVector(path[i - 1] ?? v, 0.24).addScaledVector(path[i + 1] ?? v, 0.24)))
  const geo = new T.TubeGeometry(curve, path.length, 1.57, 8)
  b.shape(geo, color, 0, 0, 0)
  geo.dispose()
}

// A flattened plate for each base reaches from the sugar to its actual
// pairing edge. The longer halves of the rungs are the purines A and G.
function plate(b, [letter, , c4, c1, major, middle, minor]) {
  const sugar = new V(...c4), neck = new V(...c1)
  const a = new V(...major), m = new V(...middle), c = new V(...minor)
  const shoulder = neck.clone().lerp(a, 0.27).addScaledVector(a.clone().sub(c), 0.49)
  const side = m.clone().sub(neck).cross(c.clone().sub(a)).setLength(0.78)
  const outline = [sugar, shoulder, a, m, c, neck]
  const top = outline.map(v => v.clone().add(side))
  const bottom = outline.map(v => v.clone().sub(side))
  const color = baseColors[letter]
  band(b, bottom, top, color)
  for (const rim of [top, bottom]) cap(b, rim, rim[1].clone().lerp(rim[4], 0.5), color)
}

function pairing(b, [a, c]) {
  const count = a[0] === 'A' || a[0] === 'T' ? 2 : 3
  for (let k = 4; k < 4 + count; k++) {
    b.rod('#e8d5a5', new V(...a[k]), new V(...c[k]), 0.23, 0.23, 4)
  }
}

function duplex(b, pairs, tail = []) {
  backbone(b, [...tail, ...pairs.map(pair => pair[0])], rail[0])
  backbone(b, pairs.map(pair => pair[1]).reverse(), rail[1])
  for (const nt of tail) plate(b, nt)
  for (const pair of pairs) {
    for (const nt of pair) plate(b, nt)
    pairing(b, pair)
  }
}

// Human polymerase δ (A–D), trimeric PCNA (E–G) and the DNA they bind
// share a single frame from PDB 6TNY. Only extend the exposed duplex.
function holoenzyme(buffer) {
  const { chains, dna } = readComplex(buffer)
  const paint = ['#dc845b', '#a86480', '#a885ba', '#e4aa74', '#3c8b9b', '#62bec2', '#398aaa']
  const b = new Batch()
  for (const [i, { points, faces }] of chains.entries()) {
    const vertices = Array.from({ length: points.length / 3 }, (_, k) => new V().fromArray(points, 3 * k))
    for (let j = 0; j < faces.length; j += 3) {
      b.tri(vertices[faces[j]], vertices[faces[j + 1]], vertices[faces[j + 2]], paint[i])
    }
  }
  duplex(b, dna.bound.concat(doubleHelix('CATTCGATCGGTCAACTGATTCTGCACTGAGTCGATTCCGTACGAT', 1)), dna.tail)
  // Incoming dTTP is paired but not covalently joined to the blocked primer.
  plate(b, dna.incoming)
  pairing(b, [dna.tail.at(-1), dna.incoming])
  const phosphates = [dna.incoming[2], dna.incoming[1], ...dna.phosphates]
  for (let i = 1; i < phosphates.length; i++) {
    b.rod(brass, new V(...phosphates[i - 1]), new V(...phosphates[i]), 0.72)
    b.ball(rail[1], ...phosphates[i], 1, 1, 1, 0)
  }
  return b.mesh()
}

export function far(group) {
  const complex = new T.Group()
  complex.rotation.set(1.02, -0.07, -0.17)
  new T.FileLoader().setResponseType('arraybuffer').load('./assets/polymerase.bin', data => {
    complex.add(holoenzyme(data))
  })

  const b = new Batch()
  duplex(b, doubleHelix('GATCTAGCCTAGTTGACCGTGTGCTCCAGTCGACTTAGCCATGGTGTCTACGTAGT', -28))
  const helix = b.mesh()
  const direction = new V(0.36, 0.92, -0.12).normalize()
  const axis = new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), direction)
  const dust = new Batch()
  floatingBase(dust, 'G', -8.6, 12.5, -46, 1.24, rot(0.3, -0.28, 0.32))
  floatingBase(dust, 'T', 10.1, 6.7, -39, 0.89, rot(0.53, 0.3, -0.65))
  floatingBase(dust, 'C', 30.1, -6.5, -41, 1.19, rot(-0.2, 0.39, 0.44))
  floatingBase(dust, 'A', -33, -10.1, -37, 1.2, rot(-0.38, 0.11, 0.83))
  const fragments = dust.mesh()
  group.add(complex, helix, fragments)
  return (t, aspect) => {
    const wide = T.MathUtils.smoothstep(aspect, 0.48, 1.72)
    group.position.x *= 0.18 + 0.48 * wide
    complex.scale.setScalar(0.089 + 0.096 * wide)
    complex.position.set(-5.3 - 13.6 * wide, 2.4 - 6.6 * wide, -41)
    helix.position.set(6.7 + 15.3 * wide, 0, -40)
    helix.scale.setScalar(0.328 + 0.122 * wide)
    helix.quaternion.copy(axis)
    helix.rotateZ(t * 0.062)
    fragments.position.y = Math.sin(t * 0.27) * 1.35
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
        lights.rod(baseColors[nt[0]], a, at(nt[5]), 0.106, 0.085, 5)
      }
    }
  },
}
