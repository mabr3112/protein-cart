import * as T from 'three'
import { Batch, glow, halo, rot, unlit } from '../art.js'
import { molecule } from '../molecule-art.js'
import { smooth, TAU } from '../track-math.js'
import { band, lathe, local } from './forms.js'
import { readSurfaces } from './surfaces.js'

const V = T.Vector3
const plum = '#43254e', rose = '#ad4467', blush = '#ed8881', honey = '#ffbc71'
const mint = '#c1ffc5', orange = '#ff9228'
const axis = new V(0, 1, 0)

// A cutaway at the curved crest of the inner membrane. The two rows of
// lipid heads face the matrix and the interior of the crista respectively.
function membrane(b, p, size, n) {
  const stripe = [plum, rose, '#ce5272', blush, '#6d2855', rose, plum, plum]
  let prev
  for (let i = -n; i <= n; i++) {
    const x = i * 0.21, y = -0.24 * x * x + 0.06 * Math.sin(x * 3)
    const at = (h, z) => p(x, y + h, z + Math.sin(x * 1.7) * 0.15)
    const rim = [at(-0.02, -2.7), at(0.13, -0.8), at(0.11, 0.18), at(-0.06, 0.65),
      at(-0.22, 0.72), at(-0.59, 0.67), at(-0.77, 0.36), at(-0.98, -2.7)]
    if (prev) band(b, prev, rim, j => stripe[j])
    for (const j of [3, 5]) {
      const color = j === 3 ? (i % 3 ? blush : honey) : '#c45778'
      b.ball(color, ...rim[j], size * 0.12, size * 0.13, size * 0.11, 0)
      const end = j === 3 ? -0.32 : -0.34
      for (const dx of [-0.047, 0.047]) {
        const tail = (u, h) => p(x + dx + u, y + h, 0.76 + Math.sin(x * 1.7) * 0.15)
        const h = j === 3 ? -0.09 : -0.59
        b.quad(tail(-0.02, h), tail(0.02, h), tail(0.047, end), tail(0.01, end), '#ab4a63')
      }
    }
    prev = rim
  }
}

// Two batches keep the catalytic head and the peripheral stalk still
// while the c-ring and central stalk turn as a unit.
function synthase(data) {
  const { chains, traces } = readSurfaces(data, 8)
  const fixed = new Batch(), moving = new Batch()
  const colors = ['#62aede', '#ff9362', '#c68cd5', '#b7557a', '#fff483', '#ffbe3c', '#79ffdd', '#238eb6']
  for (const [i, { points, faces }] of chains.entries()) {
    const b = i < 4 ? fixed : moving
    const vertices = Array.from({ length: points.length / 3 }, (_, j) => new V().fromArray(points, 3 * j))
    for (let k = 0; k < faces.length; k += 3) {
      b.tri(vertices[faces[k]], vertices[faces[k + 1]], vertices[faces[k + 2]], colors[i])
    }
  }
  return {
    head: fixed.mesh(), rotor: moving.mesh(), sites: traces.map(v => new V(...v)),
    adp: reactant('ADP', 2.98, '#80ff95', mint),
    pi: reactant('PO4', 5.65, '#ff7624', orange),
    atp: reactant('ATP', 2.62, '#81ff9a'),
  }
}

function reactant(code, scale, color, tint) {
  const b = new Batch(unlit)
  molecule(b, code, scale, color, true, tint)
  const mesh = b.mesh()
  mesh.add(halo(color, code === 'PO4' ? 34 : 62, 0.65))
  return mesh
}

// A short taper of light follows the released ATP across the matrix.
function wake() {
  const geometry = new T.BufferGeometry()
  const position = new T.Float32BufferAttribute(new Float32Array(16 * 3), 3)
  geometry.setAttribute('position', position)
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const f = (1 - i / position.count) ** 2
    colors.push(0.22 * f, f, 0.45 * f)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const points = new T.Points(geometry, new T.PointsMaterial({ size: 2.2, vertexColors: true, map: glow,
    transparent: true, blending: T.AdditiveBlending, depthWrite: false }))
  points.frustumCulled = false
  return points
}

function motor(root, model, side) {
  const head = model.head.clone(), rotor = model.rotor.clone()
  const yaw = side < 0 ? -0.66 : 0.69
  head.rotation.y = yaw
  const sites = model.sites.map(p => p.clone().applyAxisAngle(axis, yaw))
  const adp = model.adp.clone(), pi = model.pi.clone(), atp = model.atp.clone()
  const sparks = wake(), trail = sparks.geometry.attributes.position
  root.add(head, rotor, adp, pi, atp, sparks)
  const point = new V()

  // Aim for the nucleotide positions in the three beta pockets of 6ZPO.
  // Show binding, tight binding and release one step apart, in slow motion.
  return seconds => {
    const turns = seconds / 1.64
    const step = Math.floor(turns), f = turns - step
    rotor.rotation.y = yaw + (step + smooth(0.34, 0.95, f)) * TAU / 3
    const target = sites[step % 3], source = sites[(step + 1) % 3]
    const approach = 1 - smooth(0.06, 0.93, f)
    for (const m of [adp, pi]) {
      const sign = m === adp ? -1 : 1
      m.position.copy(target)
      m.position.x += approach * (target.x * 1.24 - side * (91 + sign * 29))
      m.position.y += (41 + 24 * sign) * approach
      m.position.z += approach * (target.z * 1.25 + 64)
      m.rotation.set(0.32 * Math.sin(turns * 4), 0.46 * Math.cos(turns * 6), sign * (0.32 + approach))
      m.scale.setScalar(smooth(0, 0.12, f) * smooth(0.91, 0.7, f))
    }

    // Clear the pocket radially before the product sweeps across the track.
    function flight(v, t) {
      const out = smooth(0, 0.34, t)
      v.copy(source)
      v.x += 1.35 * source.x * out - side * 550 * t * t
      v.y += 7 * out + 27 * Math.sin(Math.PI * t) - 11 * t * t
      v.z += 1.1 * source.z * out + 120 * t
    }
    flight(atp.position, f)
    atp.scale.setScalar(smooth(0, 0.18, f) * smooth(1, 0.89, f))
    atp.rotation.set(f * 4, 0.45 * Math.sin(9 * f), f * 5)
    sparks.visible = f > 0.18 && f < 0.99
    if (sparks.visible) {
      for (let i = 0; i < trail.count; i++) {
        flight(point, f - 0.009 * (1 + i))
        trail.setXYZ(i, point.x, point.y, point.z)
      }
      trail.needsUpdate = true
    }
  }
}

export function far(group) {
  const folds = [-1, 1].map(side => {
    const fold = new T.Group(), b = new Batch()
    membrane(b, local(0, 0, 0, 74), 74, 20)
    fold.add(b.mesh())
    fold.rotation.set(0.09, 0, -side * 0.23, 'ZXY')
    group.add(fold)
    return fold
  })
  let motors = []
  new T.FileLoader().setResponseType('arraybuffer').load('./assets/synthase.bin', data => {
    const model = synthase(data)
    motors = folds.map((fold, i) => motor(fold, model, i ? 1 : -1))
  })
  return (t, aspect) => {
    const wide = smooth(0.46, 1.76, aspect)
    group.position.x *= 0.08 + 0.24 * wide
    group.position.y *= 0.42
    const [left, right] = folds
    left.scale.setScalar(0.071 + 0.049 * wide)
    left.position.set(-4.3 - 16 * wide, -0.75 - 6.45 * wide, -43)
    right.scale.setScalar(0.061 + 0.045 * wide)
    right.position.set(16 + 7 * wide, -4.2, -46)
    motors[0]?.(t)
    motors[1]?.(t + 2.39)
  }
}

export function near(b, variant) {
  const q = [rot(-0.4, 0.58, 0.46), rot(0.27, -0.62, -0.76), rot(0.08, -0.31, 0.22)][variant]
  membrane(b, local(0, 0.29, 0, 0.81, q), 0.81, 8)
  if (variant === 2) membrane(b, local(0.24, 1, -0.95, 0.62, q), 0.62, 7)
}

export const road = {
  mean: '#443053', loop: '#594975', curb: [rose, '#823864'], base: plum, joint: '#713954', trim: blush,

  lamp(b, p, wick) {
    lathe(b, p, 6, [[0.08, 0.42, plum], [0.64, 0.17, honey], [0.9, 0.19, rose],
      [1.01, 0.36, wick], [1.53, 0.42, blush], [1.75, 0.14, blush]])
  },

  pier(b, lights, p) {
    lathe(b, p, 9, [[-1.6, 1.54, plum], [0.33, 1.57, rose], [0.66, 1.18, honey],
      [0.94, 1.25, plum], [7.6, 0.86, blush], [8.14, 1.49, plum], [11.5, 1.32, honey], [11.8, 1.41, honey]])
    for (let j = 0; j < 6; j++) {
      const angle = j * TAU / 6
      const x = Math.sin(angle), z = Math.cos(angle)
      b.ball(j % 2 ? '#538ec5' : '#f69155', ...p(x, 12.59, z), 0.74, 1.32, 0.74)
      for (let i = 1; i < 8; i++) {
        const a = angle + i * 0.31
        const at = p(Math.sin(a) * 1.12, i * 0.84 + 0.87, Math.cos(a) * 1.12)
        lights.ball(j % 2 ? honey : blush, ...at, 0.27, 0.34, 0.27, 0)
      }
    }
  },
}
