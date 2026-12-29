// Exercise the real browser worker, LAN packets, lap gate and HUD on two devices.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { collectPageErrors, joinLobby, launchChrome } from './browser-helpers.js'
import { serve } from '../server.js'
import { eligibleCircuit } from '../public/disulfides.js'
import { circuitCif } from './disulfide-fixtures.js'

const game = await serve({ port: 0, local: true })
const { room } = game
const errors = [], downloads = []
let browser

async function join(phone) {
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: 0.7, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference' })
  collectPageErrors(page, errors)
  page.on('request', r => { if (new URL(r.url()).hostname.endsWith('.rcsb.org')) downloads.push(phone ? 'guest' : 'host') })
  await page.goto(game.urls[0])
  await joinLobby(page)
  return page
}

try {
  browser = await launchChrome()
  const host = await join(false), guest = await join(true)
  const both = action => Promise.all([host, guest].map(action))
  await host.selectOption('#bots', '0')
  assert.ok(await host.isHidden('#laps'))
  await host.click('#grandPrix')
  await host.click('[data-set="disulfide"]')
  await host.click('[data-cup="disulfide-lantern"]')
  assert.ok(await host.isVisible('#cupBridge'))
  assert.match(await host.locator('.cupMix').first().textContent(), /3 laps/)
  await host.click('#chooseCup')
  await both(p => p.waitForSelector('#laps:visible'))
  assert.ok(await guest.isDisabled('#laps'))
  assert.equal(await host.inputValue('#laps'), '3')
  await guest.click('#grandPrix')
  await host.selectOption('#laps', '2')
  await guest.waitForFunction(() => document.querySelector('.cupMix').textContent.includes('2 laps'))
  await guest.click('#close')
  await host.click('#singleMode')
  await host.click('#loadPdb')
  async function upload(n, paired) {
    await host.setInputFiles('#pdbFile', {
      name: 'loop.cif', mimeType: 'text/plain', buffer: Buffer.from(circuitCif('1LAP', n, paired)),
    })
    await host.waitForSelector('#routeFields:visible')
    await host.waitForSelector('#useCourse:enabled')
  }
  await upload(1500, false)
  assert.equal(await host.inputValue('#firstCa'), '1')
  assert.equal(await host.inputValue('#lastCa'), '1500')
  assert.match(await host.textContent('#courseStats'), /^1500 Cα/)
  await host.selectOption('#routeChoice', '1')
  await host.waitForSelector('#longCircuit:visible')
  assert.match(await host.textContent('#longCircuit'), /very, very long/)
  await upload(32, true)
  assert.equal(await host.locator('#routeChoice option').count(), 4)
  await host.selectOption('#routeChoice', '3')
  await host.selectOption('#startBridge', '1')
  await host.selectOption('#direction', 'reverse')
  assert.ok(await host.isHidden('#longCircuit'))
  assert.ok(await host.isHidden('#firstCa'))
  assert.match(await host.textContent('#courseSource'), /2 bridges/)
  await host.selectOption('#trackTheme', 'glass-tide')
  await host.click('#saveTrack')
  await host.waitForFunction(() => document.getElementById('importStatus').textContent.includes('Saved'))
  const [file] = await Promise.all([host.waitForEvent('download'), host.click('#downloadTrack')])
  const buffer = await readFile(await file.path())
  const saved = JSON.parse(buffer)
  assert.equal(saved.version, 2)
  assert.deepEqual(saved.course.route, [[17, 1], [33, 49]])
  await host.click('#close')
  await host.click('#myTracks')
  await host.selectOption('#savedTracks', { label: saved.course.name + ' · Glass Tide' })
  await host.waitForSelector('#deleteTrack:visible')
  await guest.click('#myTracks')
  await guest.setInputFiles('#trackFile', { name: file.suggestedFilename(), mimeType: 'application/json', buffer })
  await guest.waitForFunction(() => document.getElementById('courseSource').textContent.includes('2 bridges'))
  assert.equal(await guest.inputValue('#trackTheme'), 'glass-tide')
  await guest.click('#close')
  await host.click('#useCourse')
  await guest.waitForFunction(() => document.getElementById('routeInfo').textContent.includes('1LAP'))
  assert.deepEqual(room.track.course, saved.course)
  assert.equal(room.track.laps, 2)
  assert.deepEqual(downloads, [])
  await host.click('#inspect')
  assert.ok(await host.isVisible('#bridgeKey'))
  assert.match(await host.textContent('#routeTip'), /complete each lap/)
  await host.click('#close')
  await guest.click('#start')
  await host.click('#start')
  await both(p => p.waitForSelector('#race:visible'))
  await both(p => p.waitForFunction(() => document.getElementById('flyFold').textContent.includes('2 laps') &&
    performance.getEntriesByName(new URL('./assets/bridges/glass-tide.webp', location.href).href).length))
  const race = room.race, { length, raceLength } = race.track
  race.time = 22
  await both(p => p.waitForSelector('#structure[data-type="bridge"]'))
  await both(p => p.waitForFunction(() => document.getElementById('lap').textContent === 'Lap 1 / 2'))
  for (const p of race.racers) Object.assign(p, { d: length - 0.1, v: 22 })
  await both(p => p.waitForFunction(() => document.getElementById('lap').textContent === 'Lap 2 / 2'))
  assert.equal(room.phase, 'racing')
  assert.ok(!race.racers.some(p => p.finish))
  assert.equal(await host.locator('#lane b').count(), 1)
  await guest.reload()
  await guest.waitForFunction(() => document.getElementById('lap').textContent === 'Lap 2 / 2')
  assert.equal(room.seats.length, 2)
  for (const p of race.racers) Object.assign(p, { d: raceLength - 0.1, v: 55, fall: 0, yaw: 0, x: 0 })
  await both(p => p.waitForSelector('#results:visible'))
  assert.ok(race.racers.every(p => p.finish && p.d === raceLength))
  await both(p => p.click('#again'))
  await both(p => p.waitForSelector('#lobby:visible'))
  console.log('Combined reverse upload, long warning, host laps, lap crossing, reconnect and finish passed.')

  const headers = { 'Access-Control-Allow-Origin': '*' }
  const ids = ['1DIA', '2DIB', '3DIC', '4DID', '5DIE', '6DIF']
  await host.route('https://search.rcsb.org/**', route => {
    const req = JSON.parse(new URL(route.request().url()).searchParams.get('json'))
    const json = req.request_options.return_counts ? { total_count: ids.length } :
      { result_set: ids.map(id => ({ identifier: id + '_1' })) }
    return route.fulfill({ json, headers })
  })
  await host.route('https://files.rcsb.org/**', route => {
    const id = route.request().url().split('/').pop().slice(0, 4).toUpperCase()
    return route.fulfill({ body: circuitCif(id), headers })
  })
  await host.click('#randomRace')
  assert.equal(await host.inputValue('#randomFormat'), 'circuit')
  await host.waitForSelector('#routeFields:visible')
  assert.equal(await host.inputValue('#routeChoice'), '1')
  assert.match(await host.textContent('#courseStats'), /32 Cα · 2 laps/)
  await host.click('#close')
  await host.selectOption('#course', '0')
  await host.waitForSelector('#laps', { state: 'hidden' })
  await host.click('#loadPdb')
  assert.equal(await host.inputValue('#randomFormat'), 'sprint')
  await host.selectOption('#randomFormat', 'circuit')
  await host.click('#randomProtein')
  await host.waitForSelector('#routeFields:visible')
  assert.equal(await host.inputValue('#routeChoice'), '1')
  assert.ok(ids.includes(await host.inputValue('#pdbId')))
  await host.click('#close')
  await host.click('#randomCup')
  await host.selectOption('#drawFormat', 'circuit')
  await host.waitForSelector('#chooseCup:enabled')
  assert.ok(await host.isVisible('#cupBridge'))
  assert.match(await host.textContent('#drawCriteria'), /25–199/)
  await host.click('#chooseCup')
  await guest.waitForSelector('#randomCup[aria-pressed=true]')
  assert.ok(room.queue.every(eligibleCircuit))
  assert.ok(downloads.includes('host') && !downloads.includes('guest'))
  await guest.click('#randomCup')
  assert.ok(await guest.isHidden('#drawTools'))
  assert.ok(await guest.isVisible('#cupBridge'))
  await host.click('#randomCup')
  await host.click('#drawLibrary')
  await host.getByLabel('Redraw protein for race 2').selectOption('library')
  await host.click('#chooseCup')
  await guest.waitForFunction(() => document.querySelectorAll('#cupTracks .cupMix').length === 4 &&
    !document.querySelector('#cupTracks').textContent.includes('Ring-'))
  assert.ok(room.queue.every(eligibleCircuit))
  assert.deepEqual(errors, [])
  console.log('Online worker, library redraw, guest cup previews and themed bridge rendering passed.')

  await guest.click('#close')
  await host.click('#grandPrix')
  await host.click('[data-set="disulfide"]')
  await host.click('[data-cup="disulfide-lantern"]')
  await host.click('#chooseCup')
  await host.selectOption('#laps', '3')
  await guest.waitForFunction(() => document.getElementById('laps').value === '3')
  await guest.click('#start')
  await host.click('#start')
  for (let leg = 0; leg < 4; leg++) {
    await both(p => p.waitForFunction(n => document.getElementById('heat').textContent === 'Race ' + n + ' / 4' &&
      document.getElementById('flyFold').textContent.includes('Full structure'), leg + 1))
    await both(p => p.waitForFunction(() => document.getElementById('flyFold').textContent.includes('3 laps')))
    await both(p => p.waitForFunction(n => document.getElementById('heat').textContent === 'Race ' + n + ' / 4' &&
      document.getElementById('lap').textContent === 'Lap 1 / 3', leg + 1))
    const heat = room.race
    assert.equal(room.leg, leg)
    assert.equal(heat.track.laps, 3)
    assert.equal(heat.track.bridges.length, leg === 3 ? 3 : 1)
    heat.time = 10
    for (let lap = 1; lap <= 3; lap++) {
      for (const p of heat.racers) Object.assign(p, { d: heat.track.length * lap - 0.1, v: 55 })
      if (lap < 3) await both(p => p.waitForFunction(n => document.getElementById('lap').textContent === 'Lap ' + n + ' / 3', lap + 1))
    }
    await both(p => p.waitForSelector('#results:visible'))
    assert.ok(heat.racers.every(p => p.finish && p.d === heat.track.raceLength))
    if (leg < 3) await both(p => p.click('#again'))
  }
  await both(p => p.waitForSelector('#results.finale:visible'))
  assert.equal(Object.values(room.points).reduce((a, b) => a + b), 12)
  assert.deepEqual(errors, [])
  console.log('All four Disulfide Lantern Cup races, three laps apiece, through the podium passed.')
} finally {
  await browser?.close()
  await game.close()
}
