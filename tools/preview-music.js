// Bounce a race loop with the same Web Audio instruments used in a real room.
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { serve } from '../server.js'
import { getTheme } from '../public/themes.js'
import { raceScore, raceScores } from '../public/scores/index.js'
import { fanfare } from '../public/scores/podium.js'

const { values } = parseArgs({ options: {
  theme: { type: 'string' }, output: { type: 'string' }, seconds: { type: 'string' },
  podium: { type: 'boolean' }, mix: { type: 'string' },
  overwrite: { type: 'boolean' }, help: { type: 'boolean' },
} })
if (values.help || !!values.theme === !!values.podium || (values.podium && values.mix !== undefined) ||
    !/\.wav$/i.test(values.output || '')) {
  console.log('node tools/preview-music.js (--theme ID [--mix original|overdrive] | --podium) --output FILE.wav [--seconds N] [--overwrite]')
  console.log('Available themes', Object.keys(raceScores).join(', '))
  process.exit(values.help ? 0 : 1)
}
const theme = values.podium ? { name: 'Podium' } : getTheme(values.theme)
const song = values.podium ? fanfare : raceScore(theme.id, values.mix)
const duration = song.duration ?? song.bars.length * (song.beats ?? 4) * 60 / song.bpm
const seconds = Number(values.seconds ?? duration)
if (!(seconds > 0 && seconds <= duration)) throw new Error('Choose a positive duration up to ' + duration + ' seconds')
const output = resolve(values.output)
if (!values.overwrite && existsSync(output)) throw new Error('Output exists. Pass --overwrite to replace ' + output)

async function bounce({ id, title, duration, count, rate, mix }) {
  const { Music } = await import('/music.js')
  // Render the previous two seconds as well so delayed notes cross the loop.
  const offset = Math.round((id ? 2.025 : 0.025) * rate)
  const ctx = new OfflineAudioContext(2, count + offset, rate)
  const music = new Music(ctx, ctx.destination)
  await music.start(id ? 'race' : 'podium', id ? duration - 2 : 0, id, mix)
  if (music.song.title !== title) throw new Error('Failed to load ' + title)
  // Keep the live graph small, even for long, dense arrangements.
  const pauses = []
  for (let t = 2; t < ctx.length / rate; t += 2) pauses.push(ctx.suspend(t))
  const queue = () => {
    for (let i = 0; i < 20; i++) music.schedule(ctx.currentTime + i * 0.1)
  }
  queue()
  const render = ctx.startRendering()
  for (const pause of pauses) {
    await pause
    queue()
    await ctx.resume()
  }
  const audio = await render
  const left = audio.getChannelData(0), right = audio.getChannelData(1)
  let peak = 0, power = 0
  for (let i = offset; i < audio.length; i += 8192) {
    const n = Math.min(8192, audio.length - i)
    const pcm = new Int16Array(n * 2)
    for (let j = 0; j < n; j++) {
      const l = left[i + j], r = right[i + j]
      peak = Math.max(peak, Math.abs(l), Math.abs(r))
      power += l * l + r * r
      pcm[2 * j] = Math.round(l * 32767)
      pcm[2 * j + 1] = Math.round(r * 32767)
    }
    await window.sendChunk(btoa(String.fromCharCode(...new Uint8Array(pcm.buffer))))
  }
  if (!(peak > 0 && peak <= 1)) throw new Error('Invalid or clipping audio, peak ' + peak)
  return { peak, rms: Math.sqrt(power / (2 * count)) }
}

const rate = 44100, count = Math.round(seconds * rate)
const header = Buffer.alloc(44)
header.write('RIFF')
header.writeUInt32LE(36 + count * 4, 4)
header.write('WAVEfmt ', 8)
header.writeUInt32LE(16, 16)
header.writeUInt16LE(1, 20)
header.writeUInt16LE(2, 22)
header.writeUInt32LE(rate, 24)
header.writeUInt32LE(rate * 4, 28)
header.writeUInt16LE(4, 32)
header.writeUInt16LE(16, 34)
header.write('data', 36)
header.writeUInt32LE(count * 4, 40)
const game = await serve({ port: 0, local: true })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH })
  const page = await browser.newPage()
  const chunks = [header]
  await page.exposeFunction('sendChunk', b64 => { chunks.push(Buffer.from(b64, 'base64')) })
  await page.route('**/main.js', r => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(game.urls[0])
  const mix = await page.evaluate(bounce, { id: theme.id, title: song.title, duration, count, rate, mix: values.mix })
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, Buffer.concat(chunks), { flag: values.overwrite ? 'w' : 'wx' })
  console.log(theme.name, song.title, seconds.toFixed(2) + 's', mix)
  console.log(output)
} finally {
  await browser?.close()
  game.close()
}
