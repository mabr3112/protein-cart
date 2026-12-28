import { checkedCourse, sectionCounts } from './course.js'
import { eligibleCircuit } from './disulfides.js'
import { themes } from './themes.js'

export const CUP_SIZE = 4
export const MIN_AA = 150
export const MAX_AA = 500
export const pdbId = /^(?:[1-9][a-z0-9]{3}|pdb_[a-z0-9]{8})$/i
export const entryId = course => course.pdb.split(' · ')[0].toUpperCase()

// Use the annotated residues that actually became cylinders or sheets.
// Include both endpoints of the 30:70 split without rounding percentages.
export function eligible(course) {
  if (course.route || course.ca.length < MIN_AA || course.ca.length > MAX_AA) return false
  const { helix, sheet } = sectionCounts(course)
  return helix + sheet > 0 && 10 * Math.min(helix, sheet) >= 3 * (helix + sheet)
}

export function shuffled(list, random = Math.random) {
  const copy = list.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const item = copy[j]
    copy[j] = copy[i]
    copy[i] = item
  }
  return copy
}

export function libraryDraw(courses, random = Math.random, circuit = false) {
  const pool = shuffled(courses.filter(circuit ? eligibleCircuit : eligible), random)
  const skies = shuffled(themes, random)
  return pool.slice(0, CUP_SIZE).map((course, i) => ({ ...course, theme: skies[i].id }))
}

// Skip the outgoing protein too, even if it came from a different chain.
export function libraryRedraw(courses, tracks, index, random = Math.random) {
  const used = new Set(tracks.map(entryId))
  const matches = tracks[index].route ? eligibleCircuit : eligible
  const choices = courses.filter(c => !used.has(entryId(c)) && matches(c))
  if (!choices.length) throw new Error('No other matching proteins in the library.')
  return { ...choices[Math.floor(random() * choices.length)], theme: tracks[index].theme }
}

// Recheck the whole draw before replacing a LAN or solo playlist.
export function checkedDraw(data) {
  if (!Array.isArray(data) || data.length !== CUP_SIZE) throw new Error('Random Cup needs four tracks.')
  const entries = new Set(), skies = new Set()
  const matches = data[0]?.route ? eligibleCircuit : eligible
  return data.map(value => {
    const course = checkedCourse(value)
    const id = entryId(course)
    if (!pdbId.test(id) || !matches(course) || !course.traits || !course.theme) {
      throw new Error('This track does not meet the Random Cup rules. Draw again.')
    }
    if (entries.has(id) || skies.has(course.theme)) throw new Error('Choose four different proteins and themes.')
    entries.add(id)
    skies.add(course.theme)
    return course
  })
}
