import { molecules as structures } from './assets/chemistry.js'
import { bases as freeBases } from './assets/bases.js'
import { bases } from './polymerase.js'

// Pickups, their legend icons and the garage flask all use the same models.
// Hydrogens are implicit. Body colors distinguish rewards at speed.
export const compounds = { sugar: 'BGC', atp: 'ATP' }
export const molecules = { ...structures, ...freeBases }
export function atomColor(code, name) {
  switch (name[0]) {
    case 'O': return '#ff553f'
    case 'P': return '#ffab2d'
    case 'S': return '#ffda36'
    case 'N': return '#42aaff'
    default: return bases[code]?.color ?? (code === 'BGC' ? '#ffdb28' : code === 'ATP' ? '#47ff8a' : '#c8ddf5')
  }
}

// Offset paired sticks in the front plane, perpendicular to the actual bond.
export function sticks(code, draw) {
  const { atoms, bonds } = molecules[code]
  for (const [i, j, order] of bonds) {
    const [, x, y, z] = atoms[i], [, u, v, w] = atoms[j]
    const scale = 0.165 / (Math.hypot(u - x, v - y) || 1)
    for (let k = 0; k < order; k++) {
      const offset = (2 * k + 1 - order) * scale
      const dx = (y - v) * offset, dy = (u - x) * offset
      draw([x + dx, y + dy, z], [u + dx, v + dy, w], order)
    }
  }
}

export function moleculeIcon(svg, code) {
  const atoms = molecules[code].atoms
  const w = Math.max(...atoms.map(a => Math.abs(a[1]))) + 0.67
  const h = Math.max(...atoms.map(a => Math.abs(a[2]))) + 0.67
  svg.setAttribute('viewBox', [-w, -h, 2 * w, 2 * h].join(' '))
  const parts = []
  function add(tag, z, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v)
    parts.push({ z, node })
  }
  const tint = bases[code]?.color ?? (code === 'BGC' ? '#ffd233' : code === 'ATP' ? '#4bff83' : '#e3effe')
  sticks(code, ([x1, y1, z1], [x2, y2, z2], order) => {
    add('line', Math.min(z1, z2) - 0.1, { x1, y1: -y1, x2, y2: -y2, stroke: tint, 'stroke-width': order === 1 ? 0.33 : 0.17 })
  })
  for (const [name, x, y, z] of atoms) {
    add('circle', z, { cx: x, cy: -y, r: 0.53, fill: atomColor(code, name), stroke: '#171f39', 'stroke-width': 0.053 })
    add('circle', z + 0.01, { cx: x - 0.14, cy: -y - 0.15, r: 0.16, fill: '#fff', opacity: 0.68, stroke: 'none' })
  }
  svg.replaceChildren(...parts.sort((a, b) => a.z - b.z).map(part => part.node))
}
