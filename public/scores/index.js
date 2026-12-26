import { race } from '../score.js'
import { getTheme, MENU_THEME } from '../themes.js'
import winter from './winter-observatory.js'
import glassTide from './glass-tide.js'
import vesper from './vesper-station.js'
import silentBelt from './silent-belt.js'
import storms from './crown-of-storms.js'
import midnight from './midnight-transit.js'
import lava from './caldera-of-bells.js'
import orchid from './orchid-flood.js'
import crista from './crista-cathedral.js'
import nuclear from './nuclear-tides.js'
import golgi from './golgi-narrows.js'
import spectrum from './last-spectrum.js'
import polymerase from './polymerase-drift.js'
import polysome from './polysome-passage.js'
import m87 from './shadow-of-m87.js'

// Each browser chooses its mix. Portable tracks carry only the theme ID.
export const raceScores = {
  [MENU_THEME]: race,
  'winter-observatory': winter,
  'glass-tide': glassTide,
  'vesper-station': vesper,
  'silent-belt': silentBelt,
  'crown-of-storms': storms,
  'midnight-transit': midnight,
  'caldera-of-bells': lava,
  'orchid-flood': orchid,
  'crista-cathedral': crista,
  'nuclear-tides': nuclear,
  'golgi-narrows': golgi,
  'last-spectrum': spectrum,
  'polymerase-drift': polymerase,
  'polysome-passage': polysome,
  'shadow-of-m87': m87,
}

export const DEFAULT_RACE_MIX = 'overdrive'

export function raceScore(id, mix = DEFAULT_RACE_MIX) {
  const score = raceScores[getTheme(id).id]
  if (mix === 'original') return score
  if (mix === 'overdrive') return score.overdrive
  throw new Error('Unknown race mix: ' + mix)
}
