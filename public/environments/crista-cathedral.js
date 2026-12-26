import { Batch, rot } from '../art.js'
import { band, drift, lathe, local } from './forms.js'

const matrix = '#172d3e', crease = '#502d40', face = '#a05346', lip = '#d48860'
const stem = '#bf896a', head = '#deba91'

// Bend a doubled sheet around a narrow return. Each pair of contours is
// the outside and inside of the same fold. Close the slit at both ends.
function pleat(b, p, lean, depth, width = 1) {
  const rim = [crease, '#814256', '#a95348', face, '#b66853', lip, '#e39962', '#c77653',
    face, '#79374b', '#653044', crease]
  const sections = []
  for (const [z, x, y, w] of [[-1, -0.07, -0.24, 0.81], [-0.4, 0.06, 0, 1],
    [0.47, 0.11, 0.06, 0.96], [1, -0.04, -0.11, 0.87]]) {
    const point = (r, h) => p(x + width * w * r + lean * Math.max(h + 0.9, 0), h + y, z)
    const arch = r => [
      point(-r * 1.28, -depth), point(-r, -0.27),
      ...Array.from({ length: 9 }, (_, i) => point(-Math.cos(i * Math.PI / 8) * r, 0.19 + r * Math.sin(i * Math.PI / 8))),
      point(r * 0.96, -0.39), point(1.05 * r, -depth),
    ]
    const outer = arch(0.35), inner = arch(0.174)
    const section = outer.concat(inner.reverse())
    if (sections.length) {
      band(b, sections.at(-1), section, i => i < rim.length ? rim[i] : i === rim.length ? matrix : crease)
    }
    if (Math.abs(z) === 1) {
      for (let i = 0; i < rim.length; i++) {
        const j = section.length - 1 - i
        b.quad(section[i], section[i + 1], section[j - 1], section[j], i >= 4 && i < 8 ? face : crease)
      }
    }
    sections.push(section)
  }
  return sections
}

function synthases(b, sections, size) {
  for (const ridge of [5, 7]) {
    const side = ridge === 5 ? -1 : 1
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.39 + 0.1 * side) * 3 / 14
      const a = sections[Math.floor(t)][ridge], c = sections[Math.floor(t) + 1][ridge]
      const root = a.clone().lerp(c, t % 1)
      const knob = root.clone()
      knob.x += side * 0.025 * size
      knob.y += 0.083 * size
      b.rod(stem, root, knob, size * 0.022, size * 0.014, 4)
      b.ball(head, knob.x, knob.y, knob.z, size * 0.044, size * 0.038, size * 0.045, 0)
    }
  }
}

export function far(group, roll) {
  const b = new Batch()
  for (const [x, y, z, s, tilt] of [
    [-53, -3, -58, 11, 0.22], [-41, -7, -54, 13, 0.35], [-29, -12, -43, 9.7, 0.26],
    [17, -14, -51, 9, -0.17], [28, -8, -48, 11, -0.29], [38, -5, -46, 10.1, -0.32],
    [54, -3, -56, 14, -0.19], [73, 1, -59, 16, -0.21],
  ]) {
    const p = local(x, y, z, s, rot(-0.02, tilt * 1.26, 0))
    const fold = pleat(b, p, tilt, 3.2)
    if (x === 28) synthases(b, fold, s)
  }
  group.add(b.mesh())
  return drift(group, roll, [19, -11, -39], [7, 18, 8], '#db925d')
}

export function near(b, variant) {
  const pose = [rot(-0.21, 0.46, 0.36), rot(0.25, -0.22, -0.2), rot(0.08, -0.94, 0)]
  const fold = pleat(b, local(0, 0, 0, 1, pose[variant]), [0.07, -0.16, 0.13][variant], 1.02)
  if (variant === 2) synthases(b, fold, 1)
  if (variant === 0) pleat(b, local(0.41, -0.16, 0, 0.8, pose[0]), 0.1, 0.98)
}

export const road = {
  mean: '#313a5e', loop: '#3a576c', curb: [face, '#b56356'], base: matrix, joint: '#783447', trim: lip,

  lamp(b, p, wick) {
    lathe(b, p, 6, [
      [0.08, 0.43, crease], [0.43, 0.36, face], [0.63, 0.19, stem], [1.01, 0.14, lip],
      [1.15, 0.38, wick], [1.52, 0.44, wick], [1.72, 0.28, lip], [1.81, 0.16, lip],
    ])
  },

  pier(b, lights, p) {
    // Tall unbroken returns at the grid. The fascia fits in their notch.
    const rib = (offset, h, size) => pleat(b,
      (u, v, w) => p(offset + size * u, h + v * (h + 1.1) / 1.28, w * 1.24),
      0.05, 1.16)
    rib(-0.26, 9.44, 3.28)
    rib(1.87, 7.72, 2.67)
    for (let j = 0; j < 5; j++) {
      const x = 1.18 + j * 0.16, h = 2.16 + j * 1.62
      b.rod(stem, p(x, h, 1.13), p(x, h, 1.83), 0.155, 0.11, 5)
      lights.rod('#a7d6bf', p(x, h, 1.78), p(x, h, 2.13), 0.4, 0.27, 7)
    }
  },
}
