// Two browsers on a temporary room. Use --online for a real RCSB lookup.
// Otherwise serve the fixture through Playwright so the test works offline.
import { strict as assert } from 'node:assert'
import { joinLobby, launchChrome, waitForRoom } from './browser-helpers.js'
import { serve } from '../server.js'
import { courses } from '../public/assets/molecules.js'
import { KEY } from '../public/race.js'
import { pilot } from './pilot.js'

const flags = new Set(process.argv.slice(2))
const game = await serve({ port: 0, local: !flags.has('--lan'), development: true })
const { room, urls } = game
const errors = []
const short = courses[0].ca.slice(0, 5)
const residues = ['LYS', 'VAL', 'PHE', 'GLY', 'ARG']
const fixture = ['data_1LYZ', 'loop_', '_atom_site.label_atom_id', '_atom_site.label_asym_id',
  '_atom_site.label_comp_id', '_atom_site.label_seq_id', '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
  ...short.map((xyz, i) => ['CA', 'A', residues[i], i + 1, ...xyz].join(' '))].join('\n')

async function player(url, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1366, height: 768 }, hasTouch: mobile,
  })
  page.on('pageerror', e => errors.push(e.message))
  if (!flags.has('--online')) await page.route('https://files.rcsb.org/download/1lyz.cif', route =>
    route.fulfill({ contentType: 'text/plain', headers: { 'Access-Control-Allow-Origin': '*' }, body: fixture }))
  await page.goto(url)
  await joinLobby(page)
  return page
}

async function start(host, guest) {
  await guest.click('#start')
  await host.click('#start')
  await Promise.all([host, guest].map(p => p.waitForSelector('#race:visible')))
}

let browser
try {
  if (flags.has('--lan')) assert.ok(urls[1])
  browser = await launchChrome(flags.has('--gpu'))
  const a = await player(urls[0], false)
  assert.equal(await a.inputValue('#bots'), '11')
  await a.click('#ringBell')
  await a.waitForSelector('#toast:visible:text("You rang the lobby bell")')
  const b = await player(urls[1] || urls[0], true)
  for (const page of [a, b]) {
    await page.waitForSelector('#seats .seat:nth-child(2)')
    assert.equal(await page.inputValue('#bots'), '10')
    assert.ok(await page.isVisible('#chatText') && await page.isVisible('#settings'))
    assert.deepEqual((await page.locator('#seats .seat small').allTextContents()).sort(), ['Choosing', 'Host'])
    assert.deepEqual((await page.locator('#seats .seat span').allTextContents()).sort(), ['RAD35', 'RAD35'])
  }
  // A room update must leave the guest's unfinished name and focus intact.
  await b.fill('#name', 'Comet')
  await a.fill('#name', 'Pilot')
  await a.fill('#chatText', 'W A S D M F <img src=x> hello!')
  await a.keyboard.press('Enter')
  await b.waitForSelector('#messages div')
  await b.waitForSelector('#seats strong:text-is("Pilot")')
  assert.ok(await b.locator('#name').evaluate(input => input === document.activeElement))
  assert.equal(await b.inputValue('#name'), 'Comet')
  assert.ok(await b.isVisible('#seats') && await b.isVisible('#settings'))
  await b.click('#showChat')
  await a.waitForSelector('#seats strong:text-is("Comet")')
  assert.ok(await b.isVisible('#seats') && await b.isHidden('#settings'))
  assert.match(await b.innerText('#messages'), /Pilot.*<img src=x> hello!/)
  assert.equal(await b.locator('#messages img').count(), 0)
  assert.equal(room.phase, 'lobby')
  await b.fill('#chatText', 'Ready to race')
  await b.click('#sendChat')
  await a.waitForFunction(() => document.getElementById('messages').childElementCount === 2)
  await b.click('#showChat')
  await b.click('#ringBell')
  await a.waitForSelector('#toast:visible:text("Comet rang the lobby bell")')
  await b.click('#start')
  await a.waitForSelector('#seats .here')
  assert.equal(await a.textContent('#seats .here'), 'Ready')
  for (const [page, width, height] of [[a, 1536, 728], [b, 568, 320], [b, 320, 568]]) {
    const original = page.viewportSize()
    await page.setViewportSize({ width, height })
    assert.ok(await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      const log = box('#chatLog'), last = box('#messages div:last-child')
      return box('#seats .seat:last-child').bottom <= log.top + 1 &&
        last.bottom > log.top && last.bottom <= log.bottom &&
        box('#start').bottom <= box('#roomPanel').bottom
    }), 'Show both racers, the latest message and the start button at ' + width + '×' + height)
    await page.setViewportSize(original)
  }
  await a.click('#nextBuffer')
  await b.click('#nextBuffer')
  await b.click('#nextBuffer')
  await a.selectOption('#difficulty', '2')
  await a.selectOption('#bots', '0')
  await waitForRoom(() => room.seats[0].buffer === 1 && room.seats[1].buffer === 2 && room.difficulty === 2, 'equipment')
  assert.equal(await a.getAttribute('#flask', 'data-molecule'), 'EPE')
  assert.equal(await b.getAttribute('#flask', 'data-molecule'), 'MPO')
  await a.click('#audio')
  await a.check('#muteBell')
  await a.check('#raceMix input[value="original"]')
  for (const [i, id] of ['music', 'engine', 'boost', 'pickups', 'action', 'interface'].entries()) {
    await a.locator('#' + id + 'Volume').fill(String(i * 15))
  }
  await a.click('#resume')
  await a.click('#gear')
  assert.equal(await a.textContent('#key-gas-0'), '↑')
  assert.equal(await a.textContent('#key-gas-1'), 'W')
  await a.click('#key-gas-0')
  await a.keyboard.press('i')
  await a.click('#key-drift-0')
  await a.keyboard.press('q')
  await a.click('#resume')
  await a.reload()
  await a.waitForSelector('#lobby:visible')
  await a.click('#audio')
  assert.equal(await a.inputValue('#raceMix input:checked'), 'original')
  assert.ok(await a.isChecked('#muteBell'))
  assert.ok(!await b.isChecked('#muteBell'))
  assert.equal(await b.inputValue('#raceMix input:checked'), 'overdrive')
  assert.equal(await a.textContent('#key-gas-0'), 'I')
  assert.equal(await a.textContent('#key-drift-0'), 'Q')
  assert.equal(await a.inputValue('#boostVolume'), '30')
  assert.equal(await a.inputValue('#pickupsVolume'), '45')
  assert.equal(await a.inputValue('#musicVolume'), '0')
  await a.click('#resume')
  assert.match(await a.innerText('#messages'), /Ready to race/)
  console.log('Private lobby chat, safe text, name, buffers, remapping and volume persistence passed.')

  await a.click('#loadPdb')
  await a.fill('#pdbId', '../x')
  await a.click('#fetchPdb')
  await a.waitForFunction(() => document.getElementById('importStatus').textContent.includes('Enter a PDB ID'))
  await a.fill('#pdbId', '1lYz')
  await a.keyboard.press('Enter')
  await a.waitForSelector('#chainFields:visible', { timeout: 35000 })
  assert.equal(await a.inputValue('#lastCa'), flags.has('--online') ? '129' : '5')
  await a.fill('#lastCa', '5')
  await a.waitForFunction(() => document.getElementById('courseStats').textContent.startsWith('5 Cα'))
  await a.fill('#customName', 'Short sprint')
  await a.selectOption('#trackTheme', 'glass-tide')
  await a.click('#saveTrack')
  await a.waitForFunction(() => document.getElementById('importStatus').textContent.includes('Saved to My tracks'))
  await a.click('#useCourse')
  await b.waitForFunction(() => document.getElementById('foldName').textContent === 'Short sprint')
  assert.equal(room.queue[0].traits, 'KVFGR')
  assert.equal(room.queue[0].theme, 'glass-tide')
  assert.ok(await b.isHidden('#addRace'))
  await a.click('#addRace')
  await a.click('#useCourse')
  await a.waitForSelector('#trackOrder > div')
  assert.equal(room.queue[1], courses[0])
  await a.click('#addRace')
  await a.selectOption('#savedTracks', JSON.stringify(['Short sprint', 'glass-tide']))
  await a.waitForSelector('#deleteTrack:visible')
  await a.fill('#customName', 'Bells')
  await a.selectOption('#trackTheme', 'caldera-of-bells')
  await a.click('#useCourse')
  await a.waitForFunction(() => !document.getElementById('dialog').open ||
    !document.getElementById('importStatus').textContent.startsWith('Sharing'))
  assert.ok(!await a.isVisible('#importCourse'), await a.textContent('#importStatus'))
  await a.click('[aria-label="Move race 3 up"]')
  await waitForRoom(() => room.queue[1].name === 'Bells', 'move')
  await a.click('[aria-label="Remove race 3"]')
  await b.waitForFunction(() => document.getElementById('trackOrder').childElementCount === 1)
  await a.click('[aria-label="Move race 2 up"]')
  await b.waitForFunction(() => document.getElementById('foldName').textContent === 'Bells')
  await a.click('[aria-label="Move race 2 up"]')
  await b.waitForFunction(() => document.getElementById('foldName').textContent === 'Short sprint')
  assert.deepEqual(room.queue.map(c => c.theme), ['glass-tide', 'caldera-of-bells'])
  console.log('PDB lookup, subset, theme, saved copies, host queue edits and guest sync passed.')

  await start(a, b)
  await a.waitForFunction(() => document.getElementById('chargeBar').childElementCount === 3)
  await b.waitForFunction(() => document.getElementById('chargeBar').childElementCount === 5)
  await a.keyboard.down('ArrowUp')
  assert.equal(room.race.racers[0].keys, 0)
  await a.keyboard.up('ArrowUp')
  await a.keyboard.down('w')
  await waitForRoom(() => room.race.racers[0].keys === KEY.GAS, 'secondary throttle')
  await a.keyboard.up('w')
  await a.keyboard.down('i')
  await a.keyboard.down('q')
  await waitForRoom(() => room.race.racers[0].keys === (KEY.GAS | KEY.DRIFT), 'new throttle and drift')
  await a.keyboard.press('Escape')
  await waitForRoom(() => room.paused && room.race.racers[0].keys === 0, 'host pauses and releases steering')
  await b.waitForSelector('#pauseNotice:visible')
  const pausedTime = room.race.time
  await a.keyboard.up('q')
  await a.keyboard.up('i')
  await a.waitForSelector('#bindings:visible')
  await a.waitForSelector('#drivingTuning:visible')
  assert.ok(await a.isHidden('#widthTuning'))
  assert.equal(await a.inputValue('#tuneInertia'), '100')
  assert.equal(await a.inputValue('#tuneSpeed'), '100')
  assert.equal(await a.inputValue('#tuneHandling'), '100')
  await a.locator('#tuneInertia').fill('140')
  await a.locator('#tuneSpeed').fill('125')
  await a.locator('#tuneHandling').fill('75')
  await waitForRoom(() => room.tuning.handling === 75, 'host tuning')
  assert.deepEqual(room.tuning, { inertia: 140, speed: 125, handling: 75 })
  assert.ok(room.race.racers.every(p => p.speedFactor === 0.85 * 1.25 && p.tuning.handling === 75))
  assert.match(await a.textContent('#mixInfo'), /Iceblink/)
  await b.keyboard.press('Escape')
  await b.waitForSelector('#gameMenu:visible')
  assert.ok(await b.isHidden('#drivingTuning'))
  assert.match(await b.textContent('#mixInfo'), /Pressure Crack/)
  await b.click('#resume')
  assert.equal(room.paused, true)
  assert.equal(room.race.time, pausedTime)
  await a.click('#resume')
  await waitForRoom(() => !room.paused, 'host resumes')
  assert.equal(room.race.speedFactor, 0.85 * 1.25)
  await b.waitForSelector('#pauseNotice', { state: 'hidden' })
  await b.keyboard.press('Escape')
  await b.waitForSelector('#gameMenu:visible')
  await waitForRoom(() => room.race.time > pausedTime, 'guest menu leaves the race running')
  await b.keyboard.press('Escape')
  await a.click('#raceMenu')
  await waitForRoom(() => room.paused, 'pause button')
  await a.click('#resetTuning')
  await waitForRoom(() => room.race.speedFactor === 0.85, 'reset developer tuning')
  assert.deepEqual(room.tuning, { inertia: 100, speed: 100, handling: 100 })
  await a.keyboard.press('Escape')
  await waitForRoom(() => !room.paused, 'Escape resumes')
  for (let leg = 0; leg < 2; leg++) {
    await Promise.all([a, b].map(p => p.waitForSelector('#race:visible')))
    assert.equal(room.leg, leg)
    assert.equal(room.race.track.theme.id, room.queue[leg].theme)
    if (leg === 1) {
      await b.reload()
      await b.waitForSelector('#race:visible')
      assert.equal(await b.textContent('#heat'), 'Race 2 / 2')
    }
    await a.keyboard.down('i')
    await b.keyboard.down('ArrowUp')
    const race = room.race
    await Promise.all([pilot(a, race, race.racers[0]), pilot(b, race, race.racers[1])])
    await Promise.all([a, b].map(p => p.waitForSelector('#results:visible')))
    await a.keyboard.up('i')
    await b.keyboard.up('ArrowUp')
    assert.ok(race.racers.every(p => p.finish))
    assert.deepEqual(await a.locator('.result').allTextContents(), await b.locator('.result').allTextContents())
    assert.equal(Object.values(room.points).reduce((a, b) => a + b), 3 * (leg + 1))
    assert.equal(await a.textContent('#again'), 'Skip wait · 0/2')
    await Promise.all([a, b].map(p => p.click('#again')))
  }
  await b.waitForSelector('#lobby:visible')
  assert.equal(room.queue[0].name, 'Short sprint')
  assert.equal(room.track.theme.id, 'glass-tide')
  assert.equal(room.queue.length, 2)

  // Two real clients share the team toggle and race controls. Jump the
  // server clock across the wait, leaving every transition live.
  await a.selectOption('#course', '0')
  await a.selectOption('#bots', '2')
  assert.ok(await b.isDisabled('#teamMode'))
  await a.click('#teamMode')
  await Promise.all([a, b].map(page => page.waitForSelector('#teamMode[aria-checked=true]')))
  assert.equal(await a.textContent('#ownSeat span'), 'Helix')
  assert.equal(await b.textContent('#ownSeat span'), 'Sheet')
  await start(a, b)
  const race = room.race
  const [host, guest, cpu] = race.racers
  race.time = 60
  const cross = async p => {
    Object.assign(p, { d: room.track.raceLength - 0.1, x: 0, v: 50 })
    await waitForRoom(() => p.finish, 'finish line')
  }
  await cross(cpu)
  await a.waitForSelector('#race:not(.inFlight)')
  assert.ok(await a.isHidden('#raceDeadline') && await b.isHidden('#skipWait'))
  race.time = race.endAt - 30
  await a.waitForSelector('#raceDeadline:visible')
  await b.click('#cancelDeadline')
  await a.waitForSelector('#raceDeadline', { state: 'hidden' })
  assert.equal(race.endAt, Infinity)
  await cross(host)
  assert.ok(await a.isHidden('#skipWait'))
  await cross(guest)
  await b.click('#skipWait')
  for (const page of [a, b]) {
    await page.waitForSelector('#teamScores:visible')
    assert.match(await page.textContent('#endReason'), /CPU wait skipped/)
    assert.equal(await page.textContent('#finishTitle'), 'Team Helix leads')
    assert.deepEqual(await page.locator('#teamScores strong').allTextContents(), ['Helix · 3.5', 'Sheet · 1'])
    assert.equal(await page.locator('.result').count(), 4)
  }
  await Promise.all([a, b].map(p => p.click('#again')))
  await Promise.all([a, b].map(p => p.waitForSelector('#race:visible')))
  const final = room.race
  assert.equal(await b.textContent('#heat'), 'Sheet · Race 2 / 2')
  final.time = 60
  final.racers[2].stun = 30 // Keep the remaining CPU clear of the finish.
  await cross(final.racers[1])
  await cross(final.racers[3])
  final.time = final.endAt - 0.01
  for (const page of [a, b]) {
    await page.waitForSelector('#results.finale:visible')
    assert.match(await page.textContent('#endReason'), /Five minutes since the first finish/)
    assert.equal(await page.textContent('#finishTitle'), 'Team Sheet wins!')
    assert.deepEqual(await page.locator('#teamScores strong').allTextContents(), ['Helix · 3.5', 'Sheet · 4.5'])
    assert.equal(await page.textContent('#champion'), guest.name)
    await page.waitForFunction(() => document.querySelectorAll('#medallists .medal').length === 2)
  }
  await Promise.all([a, b].map(p => p.click('#again')))
  await a.waitForSelector('#lobby:visible')
  assert.deepEqual(errors, [])
  console.log('Two playable heats, reconnection, replay, team lead change, deadline controls and team podium passed.')
} finally {
  await browser?.close()
  game.close()
}
