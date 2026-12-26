import { rng } from './random.js'

export const MEGA_TIME = 1
export const MEGA_COST = 5
// Scale both ends of the swept hitbox and the visible fireball together.
// The shooter's 12 m safety radius is independent of the projectile.
export const MEGA_SCALE = 0.8
export const MEGA_HITBOX = {
  reach: 2.1 * MEGA_SCALE, tail: 1.2 * MEGA_SCALE,
  width: 3.75 * MEGA_SCALE, height: 2.25 * MEGA_SCALE,
}
export const BOX_START = 10
export const BOX_RESPAWN = 2
export const TELE_HOVER = 1.5
export const TELE_WINDOW = 0.1
export const TELE_DIVE = 0.3
export const TELE_STUN = 2.6
export const MEGA_STUN = 1.82
export const AUTO_TIME = 8
export const GRAVITY_TIME = 8
export const GRAVITY_FACTOR = 1.4
export const SHOT_SPEEDS = { oxygen: 155, mega: 99.2, insulin: 148, tele: 210 }

// Each column totals 100 before filtering. The front defends, the pack
// trades shots and the back gets fuel. Interpolate through the middle.
export const rewards = {
  single:  { name: 'Lipid', color: '#ffc964', front: 28, middle: 6, back: 1 },
  triple:  { name: 'Triple lipid', color: '#ffac50', front: 17, middle: 6, back: 1 },
  sugar:   { name: 'Sugar', color: '#a2f771', front: 9, middle: 12, back: 15 },
  shield:  { name: 'Shield', color: '#5dffee', front: 39, middle: 20, back: 5 },
  heme:    { name: 'Heme', color: '#ff746d', front: 7, middle: 11, back: 4 },
  insulin: { name: 'Insulin', color: '#ff86d3', front: 0, middle: 18, back: 3 },
  tank:    { name: 'Full tank', color: '#ffd656', front: 0, middle: 10, back: 28 },
  iptg:    { name: 'IPTG', color: '#c9a0ff', front: 0, middle: 8, back: 21 },
  gravity: { name: 'Centrifuge', color: '#c4a4ff', front: 0, middle: 9, back: 3 },
  tele:    { name: 'Telepathic shot', color: '#69bbff', front: 0, middle: 0, back: 5, comeback: true },
  super:   { name: 'Super boost', color: '#ffeb92', front: 0, middle: 0, back: 14, comeback: true },
}

export function rollReward(racers, p, random, tankFull = false) {
  let ahead = 0, gap = 0, target = false
  for (const q of racers) {
    if (q === p) continue
    if (q.finish || q.d > p.d) ahead++
    if (!q.finish && q.d > p.d) target = true
    gap = Math.max(gap, q.d - p.d)
  }
  // A finisher still counts ahead of the last driver waiting for a tank.
  const position = ahead / Math.max(1, racers.length - 1)
  const comeback = position >= 2 / 3 && gap >= 260
  let total = 0
  const pool = []
  for (const [kind, { front, middle, back, comeback: rare }] of Object.entries(rewards)) {
    if ((rare && !comeback) || (kind === 'sugar' && tankFull) || (kind === 'tele' && !target)) continue
    const weight = position <= 0.5 ? front + (middle - front) * position * 2
      : middle + (back - middle) * (position * 2 - 1)
    if (!weight) continue
    total += weight
    pool.push([kind, total])
  }
  const draw = random() * total
  return pool.find(([, limit]) => draw < limit)[0]
}

// Pick one site per roughly 10 seconds of racing. A separate random
// stream keeps existing oxygen lanes and ATP positions unchanged.
export function placeBoxes(track, items, seed) {
  const { residues, length, course } = track
  const random = rng(seed ^ 0x51b0ce5)
  // Give even a fast kart a run-up. The race clock also gates every box
  // for the first ten seconds, including launches with stacked boosts.
  const opening = BOX_START * 62
  if (residues.at(-1) < opening) return
  const count = Math.max(1, Math.round(length / 520 - 0.25))
  const spacing = (length - opening) / (count - 0.25)
  const slots = Array.from({ length: count }, () => [])
  for (let i = 0; i < residues.length; i++) {
    const trait = course.traits?.[i] ?? '-'
    const hurdle = trait === 'P'
    let d = residues[i]
    if (d < opening || trait === 'G' || track.section(d).pinch) continue
    // Separate fallback boxes from native pickups on a busy Cα.
    const busy = !hurdle && ('CDEVLIT'.includes(trait) || track.section(d).tube === 1)
    if (busy && residues[i + 1]) d += Math.min(9, (residues[i + 1] - d) * 0.35)
    if (track.section(d).pinch) continue
    const slot = Math.min(count - 1, Math.floor((d - opening) / spacing + 0.25))
    slots[slot].push({ d, ca: i + 1, hurdle, busy })
  }

  // Score adjacent rows together. An earlier fallback can then move out
  // of the way of a proline just inside the next interval. Prefer gaps
  // within a third of the ideal, but allow longer runs of glycine.
  let previous = [{ d: 0, cost: 0 }]
  for (const [index, sites] of slots.entries()) {
    if (!sites.length) continue
    const target = opening + spacing * (index + 0.25 + (random() - 0.5) * 0.28)
    for (const site of sites) {
      const nearEnd = count > 1 && site.d > length - spacing * 0.25
      const bias = (site.hurdle ? -1 : site.busy ? 0.13 : 0) + (nearEnd ? 2 : 0)
      const cost = Math.abs(site.d - target) / spacing + bias
      site.cost = Infinity
      for (const prev of previous) {
        const error = prev.d ? Math.abs((site.d - prev.d) / spacing - 1) : 0
        const score = prev.cost + cost + 6 * Math.max(0, error - 1 / 3)
        if (score < site.cost) {
          site.cost = score
          site.prev = prev
        }
      }
    }
    previous = sites
  }
  // The caller sorts all pickups by distance and assigns shared IDs.
  let site = previous.reduce((a, b) => a.cost < b.cost ? a : b)
  while (site.d) {
    const { d, ca, hurdle } = site
    const offset = track.sample(d, 'offset')
    const pitch = Math.min(5.2, track.sample(d, 'span') / 2)
    for (let lane = 0; lane < 4; lane++) {
      items.push({ d, ca, hurdle, kind: 'box', x: offset + (lane - 1.5) * pitch, halfWidth: pitch / 2 })
    }
    site = site.prev
  }
}
