// Launch two independent clients using a disposable server. With --full,
// finish the sprint in real time. --lan uses the host's actual private IP.
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { joinLobby, launchChrome, waitForRoom } from './browser-helpers.js'
import { serve } from '../server.js'
import { BOOST_UNIT, DRIFT_LENGTH, KEY, buffers, giveItem } from '../public/race.js'
import { courses, customSlot } from '../public/circuits.js'
import { pilot } from './pilot.js'

const flags = new Set(process.argv.slice(2))
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const game = await serve({ port: 0, local: !flags.has('--lan'), development: true })
const errors = []

async function newPlayer(browser, url, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    deviceScaleFactor: flags.has('--gpu') ? 1 : 0.65,
    hasTouch: mobile,
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('request', r => assert.ok(r.url().startsWith(url + '/'), 'All resources must be local'))
  await page.goto(url)
  await page.waitForSelector('#join:enabled')
  assert.ok(await page.isVisible('#gameVersion'))
  assert.equal(await page.innerText('#gameVersion'), 'v' + version)
  const ids = await page.locator('[id]').evaluateAll(els => els.map(el => el.id))
  assert.equal(new Set(ids).size, ids.length)
  return page
}

let browser
try {
  const { urls, room } = game
  if (flags.has('--lan')) assert.ok(urls[1], 'A private IPv4 interface is required for --lan')
  console.log('Testing', urls)
  browser = await launchChrome(flags.has('--gpu'))
  const host = await newPlayer(browser, urls[0], false)
  console.log('Renderer', await host.evaluate(() => {
    const gl = document.querySelector('#view').getContext('webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  }))
  await host.click('#help')
  await host.click('#close')
  await joinLobby(host)
  assert.ok(await host.isVisible('#gameVersion'))
  assert.equal(await host.innerText('#gameVersion'), 'v' + version)
  const controls = await host.textContent('#briefing')
  for (const word of ['Space', 'Jump', 'Shift', 'Alt', 'Drift', 'O₂', 'Fire', 'Lipid', 'Drop']) assert.ok(controls.includes(word))
  const guide = await host.textContent('#guide')
  assert.match(guide, /Relaxed 77% · Medium 93.5% · Fast 105%/)
  assert.doesNotMatch(guide, /\d (?:km|m|metres?|meters?)\b/)
  for (const word of ['Sugar', 'ATP', 'Glycine', 'Testosterone', 'Race-Dalton']) assert.ok(guide.includes(word))
  const meters = () => host.locator('.gearBars .meter i').evaluateAll(rows => rows.map(el => parseFloat(el.style.width)))
  const baseline = await meters()
  assert.equal(await host.textContent('#refillStat'), 'Refill 40s')
  assert.equal(baseline.length, 5)
  assert.ok(baseline.every(value => value > 0 && value <= 100))
  const stacked = await host.locator('#specs .meter').evaluateAll(bars => {
    const boxes = bars.map(el => el.getBoundingClientRect())
    return boxes.length === 8 && boxes.every((r, i) => r.width > 0 && r.height > 0 && (!i || r.top >= boxes[i - 1].bottom))
  })
  assert.ok(stacked, 'All eight ratings should stack below the kart')
  for (const id of ['chooseJet', 'chooseBuffer']) {
    const symbol = host.locator('#' + id)
    assert.equal((await symbol.textContent()).trim(), '')
    assert.ok(await symbol.locator('svg use').isVisible())
    const name = await symbol.getAttribute('aria-label')
    await symbol.click()
    assert.notEqual(await symbol.getAttribute('aria-label'), name)
  }
  assert.equal(await host.getAttribute('#jetIcon use', 'href'), '#jet-1')
  assert.equal(await host.getAttribute('#bufferIcon use', 'href'), '#flaskModel')
  assert.equal(await host.getAttribute('#flask', 'data-molecule'), buffers[1].molecule)
  await host.click('#prevJet')
  await host.click('#prevBuffer')
  assert.deepEqual(await meters(), baseline)
  await host.click('#nextBuffer')
  const hepes = await meters()
  assert.ok(hepes[2] > baseline[2] && hepes[3] < baseline[3] && hepes[4] < baseline[4])
  assert.equal(await host.textContent('#capacityStat'), '3 bars')
  await host.click('#prevBuffer')
  await host.click('#audio')
  assert.deepEqual(await host.locator('#mixer input').evaluateAll(sliders => sliders.map(s => s.valueAsNumber)), Array(6).fill(80))
  assert.ok(await host.isVisible('#mixer') && await host.isHidden('#bindings'))
  await host.click('#resume')
  await host.click('#gear')
  assert.ok(await host.isHidden('#mixer') && await host.isVisible('#bindings'))
  assert.ok(await host.isVisible('#widthTuning') && await host.isHidden('#drivingTuning'))
  assert.equal(await host.inputValue('#trackWidth'), '100')
  assert.equal(await host.inputValue('#trackBend'), '80')
  assert.equal(await host.isChecked('#startHelper'), false)
  await host.check('#startHelper')
  await host.uncheck('#startHelper')
  assert.equal(await host.evaluate(() => localStorage.getItem('pc-startHelper')), 'off')
  assert.equal(await host.textContent('#key-drop-0'), '2')
  assert.equal(await host.textContent('#key-drift-0'), 'Alt')
  await host.click('#key-drift-0')
  await host.keyboard.press('q')
  await host.click('#key-drift-0')
  await host.keyboard.press('AltLeft')
  assert.equal(await host.textContent('#key-drift-0'), 'Alt')
  await host.click('#resume')
  await host.fill('#name', 'Astra')
  await host.locator('#name').blur()
  await host.click('#inspect')
  await host.waitForSelector('#route:visible')
  await host.click('#close')
  await host.click('#invite')
  assert.equal(await host.innerText('#url'), room.url)
  assert.ok(await host.locator('#share img').evaluate(img => img.naturalWidth > 0))
  await host.click('#close')
  await host.click('#nextCar')
  await host.waitForFunction(() => document.getElementById('model').textContent === 'GFP')
  await host.click('#prevCar')
  await host.click('#nextJet')
  const solar = await meters()
  assert.ok(solar[0] > baseline[0] && solar[1] < baseline[1])
  // A faster cruise leaves a smaller gap to the same boosted speed.
  assert.ok(solar[2] < baseline[2])
  assert.match(await host.textContent('#strengthStat'), /^\+\d+\.\d+ res\/s$/)
  assert.deepEqual(solar.slice(3), baseline.slice(3))
  await host.waitForFunction(() => document.getElementById('model').textContent === 'RAD35')
  await host.selectOption('#bots', '0')
  await waitForRoom(() => room.seats[0].jet === 1 && room.bots === 0, 'customization')
  const guest = await newPlayer(browser, urls[1] || urls[0], true)
  await guest.tap('#join')
  await guest.waitForSelector('#lobby:visible')
  assert.ok(await guest.isVisible('#gameVersion'))
  await guest.fill('#name', 'Guest')
  await guest.locator('#name').blur()
  await guest.tap('#nextCar')
  await host.waitForSelector('#start:disabled')
  assert.equal(await guest.locator('#course').isDisabled(), true)
  assert.ok(await guest.locator('#raceSpeed').isDisabled())
  await guest.tap('#gear')
  assert.equal(await guest.isChecked('#startHelper'), false)
  await guest.check('#startHelper')
  assert.equal(await guest.evaluate(() => localStorage.getItem('pc-startHelper')), 'on')
  for (const id of ['#trackWidth', '#trackBend']) {
    assert.ok(await guest.isHidden(id) && await guest.isDisabled(id))
  }
  await host.selectOption('#raceSpeed', '2')
  await host.click('#gear')
  await host.locator('#trackBend').fill('116')
  await guest.waitForFunction(() => document.getElementById('bendValue').value === '116%')
  assert.equal(room.track.trackBend, 116)
  await host.locator('#trackWidth').press('End')
  await guest.waitForFunction(() => document.getElementById('raceSpeed').value === '2' &&
    document.getElementById('widthValue').value === '125%')
  assert.equal(room.track.trackWidth, 125)
  assert.equal(room.track.trackBend, 116)
  await host.click('#resetWidth')
  await host.click('#resetBend')
  await waitForRoom(() => room.track.trackBend === 80 && room.track.trackWidth === 100, 'reset Easy geometry')
  await host.click('#resume')
  await host.selectOption('#trackDifficulty', '1')
  await host.click('#gear')
  await host.waitForFunction(() => document.getElementById('bendValue').value === '90%')
  await host.click('#resume')
  await host.selectOption('#trackDifficulty', '0')
  await guest.tap('#resume')
  await host.selectOption('#raceSpeed', '1')
  await waitForRoom(() => room.track.trackWidth === 100 && room.raceSpeed === 1, 'restore Medium and default width')
  await guest.tap('#start')
  // Watch each flyover from the start, even if the other client is still loading.
  async function checkGrid(p) {
    await p.waitForSelector('#race.inFlight #flyover:visible')
    assert.ok(await p.isHidden('#gameVersion'))
    assert.deepEqual(await Promise.all([
      p.textContent('#flyTitle'), p.textContent('#flyHeat'), p.textContent('#countdown'), p.isHidden('#rearView'),
    ]), [room.track.course.name, 'Single race', '', true])
    await p.waitForSelector('#race:not(.inFlight) #countdown:visible')
    assert.ok(await p.isHidden('#flyover'))
    if (p === host) assert.ok(await p.isHidden('#launchHint'))
    const [glass, progress] = await Promise.all([p.locator('#rearView').boundingBox(), p.locator('#progress').boundingBox()])
    assert.ok(glass.width >= 140 && glass.height > 32 && glass.y + glass.height < progress.y)
  }
  await Promise.all([checkGrid(host), checkGrid(guest), host.click('#start:enabled')])
  const active = room.race
  assert.equal(active.racers.length, 2)
  // Locate the controls on the grid. Waiting several rendered frames for
  // each tap can carry an unsteered kart off the first bend in --full.
  const [go, boost, jump] = await Promise.all([KEY.GAS, KEY.BOOST, KEY.JUMP].map(key =>
    guest.locator('[data-key="' + key + '"]').boundingBox()))
  const tap = box => guest.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await guest.mouse.move(go.x + go.width / 2, go.y + go.height / 2)
  await Promise.all([host.keyboard.down('w'), guest.mouse.down()])
  await waitForRoom(() => active.racers.every(p => p.keys === KEY.GAS), 'both throttles')
  await waitForRoom(() => active.racers.every(p => p.d > 52), 'both clients driving')
  console.log('Both clients moving', active.racers.map(p => [p.name, Math.round(p.d), p.ammo]))
  if (!flags.has('--full')) {
    // A close pair can swap places between sampling the host and drawing
    // the mirror. Coast in a stable order on the straight for this check.
    await Promise.all([host.keyboard.up('w'), guest.mouse.up()])
    await waitForRoom(() => active.racers.every(p => !p.keys), 'both throttles released')
    for (const [i, p] of active.racers.entries()) {
      Object.assign(p, { d: 80 - i * 12, x: 0, v: 13, vx: 0, yaw: 0, fall: 0 })
    }
  }
  const [leader, trailer] = active.racers[0].d > active.racers[1].d ? [host, 'Guest'] : [guest, 'Astra']
  await leader.waitForFunction(name => !document.querySelector('#pursuit').hidden &&
    document.querySelector('#rearName').textContent === name, trailer)
  assert.equal(await host.locator('#chargeBar i').count(), buffers[0].bars)
  const fireShot = async () => {
    const driver = active.racers[0]
    // The full race can pick up oxygen during the guest reload and
    // still be recovering from a fall when the test gets control back.
    await waitForRoom(() => driver.ammo && !driver.fall && !driver.stun && !driver.cooldown,
      'first usable oxygen pickup', 60000)
    await host.keyboard.down('1')
    await waitForRoom(() => active.shotId > 0, 'shot before key release')
    await host.keyboard.up('1')
  }
  // Drive both clients through distinct, sequence-dependent pickups.
  if (!flags.has('--full')) {
    const coastTo = (p, o) => {
      Object.assign(p, { d: o.d - 4, x: o.x, v: 13, vx: 0, yaw: 0, fall: 0, kick: 0, pad: 0 })
    }
    const sugar = active.track.items.find(o => o.kind === 'sugar')
    const oxygen = active.track.items.find(o => o.kind === 'oxygen' && !active.track.section(o.d).tube)
    coastTo(active.racers[0], oxygen)
    coastTo(active.racers[1], sugar)
    await fireShot()
    await waitForRoom(() => active.racers[1].charge >= 2 * BOOST_UNIT, 'a sugar pickup')
    await guest.waitForFunction(() => document.querySelectorAll('#chargeBar .ready').length >= 2)
    const lipids = active.track.items.filter(o => o.kind === 'lipidPickup')
    // Test a single reserve drop per kart regardless of what the drivers
    // picked up while waiting for the earlier controls to render.
    for (const [i, p] of active.racers.entries()) {
      p.inventory.length = 0
      p.lipids = 0
      coastTo(p, lipids[i])
    }
    await waitForRoom(() => active.racers.every(p => p.lipids === 1), 'two reserve pickups')
    await host.waitForSelector('#lipidStock.ready')
    await guest.waitForSelector('#dropLipid[aria-label="Drop lipid"]:enabled')
    assert.ok(active.racers.every(p => p.lipids === 1 && !p.inventory.length && !p.fall))
    await Promise.all([host.keyboard.press('2'), guest.tap('#dropLipid')])
    await waitForRoom(() => active.slicks.length === 2, 'two dropped lipids')
    assert.equal(new Set(active.slicks.map(s => s.owner)).size, 2)
    await guest.waitForSelector('#dropLipid:disabled')
    await host.waitForSelector('#lipidStock:not(.ready)')
    const slick = active.slicks.find(s => s.owner === active.racers[0].id)
    Object.assign(active.racers[1], { d: slick.d - 3, x: slick.x, v: 20, vx: 0, yaw: 0, fall: 0 })
    await waitForRoom(() => active.racers[1].slip && active.slicks.length === 1, 'guest sliding on the host’s lipid')
    // Test the remaining controls on the straight, clear of the next bend.
    for (const [i, p] of active.racers.entries()) {
      Object.assign(p, { d: 14 - 6 * i, v: 0, vx: 0, yaw: 0, fall: 0, slip: 0, x: i ? 2 : -2 })
    }
    await host.keyboard.down('w')
  }
  // Observe short actions while Playwright is delivering the input. A
  // software-rendered frame can take longer than the jump or boost itself.
  if (flags.has('--full')) await guest.mouse.up()
  await Promise.all([
    waitForRoom(() => active.racers[0].boosting, 'Shift boost'),
    host.waitForSelector('#chargeBar.active'),
    host.keyboard.down('Shift'),
    waitForRoom(() => active.racers[1].boosting, 'touch boost'),
    tap(boost),
  ])
  await host.keyboard.up('Shift')
  await Promise.all([
    waitForRoom(() => active.racers[0].jump, 'Space jump'),
    host.keyboard.press('Space'),
    waitForRoom(() => active.racers[1].jump, 'touch jump'),
    tap(jump),
  ])
  const guestId = active.racers[1].id
  // Two moving views can saturate SwiftShader while Chrome creates
  // another WebGL context. A pause still enforces the real seat expiry.
  const software = !flags.has('--gpu')
  const pauseWhileLoading = software && !flags.has('--full')
  async function pauseRace() {
    await host.keyboard.press('Escape')
    await guest.waitForSelector('#race.paused:visible')
  }
  async function resumeRace() {
    await host.click('#resume')
    await Promise.all([host, guest].map(p => p.waitForSelector('#race:not(.paused):visible')))
  }
  async function reloadGuest() {
    if (pauseWhileLoading) await pauseRace()
    await guest.reload()
    await guest.waitForSelector(pauseWhileLoading ? '#race.paused:visible' : '#race:visible')
    assert.equal(room.seats[1].id, guestId)
    if (pauseWhileLoading) await resumeRace()
  }
  if (pauseWhileLoading) await host.keyboard.up('w')
  await reloadGuest()
  if (pauseWhileLoading) await host.keyboard.down('w')
  assert.equal(room.seats.length, 2)
  assert.equal(room.series, 1)
  await guest.keyboard.down('ArrowUp')
  await waitForRoom(() => active.racers[1].keys === KEY.GAS, 'reconnected throttle')
  if (flags.has('--full')) {
    await Promise.all([pilot(host, active, active.racers[0]), pilot(guest, active, active.racers[1]), fireShot()])
  } else {
    for (const [pos, label] of [[active.track.helices[0].start + 20, 'α-Helix · Outside'],
      [active.track.helices[1].start + 20, 'α-Helix · Inside'], [active.track.sheets[2][0] + 30, 'β-Sheet']]) {
      Object.assign(active.racers[0], { d: pos, x: 0, yaw: 0, vx: 0, fall: 0 })
      await host.waitForFunction(text => document.querySelector('#structure').textContent === text, label)
    }
    // The full race is also covered at 60 Hz without a renderer in race.test.js.
    for (const p of active.racers) {
      Object.assign(p, { d: active.track.length - 55, x: 0, yaw: 0, vx: 0, fall: 0 })
    }
  }
  await Promise.all([host, guest].map(p => p.waitForSelector('#results:visible', { timeout: 160000 })))
  assert.ok(active.racers.every(p => p.finish))
  assert.equal(await host.locator('.result').count(), 2)
  assert.equal(await guest.locator('.result').count(), 2)
  assert.deepEqual(await host.locator('.result').allTextContents(), await guest.locator('.result').allTextContents())
  console.log('Same results', await host.locator('.result').allTextContents())
  await host.keyboard.up('w')
  await guest.keyboard.up('ArrowUp')
  // The standings render first. The countdown is filled on the next animation frame.
  await host.waitForFunction(() => /Back to lobby · \d+ s/.test(document.getElementById('nextRace').textContent))
  await host.click('#again')
  await Promise.all([
    host.waitForSelector('#again:disabled:text("Voted · 1/2")'),
    guest.waitForSelector('#again:enabled:text("Skip wait · 1/2")'),
  ])
  assert.equal(room.phase, 'results')
  await guest.tap('#again')
  await host.click('#gear')
  await host.check('#startHelper')
  await host.click('#resume')
  await host.selectOption('#course', '1')
  await guest.waitForFunction(() => document.getElementById('course').value === '1')
  await host.click('#loadPdb')
  const upload = body => host.setInputFiles('#pdbFile', {
    name: 'geometry.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(body),
  })
  await upload('REMARK Missing trace')
  await host.waitForFunction(() => document.querySelector('#importStatus').textContent.includes('No protein chain'))
  assert.ok(await host.isDisabled('#useCourse'))
  const pdb = courses[0].ca.map((xyz, i) => 'ATOM  ' + String(i + 1).padStart(5) + '  CA  ALA A' +
    String(i + 1).padStart(4) + '    ' + xyz.map(x => x.toFixed(3).padStart(8)).join('') + '  1.00  0.00           C')
  await upload(pdb.join('\n'))
  await host.waitForSelector('#useCourse:enabled')
  await host.fill('#customName', 'Lantern Pass')
  await host.fill('#lastCa', '72')
  await host.waitForFunction(() => document.querySelector('#courseStats').textContent.startsWith('72 Cα'))
  await host.selectOption('#trackTheme', 'moonlit-valley')
  await host.click('#saveTrack')
  await host.waitForFunction(() => document.querySelector('#importStatus').textContent.includes('Saved to My tracks'))
  assert.equal(room.course, 1)
  assert.equal(room.tracks.length, courses.length)
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('#downloadTrack')])
  const buffer = await readFile(await file.path())
  const recipe = JSON.parse(buffer).course
  assert.deepEqual(recipe.ca, courses[0].ca.slice(0, 72))
  assert.equal(recipe.name, 'Lantern Pass')
  assert.equal(recipe.theme, 'moonlit-valley')
  assert.equal(file.suggestedFilename(), 'Lantern-Pass-moonlit-valley.pc-track.json')
  await host.click('#close')
  const saved = { label: 'Lantern Pass · Moonlit Valley' }
  await host.click('#myTracks')
  await host.selectOption('#savedTracks', saved)
  await host.waitForSelector('#deleteTrack:visible')
  assert.equal(await host.inputValue('#trackTheme'), recipe.theme)
  await guest.tap('#myTracks')
  await guest.fill('#customName', 'Guest draft')
  await host.click('#useCourse')
  await guest.waitForFunction(slot => document.querySelector('#course').value === String(slot), customSlot)
  assert.equal(await guest.isVisible('#loadPdb'), false)
  assert.equal(await guest.textContent('#foldName'), 'Lantern Pass')
  assert.deepEqual(room.tracks[customSlot], recipe)
  assert.equal(await guest.inputValue('#customName'), 'Guest draft')
  assert.equal(await guest.inputValue('#trackTheme'), 'winter-observatory')
  await guest.setInputFiles('#trackFile', { name: file.suggestedFilename(), mimeType: 'application/json', buffer })
  await guest.waitForSelector('#saveTrack:enabled')
  assert.equal(await guest.inputValue('#customName'), recipe.name)
  assert.equal(await guest.inputValue('#trackTheme'), recipe.theme)
  assert.equal(await guest.locator('#savedList option').count(), 0)
  await guest.tap('#close')
  await guest.tap('#myTracks')
  await guest.waitForSelector('#saveTrack:enabled')
  assert.equal(await guest.isVisible('#useCourse'), false)
  assert.equal(await guest.locator('#savedList option').count(), 0)
  assert.equal(await guest.inputValue('#trackTheme'), recipe.theme)
  await guest.tap('#saveTrack')
  await guest.waitForSelector('#deleteTrack:visible')
  await guest.selectOption('#trackTheme', 'winter-observatory')
  await guest.tap('#saveTrack')
  await guest.waitForSelector('#deleteTrack:visible')
  assert.equal(await guest.locator('#savedList option').count(), 2)
  assert.equal(room.revision, 1)
  await guest.tap('#close')
  await guest.tap('#start')
  await host.click('#start')
  await guest.waitForSelector('#race:visible')
  assert.equal(room.race.track.residues.length, 72)
  assert.equal(room.race.track.theme.id, recipe.theme)
  await guest.waitForSelector('#flyover:visible')
  assert.equal(await guest.textContent('#flyTitle'), recipe.name)
  assert.ok((await guest.textContent('#flyFold')).endsWith('72 Cα'))
  // A software-rendered frame can outlast the launch window. On the GPU
  // actually react to the same countdown the two drivers see.
  if (flags.has('--gpu')) {
    await Promise.all([host, guest].map(page => page.waitForSelector('#launchHint[data-state=now] #launchGauge:visible')))
    await waitForRoom(() => room.race.time >= -1.6, 'middle of 2')
    await Promise.all([host.keyboard.press('Shift'), guest.tap('[data-key="16"]')])
    await waitForRoom(() => room.race.racers.every(p => p.startPower > 0.6), 'two timed launches')
    await Promise.all([host, guest].map(page => page.waitForSelector('#launchHint[data-state=ready]:visible')))
    await waitForRoom(() => room.race.racers.every(p => p.v > 4), 'launch without throttle')
    assert.ok(room.race.racers.every(p => p.charge >= BOOST_UNIT && !p.boosting))
    console.log('Keyboard and touch launches kept both starting cells.', room.race.racers.map(p => p.startPower))
  }
  await reloadGuest()
  await guest.waitForFunction(() => document.querySelector('#residue').textContent.endsWith('/ 72'))
  for (const p of room.race.racers) {
    p.d = room.race.track.length - 1
    p.v = 40
  }
  await Promise.all([host.click('#again'), guest.tap('#again')])
  await host.selectOption('#course', '1')
  await guest.waitForFunction(() => document.getElementById('course').value === '1')
  await guest.tap('#start')
  await host.click('#start')
  await guest.waitForSelector('#race:visible')
  assert.equal(room.race.track.course.pdb, '168L')
  if (software) {
    // The full sprint and its moving reconnect are over. Pause this
    // separate heat after the flyover while the third WebGL view loads.
    await waitForRoom(() => room.race.time >= 0, 'start of the spectator race', 15000)
    await pauseRace()
  }
  const viewer = await newPlayer(browser, urls[0], true)
  await viewer.waitForFunction(() => document.getElementById('joinLabel').textContent === 'Watch')
  await viewer.tap('#join')
  await viewer.waitForSelector('#watch:visible')
  if (software) {
    await resumeRace()
    await viewer.waitForSelector('#watch:enabled')
  }
  assert.equal(room.race.racers.length, 2)
  assert.ok(await viewer.isHidden('#touch'))
  const focus = await viewer.innerText('#watchName')
  await viewer.tap('#watch')
  await viewer.waitForFunction(name => document.querySelector('#watchName').textContent !== name, focus)
  await viewer.keyboard.press('ArrowLeft')
  await viewer.waitForFunction(name => document.querySelector('#watchName').textContent === name, focus)
  // Count actual Web Audio pips in each client. The spectator is looking
  // at the target, but only that kart's driver should hear a warning.
  const clients = [host, guest, viewer]
  await Promise.all(clients.map(page => page.evaluate(async () => {
    const { Sound } = await import('./sound.js')
    const incoming = Sound.prototype.incoming
    const play = Sound.prototype.play
    window.pops = 0
    Sound.prototype.play = function (kind, ...args) {
      if (kind === 'lipidPop') window.pops++
      return play.call(this, kind, ...args)
    }
    window.pings = []
    window.alarms = []
    Sound.prototype.incoming = function (eta, mega) {
      const channel = mega ? 'nextAlarm' : 'nextPing'
      const before = this[channel]
      incoming.call(this, eta, mega)
      if (before !== this[channel]) (mega ? window.alarms : window.pings).push(eta)
    }
  })))
  const [racer, shooter] = room.race.racers
  room.race.time = 1
  Object.assign(racer, { d: 128, x: 0 })
  Object.assign(shooter, { d: 8, x: 0, ammo: 1 })
  room.race.shoot(shooter)
  await waitForRoom(() => racer.hit, 'incoming oxygen')
  const [warnings, ownShots, watching] = await Promise.all(clients.map(page => page.evaluate(() => window.pings)))
  assert.ok(warnings.length >= (flags.has('--gpu') ? 2 : 1), JSON.stringify(warnings))
  assert.ok(warnings.every((eta, i) => eta > 0 && eta < (warnings[i - 1] ?? 0.83)))
  assert.deepEqual(ownShots, [])
  assert.deepEqual(watching, [])
  console.log('Incoming O₂ pips, seconds to impact', warnings.map(t => t.toFixed(2)))
  Object.assign(racer, { lipids: 1, hit: 0, shield: 0 })
  shooter.ammo = 1
  await host.waitForSelector('#lipidStock.ready')
  await guest.keyboard.press('1')
  await waitForRoom(() => !racer.lipids, 'guest shooting the trailing lipid')
  assert.equal(racer.hit, 0)
  assert.equal(shooter.ammo, 0)
  await Promise.all([host, guest].map(page => page.waitForFunction(() => window.pops === 1)))
  await host.waitForSelector('#lipidStock:not(.ready)')
  // Give both drivers a different box from the same row. Keep the shot
  // on the grid so no CPU or pickup can influence the resulting shield.
  const row = room.race.track.items.filter(o => o.kind === 'box' && !o.hurdle)
  room.race.time = 12
  for (const [i, p] of [shooter, racer].entries()) {
    room.race.random = () => i ? 0.7 : 0.95
    Object.assign(p, { d: row[i].d, x: row[i].x, hit: 0, shield: 0, ammo: 1 })
    room.race.collect(p, p.d - 0.1)
  }
  room.race.random = Math.random
  Object.assign(shooter, { d: 8, x: 0 })
  Object.assign(racer, { d: 128, x: 0 })
  await Promise.all([host, guest].map(async page => {
    const reel = await page.waitForSelector('#itemRoll:visible')
    assert.ok(await reel.evaluate(el => {
      const box = el.getBoundingClientRect()
      const drop = document.querySelector('#dropLipid').getBoundingClientRect()
      return box.left > innerWidth / 2 && box.right < innerWidth &&
        Math.abs(box.top + box.height / 2 - innerHeight / 2) < 1 &&
        (!drop.width || box.right < drop.left || box.bottom < drop.top)
    }))
  }))
  assert.equal(await guest.textContent('#rollName'), 'Heme')
  assert.equal(await guest.textContent('#rollDetail'), 'O₂ refilled')
  assert.equal(await host.textContent('#rollName'), 'Shield')
  assert.equal(await guest.isVisible('#itemRack'), false)
  assert.equal(await host.isVisible('#itemRack'), false)
  assert.equal(racer.blocks, 3)
  assert.equal(shooter.ammo, 3)
  await host.waitForSelector('#shieldTime:visible')
  giveItem(shooter, 'mega')
  await guest.tap('#dropLipid[aria-label="Use Mega shot"]')
  await waitForRoom(() => racer.blocks === 2, 'mega shot hitting shield')
  assert.ok(shooter.ammo === 3 && !shooter.inventory.length && !racer.stun)
  await host.waitForFunction(() => window.alarms.length > 0)
  for (const page of [guest, viewer]) assert.deepEqual(await page.evaluate(() => window.alarms), [])
  giveItem(shooter, 'gravity')
  await guest.tap('#dropLipid[aria-label="Use Centrifuge"]')
  await host.waitForSelector('#race.heavy #gravityTime:visible')
  assert.ok(racer.gravity > 0 && !shooter.gravity)
  for (const page of [guest, viewer]) {
    assert.equal(await page.isVisible('#gravityTime'), false)
    assert.equal(await page.locator('#race.heavy').count(), 0)
  }
  // Leave a clear mutation site before T4's first ragged helix.
  racer.d = 64
  giveItem(shooter, 'c14')
  await guest.tap('#dropLipid[aria-label="Use C14"]')
  await waitForRoom(() => room.race.walls.some(w => w.kind === 'c14' && w.d > racer.d), 'C14 proline ahead')
  assert.equal(shooter.inventory.length, 0)
  const wall = room.race.walls.find(w => w.kind === 'c14')
  giveItem(shooter, 'testosterone')
  await guest.tap('#dropLipid[aria-label="Use Testosterone"]')
  await guest.waitForSelector('#testosteroneTime:visible')
  assert.ok(shooter.testosterone > 0 && !racer.testosterone)
  assert.ok(await host.isHidden('#testosteroneTime'))
  Object.assign(shooter, { d: wall.d - 0.1, x: room.race.track.sample(wall.d, 'offset'), v: 50 })
  await waitForRoom(() => !room.race.walls.includes(wall), 'armored kart breaking C14')
  assert.ok(!shooter.hop && !shooter.stats.walls)
  Object.assign(shooter, { d: 8, x: 0, v: 0 })
  console.log('Instant heme and shield, stored mega shot, alarm, opponent-only gravity and Testosterone breaking C14 passed.')
  await viewer.tap('#raceMenu')
  await viewer.tap('#quitRace')
  await viewer.waitForSelector('#title:visible')
  await viewer.close()
  // Use a long cylinder so the test can check real keyboard chords even
  // when software rendering delays the next key by a few hundred ms.
  const helix = room.race.track.helices[2]
  room.race.time = 1
  Object.assign(racer, { d: helix.start + 14, x: -12, v: 0, hit: 0, shield: 0 })
  await host.waitForSelector('#helixExit[data-direction=right]:visible')
  racer.x = 19
  await host.waitForSelector('#helixExit[data-direction=left]:visible')
  // Compare both default layouts on the same stationary kart, before drifting.
  for (const [key, side, codes] of [[KEY.LEFT, -1, ['ArrowLeft', 'KeyA']], [KEY.RIGHT, 1, ['ArrowRight', 'KeyD']]]) {
    for (const code of codes) {
      await host.keyboard.down(code)
      await waitForRoom(() => racer.keys === key && side * racer.turn > 0.99, code + ' at full lock')
      await host.keyboard.up(code)
      await waitForRoom(() => !racer.keys && Math.abs(racer.turn) < 0.01, code + ' released')
    }
  }
  // Start moving only after both cues have painted. Protect this input
  // check from the V/L slicks if rendering delays the Alt release.
  Object.assign(racer, { v: 50, shield: 6 })
  await host.keyboard.down('w')
  await host.keyboard.down('ShiftLeft')
  await host.keyboard.down('AltLeft')
  await host.keyboard.down('ArrowLeft')
  const held = KEY.GAS | KEY.BOOST | KEY.DRIFT
  await waitForRoom(() => racer.keys === (held | KEY.LEFT) && racer.driftSide === -1, 'Shift + Alt + left')
  await host.keyboard.down('ArrowRight')
  await waitForRoom(() => racer.keys === (held | KEY.RIGHT), 'most recent direction')
  assert.equal(racer.driftSide, -1)
  await host.keyboard.up('ArrowRight')
  await waitForRoom(() => racer.keys === (held | KEY.LEFT), 'earlier direction restored')
  // A slow frame can leave a charged HUD on screen after the host has
  // expired the input. Confirm a fresh held turn and its charge before lifting.
  await host.waitForSelector('#drift.charged:visible')
  const lastInput = racer.lastInput
  await waitForRoom(() => racer.lastInput > lastInput && racer.drift >= DRIFT_LENGTH, 'drift charged on the host')
  await Promise.all([
    waitForRoom(() => racer.mini > 0 && !racer.drift, 'release for mini-boost'),
    host.keyboard.up('AltLeft'),
  ])
  await host.keyboard.up('ArrowLeft')
  await host.keyboard.up('ShiftLeft')
  await host.keyboard.down('AltRight')
  await host.keyboard.down('d')
  await waitForRoom(() => racer.driftSide === 1 && (racer.keys & KEY.RIGHT), 'right Alt with WASD')
  await host.keyboard.press('Escape')
  await waitForRoom(() => !racer.drift && !racer.keys, 'menu cancels slide')
  await host.keyboard.up('d')
  await host.keyboard.up('AltRight')
  await host.keyboard.up('w')
  console.log('Equipment meters, exit cues, arrow and WASD steering, Alt + Shift, drifting and release passed.')
  await host.locator('#musicVolume').fill('40')
  assert.equal(await host.evaluate(() => localStorage.getItem('pc-music')), '40')
  await host.click('#quitRace')
  await host.waitForSelector('#title:visible')
  assert.equal(room.seats[0].id, guestId)
  await guest.tap('#raceMenu')
  await guest.tap('#quitRace')
  await waitForRoom(() => room.seats.length === 0, 'empty room')
  assert.equal(room.tracks.length, courses.length)
  // The host can rebuild the lost custom slot after a fresh load. File
  // previews and deletions must never change the shared selection.
  await host.reload()
  await host.click('#join')
  await host.click('#myTracks')
  await host.selectOption('#savedTracks', saved)
  await host.waitForSelector('#deleteTrack:visible')
  assert.equal(await host.inputValue('#customName'), recipe.name)
  await host.click('#useCourse')
  await host.waitForSelector('#dialog:not([open])', { state: 'attached' })
  assert.deepEqual(room.tracks[customSlot], recipe)
  await host.click('#myTracks')
  const openFile = buffer => host.setInputFiles('#trackFile', {
    name: file.suggestedFilename(), mimeType: 'application/json', buffer,
  })
  await host.waitForSelector('#openTrack:enabled')
  await openFile(Buffer.from('not a track'))
  await host.waitForFunction(() => document.querySelector('#importStatus').textContent.includes('track file'))
  assert.ok(await host.isDisabled('#useCourse'))
  await openFile(buffer)
  await host.waitForSelector('#saveTrack:enabled')
  await host.click('#saveTrack')
  await host.waitForFunction(() => document.querySelector('#importStatus').textContent.includes('already saved'))
  assert.equal(await host.locator('#savedList option').count(), 1)
  await host.selectOption('#savedTracks', saved)
  await host.waitForSelector('#deleteTrack:visible')
  host.once('dialog', dialog => dialog.dismiss())
  await host.click('#deleteTrack')
  assert.equal(await host.locator('#savedList option').count(), 1)
  host.once('dialog', dialog => dialog.accept())
  await host.click('#deleteTrack')
  await host.waitForFunction(() => !document.querySelector('#savedList').childElementCount)
  assert.deepEqual(room.tracks[customSlot], recipe)
  await openFile(buffer)
  await host.waitForSelector('#saveTrack:enabled')
  await host.click('#saveTrack')
  await host.waitForSelector('#deleteTrack:visible')
  assert.equal(await host.inputValue('#trackTheme'), recipe.theme)
  await host.click('#close')
  await host.click('#leave')
  await waitForRoom(() => !room.seats.length, 'host leaving the library test')
  console.log('Private save, load after room reset, guest copies, download, import, duplicate and delete passed.')
  assert.deepEqual(errors, [])
  console.log('Two-player race, mirror, jump, custom course, reconnect, results, rematch, spectator and host transfer passed.')
} finally {
  await browser?.close()
  game.close()
}
