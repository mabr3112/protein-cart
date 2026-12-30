import { courses as classics } from './assets/molecules.js'
import { standard, wild, structures as sprintStructures } from './assets/circuits.js'
import { disulfides, structures } from './assets/disulfides.js'

// Keep the two original indices stable for the title screen and the LAN host.
// Only recipes are shared. The active race builds its road on demand.
export const courses = [...classics, ...standard, ...wild, ...disulfides]
export const customSlot = courses.length
export const RESULTS_SECONDS = 30
export const teams = [
  { name: 'Helix', color: '#74f5e1' },
  { name: 'Sheet', color: '#ffcb75' },
]

// A new theme, a save or a Random Cup can copy the route. Match the trace
// so an unrelated upload with the same PDB label cannot get the wrong intro.
export function courseStructure(course) {
  const models = course.route ? structures : sprintStructures
  for (const [source, chains] of models) {
    if (source === course) return chains
    if (source.pdb !== course.pdb || source.ca.length !== course.ca.length) continue
    if (source.ca.every((point, i) => point.every((x, j) => x === course.ca[i][j]))) return chains
  }
}

// Places are one-based. Zero means the kart did not finish.
export function pointsForPlace(field, place) {
  return place ? field - place + 1 : 0
}

// The badge and four environments stay in the same order in all sets.
const routes = [
  ['lantern', 'Lantern Cup', ['moonlit-valley', 'glass-tide', 'winter-observatory', 'caldera-of-bells']],
  ['orbit', 'Orbit Cup', ['vesper-station', 'mitochondrion', 'midnight-transit', 'crown-of-storms']],
  ['helix', 'Helix Cup', ['nuclear-tides', 'golgi-narrows', 'crista-cathedral', 'polymerase-drift']],
  ['prism', 'Prism Cup', ['orchid-flood', 'polysome-passage', 'shadow-of-m87', 'last-spectrum']],
]

export const cupSets = [
  { id: 'standard', name: 'Standard', prefix: '', library: standard },
  { id: 'disulfide', name: 'Disulfides', prefix: 'Disulfide ', library: disulfides },
  { id: 'wild', name: 'Wild Folds', prefix: 'Wild ', library: wild },
]
export const cups = cupSets.flatMap(({ id: set, library, prefix }) =>
  routes.map(([badge, title, themes]) => ({
    set, badge, title,
    id: set === 'standard' ? badge : set + '-' + badge,
    name: prefix + title,
    tracks: themes.map(theme => library.find(course => course.theme === theme)),
  })))

// A Random Cup has no fixed recipes. The host shares the four drawn tracks.
export const randomCup = { id: 'random', name: 'Random Cup', badge: 'random' }
export const cupInfo = id => id === randomCup.id ? randomCup : cups.find(c => c.id === id)

// My tracks also shows the PDB and chain.
export function courseOptions(detailed = false) {
  return [...cupSets, { name: 'Classics', library: classics }].map(({ name, library }, i) => {
    const opt = document.createElement('optgroup')
    opt.label = i === 0 ? 'Standard library' : name
    for (const course of library) {
      const index = courses.indexOf(course)
      opt.append(detailed
        ? new Option(course.name + ' · ' + course.pdb, 'builtin-' + index)
        : new Option(course.name, index))
    }
    return opt
  })
}
