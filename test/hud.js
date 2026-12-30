// Exercise the real race overlay and Web Audio mixer without needing a GPU.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { jets } from '../public/race.js'
import { rockets } from '../public/rocket.js'
import { raceEffects } from '../public/sound.js'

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
      Object.assign(race.racers[0], { d: 440, v: 65, ammo: 3, drift: 92, driftSide: 1, barrier: 4, blocks: 2,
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
    window.hud.inventory({ ...p, followTime: 0.5 })
  })
  assert.equal(await page.textContent('#windLabel'), 'Windschatten')
  assert.equal(await page.locator('#wind').evaluate(el => el.style.getPropertyValue('--remaining')), '0.5')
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
  assert.equal((await page.textContent('#itemRack')).trim(), '')
  assert.equal(await page.getAttribute('#nextItem', 'aria-label'), 'Next item, Insulin')
  assert.equal(await page.getAttribute('#activeItem', 'aria-label'), 'Triple lipid, 2 left')
  assert.equal(await page.locator('#megaCharge').count(), 0)
  assert.equal(await page.locator('#ammo span').count(), 3)
  assert.equal(await page.locator('#ammo .on').count(), 3)
  assert.equal(await page.textContent('#lipidCount'), '2')
  assert.equal(await page.isChecked('#startHelper'), false)
  assert.equal(await page.locator('#itemReel svg').count(), 10)
  assert.equal(await page.locator('#itemReel').evaluate(el => el.getAnimations()[0].effect.getTiming().duration), 930)
  assert.equal(await page.locator('#rollName').evaluate(el => el.getAnimations()[0].animationName), 'lockItem')
  close(await page.evaluate(() => hud.rollUntil - hud.race.time), 3.45)
  assert.equal(await page.textContent('#rollName'), 'Insulin')
  assert.equal(await page.inputValue('#reelSize'), '150')
  const small = await box('.rollWindow')
  await page.selectOption('#reelSize', '200', { force: true })
  close((await box('.rollWindow')).width, small.width * 4 / 3)
  await page.reload()
  await showHud()
  assert.equal(await page.inputValue('#reelSize'), '200')
  // The reel stays in the same place during the spin and the name lock.
  await page.evaluate(() => {
    const p = window.hud.race.racers[0]
    p.inventory = [{ kind: 'insulin', uses: 1 }, { kind: 'triple', uses: 3 }]
    window.hud.inventory(p)
    window.hud.roll('triple')
  })
  const reelX = (await box('#itemRoll')).x
  for (const ms of [220, 1200]) {
    await page.evaluate(t => {
      for (const a of document.getElementById('itemRoll').getAnimations({ subtree: true })) {
        a.pause()
        a.currentTime = t
      }
    }, ms)
    const roll = await box('#itemRoll')
    close(roll.x, reelX)
    assert.equal(await page.locator('.rollResult').evaluate(el => getComputedStyle(el).opacity), ms === 220 ? '0' : '1')
    close(roll.y + roll.height / 2, 450)
  }
  close((await box('#itemReel svg:last-child')).y, (await box('.rollWindow')).y + 1)
  await page.evaluate(() => {
    const p = hud.race.racers[0]
    hud.inventory({ ...p, barrier: 3, blocks: 1, weak: true, glycine: 4.5, testosterone: 9.5, iptg: 6, auto: 5, sulfur: 3, gravity: 4, kick: 1, shieldBoost: 1.5 })
    hud.roll('glycine')
  })
  assert.equal(await page.textContent('#rollName'), 'Glycine – backbone only')
  assert.equal(await page.textContent('#glycineTime b'), 'Glycine 5s')
  assert.equal(await page.locator('#glycineTime').evaluate(el => el.style.getPropertyValue('--remaining')), '0.225')
  assert.equal(await page.textContent('#testosteroneTime b'), 'Armor 10s')
  assert.equal(await page.locator('#testosteroneTime').evaluate(el => el.style.getPropertyValue('--remaining')), '0.95')
  assert.equal(await page.textContent('#shieldBoostTime b'), '+10% · 2s')
  assert.equal(await page.locator('#timers span:visible').count(), 8)
  assert.equal(await page.locator('#shieldTime').evaluate(el => el.style.getPropertyValue('--remaining')), '0.6')
  for (const selector of ['#glycineTime', '#shieldTime']) assert.ok(await page.locator(selector).evaluate(el => {
    const fill = getComputedStyle(el, '::before')
    return Math.abs(parseFloat(fill.height) - el.clientHeight) < 1 && fill.transform !== 'none' && getComputedStyle(el.querySelector('b')).color === 'rgb(255, 255, 255)'
  }))
  assert.ok(await page.isVisible('#effectStrip #shieldTime'))
  for (const [width, height] of [[1600, 900], [844, 390], [568, 320], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(touch => document.body.classList.toggle('touch', touch), width < 1000)
    const rack = await box('#itemRack')
    const timers = await box('#timers')
    assert.ok(timers.x >= 0 && timers.x + timers.width < width / 2 && timers.y > 0 && timers.y + timers.height < height)
    const steer = await box('.steer')
    if (steer) assert.ok(timers.y + timers.height < steer.y)
    const active = await box('#activeItem svg'), next = await box('#nextItem'), speed = await box('#velocity')
    close(active.x + active.width / 2, width / 2)
    close(active.x + active.width / 2, speed.x + speed.width / 2)
    assert.ok(rack.y > height / 2 && rack.y + rack.height < speed.y)
    assert.ok(next.x > rack.x + rack.width && next.x + next.width < (await box('#drift')).x)
    for (const size of ['150', '200']) {
      await page.selectOption('#reelSize', size, { force: true })
      const roll = await box('#itemRoll')
      if (width === 1600) close(timers.x + timers.width, width - roll.x)
      assert.ok(await page.locator('#rollName').evaluate(e => e.scrollWidth <= e.clientWidth + 1))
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
  assert.equal(await page.getAttribute('#activeItem', 'aria-label'), 'Triple lipid, 3 left')
  assert.ok(await page.isHidden('#glycineTime'))
  assert.ok(await page.isHidden('#testosteroneTime'))
  assert.ok(await page.isHidden('#shieldBoostTime'))
  assert.ok(await page.isHidden('#nextItem'))
  await page.evaluate(() => {
    const p = hud.race.racers[0]
    hud.inventory({ ...p, inventory: [{ kind: 'c14', uses: 1 }], gravity: 7.8 })
    hud.roll('c14')
  })
  assert.equal(await page.getAttribute('#activeItem use', 'href'), '#ic-c14')
  assert.equal(await page.textContent('#rollName'), 'C14')
  assert.equal(await page.textContent('#gravityTime b'), '1.6 g · 8s')
  await page.evaluate(async () => {
    const { GravityLens } = await import('./combat-fx.js')
    window.lens = new GravityLens()
  })
  const spiral = (time, overrides = {}) => page.evaluate(([t, props]) => {
    const p = { id: 1, gravity: 5, ...props }
    return lens.update(p, 1, t, 16 / 9) && lens.material.uniforms.lens.value.toArray()
  }, [time, overrides])
  assert.equal(await spiral(0, { id: 2 }), false)
  assert.equal(await spiral(0, { finish: 12 }), false)
  assert.equal(await spiral(0, { gravity: 0 }), false)
  assert.notDeepEqual(await spiral(0), await spiral(1))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.deepEqual(await spiral(0), await spiral(1))
  await page.evaluate(() => lens.dispose())
  assert.equal(await page.locator('#rollName').evaluate(el => el.getAnimations().length), 0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  // Drive the same timing bar from a real ramp snapshot on desktop and touch.
  await page.evaluate(async () => {
    const { Race, KEY, setKeys } = await import('./race.js')
    const { track, lineup } = window.hud.race
    const race = new Race(track, lineup)
    const [p] = race.racers
    const ramp = track.items.find(o => o.kind === 'ramp')
    race.time = 3
    Object.assign(p, { d: ramp.d - 0.1, x: ramp.x, v: 50, keys: KEY.GAS })
    window.advanceRamp = (steps, slam) => {
      if (slam) setKeys(p, KEY.GAS | KEY.JUMP)
      for (let i = 0; i < steps; i++) race.step()
      window.hud.race.receive(race.snapshot(), race.time * 1000)
      window.hud.draw(window.hud.race.racers[0], race.time * 1000)
    }
    window.advanceRamp(1)
  })
  assert.equal(await page.textContent('#slamText'), 'Slam in 0.39s')
  assert.equal(await page.textContent('[data-key="32"]'), 'Slam')
  await page.evaluate(() => window.advanceRamp(31))
  assert.ok(await page.isVisible('#slamHint.ready'))
  assert.equal(await page.textContent('#slamText'), 'Slam now!')
  for (const [width, height] of [[390, 844], [844, 390], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(touch => document.body.classList.toggle('touch', touch), width < 1000)
    const hint = await box('#slamHint'), gauge = await box('#slamGauge'), needle = await box('#slamNeedle')
    assert.ok(hint.y + hint.height < height * 0.39 && hint.x > 0 && hint.x + hint.width < width)
    assert.ok(Math.abs((needle.x + needle.width / 2 - gauge.x) / gauge.width - 0.5) < 0.02)
    assert.ok(await page.isVisible(width < 1000 ? '[data-key="32"].slamReady' : '#slamHint kbd'))
  }
  await page.evaluate(() => window.advanceRamp(9, true))
  assert.ok(await page.isHidden('#slamHint'))
  assert.equal(await page.textContent('[data-key="32"]'), 'Jump')
  assert.equal(await page.evaluate(() => window.hud.race.walls.length), 1)
  assert.equal(await page.evaluate(() => window.hud.race.racers[0].slamBoost), 1)

  // A ramp is optional. It shouldn't hide a hit, but a jump warning should.
  const notices = await page.evaluate(() => {
    const { race } = hud
    const ramp = race.track.items.find(o => o.kind === 'ramp')
    const p = race.racers[0]
    Object.assign(p, { d: ramp.d - 25, v: 50, slamBoost: 0 })
    race.walls = []
    const notice = now => {
      hud.draw(p, now)
      return document.getElementById('notice').textContent
    }
    const approach = notice(5000)
    hud.events([['ramHit', 2, p.id]])
    const ram = notice(5050)
    race.walls.push({ d: p.d + 5, kind: 'c14', until: race.time + 10 })
    return [approach, ram, notice(5100)]
  })
  assert.deepEqual(notices, ['β ramp ahead', 'Ram hit!', 'Wall · Jump!'])

  // Slide warnings must leave both action buttons and the drift meter available.
  const surfaces = await page.evaluate(async () => {
    const { Track } = await import('./track.js')
    const { Race } = await import('./race.js')
    const { ClientRace, Hud } = await import('./client-race.js')
    const { lineup } = hud.race
    const result = []
    for (const track of [new Track(40), new Track(0)]) {
      const race = new Race(track, lineup)
      const client = new ClientRace(track, lineup, 1)
      const display = new Hud(client, hud.sound)
      const [p] = race.racers
      race.time = 16
      const draw = (d, x = 0) => {
        Object.assign(p, { d, x, v: 50, drift: 92, driftSide: 1 })
        race.time += 0.1
        client.receive(race.snapshot(), race.time * 1000)
        display.draw(client.racers[0], race.time * 1000)
        const text = id => document.getElementById(id).textContent
        const actions = document.querySelectorAll('#touch :is([data-key="16"],[data-key="64"]):enabled')
        result.push([text('structure'), text('notice'), text('boostMode'), actions.length, document.getElementById('drift').hidden])
      }
      if (track.raggedHelices.length) {
        const { crest } = track.raggedHelices[0]
        const plate = crest.panels.find(o => crest.spiked(o, race.time))
        draw(plate.start - 4, plate.x + 1)
      } else {
        const slide = track.slides[0]
        draw(slide.goods.find(o => o.kind === 'box').d - 17)
        for (const cut of slide.cuts.filter(c => c.side)) draw(cut.start - 4)
        draw(15)
      }
    }
    return result
  })
  assert.deepEqual(surfaces, [
    ['β-Slide', 'Gap · Jump!', 'Boost', 2, false],
    ['β-Slide', '', 'Boost', 2, false],
    ['β-Slide', '', 'Boost', 2, false],
    ['Bridge', '', 'Boost', 2, false],
    ['Ragged helix', 'Spikes · Right!', 'Boost', 2, false],
  ])

  // Render each engine past two loop boundaries, release it and check the tail.
  assert.equal(new Set(rockets.map(r => r.file)).size, jets.length)
  await page.evaluate(async count => {
    const { Sound } = await import('./sound.js')
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(2, 44100 * (4 * count + 65), 44100) }
    }
    const sound = window.sound = new Sound(true)
    sound.setLevel('engine', 0)
    sound.setLevel('music', 0)
    sound.unlock()
  }, jets.length)
  await page.waitForFunction(({ count, samples }) => window.sound.rockets.filter(Boolean).length === count &&
    window.sound.motors.size === 3 && samples.every(key => window.sound.samples[key]),
  { count: jets.length, samples: Object.keys(raceEffects) })
  const boostGain = await page.evaluate(() => window.sound.buses.boost.gain.value)
  assert.ok(Math.abs(boostGain - 0.35 * 0.8) < 1e-6)
  await page.evaluate(async () => {
    const { Track } = await import('./track.js')
    const { courses } = await import('./circuits.js')
    const { Race } = await import('./race.js')
    const { ClientRace, Hud } = await import('./client-race.js')
    const { collectBase } = await import('./polymerase.js')
    const track = new Track(courses.findIndex(c => c.theme === 'polymerase-drift'))
    const entries = [{ car: 0, jet: 0, buffer: 0, id: 1, name: 'Astra' },
      { car: 0, jet: 0, buffer: 0, id: -1, name: 'CPU', bot: true }]
    const race = new Race(track, entries)
    const client = new ClientRace(track, entries, 1)
    const guide = new Hud(client, window.hud.sound)
    window.drawDeadline = remaining => {
      race.racers[0].finish = 12
      race.endAt = 312
      race.time = race.endAt - remaining
      client.receive(race.snapshot(), race.time * 1000)
      guide.draw(client.racers[1], race.time * 1000)
    }
    const start = race.time
    window.drawGuide = elapsed => {
      race.time = start + elapsed
      if (race.time > 0) for (const base of 'AATGC') collectBase(race.racers[0], base)
      client.receive(race.snapshot(), elapsed * 1000)
      guide.draw(client.racers[0], elapsed * 1000)
    }
    window.drawGuide(4.99)
  })
  assert.deepEqual(await page.locator('#baseGuide svg:visible').evaluateAll(icons =>
    icons.map(icon => icon.querySelectorAll('circle').length / 2)), [10, 9, 11, 8])
  assert.deepEqual(await page.locator('#baseGuide div > span').allTextContents(), [
    '+16.8% boost regeneration', '+8.4% speed', '+56% drift boost', '+14% acceleration\n−14% speed loss on hits',
  ])
  assert.equal(await page.textContent('#baseIntro p b'), '5 seconds')
  assert.ok(await page.isHidden('#flyover'))
  await page.evaluate(() => window.drawGuide(5))
  assert.ok(await page.isHidden('#baseIntro') && await page.isVisible('#flyover'))
  await page.evaluate(() => window.drawGuide(20))
  assert.equal(await page.locator('#baseTimers span:visible').count(), 4)
  assert.equal(await page.textContent('#timerA b'), '×2 · 5s')

  await page.evaluate(() => window.drawDeadline(30.1))
  assert.ok(await page.isHidden('#raceDeadline') && await page.isVisible('#skipWait'))
  await page.evaluate(() => window.drawDeadline(30))
  assert.equal(await page.textContent('#deadlineSeconds'), '30s')
  for (const [width, height] of [[568, 320], [320, 568], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    const banner = await box('#raceDeadline'), skip = await box('#skipWait')
    assert.ok(skip.y > banner.y + banner.height && skip.y + skip.height <= height)
    for (const selector of ['#cancelDeadline', '#skipWait']) {
      assert.ok(await page.locator(selector).evaluate(button => {
        const { x, y, width, height } = button.getBoundingClientRect()
        return document.elementFromPoint(x + width / 2, y + height / 2) === button
      }), selector + ' stays clickable at ' + width + '×' + height)
    }
  }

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
      [15.9, 'lipidPop'], [17, 'shatter'], [17.8, 'incinerate'],
    ]
    for (const [at, event] of events) {
      stops.push(ctx.suspend(base + at).then(() => { sound.play(event); return ctx.resume() }))
    }
    // Change spectator focus at speed. Each motor crosses its loop point at full throttle.
    const motors = []
    for (const [i, jet] of [0, 2, 5].entries()) {
      const start = base + 19 + 5.5 * i
      stops.push(ctx.suspend(start).then(() => {
        sound.setLevel('engine', 80)
        sound.engine(15, 0, jet)
        const { source } = sound.motor
        motors.push({ start, low: source.playbackRate.value, duration: source.buffer.duration, loop: source.loop })
        sound.engine(120, 0, jet)
        return ctx.resume()
      }))
      stops.push(ctx.suspend(start + 5).then(() => {
        motors[i].high = sound.motor.source.playbackRate.value
        return ctx.resume()
      }))
    }
    stops.push(ctx.suspend(base + 35.5).then(() => { sound.engine(0, 0); return ctx.resume() }))
    stops.push(ctx.suspend(base + 36.1).then(() => { sound.rumble(0); return ctx.resume() }))
    const blasts = [37, 42, 47].map(at => base + at)
    for (const [i, at] of blasts.entries()) {
      stops.push(ctx.suspend(at).then(() => { sound.rumble(i + 3); return ctx.resume() }))
    }
    // A carrier crosses left to right and the couriers come back from the right.
    const passes = [[base + 54, true, 1], [base + 59.5, false, -1]]
    stops.push(ctx.suspend(base + 61).then(() => { sound.play('bomb'); return ctx.resume() }))
    for (const [at, large, side] of passes) {
      stops.push(ctx.suspend(at).then(() => { sound.flyby({ large, side }); return ctx.resume() }))
    }
    sound.engine(65, 1, 0)
    const output = await ctx.startRendering()
    await Promise.all(stops)
    const peak = (start, end, channel = 0) => {
      const data = output.getChannelData(channel)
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
    effects.push(['comet', peak(base + 36.1, base + 36.8)])
    effects.push(['carrier', peak(base + 56.4, base + 56.9)], ['bomb', peak(base + 61, base + 61.2)])
    const eruptions = blasts.map(at => ({ peak: peak(at, at + 2), tail: peak(at + 4.93, at + 4.98) }))
    const pans = passes.map(([at, large]) => [0.14, 0.66].map(f => {
      const t = at + f * (large ? 5.4 : 1.24)
      return peak(t, t + 0.1, 0) - peak(t, t + 0.1, 1)
    }))
    for (const m of motors) m.sustain = peak(m.start + 4.8, m.start + 5)
    return { burns, effects, eruptions, pans, flight: peak(base + 12.57, base + 12.67), motors, stopped: peak(base + 35.8, base + 36) }
  })
  for (const [jet, r] of renders.burns.entries()) {
    assert.ok(r.ignition > .01 && r.sustain > .01 && r.release > .001 && r.quiet === 0 && r.seam < 1e-6,
      jets[jet].name + ' ' + JSON.stringify(r))
  }
  for (const [event, peak] of renders.effects) assert.ok(peak > .01 && peak < 1, event + ' peak ' + peak)
  const [third, fourth, fifth] = renders.eruptions
  assert.ok(third.peak > .01 && third.peak < fourth.peak && fourth.peak < fifth.peak && fifth.peak < 1)
  assert.ok(third.tail === 0 && fourth.tail === 0 && fifth.tail > .001)
  assert.equal(renders.flight, 0)
  assert.deepEqual(renders.pans.map(pair => pair.map(Math.sign)), [[1, -1], [-1, 1]])
  for (const [i, m] of renders.motors.entries()) {
    assert.ok(m.loop && m.duration === 6 && m.low < m.high && m.sustain > 0.01 && m.sustain < 1, JSON.stringify(m))
    assert.ok(Math.abs(m.high - [1.52, 1.58, 1.36][i]) < 0.001)
  }
  assert.equal(renders.stopped, 0)
  assert.deepEqual(errors, [])
  console.log('Compact HUD, Windschatten, both reels, inventory, jets, motors, sampled effects, shield and Caldera rumbles passed.')
} finally {
  await browser?.close()
  game.close()
}
