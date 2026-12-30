// The same colors identify bases on the fork, on the road and in the HUD.
export const BASE_INTRO = 5
export const BASE_TIME = 5
const percent = { A: 16.8, T: 8.4, G: 56, C: 14 }
export const bases = {
  A: { name: 'Adenine', color: '#54f58c', effect: `+${percent.A}% boost regeneration` },
  T: { name: 'Thymine', color: '#ff5965', effect: `+${percent.T}% speed` },
  G: { name: 'Guanine', color: '#ffda49', effect: `+${percent.G}% drift boost` },
  C: { name: 'Cytosine', color: '#58afff', effect: `+${percent.C}% acceleration\n−${percent.C}% speed loss on hits` },
}

export const residueBase = { A: 'A', Y: 'A', T: 'T', S: 'T', G: 'G', M: 'G', N: 'C', Q: 'C' }

// Keep the row together on the wider intact rim beside a slide prize.
// On ordinary threonines reserve both lanes of the sugar pair.
export function baseRow(items, track, ca, d, residue, roll, sugar) {
  const base = residueBase[residue]
  if (!base) return
  const offset = track.sample(d, 'offset'), span = track.sample(d, 'span')
  let left = offset - span, right = offset + span
  const cut = track.section(d).slide?.cutAt(d)
  if (cut?.hole) {
    const a = cut.width(d, -1), b = cut.width(d, 1)
    if (a < b) right = offset - a * span
    else left = offset + b * span
  } else if (cut) {
    const loss = cut.width(d, cut.side) * span
    if (cut.side < 0) left += loss
    else right -= loss
  } else if (sugar !== undefined) {
    if (sugar > offset) right = sugar - 4.5
    else left = sugar + 4.5
  }
  const pitch = Math.min(4.8, (right - left) * 0.32)
  const center = Math.max(left + 1.5 * pitch, Math.min(right - 1.5 * pitch, offset + roll * 3.8))
  for (const sign of [-1, 0, 1]) {
    items.push({ kind: 'base', base, ca, d, x: center + sign * pitch, halfWidth: pitch / 2 })
  }
}

// Each letter has an ordered queue. A second pickup adds strength without
// restarting the first timer. Preserve the fraction of top speed as T changes.
export const baseSpeed = p => 1 + percent.T / 100 * (p.bases?.T?.length ?? 0)
export const baseAcceleration = p => 1 + percent.C / 100 * (p.bases?.C?.length ?? 0)
export const baseRegen = p => 1 + percent.A / 100 * (p.bases?.A?.length ?? 0)
export const baseDrift = p => 1 + percent.G / 100 * (p.bases?.G?.length ?? 0)
// Each C softens the remaining loss, so a large stack can never turn a hit into a boost.
export const hitLoss = p => p.bases?.C ? (1 - percent.C / 100) ** p.bases.C.length : 1

export function collectBase(p, letter) {
  const before = baseSpeed(p)
  p.bases ??= {}
  const queue = p.bases[letter] ??= []
  queue.push(BASE_TIME)
  if (letter === 'T') p.v *= baseSpeed(p) / before
}

export function tickBases(p, dt) {
  const before = baseSpeed(p)
  let active = false
  for (const letter in p.bases) {
    const queue = p.bases[letter]
    for (let i = 0; i < queue.length; i++) queue[i] -= dt
    while (queue[0] <= 1e-8) queue.shift()
    if (queue.length) active = true
    else delete p.bases[letter]
  }
  if (!active) delete p.bases
  const after = baseSpeed(p)
  if (before !== after) p.v *= after / before
}
