import { Box3, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, SRGBColorSpace, Vector3 } from 'three'
import { clamp, TAU } from './track.js'

// Face the long axis toward the two jets. Rotate the whole assembly together
// so the handedness and the positions of separate chains are preserved.
function orient(points, margin) {
  const farthest = from => points.reduce((a, b) => from.distanceToSquared(a) > from.distanceToSquared(b) ? a : b)
  const a = farthest(points[0])
  const x = farthest(a).clone().sub(a).normalize()
  const y = new Vector3(), v = new Vector3()
  for (const p of points) {
    v.copy(p).sub(a).projectOnPlane(x)
    if (v.lengthSq() > y.lengthSq()) y.copy(v)
  }
  // A straight trace has no preferred up direction.
  if (y.lengthSq() < 1e-8) {
    if (Math.abs(x.y) < 0.9) y.set(0, 1, 0)
    else y.set(0, 0, 1)
    y.projectOnPlane(x)
  }
  const z = new Vector3().crossVectors(x, y.normalize())
  for (const p of points) p.set(p.dot(x), p.dot(y), p.dot(z))
  const box = new Box3().setFromPoints(points)
  const center = box.getCenter(new Vector3())
  const scale = 2 * (1 - margin) / Math.max(...box.getSize(v).toArray())
  for (const p of points) p.sub(center).multiplyScalar(scale)
}

// Trace a smooth envelope over a small, fixed density grid. Each boundary
// cell contributes one vertex at the mean of its edge crossings (surface nets).
function surface(chains, radius, n) {
  const step = 2.4 / (n - 1), mid = (n - 1) / 2
  const field = new Float32Array(n ** 3)
  const r = 1.55 * radius / step
  function deposit(p) {
    const u = mid + p.x / step, v = mid + p.y / step, w = mid + p.z / step
    for (let z = Math.ceil(w - r); z <= w + r; z++) {
      for (let y = Math.ceil(v - r); y <= v + r; y++) {
        for (let x = Math.ceil(u - r); x <= u + r; x++) {
          const d = 1 - ((x - u) ** 2 + (y - v) ** 2 + (z - w) ** 2) / (r * r)
          if (d > 0) field[x + n * (y + n * z)] += d ** 3
        }
      }
    }
  }
  const sample = new Vector3()
  for (const { path } of chains) for (const [i, p] of path.entries()) {
    deposit(p)
    if (!i) continue
    const prev = path[i - 1]
    const count = Math.min(8, Math.ceil(p.distanceTo(prev) / (radius * 1.4)))
    for (let j = 1; j < count; j++) deposit(sample.lerpVectors(prev, p, j / count))
  }

  const stride = [1, n, n * n]
  const corners = [0, 1, n, n + 1, n * n, n * n + 1, n * n + n, n * n + n + 1]
  const vertex = new Int32Array(field.length)
  const positions = [], faces = []
  const level = 0.22
  for (let z = 0; z < n - 1; z++) for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const base = x + n * (y + n * z)
    let mask = 0
    for (let i = 0; i < 8; i++) if (field[base + corners[i]] >= level) mask |= 1 << i
    if (!mask || mask === 255) continue
    const index = vertex[base] = positions.length / 3
    let dx = 0, dy = 0, dz = 0, hits = 0
    for (let axis = 0; axis < 3; axis++) {
      const bit = 1 << axis
      for (let i = 0; i < 8; i++) {
        if (i & bit || !(((mask >> i) ^ (mask >> (i + bit))) & 1)) continue
        const k = base + corners[i]
        const t = (level - field[k]) / (field[k + stride[axis]] - field[k])
        dx += axis === 0 ? t : i & 1
        dy += axis === 1 ? t : (i >> 1) & 1
        dz += axis === 2 ? t : (i >> 2) & 1
        hits++
        // The three neighbours around this edge were visited earlier.
        if (i) continue
        const u = stride[(axis + 1) % 3], v = stride[(axis + 2) % 3]
        const a = vertex[base - u], b = vertex[base - u - v], c = vertex[base - v]
        if (mask & 1) faces.push(index, a, b, index, b, c)
        else faces.push(index, c, b, index, b, a)
      }
    }
    positions.push((x + dx / hits - mid) * step, (y + dy / hits - mid) * step, (z + dz / hits - mid) * step)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

// Repaint the existing vertex buffer while keeping the ribbon's shaded edges.
export function ribbonPainter({ ss, offset, sequence }, colors, sides) {
  const shades = Float32Array.from({ length: colors.count }, (_, i) => colors.getX(i))
  const rings = colors.count / sides
  const spectrum = new Color()
  return ({ mode, shell, loop, helix, sheet }) => {
    const palette = [loop, helix, sheet].map(c => new Color(c))
    const solid = new Color(shell)
    for (let i = 0; i < rings; i++) {
      const position = i / (rings - 1) * (ss.length - 1)
      let color = solid
      if (mode === 'structure') color = palette[ss[Math.round(position)]]
      if (mode === 'spectrum') {
        const progress = (offset + position) / (sequence.length - 1)
        color = spectrum.setHSL((1 - progress) * 2 / 3, 1, 0.59, SRGBColorSpace)
      }
      for (let j = i * sides; j < (i + 1) * sides; j++) {
        colors.setXYZ(j, color.r * shades[j], color.g * shades[j], color.b * shades[j])
      }
    }
    colors.needsUpdate = true
  }
}

// Sweep a flattened ribbon along helical C-alpha arcs and a round tube through turns.
export function cartoon(chain, low, index, scheme, thickness) {
  const { path, ss } = chain
  const geo = new BufferGeometry()
  const colors = [], positions = [], faces = []
  const curve = new CatmullRomCurve3(path)
  const count = (path.length - 1) * (path.length > 650 ? (low ? 1 : 2) : (low ? 2 : 5))
  const sides = low ? 6 : 10
  const p = curve.getPoints(count)
  const side = new Vector3(0, 0, 1)
  const palette = scheme ?? ['#ff286d', '#ff2940', '#ff8b07', '#4b40ff', '#0beded', '#942cff', '#ff1c55', '#ffcd09']
  let stage = index
  for (let i = 0; i <= count; i++) {
    const progress = i / count * (path.length - 1)
    const k = Math.round(progress)
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(count, i + 1)]
    const tangent = c.clone().sub(a).normalize()
    const axis = b.clone().sub(a).cross(c.clone().sub(b)).normalize()
    if (axis.dot(side) < 0) axis.negate()
    if (axis.lengthSq() > 0) side.lerp(axis, ss[k] ? 0.62 : 0.18)
    side.projectOnPlane(tangent).normalize()
    if (!side.lengthSq()) side.set(0, 1, 0).projectOnPlane(tangent).normalize()
    const normal = new Vector3().crossVectors(tangent, side)
    const weight = j => ss[clamp(j, 0, ss.length - 1)] ? 1 : 0
    const f = (weight(k - 1) + weight(k) * 2 + weight(k + 1)) / 4
    if (i && ss[k] && !ss[k - 1] && Math.round((i - 1) / count * (path.length - 1)) !== k) stage++
    // Custom ribbons start white so the painter can reuse this shading for every color.
    const color = new Color(thickness ? 0xffffff
      : ss[k] ? palette[stage % palette.length] : '#ffecc0')
    for (let j = 0; j < sides; j++) {
      const t = TAU * j / sides
      const w = Math.cos(t) * (0.034 + 0.054 * f) * (thickness ?? 1)
      const h = Math.sin(t) * (0.034 - 0.016 * f) * (thickness ?? 1)
      const v = b.clone().addScaledVector(side, w).addScaledVector(normal, h)
      positions.push(v.x, v.y, v.z)
      const shade = 1 - f * Math.pow(Math.abs(Math.cos(t)), 9) * 0.29
      colors.push(color.r * shade, color.g * shade, color.b * shade)
      if (i) {
        const u = i * sides + j, next = i * sides + (j + 1) % sides
        faces.push(u - sides, next - sides, u, u, next - sides, next)
      }
    }
  }
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  if (thickness) geo.userData.paint = ribbonPainter(chain, geo.attributes.color, sides)
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

export function foldMesh(protein, low) {
  let sequence
  const chains = protein.chains.map(({ xyz, ss, continued }) => {
    if (!continued) sequence = { length: 0 }
    const offset = sequence.length
    sequence.length += ss.length
    return {
      path: Array.from(ss, (_, i) => new Vector3().fromArray(xyz, i * 3)),
      ss: Uint8Array.from(ss, code => code === 'H' ? 1 : code === 'E' ? 2 : 0),
      offset, sequence,
    }
  })
  const points = chains.flatMap(c => c.path)
  const radius = Math.max(0.08, Math.min(0.265, 0.14 * Math.cbrt(200 / points.length)))
  orient(points, radius * 1.15)
  return { chains, surface: surface(chains, radius, low ? 25 : 43), thickness: radius / 0.14 }
}
