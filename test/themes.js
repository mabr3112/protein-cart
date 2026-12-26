// Smoke-test an entire playlist. The browser builds the actual worlds and
// plays the cues. The test server fast-forwards long straights between them.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { courses } from '../public/assets/molecules.js'
import { lobby } from '../public/score.js'
import { jets } from '../public/race.js'
import { raceScore } from '../public/scores/index.js'
import { MENU_THEME, themes } from '../public/themes.js'

const game = await serve({ port: 0, local: true })
const { room } = game
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: process.argv.includes('--gpu') ? ['--use-gl=angle', '--enable-gpu', '--use-angle=vulkan',
      '--disable-vulkan-surface', '--disable-gpu-compositing'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()) })
  await page.addInitScript(() => {
    window.AudioContext = class extends window.AudioContext {
      constructor(...args) {
        super(...args)
        window.audio = this
      }
    }
  })
  await page.goto(game.urls[0])
  assert.equal(await page.inputValue('#raceMix input:checked'), 'overdrive')
  await page.click('#audio')
  await page.check('#raceMix input[value="original"]')
  await page.click('#resume')
  await page.reload()
  assert.equal(await page.inputValue('#raceMix input:checked'), 'original')
  await page.click('#join')
  await page.waitForSelector('#lobby:visible')
  await page.waitForFunction(() => window.audio?.state === 'running')
  // Observe the actual cue selected by the HUD, including the return to
  // the menu. A running AudioContext alone could be playing the wrong song.
  await page.evaluate(async () => {
    const { Sound } = await import('./sound.js')
    const engine = Sound.prototype.engine
    Sound.prototype.engine = function (...args) {
      engine.apply(this, args)
      window.burn = this.burn
    }
    const { Music } = await import('./music.js')
    const start = Music.prototype.start
    Music.prototype.start = function (...args) {
      start.apply(this, args)
      window.cue = this.song.title
    }
  })
  const host = room.seats[0].client
  room.handle(host, { type: 'setup', bots: 0 }, 0)
  for (const [i, theme] of themes.entries()) {
    const course = { ...courses[0], theme: theme.id }
    room.handle(host, { type: 'import', course, append: i > 0 }, 1000 * (i + 1))
  }
  assert.equal(room.queue.length, themes.length)
  await page.waitForFunction(n => document.getElementById('trackOrder').childElementCount === n - 1, themes.length)
  await page.click('#start')
  for (const [i, theme] of themes.entries()) {
    await page.waitForSelector('#race:visible')
    assert.equal(room.race.track.theme.id, theme.id)
    // The race screen opens before the kart and textures are ready. Check
    // the new assets and let the previous heat's boost clear first.
    const road = theme.id === MENU_THEME ? 'slate' : theme.id + '-road'
    const assets = [theme.sky, './assets/' + road + '.webp']
    if (theme.id === 'polymerase-drift') assets.push('./assets/polymerase.bin')
    if (theme.id === 'polysome-passage') assets.push('./assets/ribosome.bin')
    await page.waitForFunction(paths => document.querySelector('#tags .tag') &&
      !document.querySelector('#chargeBar.active') &&
      paths.every(path => performance.getEntriesByName(new URL(path, location.href).href).length), assets)
    const p = room.race.racers[0]
    room.race.time = 0.1
    // Keep the scripted shot on the launch straight until Chrome draws it.
    // Software shader compilation can take longer than one boost.
    const launch = () => Object.assign(p, { v: 60, d: 60, boosting: 1 })
    launch()
    const hold = setInterval(launch, 300)
    try {
      await page.waitForSelector('#chargeBar.active')
      await page.waitForFunction(jet => window.burn?.jet === jet && window.burn.source.loopStart > 0, i % jets.length)
    } finally {
      clearInterval(hold)
    }
    await page.waitForTimeout(380)
    assert.deepEqual(errors, [], theme.id + ' ' + errors.join(', '))
    const before = i % 2 ? 'overdrive' : 'original'
    const after = i % 2 ? 'original' : 'overdrive'
    assert.equal(await page.evaluate(() => window.cue), raceScore(theme.id, before).title)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => window.audio.state === 'suspended')
    const frozen = room.race.time
    await page.check('#raceMix input[value="' + after + '"]')
    const song = raceScore(theme.id, after)
    assert.equal(await page.evaluate(() => window.cue), song.title)
    assert.equal(await page.textContent('#mixInfo'), song.title + ' · ' + song.bpm + ' BPM')
    assert.equal(room.race.time, frozen)
    await page.click('#resume')
    await page.waitForFunction(() => window.audio.state === 'running')
    assert.equal(await page.textContent('#heat'), 'Race ' + (i + 1) + ' / ' + themes.length)
    Object.assign(p, { v: 55, d: room.race.track.length - 0.02, fall: 0, yaw: 0, x: 0 })
    await page.waitForSelector('#results:visible')
    assert.equal(room.points[p.id], i + 1)
    if (room.state().next) await page.waitForFunction(() => document.getElementById('nextRace').textContent.includes('Up next'))
    console.log(theme.name, 'render, both mixes, boost and finish passed')
    // Fit a different engine to the scripted kart for the next heat.
    p.jet = (i + 1) % jets.length
    await page.click('#again')
  }
  await page.waitForSelector('#lobby:visible')
  assert.equal(await page.evaluate(() => window.cue), lobby.title)
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  game.close()
}
