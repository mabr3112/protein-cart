// Optional balance check. Rotate each size through every grid slot, so
// driver inputs, secondary structure and equipment are matched across sizes.
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { proteinStats } from '../public/protein.js'
import { buffers, jets, Race, rank } from '../public/race.js'
import { Track, trackLevels } from '../public/track.js'

const sizes = [50, 75, 100, 150, 200, 300, 500, 3072]
const stats = new Map(sizes.map(n => [n, { starts: 0, finishes: 0, wins: 0, place: 0, seconds: 0 }]))

for (const [index, course] of courses.entries()) {
  const track = new Track(index, course, index % trackLevels.length)
  for (let turn = 0; turn < sizes.length; turn++) {
    const grid = sizes.map((_, slot) => {
      const residues = sizes[(turn + slot) % sizes.length]
      const sheet = Math.round((slot % 3) * 0.45 * residues)
      const protein = proteinStats({ residues, helix: residues - sheet, sheet })
      return { id: -slot - 1, bot: true, car: 0, protein,
        jet: (slot + index) % jets.length, buffer: (slot + index) % buffers.length }
    })
    const race = new Race(track, grid)
    while (!race.done) race.step()
    for (const [i, p] of race.racers.sort(rank).entries()) {
      assert.ok([p.x, p.d, p.v, p.shove, p.yaw, p.finish].every(Number.isFinite), course.name)
      const row = stats.get(p.protein.residues)
      row.starts++
      row.place += i + 1
      if (!p.finish) continue
      row.finishes++
      if (!i) row.wins++
      row.seconds += p.finish
    }
  }
}
console.table(sizes.map(residues => {
  const { starts, finishes, wins, place, seconds } = stats.get(residues)
  return { residues, starts, finishes, wins, meanPlace: (place / starts).toFixed(2),
    meanSeconds: finishes ? (seconds / finishes).toFixed(2) : 'DNF' }
}))
