// The only custom course data exchanged over the network. All indices are
// one-based offsets into the selected trace, independent of PDB numbering.
import { getTheme } from './themes.js'
import { checkedRoute } from './disulfides.js'

export const MAX_RESIDUES = 1024
export const MIN_RESIDUES = 3
// The file and LAN budget covers long circuits without a lap residue cap.
export const MAX_TRACK_BYTES = 2 * 1024 * 1024

// Count residues, not spans or game metres. The track shortens helical axes.
export function sectionCounts(course) {
  const count = spans => spans.reduce((total, [a, b]) => total + b - a + 1, 0)
  const helix = count(course.helices), sheet = count(course.sheets)
  // Both cysteines in each selected bond belong to its deck.
  const bridge = course.route ? course.route.length * 2 : 0
  return { helix, sheet, loop: course.ca.length - helix - sheet - bridge, ...(bridge && { bridge }) }
}

function title(value, length) {
  if (typeof value !== 'string') return ''
  return [...value.replace(/[\p{C}]/gu, '').replace(/\s+/gu, ' ').trim()].slice(0, length).join('').trimEnd()
}

export function checkedCourse(data) {
  const circuit = data?.route !== undefined
  if (!Array.isArray(data?.ca) || data.ca.length < MIN_RESIDUES || (!circuit && data.ca.length > MAX_RESIDUES)) {
    throw new Error('Choose a path with ' + MIN_RESIDUES + '–' + MAX_RESIDUES + ' Cα atoms.')
  }
  const ca = data.ca.map(point => {
    if (!Array.isArray(point) || point.length !== 3 ||
        !point.every(n => Number.isFinite(n) && Math.abs(n) <= 100000)) {
      throw new Error('The Cα path contains invalid coordinates.')
    }
    return point.map(n => Math.round(n * 1000) / 1000)
  })
  // Validate exactly the coordinates that the saved file and peers will see.
  let length = 0
  for (let i = 1; i < ca.length; i++) {
    const point = ca[i], prev = ca[i - 1]
    const gap = Math.hypot(point[0] - prev[0], point[1] - prev[1], point[2] - prev[2])
    if (gap < 0.1) throw new Error('Consecutive Cα atoms coincide. Choose a different path.')
    length += gap
  }
  // Bound memory and frame construction even for a hand-crafted packet.
  if (length > (circuit ? Math.max(5000, ca.length * 5) : 5000)) throw new Error('This path has large gaps. Choose a shorter section.')
  const used = new Uint8Array(ca.length + 1)
  function ranges(list, size) {
    if (!Array.isArray(list) || list.length > ca.length) throw new Error('Invalid section list.')
    let prev = 0
    return list.map(pair => {
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isInteger)) {
        throw new Error('Invalid section range.')
      }
      const [a, b] = pair
      if (a <= prev || b > ca.length || b - a + 1 < size) throw new Error('Invalid section boundaries.')
      for (let i = a; i <= b; i++) {
        if (used[i]) throw new Error('Sections overlap.')
        used[i] = 1
      }
      prev = b
      return [a, b]
    })
  }
  // Tracks saved before residue hazards had no trait mask.
  const { traits } = data
  if (traits !== undefined && (typeof traits !== 'string' || traits.length !== ca.length || /[^GPVLIEQDNSTYCFWRKH-]/.test(traits))) {
    throw new Error('Invalid track residue markers.')
  }
  const course = {
    name: title(data.name, 24) || (circuit ? 'Custom Circuit' : 'Custom Sprint'), pdb: title(data.pdb, 16) || 'Custom',
    ca, helices: ranges(data.helices, 3), sheets: ranges(data.sheets, 2),
    ...(traits === undefined ? {} : { traits }),
    ...(data.theme === undefined ? {} : { theme: getTheme(data.theme).id }),
  }
  if (circuit) {
    course.route = checkedRoute(data.route, ca, traits)
    let end = 0
    for (const [a, b] of course.route) {
      const start = end + 1
      end += Math.abs(b - a) + 1
      if (used[start] || used[end]) throw Error('A section overlaps a disulfide bridge.')
    }
    if (JSON.stringify(course).length > MAX_TRACK_BYTES - 1024) throw Error('This circuit exceeds the 2 MiB sharing limit.')
  }
  return course
}
