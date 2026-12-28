import { Box3, Vector3 } from 'three'

// Draw a lightweight rotating model of the actual course. The same geometry
// supplies the lobby thumbnail and the larger, draggable view.
export class Overview {
  constructor(track) {
    this.track = track
    const box = new Box3()
    for (const f of track.frames) box.expandByPoint(f.pos)
    this.center = box.getCenter(new Vector3())
    this.size = Math.sqrt(track.frames.reduce((r, f) => Math.max(r, f.pos.distanceToSquared(this.center)), 0))
    this.points = []
    this.lines = []
    this.yaw = 0
    this.pitch = -0.5
    this.lastTime = -1
    const point = pos => {
      const p = { v: pos.clone().sub(this.center).divideScalar(this.size), x: 0, y: 0, z: 0 }
      this.points.push(p)
      return p
    }
    const add = (a, b, style, radius) => this.lines.push({ a, b, style, radius })
    // Exaggerate the ribbon for the thumbnail, keeping the width slider
    // and the pad rings in sync with the road the host selected.
    const tubeRadius = 0.094 * track.widthScale
    let start, prev
    for (let i = 0; i < track.frames.length; i += 6) {
      const f = track.frames[i]
      const cur = point(f.pos)
      if (!start) start = cur
      if (prev) {
        if (f.bridge) add(prev, cur, 5, 0.064 * track.widthScale)
        else if (f.slide) add(prev, cur, 6, 0.087 * track.widthScale)
        else if (f.ragged) add(prev, cur, 7, tubeRadius)
        else if (f.tube > 0.6) add(prev, cur, f.inside ? 4 : 0, tubeRadius)
        else if (f.arrow) add(prev, cur, 1, 0.062 * track.widthScale + f.arrow * (f.width - 9 * track.widthScale) * 0.006)
        else add(prev, cur, 2, f.width * 0.003)
      }
      prev = cur
    }
    if (track.closed) add(prev, start, 5, 0.064 * track.widthScale)
    for (const { d, x } of track.pads) {
      const { inside, radius } = track.section(d)
      const pad = point(track.frame(d, x, (inside ? -1 : 1) * (this.size * tubeRadius - radius)).pos)
      add(pad, pad, 3, 0.02)
    }
    this.start = start
    this.end = prev
  }

  draw(canvas, t, large = false) {
    if (!canvas.clientWidth || t - this.lastTime < 1 / (large ? 30 : 15)) return
    this.lastTime = t
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const r = Math.min(width, height) * 0.438
    const angle = t * 0.26 + this.yaw
    const c = Math.cos(angle), s = Math.sin(angle), v = Math.cos(this.pitch), w = Math.sin(this.pitch)
    for (const p of this.points) {
      const z = p.v.z * c - p.v.x * s
      p.x = width / 2 + r * (p.v.x * c + p.v.z * s)
      p.y = height / 2 - r * (p.v.y * v - z * w)
      p.z = p.v.y * w + z * v
    }
    this.lines.sort((a, b) => a.a.z + a.b.z - b.a.z - b.b.z)
    const colors = ['#fa5146', '#ffd023', '#4ecaff', '#fff88e', '#fe8da9', '#77ffae', '#ff993f', '#dd79ef']
    ctx.clearRect(0, 0, width, height)
    ctx.lineCap = 'round'
    for (const { a, b, style, radius } of this.lines) {
      ctx.lineWidth = radius * r * 2
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x + 0.01, b.y)
      ctx.strokeStyle = '#091739'
      ctx.stroke()
      ctx.globalAlpha = style === 3 ? 1 : 0.76 + a.z * 0.24
      ctx.strokeStyle = colors[style]
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    if (large) {
      ctx.font = 'italic 900 42px Heavy, sans-serif'
      ctx.textAlign = 'center'
      ctx.lineWidth = 9
      ctx.strokeStyle = '#061438'
      ctx.fillStyle = '#fff'
      const labels = this.track.closed ? [['S–S', this.start]] : [['N', this.start], ['C', this.end]]
      for (const [label, p] of labels) {
        ctx.strokeText(label, p.x, p.y + 13)
        ctx.fillText(label, p.x, p.y + 13)
      }
    }
  }
}
