import { roster } from './assets/molecules.js'
import { proteinStats } from './protein.js'

export const colors = ['#2bdaf3', '#ff5967', '#9d78ff', '#81e868', '#ffad32', '#ff65b6']

// Log scaling keeps very different turnover rates competitive over a single sprint.
function rating(field, value) {
  const values = roster.map(r => Math.log(r[field]))
  const low = Math.min(...values)
  return (Math.log(value) - low) / (Math.max(...values) - low)
}
export const cars = roster.map((r, i) => {
  const speed = rating('kcat', r.kcat)
  const accel = 1 - rating('km', r.km)
  return { ...r, color: colors[i], speed, accel, ...proteinStats(r, 47 + 6 * speed, 16 + 13 * accel) }
})

// Car selects an existing driving profile. Its measured kinetic constants
// belong to the human garage design, never to the rival's PDB structure.
export const rivals = [
  { name: 'GFP', id: '1GFL', chains: 'A', color: '#75f65a', car: 0, jet: 2, buffer: 2,
    residues: 230, helix: 28, sheet: 115,
    ribbon: ['#86ff34', '#1be492', '#fff65e', '#38dc58'] },
  { name: 'Hemoglobin', id: '2HHB', chains: 'A–D', color: '#ff4861', car: 3, jet: 1, buffer: 1,
    residues: 574, helix: 448, sheet: 0,
    ribbon: ['#ff1438', '#ff5943', '#ff9b4c', '#ea2266'] },
  { name: 'Insulin', id: '4INS', chains: 'A + B', color: '#79eaff', car: 2, jet: 0, buffer: 0,
    residues: 51, helix: 28, sheet: 3,
    ribbon: ['#27e4ff', '#8480ff', '#5082ff', '#ff70df'] },
  { name: 'Ubiquitin', id: '1UBQ', chains: 'A', color: '#ffd350', car: 4, jet: 1, buffer: 3,
    residues: 76, helix: 16, sheet: 33,
    ribbon: ['#ffbf2e', '#fa5424', '#fff359', '#ff9764'] },
  { name: 'Calmodulin', id: '1CLL', chains: 'A', color: '#ac88ff', car: 1, jet: 2, buffer: 0,
    residues: 144, helix: 89, sheet: 12,
    ribbon: ['#8c5cff', '#e148fb', '#ff97d7', '#38c4ff'] },
  { name: 'Lysozyme', id: '2VB1', chains: 'A', color: '#ff74c7', car: 5, jet: 0, buffer: 3,
    residues: 129, helix: 64, sheet: 8,
    ribbon: ['#ff68c0', '#ff387a', '#b48cff', '#fff38e'] },
  { name: 'Myoglobin', id: '1MBN', chains: 'A', color: '#ff9651', car: 0, jet: 0, buffer: 1,
    residues: 153, helix: 118, sheet: 0,
    ribbon: ['#ff6435', '#ffc746', '#dd2752', '#ffaa3a'] },
].map(r => ({ ...r, ...proteinStats(r, cars[r.car].top, cars[r.car].launch) }))

export function racerModel({ car, rival, protein }) {
  return protein ?? (rival === undefined ? cars[car] : rivals[rival])
}
