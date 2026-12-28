import { BOOST_UNIT } from './race.js'

const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')

// A typical high count puts different feats on a comparable scale. One
// self-inflicted mega hit is rarer than a handful of jumps or turbo pads.
const feats = [
  ['backfires', 1, 'Friendly fire', 'mega', n => 'Caught ' + count(n, 'blast') + ' from their own mega shot. Case closed.'],
  ['falls', 3, 'Organ donor', 'gravity', n => 'Fell off ' + (n === 1 ? 'once' : n + ' times') + '. The lab kept the spare parts.'],
  ['sugars', 5, 'Prediabetic', 'sugar', n => 'Devoured ' + count(n, 'sugar') + '. The pancreas has left the chat.'],
  ['stolen', 4 * BOOST_UNIT, 'Black market', 'insulin', n => {
    const bars = Number((n / BOOST_UNIT).toFixed(2))
    return 'Siphoned ' + (bars ? count(bars, 'bar') : 'a drop') + ' with insulin. No donor consent.'
  }],
  ['slicks', 3, 'Grease reaper', 'lipid-pickup', n => 'Caused ' + count(n, 'slip') + '. Police suspect foul oil.'],
  ['slams', 2, 'Flatline', 'c14', n => 'Landed ' + count(n, 'slam') + '. The asphalt has no pulse.'],
  ['rams', 2, 'Blunt force trauma', 'testosterone', n => 'Landed ' + count(n, 'ram hit') + '. The coroner ruled out natural causes.'],
  ['hits', 5, 'Oxidative stress', 'heme', n => 'Landed ' + count(n, 'oxygen hit') + '. Breathing is now optional.'],
  ['pads', 14, 'Defibrillator', 'atp', n => 'Hit ' + count(n, 'turbo pad') + '. Clear!'],
  ['jumps', 9, 'Flight risk', 'arrows', n => 'Made ' + count(n, 'jump') + '. Still no parachute.'],
  ['walls', 4, 'Cause of dent', 'c14', n => 'Hit ' + count(n, 'wall') + '. Dental records confirmed the driver.'],
  ['slips', 4, 'High cholesterol', 'lipid', n => 'Slipped ' + (n === 1 ? 'once' : n + ' times') + '. The arteries are a crime scene.'],
  ['boosts', 8, 'Adrenaline junkie', 'bolt', n => 'Used ' + count(n, 'boost') + '. The ECG ran out of paper.'],
  ['driftMeters', 300, 'Side effects', 'rotate', n => 'Drifted for ' + Math.round(n) + ' m. The coroner is still dizzy.'],
]

// Weight exceptional counts against the rest of this heat. The mean also
// raises the bar on long circuits where everyone jumps or boosts often.
export function raceAwards(field, length) {
  const candidates = []
  function offer(driver, score, title, icon, detail) {
    candidates.push({ driver, score, title, icon, detail })
  }
  for (const [key, scale, title, icon, describe] of feats) {
    const mean = field.reduce((sum, p) => sum + p.stats[key], 0) / field.length
    for (const p of field) {
      const n = p.stats[key]
      const excess = Math.max(0, n - mean)
      if (n >= 1) offer(p, (n + 2 * excess) / (scale + 2 * mean), title, icon, describe(n))
    }
  }
  for (const [i, p] of field.entries()) {
    if (field.length > 1 && field.every(q => q === p || p.stats.targets.has(q.id))) {
      offer(p, (field.length + 1) / 2, 'O₂ distributor', 'mega', field.length === 2
        ? 'Hit the only rival with oxygen. A very short hit list.'
        : 'Hit all ' + count(field.length - 1, 'rival') + ' with oxygen. No witnesses.')
    }
    if (i && p.finish && p.finish - field[i - 1].finish < 0.25) {
      const gap = Math.round((p.finish - field[i - 1].finish) * 1000)
      offer(p, 2.5 - gap / 100, 'Dead heat', 'flag', 'Missed the kart ahead by ' + gap + ' ms. Check both pulses.')
    }

    // Even a solo race without a single pickup has three reportable facts.
    if (!p.finish) {
      const percent = Math.max(0, Math.floor(100 * p.d / length))
      offer(p, 0, 'Missing in action', 'flag', 'Reached ' + percent + '%. Search party dispatched.')
    } else if (i === 0) {
      offer(p, 0.1, 'Time of death', 'cup', 'Stopped the clock at ' + p.finish.toFixed(2) + ' s. The clock never recovered.')
    } else {
      const gap = p.finish - field[0].finish
      offer(p, gap / p.finish, 'Late arrival', 'flag', 'Finished ' + gap.toFixed(2) + ' s behind first. Missed the funeral.')
    }
    if (!p.stats.falls) offer(p, 0, 'Stable condition', 'shield', 'Zero falls. The morgue has cancelled the booking.')
    if (!p.stats.hits) offer(p, 0, 'Do no harm', 'heme', 'Zero oxygen hits. The Hippocratic oath survives.')
  }

  const awards = [], seen = new Set()
  let humans = Math.min(2, field.filter(p => !p.bot).length)
  candidates.sort((a, b) => b.score - a.score)
  while (awards.length < 3) {
    const pick = candidates.find(({ driver, title }) =>
      (!driver.bot || awards.length + humans < 3) &&
      (!seen.has(driver) || seen.size === field.length) &&
      !awards.some(a => a.title === title))
    if (!pick) break
    const { driver, title, icon, detail } = pick
    if (!driver.bot && !seen.has(driver) && humans) humans--
    seen.add(driver)
    awards.push({ id: driver.id, title, icon, detail })
  }
  return awards
}
