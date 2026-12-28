import * as T from 'three'

const palette = new Map()
function paint(hex) {
  if (hex.isColor) return hex
  if (!palette.has(hex)) palette.set(hex, new T.Color(hex))
  return palette.get(hex)
}

// Merge solid shapes with face colors into a single draw call.
export class Batch {
  constructor(material = solid) {
    this.material = material
    this.positions = []
    this.colors = []
    // Road lighting is baked into the colors. Its basic materials never
    // read normals, including on the thousands of triangles inside a tube.
    this.normals = material.isMeshBasicMaterial ? null : []
  }

  vertex(v, c, normal) {
    this.positions.push(v.x, v.y, v.z)
    this.colors.push(c.r, c.g, c.b)
    if (this.normals) this.normals.push(normal.x, normal.y, normal.z)
  }

  tri(a, b, c, color) {
    const n = this.normals && new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a)).normalize()
    const rgb = paint(color)
    this.vertex(a, rgb, n)
    this.vertex(b, rgb, n)
    this.vertex(c, rgb, n)
  }

  quad(a, b, c, d, color) {
    this.tri(a, b, c, color)
    this.tri(c, d, a, color)
  }

  shape(geo, color, x, y, z, sx = 1, sy = sx, sz = sx, rotation = null) {
    const pos = new T.Vector3(x, y, z)
    const scale = new T.Vector3(sx, sy, sz)
    const rgb = paint(color)
    const { position, normal } = geo.attributes
    const v = new T.Vector3(), n = this.normals && new T.Vector3()
    for (let i = 0; i < (geo.index?.count ?? position.count); i++) {
      const j = geo.index ? geo.index.getX(i) : i
      v.fromBufferAttribute(position, j).multiply(scale)
      if (n) n.fromBufferAttribute(normal, j).divide(scale).normalize()
      if (rotation) {
        v.applyQuaternion(rotation)
        if (n) n.applyQuaternion(rotation)
      }
      this.vertex(v.add(pos), rgb, n)
    }
  }

  box(color, x, y, z, sx, sy, sz, rotation) {
    this.shape(box, color, x, y, z, sx, sy, sz, rotation)
  }

  ball(color, x, y, z, radius, sy = radius, sz = radius, detail = 1) {
    this.shape(balls[detail], color, x, y, z, radius, sy, sz)
  }

  rod(color, a, b, radius, tip = radius, sides = 8) {
    const delta = b.clone().sub(a)
    const center = a.clone().lerp(b, 0.5)
    const geo = new T.CylinderGeometry(tip, radius, delta.length(), sides, 1, false)
    const q = new T.Quaternion().setFromUnitVectors(Y, delta.normalize())
    this.shape(geo, color, center.x, center.y, center.z, 1, 1, 1, q)
    geo.dispose()
  }

  build() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.normals) geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    return geo
  }

  mesh(material = this.material) {
    return new T.Mesh(this.build(), material)
  }
}

const Y = new T.Vector3(0, 1, 0)
const box = new T.BoxGeometry()
const balls = [0, 1, 2].map(n => new T.IcosahedronGeometry(1, n))
export const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export const unlit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
export const rot = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z))

export function illuminate(group) {
  const sun = new T.DirectionalLight(0xffdab2, 1.95)
  sun.position.set(-5, 5, 4)
  const rim = new T.DirectionalLight(0x92e4ff, 2.7)
  rim.position.set(3, 5, -6)
  group.add(new T.HemisphereLight(0xc3d3ff, 0x625586, 1.62), sun, rim)
}

export function pavingMaterial(path) {
  const map = new T.TextureLoader().load(path)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide })
  material.addEventListener('dispose', () => map.dispose())
  return material
}

const stone = pavingMaterial('./assets/slate.webp')
for (const material of [solid, unlit, stone]) material.userData.shared = true

// Shared paving, with continuous UVs and vertex lighting along each ribbon.
export class Paving extends Batch {
  constructor() {
    super(stone)
    this.indices = []
    this.uv = []
  }

  // Both triangles share the corners along the diagonal, including UVs.
  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) {
    const i = this.positions.length / 3
    this.indices.push(i, i + 1, i + 2, i + 2, i + 3, i)
    this.vertex(a, ca)
    this.vertex(b, cb)
    this.vertex(c, cc)
    this.vertex(d, cd)
  }

  tile(a, b, c, d, u, v, u2, v2, ca, cb, cc, cd) {
    this.quad(a, b, c, d, ca, cb, cc, cd)
    this.uv.push(u, v, u2, v, u2, v2, u, v2)
  }

  mesh(material = stone) {
    const geo = this.build()
    geo.setIndex(this.indices)
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    return new T.Mesh(geo, material)
  }
}

export function radialTexture(stops) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [offset, color] of stops) grad.addColorStop(offset, color)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}
export const glow = radialTexture([[0, '#fff'], [0.2, '#fff8'], [0.5, '#fff3'], [1, '#fff0']])

export function halo(color, size, opacity = 0.8) {
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map: glow, color, transparent: true, opacity, depthWrite: false,
    blending: T.AdditiveBlending, fog: false,
  }))
  sprite.scale.setScalar(size)
  sprite.renderOrder = 4
  return sprite
}

export { rng } from './random.js'
