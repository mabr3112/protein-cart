import * as T from 'three'
import { rot } from './art.js'

const V = T.Vector3

// A floating brass specimen case. The curled chain is a question mark
// built from the same atoms and bonds as the smaller pickups.
export function itemCase(b) {
  const rim = [[-0.8, 1], [-1, 0.8], [-1, -0.8], [-0.8, -1], [0.8, -1], [1, -0.8], [1, 0.8], [0.8, 1]]
  const vertex = (i, z, r = 1) => new V(rim[i][0] * r, rim[i][1] * r, z)
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length
    b.quad(vertex(i, 0.75), vertex(j, 0.75), vertex(j, -0.75), vertex(i, -0.75), i % 2 ? '#0e465f' : '#db8134')
    for (const sign of [-1, 1]) {
      const z = sign * 0.88
      b.quad(vertex(i, z, 0.89), vertex(j, z, 0.89), vertex(j, sign * 0.75),
        vertex(i, sign * 0.75), i % 2 ? '#ffc25b' : '#fff1a7')
      b.rod('#fff2a1', vertex(i, z, 0.89), vertex(j, z, 0.89), 0.037)
      b.tri(vertex(i, z, 0.89), vertex(j, z, 0.89), new V(0, 0, z), i < 4 ? '#105679' : '#0b3758')
      b.rod('#1ddccd', vertex(i, z, 0.78), vertex(j, z, 0.78), 0.027)
      b.rod('#27ebd9', vertex(i, sign * 0.39, 1.005), vertex(j, sign * 0.39, 1.005), 0.043)
    }
  }
  for (const s of [-1, 1]) {
    const chain = [[-0.33, 0.29], [-0.18, 0.52], [0.2, 0.52], [0.36, 0.29], [0.31, 0.12], [0, -0.04], [0, -0.18]]
    const atom = i => new V(s * chain[i][0], chain[i][1], s * 0.95)
    for (let i = 0; i < chain.length; i++) {
      if (i) b.rod('#fff5b4', atom(i - 1), atom(i), 0.097)
      b.ball('#fffde4', ...atom(i), 0.113)
    }
    b.ball('#ffce47', 0, -0.49, s * 0.95, 0.165)
    b.ball('#fff5ca', -0.04, -0.44, s * 1.05, 0.079)
    b.box('#ffb749', s, 0, 0, 0.09, 0.54, 0.54, rot(Math.PI / 4, 0, 0))
    b.box('#aafffb', s * 1.06, 0, 0, 0.06, 0.33, 0.33, rot(Math.PI / 4, 0, 0))
    for (const side of [-1, 1]) {
      b.ball('#ffffe6', side * 0.69, s * 0.69, 0.91, 0.073)
      b.box('#efa349', side * 0.62, s * 1.01, 0, 0.18, 0.057, 1.52)
    }
  }
}

// A cut-glass escutcheon marks the jump lane directly above a slick.
export function shieldBadge(b) {
  const rim = [[0, 1], [-0.88, 0.63], [-0.74, -0.25], [-0.46, -0.67], [0, -1.02],
    [0.46, -0.67], [0.74, -0.25], [0.88, 0.63]]
  const point = (i, z, r = 1) => new V(rim[i][0] * r, rim[i][1] * r, z)
  for (let i = 0; i < rim.length; i++) {
    const j = (i + 1) % rim.length
    b.rod('#c3ffff', point(i, 0), point(j, 0), 0.068)
    b.ball('#ffffff', ...point(i, 0), 0.069)
    for (const s of [-1, 1]) {
      b.tri(point(i, 0), point(j, 0), new V(0, 0.06, s * 0.23),
        ['#46eddf', '#169aca', '#137dbc', '#2bc7d6', '#1d99b9', '#1a67b2', '#217eb2', '#29d4e5'][i])
      b.rod('#9afff7', point(i, s * 0.08, 0.76), point(j, s * 0.08, 0.76), 0.018)
    }
  }
  b.box('#e4fff5', 0, 0.08, 0, 0.18, 0.75, 0.51)
  b.box('#e4fff5', 0, 0.08, 0, 0.67, 0.18, 0.51)
}

// Two linked pink chains make the drain dart legible against red oxygen.
export function insulinDart(b) {
  for (const sign of [-1, 1]) {
    const chain = n => new V(sign * 0.3 * Math.cos(n * 0.9), sign * 0.3 * Math.sin(n * 0.9), 0.29 * n - 0.87)
    for (let i = 0; i < 7; i++) {
      b.ball(sign > 0 ? '#ff4298' : '#f896ff', ...chain(i), 0.23)
      if (i) b.rod('#ffbbe2', chain(i - 1), chain(i), 0.13)
      if (i === 1 || i === 4) b.rod('#ffeb92', chain(i), chain(i).multiply(new V(-1, -1, 1)), 0.075)
    }
  }
  b.rod('#fff5fe', new V(0, 0, -0.74), new V(0, 0, -1.57), 0.53, 0.02)
}
