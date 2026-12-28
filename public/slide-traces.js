import * as T from 'three'
import { MAX_PLAYERS } from './race.js'
import { clamp, makeFrame } from './track.js'

const life = 0.44
const samples = 32
const frame = makeFrame()

// Twin marks stay on the road where the skids passed. A single dynamic
// mesh covers the field. Each ribbon has a narrow core and softer edges.
export class SlideTraces {
  constructor(theme) {
    const count = MAX_PLAYERS * samples * 2 * 3 * 6
    const geometry = new T.BufferGeometry()
    this.position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
    this.color = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position', this.position)
    geometry.setAttribute('color', this.color)
    this.mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide,
      blending: T.AdditiveBlending, forceSinglePass: true,
    }))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 2
    this.tint = new T.Color(theme.enamel).lerp(new T.Color('#d2f3ff'), 0.67)
  }

  begin() { this.count = 0 }

  follow(view, track, p, time, yaw) {
    const path = view.marks ??= []
    const last = path.at(-1)
    if (last && (time < last.time || time - last.time > 0.18 || p.d < last.d || p.d - last.d > 13)) path.length = 0
    if (!path.length || p.d - last.d > 0.45) {
      // Start under the nose, so the two runners emerge behind the
      // hovering hull even when the camera is high above the slope.
      const d = p.d + 0.85, x = p.x + Math.sin(yaw) * 0.85
      const slide = track.section(d).slide
      if (slide && !slide.missing(track.local(d), x)) {
        track.frame(d, x, 0.12, frame)
        path.push({ d: p.d, time, pos: frame.pos.clone(), right: frame.right.clone(), x, slide })
      }
    }
  }

  draw(path, track, time, speed) {
    while (path.length && (path.length > samples || time - path[0].time > life)) path.shift()
    if (path.length < 2) return
    const strength = 0.76 * clamp(speed / 38, 0, 1)
    for (const side of [-1, 1]) {
      let previous
      for (const v of path) {
        const age = (time - v.time) / life
        const skid = side * (0.72 + age * 0.55)
        const d = v.d + 0.85
        if (v.slide.missing(track.local(d), v.x + skid)) { previous = null; continue }
        const alpha = (1 - age) ** 2 * strength
        const row = { ...v, skid, alpha, width: 0.255 + age * 0.55 }
        if (previous) this.strip(previous, row)
        previous = row
      }
    }
  }

  strip(a, b) {
    for (const [lo, hi] of [[-1, -0.22], [-0.22, 0.22], [0.22, 1]]) {
      this.vertex(a, lo)
      this.vertex(a, hi)
      this.vertex(b, hi)
      this.vertex(b, hi)
      this.vertex(b, lo)
      this.vertex(a, lo)
    }
  }

  vertex({ pos, right, skid, alpha, width }, u) {
    const x = skid + u * width
    this.position.setXYZ(this.count, pos.x + right.x * x, pos.y + right.y * x, pos.z + right.z * x)
    const { r, g, b } = this.tint
    this.color.setXYZW(this.count++, r, g, b, Math.abs(u) === 1 ? 0 : alpha)
  }

  finish() {
    this.mesh.visible = this.count > 0
    if (!this.count) return
    this.mesh.geometry.setDrawRange(0, this.count)
    this.position.needsUpdate = this.color.needsUpdate = true
  }
}
