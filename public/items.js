import { rng } from './random.js'
import { residueBase } from './polymerase.js'

export const MAX_AMMO = 3
// Scale both ends of the swept hitbox and the visible fireball together.
// The shooter's safety radius is independent of the projectile.
export const MEGA_SCALE = 0.8
export const MEGA_HITBOX = {
  reach: 2.1 * MEGA_SCALE, tail: 1.2 * MEGA_SCALE,
  width: 3.75 * MEGA_SCALE, height: 2.25 * MEGA_SCALE,
}
export const BOX_START = 10
export const PICKUP_RANGE = 210
export const BOX_RESPAWN = 2
export const ENERGY_RESPAWN = 3
export const TELE_HOVER = 1.5
export const TELE_WINDOW = 0.1
export const TELE_DIVE = 0.3
export const TELE_STUN = 2.6
export const MEGA_STUN = 1.82
export const AUTO_TIME = 8
export const GLYCINE_TIME = 20
export const TESTOSTERONE_TIME = 10
export const IPTG_TIME = 20
export const ATP_TIME = 1.65
export const SHIELD_BOOST_TIME = 2
export const SULFUR_TIME = 5
export const GRAVITY_TIME = 8
export const GRAVITY_FACTOR = 1.6
export const SHOT_SPEEDS = { oxygen: 155, mega: 99.2, insulin: 148, tele: 210 }
export const shieldDuration = weak => weak ? 5 : 10

// Keep both pickups inside the available lane, even on a pinched ribbon.
export function energyPair(items, item, center, span) {
  const halfWidth = Math.min(item.kind === 'atp' ? 3.25 : 3, span * 0.48)
  const reach = span - 2 * halfWidth
  const x = Math.max(center - reach, Math.min(center + reach, item.x))
  for (const sign of [-1, 1]) items.push({ ...item, x: x + sign * halfWidth, halfWidth })
  return x
}

// Each column totals 100 before filtering. The front defends, the pack
// trades shots and the back gets fuel. Interpolate through the middle.
export const rewards = {
  single:  { name: 'Lipid', color: '#ffc964', front: 28, middle: 6, back: 1 },
  triple:  { name: 'Triple lipid', color: '#ffac50', front: 17, middle: 6, back: 1 },
  sugar:   { name: 'Sugar', color: '#a2f771', front: 9, middle: 12, back: 15 },
  shield:  { name: 'Shield', color: '#5dffee', front: 37, middle: 14, back: 2 },
  testosterone: { name: 'Testosterone', color: '#ff9250', front: 2, middle: 6, back: 8 },
  heme:    { name: 'Heme', color: '#ff746d', front: 4, middle: 6, back: 1 },
  mega:    { name: 'Mega shot', color: '#ff9846', front: 3, middle: 5, back: 1 },
  insulin: { name: 'Insulin', color: '#ff86d3', front: 0, middle: 11, back: 1 },
  c14:     { name: 'C14', color: '#ffdb52', front: 0, middle: 7, back: 2 },
  tank:    { name: 'Full tank', color: '#ffd656', front: 0, middle: 10, back: 26 },
  iptg:    { name: 'IPTG', color: '#c9a0ff', front: 0, middle: 8, back: 17 },
  gravity: { name: 'Centrifuge', color: '#c4a4ff', front: 0, middle: 9, back: 1 },
  glycine: { name: 'Glycine – backbone only', color: '#63fff5', front: 0, middle: 0, back: 5, comeback: true },
  tele:    { name: 'Telepathic shot', color: '#69bbff', front: 0, middle: 0, back: 5, comeback: true },
  super:   { name: 'Super boost', color: '#ffeb92', front: 0, middle: 0, back: 14, comeback: true },
}

export function rollReward(racers, p, random, tankFull = false, fullRails = false) {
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
    if (kind === 'heme' && p.ammo >= MAX_AMMO) continue
    if (kind === 'glycine' && fullRails) continue
    if ((kind === 'sugar' && tankFull) || (!target && (kind === 'tele' || kind === 'c14'))) continue
    let weight = position <= 0.5 ? front + (middle - front) * position * 2
      : middle + (back - middle) * (position * 2 - 1)
    if (rare && !comeback) weight = 0
    // A rough race can earn rails at any rank, even in a solo time trial.
    if (kind === 'glycine') weight += 3 * p.stats.falls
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
  // Give even a fast kart a run-up. The race clock gates ordinary rows
  // for ten seconds. Suspended cases belong to their specific gaps.
  const opening = track.closed ? 0 : BOX_START * 62
  if (residues.at(-1) < opening) return
  let count = Math.max(1, Math.round(length / 520 - 0.25))
  let spacing = (length - opening) / (count - 0.25)
  let slots = Array.from({ length: count }, () => [])
  const reserved = new Set(items.filter(o => o.kind === 'ramp' || o.iceSugar).map(o => o.ca))
  for (let i = 0; i < residues.length; i++) {
    const ca = i + 1
    const trait = course.traits?.[i] ?? '-'
    let d = residues[i]
    if (d < opening || trait === 'G' || reserved.has(ca)) continue
    const { pinch, bridge, tube, slide, ragged } = track.section(d)
    if (pinch || bridge || slide || ragged) continue
    // Separate fallback boxes from native pickups on a busy Cα.
    const hurdle = trait === 'P'
    const hasBase = track.theme.polymerase && !!residueBase[trait]
    const busy = !hurdle && ('CDEVLIT'.includes(trait) || tube === 1 || hasBase ||
      (track.theme.caldera && ('SK'.includes(trait) || track.lavaSites.has(ca))))
    if (busy && (residues[i + 1] || hasBase)) {
      d += Math.min(9, ((residues[i + 1] ?? length) - d) * 0.35)
      const next = track.section(d)
      if (next.pinch || next.slide || next.ragged || next.bridge) continue
    }
    const slot = Math.min(count - 1, Math.floor((d - opening) / spacing + 0.25))
    slots[slot].push({ d, ca, hurdle, busy })
  }

  if (track.theme.spectrum) {
    // Increase the number of usable rows. Long slides can swallow a whole
    // slot, and extra lanes on the wider road are still just one row.
    const portals = new Set(items.filter(o => o.kind === 'portal').map(o => o.ca))
    const sites = slots.flat().filter(o => !portals.has(o.ca))
    count = Math.min(sites.length, Math.round(slots.filter(s => s.length).length * track.theme.spectrum.boxes))
    if (!count) return
    spacing = (length - opening) / (count - 0.25)
    slots = Array.from({ length: count }, () => [])
    let slot = 0
    for (const [i, site] of sites.entries()) {
      // Shift an empty slot to the nearest free site in driving order.
      const ideal = Math.floor((site.d - opening) / spacing + 0.25)
      if (slot < count - 1 && slots[slot].length && (ideal > slot || sites.length - i === count - slot - 1)) slot++
      slots[slot].push(site)
    }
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
    const width = 2 * track.sample(d, 'span')
    const height = hurdle ? 4.26 : 1.85
    // Inside a tube, raised cases sit on a smaller circle than the road.
    // Reserve room for the corners as the cases turn.
    const minPitch = 3.8 / (1 + Math.min(0, track.sample(d, 'curvature')) * height)
    const lanes = Math.max(1, Math.min(6, Math.floor(width / minPitch)))
    const pitch = Math.min(Math.max(5.2, minPitch), width / lanes)
    for (let lane = 0; lane < lanes; lane++) {
      const x = offset + (lane - (lanes - 1) / 2) * pitch
      items.push({ d, ca, hurdle, kind: 'box', x, height, halfWidth: pitch / 2 })
    }
    site = site.prev
  }
}
