import { rng } from './random.js'
import { SHOT_SPEEDS } from './items.js'
import { clamp, smooth, TAU, wrap } from './track-math.js'
import { PANELS } from './track-elements.js'

export const RIBOSOME_RADIUS = 2.45
export const LYSOZYME_RADIUS = 1.8
export const LYSOZYME_SPEED = 0.5
export const HOVER_SCALE = 0.055 * 1.2
export const CHAIN_END = 143
export const RELEASE_TIME = 9

export function hoverHeight(site, time) {
  return 8.6 + CHAIN_END * HOVER_SCALE + 0.42 * Math.sin(2.3 * (time * site.rate + site.seed))
}

// Keep the full residue register for rotating cysteines and alanines.
export function polysomeLayout(track) {
  const ribosomes = [], sheets = []
  const random = rng(track.residues.length ^ 0x805)
  for (const h of track.helices) {
    const { crest, radius } = h
    if (crest) {
      crest.ribosomes = true
      for (let offset = 0; offset < crest.panels.length; offset += PANELS / 2) {
        ribosomes.push({ crest, radius, offset, start: crest.start, end: crest.end })
      }
    }
    if (!h.inside) continue
    h.ringPads = h.pads
    h.pads = h.pads.filter((_, i) => i % 3 === 1)
    for (const { ca, d, x } of h.ringPads) {
      if (track.course.traits?.[ca - 1] !== 'A') continue
      const omega = (random() < 0.5 ? -1 : 1) * (0.85 + random() * 0.4)
      // Share one angular speed so the pair stays opposite on this loop.
      for (const offset of [0, Math.PI * radius]) {
        ribosomes.push({ ca, d, x: wrap(x + offset, radius), radius, omega, offset, start: d, end: d })
      }
    }
  }
  for (const [start, end] of track.sheets) {
    const count = Math.max(1, Math.round((end - start) / 235))
    for (let i = 0; i < count; i++) {
      const d = start + (end - start) * (i + 0.5) / count
      const f = track.section(d)
      if (f.tube || f.bridge || f.slide) continue
      const center = track.sample(d, 'offset')
      const width = Math.max(0, track.sample(d, 'span') - LYSOZYME_RADIUS - 0.4)
      const side = sheets.length % 2 ? 1 : -1
      sheets.push({ d, center, width, x: center + side * width * 0.46,
        phase: random() * RELEASE_TIME, seed: random() * TAU, rate: 0.68 + random() * 0.48 })
    }
  }
  return { ribosomes, sheets }
}

// The strand, moving bodies and contact tests follow the same winding.
export function crestPoint(crest, u) {
  const p = crest.panels[Math.min(Math.floor(u), crest.panels.length - 1)]
  return { d: p.start + (p.end - p.start) * (u - p.index), x: wrap(crest.x(u), crest.radius) }
}

export function ribosomeAt(o, time) {
  const { crest, radius } = o
  if (!crest) return { d: o.d, x: wrap(o.x + time * o.omega * radius, radius) }
  return crestPoint(crest, (o.offset + crest.motor(time)) % crest.panels.length)
}

// Each new fold descends from the exit tunnel and takes a different
// path. All peers sample the same motion, including late spectators.
export function lysozymeAt(site, time) {
  const { phase, rate, seed, width, center, x } = site
  const age = ((time + phase) % RELEASE_TIME + RELEASE_TIME) % RELEASE_TIME
  const t = time * LYSOZYME_SPEED * rate + seed
  const lane = 0.68 * Math.sin(t + 0.85 * Math.sin(1.42 * t)) + 0.32 * Math.sin(2.27 * t + seed)
  const drop = smooth(0, 0.82, age * LYSOZYME_SPEED)
  const start = hoverHeight(site, time) - CHAIN_END * HOVER_SCALE
  const height = start + (2.05 + 0.42 * Math.sin(2.3 * t) - start) * drop
  const scale = smooth(0, 0.28, age) * smooth(RELEASE_TIME, RELEASE_TIME - 0.32, age)
  return { age, x: x + (center + width * lane - x) * drop, height, scale }
}

// Closest approach over a complete tick, including sideways motion
// while stopped.
function touches(a, b, x, y, radius) {
  const u = x - a, v = y - b
  const t = clamp(-(a * u + b * v) / (u * u + v * v || 1), 0, 1)
  return Math.hypot(a + t * u, b + t * v) <= radius
}

export function ribosomeContact(race, p, from, previousX, dt) {
  const { track, time } = race
  const r = RIBOSOME_RADIUS + 1
  for (const o of track.polysome.ribosomes) {
    if (track.gap(from, o.end) < -r || track.gap(p.d, o.start) > r) continue
    const a = ribosomeAt(o, time - dt), b = ribosomeAt(o, time)
    const gap = track.gap(p.d, b.d), dx = wrap(p.x - b.x, o.radius)
    if (Math.abs(gap) > r + p.d - from + 2) continue
    if (a.d > b.d) { // A reset never sweeps down the whole barrel.
      if (Math.hypot(gap, dx) <= r) return o
    } else if (touches(track.gap(from, a.d), dx + wrap(previousX - p.x + b.x - a.x, o.radius), gap, dx, r)) return o
  }
}

export function proteinContact(race, mover, from, previousX, height, radius, dt) {
  const { track, hidden, time } = race
  const r = LYSOZYME_RADIUS + radius
  for (const site of track.polysome.sheets) {
    const gap = track.gap(from, site.d)
    if (gap < -r || gap > mover.d - from + r || hidden.has(site.id)) continue
    const next = lysozymeAt(site, time)
    const size = radius + LYSOZYME_RADIUS * next.scale
    const vertical = next.height - height
    if (next.scale < 0.3 || Math.abs(vertical) > size) continue
    const prev = lysozymeAt(site, time - dt)
    const reach = Math.sqrt(size * size - vertical * vertical)
    if (prev.age <= next.age && touches(gap, previousX - prev.x, gap - (mover.d - from), mover.x - next.x, reach)) return site
  }
}

// A protein can only be claimed once. Reuse the pickup visibility
// snapshot and bring it back when this ribosome releases the next one.
export function consumeProtein(race, site) {
  race.hidden.set(site.id, race.time + RELEASE_TIME - lysozymeAt(site, race.time).age)
}

// Predict the flight of a straight O₂ shot independently of when
// the kart reaches the same lane. Keep the normal projectile physics.
export function proteinInSight({ track, time, hidden }, p) {
  if (!p.ammo || p.cooldown) return false
  for (const site of track.polysome.sheets) {
    const gap = track.gap(p.d, site.d)
    if (gap < 3 || gap > 90 || hidden.has(site.id)) continue
    const eta = gap / SHOT_SPEEDS.oxygen
    if (gap <= eta * p.v) continue
    const at = lysozymeAt(site, time + eta)
    if (at.scale > 0.9 && Math.hypot(at.x - p.x, at.height - 1.85) < LYSOZYME_RADIUS + 0.35) return true
  }
  return false
}

export function polysomeAhead(race, p, lane, speed) {
  const { track, time, hidden } = race
  const reach = Math.max(21, speed * 0.78)
  let next
  const dodge = (kind, gap, dx, clearance) => {
    if (Math.abs(dx) >= clearance || gap >= (next?.gap ?? reach)) return
    const shift = (dx < 0 ? -clearance : clearance) - dx
    next = { kind, gap, shift }
  }
  for (const o of track.polysome.ribosomes) {
    if (track.gap(p.d, o.end) < 0 || track.gap(p.d, o.start) > reach) continue
    const gap = track.gap(p.d, ribosomeAt(o, time).d)
    if (gap < 0 || gap > reach) continue
    const at = ribosomeAt(o, time + gap / Math.max(12, speed))
    dodge('Ribosome', gap, wrap(lane - at.x, o.radius), RIBOSOME_RADIUS + 2.6)
  }
  for (const site of track.polysome.sheets) {
    const gap = track.gap(p.d, site.d)
    if (gap < 0 || gap > reach || hidden.has(site.id)) continue
    const at = lysozymeAt(site, time + gap / Math.max(12, speed))
    if (at.height < 4.5) dodge('Lysozyme', gap, lane - at.x, LYSOZYME_RADIUS + 2.1)
  }
  return next
}
