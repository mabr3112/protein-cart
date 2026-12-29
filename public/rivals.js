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
    note: 'A barrel of eleven β-strands shelters the part of this jellyfish protein that glows green.',
    residues: 230, helix: 28, sheet: 115,
    ribbon: ['#86ff34', '#1be492', '#fff65e', '#38dc58'] },
  { name: 'Hemoglobin', id: '2HHB', chains: 'A–D', color: '#ff4861', car: 3, jet: 1, buffer: 1,
    note: 'Each of its four hemes can carry one oxygen molecule through the blood.',
    residues: 574, helix: 448, sheet: 0,
    ribbon: ['#ff1438', '#ff5943', '#ff9b4c', '#ea2266'] },
  { name: 'Insulin', id: '4INS', chains: 'A + B', color: '#79eaff', car: 2, jet: 0, buffer: 0,
    note: 'Two small chains form this hormone that helps control blood sugar.',
    residues: 51, helix: 28, sheet: 3,
    ribbon: ['#27e4ff', '#8480ff', '#5082ff', '#ff70df'] },
  { name: 'Ubiquitin', id: '1UBQ', chains: 'A', color: '#ffd350', car: 4, jet: 1, buffer: 3,
    note: 'Just 76 residues long, ubiquitin can tag other proteins for recycling.',
    residues: 76, helix: 16, sheet: 33,
    ribbon: ['#ffbf2e', '#fa5424', '#fff359', '#ff9764'] },
  { name: 'Calmodulin', id: '1CLL', chains: 'A', color: '#ac88ff', car: 1, jet: 2, buffer: 0,
    note: 'Calmodulin senses calcium signals inside cells.',
    residues: 144, helix: 89, sheet: 12,
    ribbon: ['#8c5cff', '#e148fb', '#ff97d7', '#38c4ff'] },
  { name: 'Lysozyme', id: '2VB1', chains: 'A', color: '#ff74c7', car: 5, jet: 0, buffer: 3,
    note: 'Found in egg white and tears, lysozyme cuts through the sugar chains in bacterial cell walls.',
    residues: 129, helix: 64, sheet: 8,
    ribbon: ['#ff68c0', '#ff387a', '#b48cff', '#fff38e'] },
  { name: 'Myoglobin', id: '1MBN', chains: 'A', color: '#ff9651', car: 0, jet: 0, buffer: 1,
    note: 'This muscle protein stores oxygen with a single heme. The structure comes from a sperm whale.',
    residues: 153, helix: 118, sheet: 0,
    ribbon: ['#ff6435', '#ffc746', '#dd2752', '#ffaa3a'] },
  { name: 'Antifreeze', id: '1EZG', chains: 'A', color: '#a5faff', car: 3, jet: 3, buffer: 0,
    note: 'Disulfide bridges hold the turns of this beetle protein’s short β-helix together.',
    residues: 82, helix: 0, sheet: 18,
    ribbon: ['#57fcff', '#4e9aff', '#dfedff', '#7874ff'] },
  { name: 'Sliding clamp', id: '2POL', chains: 'A + B', color: '#ffc080', car: 1, jet: 4, buffer: 1,
    note: 'Two chains form a ring around DNA that helps a polymerase stay on the strand.',
    residues: 732, helix: 184, sheet: 330,
    ribbon: ['#ff8432', '#ffd370', '#fd5454', '#38dcdd'] },
  { name: 'Aquaporin', id: '1J4N', chains: 'A', color: '#34e6c1', car: 5, jet: 1, buffer: 2,
    note: 'Water passes through a narrow pore in the middle of this membrane protein.',
    residues: 249, helix: 182, sheet: 0,
    ribbon: ['#0ee1bd', '#2d8afc', '#9dffc4', '#74f6ff'] },
  { name: 'Crystallin', id: '1HK0', chains: 'X', color: '#d3baff', car: 0, jet: 4, buffer: 3,
    note: 'Two similar domains sit side by side in this human lens protein. Both are packed with β-sheets.',
    residues: 173, helix: 20, sheet: 84,
    ribbon: ['#9e7bff', '#f958fb', '#7ec9ff', '#f0d7ff'] },
  { name: 'Avidin', id: '1AVD', chains: 'A', color: '#e0ed58', car: 2, jet: 3, buffer: 2,
    note: 'This egg-white protein holds biotin deep in a barrel of β-strands.',
    residues: 123, helix: 4, sheet: 59,
    ribbon: ['#fddd28', '#8ee539', '#ff9337', '#d2ff9d'] },
  { name: 'Transducin', id: '1TBG', chains: 'A + E', color: '#ff8491', car: 4, jet: 4, buffer: 0,
    note: 'Seven blades form a β-propeller. A smaller chain curls around the rim of this visual signaling protein.',
    residues: 408, helix: 63, sheet: 160,
    ribbon: ['#fd413a', '#ffba77', '#ff66dd', '#a654ff'] },
  { name: 'Ferritin', id: '1FHA', chains: 'A', color: '#ff704c', car: 1, jet: 2, buffer: 3,
    note: 'This bundle of helices is one of 24 pieces of a hollow cage that stores iron.',
    residues: 172, helix: 125, sheet: 0,
    ribbon: ['#ff8336', '#e72455', '#ffde4f', '#df4731'] },
  { name: 'Rhodopsin', id: '1U19', chains: 'A', color: '#ef65ff', car: 2, jet: 3, buffer: 1,
    note: 'Seven helices surround retinal. Light changes the shape of retinal and starts a signal in the eye.',
    residues: 348, helix: 233, sheet: 10,
    ribbon: ['#cf4cff', '#654bff', '#ff37ab', '#41e6fb'] },
  { name: 'Amylase', id: '1SMD', chains: 'A', color: '#85acff', car: 0, jet: 0, buffer: 2,
    note: 'This enzyme in saliva starts breaking down starch. Its central domain wraps helices around a barrel.',
    residues: 495, helix: 134, sheet: 85,
    ribbon: ['#4f83ff', '#ffcb28', '#00dfcd', '#ceb6ff'] },
].map(r => ({ ...r, ...proteinStats(r, cars[r.car].top, cars[r.car].launch) }))

export function racerModel({ car, rival, protein }) {
  return protein ?? (rival === undefined ? cars[car] : rivals[rival])
}
