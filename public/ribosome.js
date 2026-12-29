import * as T from 'three'
import { Batch, rot, solid } from './art.js'
import { readSurfaces } from './environments/surfaces.js'
import { CHAIN_END } from './polysome.js'
import { smooth } from './track-math.js'

export const designs = [
  { name: 'Coral Reef', finish: 'Protein & rRNA', large: ['#aa3746', '#ff9161', '#ffdf9a'], small: ['#016477', '#1bbfae', '#92ffd0'] },
  { name: 'Blue Opal', finish: 'Faceted', large: ['#302371', '#3671e4', '#5bedff'], small: ['#a43046', '#ff7733', '#ffe585'] },
  { name: 'Pearl Bloom', finish: 'Granular', large: ['#82429b', '#e897db', '#fff5e0'], small: ['#423387', '#7766e0', '#89e6ff'] },
]
const V = T.Vector3
let model
export function loadRibosome(ready) {
  if (model) return ready(model)
  new T.FileLoader().setResponseType('arraybuffer').load('./assets/ribosome.bin', data => {
    model ??= readSurfaces(data, 2)
    ready(model)
  })
}

// Cluster the same two measured shells at both resolutions. Use the
// unscaled 9R9O coordinates for all markings, even on a moving obstacle.
function surface(batch, chain, palette, design, low, rrna) {
  const { points, faces } = chain
  const grid = low ? 32 : design === 1 ? 17 : 0
  const clusters = new Map(), nodes = []
  for (let i = 0; i < points.length; i += 3) {
    const p = new V().fromArray(points, i)
    const key = grid ? p.clone().divideScalar(grid).round().toArray().join() : i
    if (!clusters.has(key)) clusters.set(key, { p: new V(), n: new V(), count: 0, rna: 0 })
    const node = clusters.get(key)
    node.p.add(p)
    node.rna += rrna[i / 3]
    node.count++
    nodes.push(node)
  }
  for (const v of clusters.values()) {
    v.p.divideScalar(v.count)
    v.rna /= 255 * v.count
  }
  const triangles = []
  for (let j = 0; j < faces.length; j += 3) {
    const a = nodes[faces[j]], b = nodes[faces[j + 2]], c = nodes[faces[j + 1]]
    if (a === b || b === c || a === c) continue
    const n = new V().subVectors(b.p, a.p).cross(new V().subVectors(c.p, a.p))
    for (const v of [a, b, c]) v.n.add(n)
    triangles.push([n.normalize(), a, b, c])
  }
  const colors = (design === 0 ? [designs[0].large, designs[0].small] : [palette])
    .map(row => row.map(c => new T.Color(c)))
  const pearls = []
  for (const v of clusters.values()) {
    const { x, y, z } = v.p
    v.n.normalize()
    const wave = Math.sin(0.055 * x + 1.7 * Math.sin(z * 0.036)) + Math.cos(y * 0.071 - z * 0.032)
    const band = design === 1 ? Math.cos(y * 0.076 + x * 0.048 + Math.sin(z * 0.064)) : wave * 0.55
    v.tints = colors.map(([shadow, body, light]) =>
      body.clone().lerp(band < 0 ? shadow : light, smooth(0, 1, Math.abs(band)) * 0.87))
    if (design === 2 && wave > 0.48 && v.n.dot(v.p) > 46) {
      const r = low ? 17 : 12
      if (pearls.some(p => p.distanceToSquared(v.p) < (r * 1.65) ** 2)) continue
      pearls.push(v.p)
      const center = v.p.clone().addScaledVector(v.n, r * 0.12)
      batch.ball(v.tints[0], ...center, r, r, r, low ? 0 : 1)
    }
  }
  const facet = low || design === 1 ? 1 : design === 2 ? 0.08 : 0.37
  for (const [normal, ...corners] of triangles) {
    // Choose the dominant component on each facet of both subunits.
    const region = design === 0 && corners[0].rna + corners[1].rna + corners[2].rna > 1.5 ? 1 : 0
    for (const v of corners) {
      batch.vertex(v.p, design === 1 ? corners[0].tints[0] : v.tints[region], v.n.clone().lerp(normal, facet).normalize())
    }
  }
}

function strand(batch, path, width, tint, steps) {
  const tube = new T.TubeGeometry(path, steps, width, 6)
  batch.shape(tube, tint, 0, 0, 0)
  tube.dispose()
}

export function ribosomeGeometry({ chains, traces }, design, low = false) {
  const b = new Batch()
  const { large, small } = designs[design]
  surface(b, chains[0], large, design, low, traces.rrna[0])
  surface(b, chains[1], small, design, low, traces.rrna[1])
  if (low) {
    // The baker aligns 5′ → 3′ with +X. Put the measured channel on
    // that axis so the track can pass one continuous mRNA through it.
    const channel = traces.message.reduce((v, p) => v.add(new V(...p)), new V()).divideScalar(traces.message.length)
    return b.build().translate(0, -channel.y, -channel.z)
  }
  strand(b, new T.CatmullRomCurve3(traces.transfer.map(a => new V(...a))), 3.8, '#baff84', 90)
  return b.build()
}

// Three mRNA bases pass through the small subunit per amino acid
// leaving the large one. Move beads along fixed paths, recycling them
// only at the far ends. The central portion stays registered to 9R9O.
class Flow extends T.InstancedMesh {
  constructor(points, interval, radius, message) {
    const curve = new T.CatmullRomCurve3(points)
    curve.arcLengthDivisions = points.length * 12
    const count = Math.ceil(curve.getLength() / interval)
    super(new T.IcosahedronGeometry(radius, 1), beadMaterial, count)
    this.frustumCulled = false
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.samples = curve.getSpacedPoints(6 * count)
    this.message = message
    const b = new Batch()
    strand(b, curve, radius * 0.53, message ? '#ffb326' : '#f84658', points.length * 4)
    this.thread = b.mesh()
    this.add(this.thread)
    this.update(0)
  }

  update(tick, portion = 1) {
    const phase = this.message ? -tick * 3 : tick
    const offset = Math.floor(phase)
    const tint = this.message ? bases : residues
    const length = this.instanceMatrix.count * portion
    this.count = Math.ceil(length)
    const vertices = this.thread.geometry.attributes.position.count
    this.thread.geometry.setDrawRange(0, 36 * Math.floor(vertices * portion / 36))
    for (let i = 0; i < this.count; i++) {
      const u = i + (phase - offset), j = Math.min(this.samples.length - 2, Math.floor(6 * u))
      const k = ((i - offset) % tint.length + tint.length) % tint.length
      const scale = smooth(0, 1.5, Math.min(u, length - u)) * (this.message && k % 3 ? 0.81 : 1)
      pos.lerpVectors(this.samples[j], this.samples[j + 1], 6 * u - j)
      this.setMatrixAt(i, matrix.makeScale(scale, scale, scale).setPosition(pos))
      if (this.offset !== offset) this.setColorAt(i, tint[k])
    }
    if (this.offset !== offset) this.instanceColor.needsUpdate = true
    this.offset = offset
    this.instanceMatrix.needsUpdate = true
  }
}

const matrix = new T.Matrix4(), pos = new V()
const beadMaterial = new T.MeshPhongMaterial({ shininess: 28, specular: 0xffe6c6, emissive: 0x320c02 })
beadMaterial.userData.shared = true
const bases = ['#ff810d', '#ffe877', '#ffd137', '#ff901c', '#fff177', '#ffcf1c'].map(c => new T.Color(c))
const residues = ['#ff5b56', '#ffac72', '#f63769', '#ff7854', '#ffdd9a'].map(c => new T.Color(c))

const tunnel = [[-7, 95, -50], [-10, 142, -68], [-28, 173, -60]]
const tail = [[-76, 182, -35], [-109, 162, 5], [-130, 173, 35], [-121, 205, 48], [-81, 227, 33],
  [-25, 238, -14], [18, 209, -71], [77, 172, -81], [112, 182, -122], [110, 150, -159],
  [52, 118, -169], [3, 100, -154], [0, 32, -98]]
const hanging = [[-67, 183, -51], [-132, 138, -27], [-158, 53, -3], [-149, -31, 26],
  [-115, -102, 47], [-51, -138, 32], [0, -CHAIN_END, 0]]

export const skyline = [
  [-421, 0, -88, 0.96, rot(0.04, 0.2, 0.24)],
  [-31, 36, -164, 0.84, rot(-0.02, -0.07, -0.08)],
  [337, -39, 0, 1.06, rot(0.12, -0.35, -0.35)],
]
const centered = [[0, 0, 0, 1, rot(0, 0, 0)]]

export class Translation extends T.Group {
  constructor({ traces }, geometry, layout = centered, sheet = false) {
    super()
    this.shells = []
    this.flows = []
    const message = []
    for (const [i, [x, y, z, size, rotation]] of layout.entries()) {
      const mesh = new T.Mesh(geometry, solid)
      mesh.position.set(x, y, z)
      mesh.quaternion.copy(rotation)
      mesh.scale.setScalar(size)
      this.shells.push(mesh)
      this.add(mesh)
      const point = v => new V(...v).multiplyScalar(size).applyQuaternion(rotation).add(mesh.position)
      if (!i) {
        if (!sheet) message.push(point([-1200, 108, -260]))
        message.push(point([-538, 31, -232]), point([-353, 23, -113]), point([-273, 9, 6]), point([-180, -68, 12]))
      }
      // Message coordinates run 5′ to 3′. Grow the peptide at its bound
      // C terminus and direct the exposed N terminus into the background.
      message.push(point([-113, -38, 21]), ...traces.message.map(point), point([114, -35, 27]))
      if (i < layout.length - 1) message.push(new V(x + 206, y - 74, z + 49))
      else {
        message.push(point([183, 15, 5]), point([260, 8, 13]), point([353, -56, -100]), point([537, -86, -220]))
        if (!sheet) message.push(point([1200, -70, -250]))
      }
      const free = sheet ? hanging : layout === skyline && i < 2
        ? tail.slice(0, 3 + i * 4).concat([[-48, 155, -111], [-39, 93, -151], [0, 32, -98]]) : tail
      const peptide = [...traces.peptide].reverse().concat(tunnel, free).map(point)
      this.flows.push(new Flow(peptide, 13, 8.6, false))
    }
    this.flows.push(new Flow(message, 12, 6.4, true))
    this.add(...this.flows)
  }

  select(geometry) {
    for (const mesh of this.shells) mesh.geometry = geometry
  }

  update(time, portion = 1) {
    const step = time * 2.25
    const tick = Math.floor(step) + smooth(0.18, 1, step % 1)
    for (const flow of this.flows) flow.update(tick, flow.message ? 1 : portion)
  }
}
