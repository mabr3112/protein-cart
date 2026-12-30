import { BOOST_UNIT } from './race.js'

const count = (n, word, plural = word + 's') => n + ' ' + (n === 1 ? word : plural)

// A typical high count puts different feats on a comparable scale. One
// self-inflicted mega hit is rarer than a handful of jumps or turbo pads.
const distance = n => count(Number(n.toFixed(1)), 'residue')
const feats = [
  ['backfires', 1, 'Friendly fire', 'mega', n => count(n, 'mega shot') + ' backfired.'],
  ['falls', 3, 'Organ donor', 'gravity', n => 'Fell off ' + (n === 1 ? 'once' : n + ' times') + '.', 'The lab kept the spare parts.'],
  ['sugars', 5, 'Prediabetic', 'sugar', n => 'Devoured ' + count(n, 'sugar') + '.', 'The pancreas has left the chat.'],
  ['stolen', 4 * BOOST_UNIT, 'Black market', 'insulin', n => {
    const bars = Number((n / BOOST_UNIT).toFixed(2))
    return 'Insulin darts drained ' + (bars ? count(bars, 'bar') : 'a drop') + ' of boost from rivals.'
  }],
  ['slicks', 3, 'Grease reaper', 'lipid-pickup', n => 'Caused ' + count(n, 'slip') + '.', 'Police suspect foul oil.'],
  ['slams', 2, 'Flatline', 'slam', n => 'Landed ' + count(n, 'slam') + ' from β-sheet ramps.'],
  ['rams', 4, 'Blunt force trauma', 'testosterone', n => 'Landed ' + count(n, 'ram hit') + '.', 'The coroner ruled out natural causes.'],
  ['hits', 5, 'Oxidative stress', 'heme', n => count(n, 'oxygen hit') + ' on rival karts.'],
  ['pads', 14, 'Defibrillator', 'atp', n => 'Caught ' + count(n, 'turbo pad') + ' on the helices.'],
  ['jumps', 9, 'Flight risk', 'jump', n => 'Made ' + count(n, 'jump') + '.', 'Still no parachute.'],
  ['walls', 4, 'Cause of dent', 'c14', n => 'Hit ' + count(n, 'wall') + '.', 'Dental records confirmed the driver.'],
  ['slips', 4, 'High cholesterol', 'lipid', n => 'Lost traction ' + (n === 1 ? 'once' : n + ' times') + '.'],
  ['boosts', 8, 'Adrenaline junkie', 'bolt', n => 'Fired the booster ' + (n === 1 ? 'once' : n + ' times') + '.'],
  ['driftResidues', 8, 'Side effects', 'rotate', n => 'Drifted for ' + distance(n) + ' through the turns.'],
  ['draftResidues', 16, 'Windschatten', 'arrows', n => distance(n) + ' with a slipstream boost.'],
  ['airResidues', 12, 'Air time', 'ramp', n => 'Covered ' + distance(n) + ' in the air.'],
  ['shieldSaves', 3, 'Force field', 'shield', n => 'Shields stopped ' + count(n, 'hit') + '.'],
  ['wallsBroken', 2, 'Demolition crew', 'c14', n => 'Smashed through ' + count(n, 'barrier') + '.'],
  ['boxes', 8, 'Unboxing', 'box', n => 'Opened ' + count(n, 'item box', 'item boxes') + '.'],
]

// Weight exceptional counts against the rest of this heat. The mean also
// raises the bar on long circuits where everyone jumps or boosts often.
export function raceAwards(field, length) {
  const candidates = []
  function offer(driver, score, title, icon, detail, punchline) {
    candidates.push({ driver, score, title, icon, detail, punchline })
  }
  for (const [key, scale, title, icon, describe, punchline] of feats) {
    const mean = field.reduce((sum, p) => sum + p.stats[key], 0) / field.length
    for (const p of field) {
      const n = p.stats[key]
      const excess = Math.max(0, n - mean)
      if (n >= 1) offer(p, (n + 2 * excess) / (scale + 2 * mean), title, icon, describe(n), punchline)
    }
  }
  for (const [i, p] of field.entries()) {
    if (field.length > 1 && field.every(q => q === p || p.stats.targets.has(q.id))) {
      offer(p, (field.length + 1) / 2, 'O₂ distributor', 'mega', field.length === 2
        ? 'Hit the only rival with oxygen.' : 'Hit all ' + count(field.length - 1, 'rival') + ' with oxygen.', 'No witnesses.')
    }
    if (i && p.finish && p.finish - field[i - 1].finish < 0.1) {
      const gap = Math.round((p.finish - field[i - 1].finish) * 1000)
      offer(p, 2.5 * (1 - gap / 100), 'Dead heat', 'flag', gap
        ? 'Just ' + gap + ' ms behind the kart ahead.' : 'Two karts crossed the line in the same millisecond.')
    }

    // Even a solo race without a single pickup has three reportable facts.
    if (!p.finish) {
      const percent = Math.max(0, Math.floor(100 * p.d / length))
      offer(p, 0, 'Missing in action', 'flag', 'Reached ' + percent + '%.', 'Search party dispatched.')
    } else if (i === 0) {
      offer(p, 0.1, 'Against the clock', 'cup', 'Stopped the clock at ' + p.finish.toFixed(2) + ' s.')
    } else {
      const gap = p.finish - field[0].finish
      offer(p, gap / p.finish, 'Chasing the leader', 'flag', 'Finished ' + gap.toFixed(2) + ' s behind first.')
    }
    if (!p.stats.falls) offer(p, 0, 'Stable condition', 'shield', 'Stayed on the track with zero falls.')
    if (!p.stats.hits) offer(p, 0, 'Do no harm', 'heme', 'Zero oxygen hits.', 'The Hippocratic oath survives.')
  }

  // Reserve one card per late hit victim before ranking the other highlights.
  const victims = field.filter(({ finish, stats: { lastTeleHit } }) =>
    finish && lastTeleHit !== null && lastTeleHit <= finish && finish - lastTeleHit <= 15 + 1e-8)
  const seen = new Set(victims)
  const awards = victims.map(({ id }) => ({
    id, title: 'Victim', icon: 'tele', detail: 'got hit by tele-shot before the finish line.',
  }))
  let usedPunchline = false
  let humans = Math.max(0, Math.min(2, field.filter(p => !p.bot).length) - victims.filter(p => !p.bot).length)
  const limit = Math.max(3, awards.length + humans)
  candidates.sort((a, b) => b.score - a.score)
  while (awards.length < limit) {
    const pick = candidates.find(({ driver, title }) =>
      (!driver.bot || awards.length + humans < limit) &&
      (!seen.has(driver) || seen.size === field.length) &&
      !awards.some(a => a.title === title))
    if (!pick) break
    const { driver, title, icon, detail, punchline } = pick
    if (!driver.bot && !seen.has(driver) && humans) humans--
    seen.add(driver)
    const joke = !usedPunchline && punchline
    if (joke) usedPunchline = true
    awards.push({ id: driver.id, title, icon, detail: joke ? detail + ' ' + joke : detail })
  }
  return awards
}
