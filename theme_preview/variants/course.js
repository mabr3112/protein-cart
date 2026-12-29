import { courses } from '../../public/circuits.js'
import { Track } from '../../public/track.js'
import { SLIDE_GRADE } from '../../public/track-elements.js'

export const studies = ['glass-tide', 'caldera-of-bells', 'orchid-flood']
export const grades = [20, 30, 40]
// One real heat per theme. The lineup mixes sprints and lap circuits.
export const lineup = [5, 40, 30, 28, 27, 14, 29, 17, 2, 1, 35, 6, 25, 9, 12, 16]
export function raceSection(index) {
  const track = new Track(index)
  const sections = track.slides.length ? track.slides : track.raggedHelices
  // Show as many pickups as possible, then prefer the longer run.
  const element = [...sections].sort((a, b) =>
    b.goods.length - a.goods.length || (b.end - b.start) - (a.end - a.start))[0]
  return { track, preview: { ...element, kind: element.crest ? 'ragged' : 'slide', grade: SLIDE_GRADE } }
}

const samples = {
  slide: { pdb: '1GFL · A', first: 92, last: 100, margin: 4 },
  ragged: { pdb: '1Z4R · A', first: 18, last: 36, margin: 3 },
}

// Isolate the same two spans in each theme. The preview uses real course
// construction, surface geometry, hazards and physics from the game.
export function previewTrack(theme, kind, grade = SLIDE_GRADE) {
  if (!studies.includes(theme) || !Object.hasOwn(samples, kind) || !grades.includes(grade)) {
    throw Error('Unknown preview selection.')
  }
  const { pdb, first, last, margin } = samples[kind]
  const source = courses.find(c => c.pdb === pdb)
  const firstCa = first - margin
  const ca = source.ca.slice(firstCa - 1, last + margin)
  const range = [margin + 1, margin + 1 + last - first]
  const slide = kind === 'slide'
  const course = { name: source.name, pdb, theme, ca, traits: source.traits.slice(firstCa - 1, last + margin),
    sheets: slide ? [range] : [], helices: slide ? [] : [range] }
  const track = new Track(0, course, 0, 100, 80, 1, { kind, grade })
  const element = slide ? track.slides[0] : track.raggedHelices[0]
  if (!element) throw Error('Missing trial surface')
  // Leave the short approach and exit clear in the time trial.
  track.items = track.items.filter(o => o.d >= element.start && o.d <= element.end)
    .map((item, id) => ({ ...item, id }))
  track.preview = { ...element, kind, firstCa, first, last, sequence: source.traits.slice(first - 1, last) }
  return track
}
