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
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    window.hud.inventory({ ...p, followTime: 1.5 })
  })
  assert.equal(await page.textContent('#windLabel'), 'Windschatten')
  assert.equal(await page.locator('#wind').evaluate(el => el.style.getPropertyValue('--fill')), '0.5')
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    window.hud.inventory({ ...p, draft: 1.5 })
  })
  assert.equal(await page.textContent('#wind.active'), 'Windschatten +10%')
  await page.evaluate(() => window.hud.inventory(window.hud.race.racers[0]))
  assert.ok(await page.isHidden('#wind'))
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
  // Match the gallery's Insulin / Next Triple lipid queue. The reel must
  // stay in the same place during the spin and the reward reveal.
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    p.inventory = [{ kind: 'insulin', uses: 1 }, { kind: 'triple', uses: 3 }]
    window.hud.inventory(p)
    window.hud.roll('triple')
  })
  for (const ms of [220, 1000]) {
    await page.evaluate(t => {
      for (const a of document.getElementById('itemRoll').getAnimations({ subtree: true })) {
        a.pause()
        a.currentTime = t
      }
    }, ms)
    const roll = await box('#itemRoll')
    assert.ok(Math.abs(roll.x - (await box('#nextItem')).x) < 10)
    close(roll.y + roll.height / 2, 450)
  }
  for (const [width, height] of [[1600, 900], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(touch => document.body.classList.toggle('touch', touch), width < 1000)
    const rack = await box('#itemRack')
    assert.ok(rack.y > height / 2 && rack.x > width / 2 && rack.x + rack.width <= width)
    assert.ok(rack.y + rack.height < (await box('.charge')).y)
    for (const size of ['150', '200']) {
      await page.selectOption('#reelSize', size, { force: true })
      const roll = await box('#itemRoll')
      assert.ok(roll.x > width / 2 && roll.x + roll.width < width)
      close(roll.y + roll.height / 2, height / 2)
      assert.ok((await box('#drift')).y > roll.y + roll.height)
      const drop = await box('#dropLipid')
      assert.ok(!drop || roll.x + roll.width < drop.x || roll.y + roll.height < drop.y)
    }
  }
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    p.inventory.shift()
    window.hud.inventory(p)
  })
  assert.equal(await page.textContent('#itemName'), 'Triple lipid')
  assert.equal(await page.textContent('#nextName'), '')

  // Render each engine past two loop boundaries, release it and check the tail.
  assert.equal(new Set(rockets.map(r => r.file)).size, jets.length)
  await page.evaluate(async count => {
    const { Sound } = await import('./sound.js')
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(2, 44100 * (4 * count + 18), 44100) }
    }
    const sound = window.sound = new Sound(true)
    sound.setLevel('engine', 0)
    sound.setLevel('music', 0)
    sound.unlock()
  }, jets.length)
  await page.waitForFunction(count => window.sound.rockets.filter(Boolean).length === count &&
    Object.keys(window.sound.samples).length === 7, jets.length)
  const renders = await page.evaluate(async () => {
    const sound = window.sound
    const { ctx, rockets } = sound
    const stops = []
    for (const jet of rockets.keys()) {
      if (jet) stops.push(ctx.suspend(4 * jet).then(() => { sound.engine(65, 1, jet); return ctx.resume() }))
      stops.push(ctx.suspend(4 * jet + 2.7).then(() => { sound.engine(65, 0, jet); return ctx.resume() }))
    }
    // Let the tele-shot travel for longer than the 170 ms gallery preview.
    const base = 4 * rockets.length
    const events = [
      [0, 'box'], [1, 'fire'], [2.4, 'hit'], [3.8, 'mega'], [6.4, 'megaWarn'], [7.8, 'blast'],
      [12, 'tele'], [12.7, 'teleLock'], [14.2, 'plunge'], [14.5, 'teleBlast'],
      [17, 'shatter'],
    ]
    for (const [at, event] of events) {
      stops.push(ctx.suspend(base + at).then(() => { sound.play(event); return ctx.resume() }))
    }
    sound.engine(65, 1, 0)
    const output = await ctx.startRendering()
    await Promise.all(stops)
    const data = output.getChannelData(0)
    const peak = (start, end) => {
      let value = 0
      for (let i = Math.round(start * ctx.sampleRate); i < end * ctx.sampleRate; i++) {
        value = Math.max(value, Math.abs(data[i]))
      }
      return value
    }
    const burns = rockets.map(({ buffer, loopStart, loopEnd }, jet) => {
      const offset = 4 * jet
      const samples = buffer.getChannelData(0)
      return {
        ignition: peak(offset, offset + .13), sustain: peak(offset + 2.4, offset + 2.65),
        release: peak(offset + 2.8, offset + 2.95), quiet: peak(offset + 3.75, offset + 3.98),
        seam: Math.abs(samples[Math.round(loopEnd * ctx.sampleRate) - 1] - samples[Math.round(loopStart * ctx.sampleRate) - 1]),
      }
    })
    const effects = events.map(([at, event]) => [event, peak(base + at, base + at + .2)])
    return { burns, effects, flight: peak(base + 12.57, base + 12.67) }
  })
  for (const [jet, r] of renders.burns.entries()) {
    assert.ok(r.ignition > .01 && r.sustain > .01 && r.release > .001 && r.quiet === 0 && r.seam < 1e-6,
      jets[jet].name + ' ' + JSON.stringify(r))
  }
  for (const [event, peak] of renders.effects) assert.ok(peak > .01 && peak < 1, event + ' peak ' + peak)
  assert.equal(renders.flight, 0)
  assert.deepEqual(errors, [])
  console.log('Compact HUD, Windschatten, both reels, inventory, five jets, sampled effects and breaking shield passed.')
} finally {
  await browser?.close()
  game.close()
}
