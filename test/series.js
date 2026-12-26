// Two browsers on a temporary room. Use --online for a real RCSB lookup.
// Otherwise serve the fixture through Playwright so the test works offline.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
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
  await page.click('#join')
  await page.waitForSelector('#lobby:visible')
  return page
}

const until = async (fn, name) => {
  const start = performance.now()
  while (!fn()) {
    if (performance.now() - start > 10000) throw new Error('Timeout waiting for ' + name)
    await new Promise(resolve => setTimeout(resolve, 25))
  }
}

async function start(host, guest) {
  await guest.click('#start')
  await host.click('#start')
  await Promise.all([host, guest].map(p => p.waitForSelector('#race:visible')))
}

let browser
try {
  if (flags.has('--lan')) assert.ok(urls[1])
  browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: flags.has('--gpu') ? ['--use-gl=angle', '--enable-gpu', '--use-angle=vulkan',
      '--disable-vulkan-surface', '--disable-gpu-compositing'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  const a = await player(urls[0], false)
  const b = await player(urls[1] || urls[0], true)
  for (const page of [a, b]) {
    await page.waitForSelector('#seats .seat:nth-child(2)')
    assert.ok(await page.isVisible('#chatText') && await page.isVisible('#settings'))
    assert.deepEqual((await page.locator('#seats .seat small').allTextContents()).sort(), ['Choosing', 'Host'])
    assert.deepEqual((await page.locator('#seats .seat span').allTextContents()).sort(), ['RAD29', 'RAD35'])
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
  await until(() => room.seats[0].buffer === 1 && room.seats[1].buffer === 2 && room.difficulty === 2, 'equipment')
  assert.equal(await a.getAttribute('#flask', 'data-molecule'), 'EPE')
  assert.equal(await b.getAttribute('#flask', 'data-molecule'), 'MPO')
  await a.click('#audio')
  await a.check('#raceMix input[value="original"]')
  for (const [i, id] of ['music', 'engine', 'boost', 'pickups', 'action', 'interface'].entries()) {
    await a.locator('#' + id + 'Volume').fill(String(i * 15))
  }
  await a.click('#resume')
  await a.click('#gear')
  await a.click('#key-gas-0')
  await a.keyboard.press('i')
  await a.click('#key-drift-0')
  await a.keyboard.press('q')
  await a.click('#resume')
  await a.reload()
  await a.waitForSelector('#lobby:visible')
  await a.click('#audio')
  assert.equal(await a.inputValue('#raceMix input:checked'), 'original')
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
  assert.equal(room.queue[0].traits, '-V-G-')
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
  await until(() => room.queue[1].name === 'Bells', 'move')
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
  await a.keyboard.down('w')
  assert.equal(room.race.racers[0].keys, 0)
  await a.keyboard.up('w')
  await a.keyboard.down('i')
  await a.keyboard.down('q')
  await until(() => room.race.racers[0].keys === (KEY.GAS | KEY.DRIFT), 'new throttle and drift')
  await a.keyboard.press('Escape')
  await until(() => room.paused && room.race.racers[0].keys === 0, 'host pauses and releases steering')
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
  await until(() => room.tuning.handling === 75, 'host tuning')
  assert.deepEqual(room.tuning, { inertia: 140, speed: 125, handling: 75 })
  assert.ok(room.race.racers.every(p => p.speedFactor === 1.25 && p.tuning.handling === 75))
  assert.match(await a.textContent('#mixInfo'), /Iceblink/)
  await b.keyboard.press('Escape')
  await b.waitForSelector('#gameMenu:visible')
  assert.ok(await b.isHidden('#drivingTuning'))
  assert.match(await b.textContent('#mixInfo'), /Pressure Crack/)
  await b.click('#resume')
  assert.equal(room.paused, true)
  assert.equal(room.race.time, pausedTime)
  await a.click('#resume')
  await until(() => !room.paused, 'host resumes')
  assert.equal(room.race.speedFactor, 1.25)
  await b.waitForSelector('#pauseNotice', { state: 'hidden' })
  await b.keyboard.press('Escape')
  await b.waitForSelector('#gameMenu:visible')
  await until(() => room.race.time > pausedTime, 'guest menu leaves the race running')
  await b.keyboard.press('Escape')
  await a.click('#raceMenu')
  await until(() => room.paused, 'pause button')
  await a.click('#resetTuning')
  await until(() => room.race.speedFactor === 1, 'reset developer tuning')
  assert.deepEqual(room.tuning, { inertia: 100, speed: 100, handling: 100 })
  await a.keyboard.press('Escape')
  await until(() => !room.paused, 'Escape resumes')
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
    assert.equal(await a.textContent('#again'), leg ? 'Back to lobby' : 'Next race')
    await a.click('#again')
  }
  await b.waitForSelector('#lobby:visible')
  assert.equal(room.queue[0].name, 'Short sprint')
  assert.equal(room.track.theme.id, 'glass-tide')
  assert.equal(room.queue.length, 2)
  assert.deepEqual(errors, [])
  console.log('Two playable heats, custom controls, Esc, different skies, reconnection, points and replay passed.')
} finally {
  await browser?.close()
  game.close()
}
