// Exercise the real race overlay and Web Audio mixer without needing a GPU.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { jets } from '../public/race.js'
import { rockets } from '../public/rocket.js'

const game = await serve({ port: 0, local: true })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH })
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok()) errors.push(r.url()) })
  await page.route('**/main.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(game.urls[0])
  async function showHud() {
    await page.evaluate(async () => {
      const { Track } = await import('./track.js')
      const { Race } = await import('./race.js')
      const { Sound } = await import('./sound.js')
      const { Settings } = await import('./settings.js')
      const { ClientRace, Hud } = await import('./client-race.js')
      const track = new Track(0)
      const entries = [{ car: 0, jet: 0, buffer: 0, id: 1, name: 'Astra' }]
      const race = new Race(track, entries)
      race.time = 14
      Object.assign(race.racers[0], { d: 440, v: 65, ammo: 6, drift: 92, driftSide: 1, barrier: 4, blocks: 2,
        inventory: [{ kind: 'triple', uses: 2 }, { kind: 'insulin', uses: 1 }] })
      const client = new ClientRace(track, entries, 1)
      const sound = new Sound(false)
      new Settings({ read: key => localStorage.getItem(key), write: (k, v) => localStorage.setItem(k, v) }, sound)
      document.querySelector('#title').hidden = true
      document.querySelector('#race').hidden = false
      const hud = new Hud(client, sound)
      client.receive(race.snapshot(), 1000)
      hud.events([['box', 1, 'insulin']])
      hud.draw(client.racers[0], 1000)
      for (const a of document.getAnimations()) {
        a.pause()
        a.currentTime = 950
      }
      await document.fonts.ready
      window.hud = hud
    })
  }
  await showHud()
  const box = selector => page.locator(selector).boundingBox()
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.1, actual + ' vs ' + expected)
  close((await box('#rearView')).width, 900 * .44 * 1.1)
  close((await box('.charge')).width, 1600 * .231 * 1.2)
  close((await box('#resources')).height, 1600 * .0382 * 1.2)
  assert.equal(await page.textContent('#nextName'), 'Insulin')
  assert.match(await page.textContent('#itemAction'), /×2/)
  assert.equal(await page.locator('#itemReel svg').count(), 7)
  assert.equal(await page.textContent('#rollName'), 'Insulin')
  assert.equal(await page.inputValue('#reelSize'), '150')
  const small = await box('.rollWindow')
  await page.selectOption('#reelSize', '200', { force: true })
  close((await box('.rollWindow')).width, small.width * 4 / 3)
  await page.reload()
  await showHud()
  assert.equal(await page.inputValue('#reelSize'), '200')
  for (const [width, height] of [[1600, 900], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(touch => document.body.classList.toggle('touch', touch), width < 1000)
    const rack = await box('#itemRack')
    assert.ok(rack.y > height / 2 && rack.x > width / 2 && rack.x + rack.width <= width)
    assert.ok(rack.y + rack.height < (await box('.charge')).y)
    assert.ok((await box('#drift')).y > (await box('#itemRoll')).y)
  }
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    p.inventory.shift()
    window.hud.inventory(p)
  })
  assert.equal(await page.textContent('#itemName'), 'Insulin')
  assert.equal(await page.textContent('#nextName'), '')

  // Render each engine past two loop boundaries, release it and check the tail.
  assert.equal(new Set(rockets.map(r => r.file)).size, jets.length)
  await page.evaluate(async count => {
    const { Sound } = await import('./sound.js')
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(2, 44100 * 4 * count, 44100) }
    }
    const sound = window.sound = new Sound(true)
    sound.setLevel('engine', 0)
    sound.setLevel('music', 0)
    sound.unlock()
  }, jets.length)
  await page.waitForFunction(count => window.sound.rockets.filter(Boolean).length === count, jets.length)
  const renders = await page.evaluate(async () => {
    const sound = window.sound
    const { ctx, rockets } = sound
    const stops = []
    for (const jet of rockets.keys()) {
      if (jet) stops.push(ctx.suspend(4 * jet).then(() => { sound.engine(65, 1, jet); return ctx.resume() }))
      stops.push(ctx.suspend(4 * jet + 2.7).then(() => { sound.engine(65, 0, jet); return ctx.resume() }))
    }
    sound.engine(65, 1, 0)
    const output = await ctx.startRendering()
    await Promise.all(stops)
    const data = output.getChannelData(0)
    return rockets.map(({ buffer, loopStart, loopEnd }, jet) => {
      const peak = (start, end) => {
        const offset = jet * 4 * ctx.sampleRate
        let value = 0
        for (let i = Math.round(start * ctx.sampleRate); i < end * ctx.sampleRate; i++) {
          value = Math.max(value, Math.abs(data[offset + i]))
        }
        return value
      }
      const samples = buffer.getChannelData(0)
      return {
        ignition: peak(0, .13), sustain: peak(2.4, 2.65), release: peak(2.8, 2.95), quiet: peak(3.75, 4),
        seam: Math.abs(samples[Math.round(loopEnd * ctx.sampleRate) - 1] - samples[Math.round(loopStart * ctx.sampleRate) - 1]),
      }
    })
  })
  for (const [jet, r] of renders.entries()) {
    assert.ok(r.ignition > .01 && r.sustain > .01 && r.release > .001 && r.quiet === 0 && r.seam < 1e-6,
      jets[jet].name + ' ' + JSON.stringify(r))
  }
  assert.deepEqual(errors, [])
  console.log('Compact HUD, two reel sizes, inventory and all five rocket burns passed.')
} finally {
  await browser?.close()
  game.close()
}
