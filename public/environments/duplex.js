import { readSurfaces } from './surfaces.js'

// The last three points run along the Watson–Crick edge (major to
// minor groove). Rounded locations in the plane of a typical 6TNY pair.
const edges = {
  A: [[0.92, -1.66], [0.53, 0.6], [1, 1.84]],
  T: [[2, -1.94], [2.31, 0.31], [2.57, 2.53]],
  G: [[0.8, -1.54], [0.53, 0.71], [0.08, 2.95]],
  C: [[2.04, -1.92], [2.28, 0.29], [2.55, 2.47]],
}
const partner = { A: 'T', T: 'A', G: 'C', C: 'G' }

// Build the arch inlays with idealized B-DNA in angstroms. A
// half-turn about Y reverses strand direction without mirroring the sugar.
// Off-center C1' positions and staggered phosphates give unequal grooves.
export function doubleHelix(sequence, start) {
  return Array.from(sequence, (letter, i) => {
    const n = start + i
    const theta = n * 2 * Math.PI / 10.5
    const c = Math.cos(theta), s = Math.sin(theta)
    function nucleotide(key, sign) {
      const point = (x, y, z = 0) => [sign * x * c - y * s, sign * x * s + y * c, n * 3.4 + sign * z]
      return [key, point(9.3, 0, -1.9), point(7.2, 3.05, -1.2), point(5.3, 2.4),
        ...edges[key].map(([x, y]) => point(x, y))]
    }
    return [nucleotide(letter, 1), nucleotide(partner[letter], -1)]
  })
}

// Seven indexed subunit surfaces followed by bound-DNA landmarks. See
// tools/bake_polymerase.py. Only this race needs to fetch the complex.
export function readComplex(buffer) {
  const { chains, traces: dna } = readSurfaces(buffer, 7)
  return { chains, dna }
}

// Two B-DNA turns per cycle put both the sequence and the twist back in
// register. Stations increase in the direction DNA feeds through the fork.
export const template = 'GATCTAGCCTAGTTGACCGTG'
export const FORK_PERIOD = 8
export const LEADING_SITE = 23
export const PRIMER_SITE = 16
export function replication(time) {
  const phase = (time / FORK_PERIOD) % 1
  const feed = phase * template.length
  // The earlier fragment moves with the template. The new one grows
  // away from the fork until the two meet, then the polymerase recycles.
  const primer = PRIMER_SITE + feed, previous = primer + template.length
  const tip = primer + Math.min(template.length, feed / 0.8)
  const recycle = Math.max(0, (phase - 0.8) * 5)
  return { phase, feed, primer, previous, tip, recycle }
}

const pairs = Array.from(template, base => [base, partner[base]])
export function forkPair(index) {
  return pairs[(index % pairs.length + pairs.length) % pairs.length]
}
