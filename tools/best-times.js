// List or remove saved best times, also while the game is running:
// node tools/best-times.js times.json
// node tools/best-times.js times.json remove 12 15
import { readFileSync } from 'node:fs'
import { BestTimes, parseTimes } from '../best-times.js'
import { formatTime } from '../public/client-race.js'
import { raceSpeeds } from '../public/race.js'
import { themes } from '../public/themes.js'
import { trackLevels } from '../public/track.js'

const [file, action, ...rest] = process.argv.slice(2)
const ids = rest.map(Number)
if (!file || (action && (action !== 'remove' || !ids.length || !ids.every(Number.isInteger)))) {
  throw Error('Usage: node tools/best-times.js FILE [remove NUMBER ...]')
}
// Stop here if this is some other file. The game would set it aside.
parseTimes(readFileSync(file, 'utf8'))
const best = new BestTimes(file)
if (action) console.log('Removed: ' + best.remove(ids))
else {
  for (const { name, pdb, circuit, theme, speed, level, times } of best.lists.values()) {
    console.log('\n' + name + ' · ' + pdb + ' · ' + (themes.find(({ id }) => id === theme)?.name || theme) + ' · ' + raceSpeeds[speed].name + ' speed · ' + trackLevels[level].name + ' track' + (circuit ? ' · Best laps' : ''))
    for (const { id, name, time, date } of times) console.log(['  #' + id, formatTime(time, 3), date, name].join('  '))
  }
}
