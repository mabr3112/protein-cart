// Exercise the real search worker, LAN room and four heat transitions.
// By default feed the worker local mmCIF fixtures. --online uses RCSB.
import assert from 'node:assert/strict'
import { joinLobby, launchChrome } from './browser-helpers.js'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { eligible } from '../public/random-cup.js'
import { sectionCounts } from '../public/course.js'
import { getTheme, themes } from '../public/themes.js'

const flags = new Set(process.argv.slice(2))
const game = await serve({ port: 0, local: !flags.has('--lan') })
const { room, urls } = game
const errors = [], external = []
const fixtures = courses.filter(eligible).slice(0, 6)
const idOf = course => course.pdb.slice(0, 4)
let browser

function cif(course) {
  const column = (group, fields) => ['loop_', ...fields.map(field => '_' + group + '.' + field)]
  return ['data_' + idOf(course), '_entity.id 1', "_entity.pdbx_description '" + course.name + "'",
    ...column('struct_conf', ['conf_type_id', 'beg_label_asym_id', 'beg_label_seq_id', 'end_label_asym_id', 'end_label_seq_id']),
    ...course.helices.map(([a, b]) => 'HELX_P A ' + a + ' A ' + b),
    ...column('struct_sheet_range', ['beg_label_asym_id', 'beg_label_seq_id', 'end_label_asym_id', 'end_label_seq_id']),
    ...course.sheets.map(([a, b]) => 'A ' + a + ' A ' + b),
    ...column('atom_site', ['label_atom_id', 'label_entity_id', 'label_asym_id', 'label_seq_id', 'Cartn_x', 'Cartn_y', 'Cartn_z']),
    ...course.ca.map((xyz, i) => ['CA', 1, 'A', i + 1, ...xyz].join(' '))].join('\n')
}

async function player(url, phone) {
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference' })
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', req => {
    if (new URL(req.url()).hostname.endsWith('.rcsb.org')) external.push(phone ? 'guest' : 'host')
  })
  await page.goto(url)
  await joinLobby(page)
  return page
}

try {
  if (flags.has('--lan')) assert.ok(urls[1])
  browser = await launchChrome(flags.has('--gpu'))
  const host = await player(urls[0], false)
  const guest = await player(urls[1] || urls[0], true)
  const clients = [host, guest]
  assert.ok(await guest.isDisabled('#randomCup'))
  assert.equal(await host.getAttribute('#singleMode', 'aria-pressed'), 'true')
  await host.click('#loadPdb')
  assert.equal(await host.locator('#themeGrid button').count(), themes.length)
  const tileSize = () => host.locator('#themeGrid button').first().evaluate(tile => [tile.clientWidth, tile.clientHeight])
  const size = await tileSize()
  await host.click('#themeGrid [data-theme="shadow-of-m87"]')
  await host.setInputFiles('#pdbFile', { name: 'test.cif', mimeType: 'text/plain', buffer: Buffer.from(cif(fixtures[0])) })
  await host.waitForSelector('#useCourse:enabled')
  assert.equal(await host.inputValue('#trackTheme'), 'shadow-of-m87')
  await host.fill('#firstCa', '2')
  await host.waitForSelector('#useCourse:enabled')
  assert.equal(await host.getAttribute('#themeGrid [aria-pressed=true]', 'data-theme'), 'shadow-of-m87')
  await host.click('#close')
  assert.deepEqual(external, [])
  const headers = { 'Access-Control-Allow-Origin': '*' }
  const search = 'https://search.rcsb.org/**'
  await host.route(search, route => route.fulfill({ status: 503, headers }))
  await host.click('#randomCup')
  await host.waitForSelector('#drawStatus.failed')
  assert.ok(await host.isDisabled('#chooseCup'))
  await host.click('#drawLibrary')
  assert.equal(await host.locator('#cupTracks li').count(), 4)
  const cards = () => host.locator('#cupTracks li').evaluateAll(rows => rows.map(row => ({
    name: row.querySelector('h3').textContent, theme: row.querySelector('.raceEdit select').value,
  })))
  const initial = await cards()
  const redraw = i => host.getByLabel('Redraw protein for race ' + i)
  const changeTheme = i => host.getByLabel('Theme for race ' + i)
  await redraw(1).selectOption('online')
  await host.waitForSelector('#drawStatus.failed')
  assert.deepEqual(await cards(), initial)
  assert.ok(await host.isEnabled('#chooseCup'))
  await redraw(1).selectOption('library')
  const revised = await cards()
  assert.notEqual(revised[0].name, initial[0].name)
  assert.equal(revised[0].theme, initial[0].theme)
  assert.deepEqual(revised.slice(1), initial.slice(1))
  await host.click('#close')
  assert.deepEqual(room.queue, [courses[0]])
  await host.unroute(search)
  let single = true
  if (!flags.has('--online')) {
    await host.route(search, route => {
      const request = JSON.parse(new URL(route.request().url()).searchParams.get('json'))
      assert.equal(request.return_type, 'polymer_entity')
      const length = request.query.nodes.find(n => n.parameters.attribute === 'entity_poly.rcsb_sample_sequence_length')
      if (single) {
        assert.equal(length.parameters.operator, 'greater')
        assert.equal(length.parameters.value, 2)
      } else assert.deepEqual(length.parameters.value, { from: 150, to: 500, include_lower: true, include_upper: true })
      const json = request.request_options.return_counts ? { total_count: fixtures.length }
        : { result_set: fixtures.map(c => ({ identifier: idOf(c) + '_1' })) }
      return route.fulfill({ json, headers })
    })
    await host.route('https://files.rcsb.org/**', route => {
      const course = fixtures.find(c => route.request().url().endsWith(idOf(c).toLowerCase() + '.cif'))
      return route.fulfill({ body: cif(course), headers })
    })
  }
  assert.ok(await guest.isHidden('#randomRace'))
  await host.click('#randomRace')
  await host.waitForSelector('#useCourse:enabled', { timeout: 50000 })
  assert.deepEqual(await tileSize(), size)
  const first = await host.inputValue('#pdbId')
  assert.ok(first && first !== idOf(courses[0]))
  await host.click('#randomProtein')
  await host.waitForFunction(id => document.getElementById('pdbId').value &&
    document.getElementById('pdbId').value !== id, first, { timeout: 50000 })
  assert.deepEqual(await tileSize(), size)
  await host.fill('#customName', 'One random race')
  await host.click('#useCourse')
  await guest.waitForSelector('#course option:checked:text("One random race")', { state: 'attached' })
  assert.equal(room.queue.length, 1)
  single = false

  // Keep the draft private until confirmation, even when switching sources.
  await host.click('#grandPrix')
  const original = await host.locator('#cupTracks h3').allTextContents()
  await host.locator('.editProtein').nth(1).click()
  await host.click('#sourceLibrary')
  await host.click('#randomLibrary')
  await host.click('#backToCup')
  assert.deepEqual(await host.locator('#cupTracks h3').allTextContents(), original)
  await host.locator('.editProtein').nth(1).click()
  await host.setInputFiles('#pdbFile', { name: 'short.cif', mimeType: 'text/plain', buffer: Buffer.from(cif(courses[0])) })
  await host.waitForSelector('#useCourse:enabled')
  await host.fill('#customName', 'My second race')
  await host.click('#useCourse')
  original[1] = 'My second race'
  assert.deepEqual(await host.locator('#cupTracks h3').allTextContents(), original)
  assert.equal(room.queue.length, 1)
  await host.click('#chooseCup')
  await guest.waitForSelector('#trackOrder span:text("My second race")', { state: 'attached' })
  assert.deepEqual(room.queue.map(c => c.name), original)
  for (const page of clients) {
    await page.click('#grandPrix')
    assert.deepEqual(await page.locator('#cupTracks h3').allTextContents(), original)
    assert.equal(await page.locator('.editProtein:visible').count(), page === host ? 4 : 0)
    await page.click('#close')
  }
  await host.click('#singleMode')
  await host.waitForSelector('#randomRace:visible')
  console.log('Single draws, redrawing, cancelling a draft and replacing one Grand Prix race passed.')
  await host.click('#randomCup')
  await host.waitForSelector('#chooseCup:enabled, #drawStatus.failed', { timeout: 45000 })
  assert.ok(await host.isEnabled('#chooseCup'), await host.innerText('#drawStatus'))
  assert.equal(room.queue.length, 1)
  const names = await host.locator('#cupTracks h3').allTextContents()
  await host.click('#chooseCup')
  await guest.waitForSelector('#randomCup[aria-pressed=true]')
  assert.equal(room.cup, 'random')
  assert.equal(room.queue.length, 4)
  assert.deepEqual(room.queue.map(c => c.name), names)
  assert.equal(new Set(names).size, 4)
  assert.ok(room.queue.every(eligible))
  assert.equal(new Set(room.queue.map(c => c.theme)).size, 4)
  for (const track of room.queue) console.log(track.pdb, track.ca.length, sectionCounts(track), track.theme)
  await guest.click('#randomCup')
  assert.deepEqual(await guest.locator('#cupTracks h3').allTextContents(), names)
  assert.ok(await guest.isHidden('#drawTools') && await guest.isHidden('#chooseCup'))
  assert.equal(await guest.locator('.raceEdit').count(), 0)
  const shared = structuredClone(room.queue)
  await host.click('#randomCup')
  const unused = themes.find(t => !shared.some(c => c.theme === t.id))
  assert.ok(await changeTheme(4).locator('option[value="' + shared[0].theme + '"]').isDisabled())
  await changeTheme(4).focus()
  await changeTheme(4).selectOption(unused.id)
  assert.ok(await changeTheme(4).evaluate(el => el === document.activeElement))
  await host.click('#close')
  await host.click('#randomCup')
  assert.equal(await changeTheme(4).inputValue(), shared[3].theme)
  await changeTheme(4).selectOption(unused.id)
  await redraw(2).selectOption('online')
  await host.waitForSelector('#chooseCup:enabled', { timeout: 45000 })
  assert.ok(!await host.isVisible('#drawStatus.failed'), await host.innerText('#drawStatus'))
  const updated = await cards()
  assert.ok(!names.includes(updated[1].name))
  names[1] = updated[1].name
  assert.deepEqual(room.queue, shared)
  await host.click('#chooseCup')
  await guest.waitForFunction(name => document.querySelectorAll('#cupTracks h3')[1].textContent === name, names[1])
  assert.deepEqual(room.queue.map(c => c.name), names)
  assert.deepEqual(room.queue[0], shared[0])
  assert.equal(room.queue[1].theme, shared[1].theme)
  assert.deepEqual(room.queue[2], shared[2])
  assert.deepEqual(room.queue[3], { ...shared[3], theme: unused.id })
  await guest.click('#close')
  await host.selectOption('#trackDifficulty', '2')
  await host.selectOption('#bots', '1')
  await guest.waitForFunction(() => document.getElementById('trackDifficulty').value === '2')
  await guest.click('#start')
  await host.click('#start')
  for (const [leg, course] of room.queue.entries()) {
    const label = 'Random Cup · Race ' + (leg + 1) + ' / 4'
    for (const page of clients) {
      await page.waitForFunction(s => document.getElementById('flyHeat').textContent === s, label)
      assert.equal(await page.textContent('#flyTitle'), course.name)
      assert.equal(await page.textContent('#flyTheme'), getTheme(course.theme).name)
    }
    assert.equal(room.track.trackDifficulty, 2)
    if (leg === 1) {
      await guest.reload()
      await guest.waitForSelector('#race:visible')
      assert.equal(await guest.textContent('#flyHeat'), label)
    }
    // Skip the driving segment, leaving the score and scene changes live.
    const race = room.race
    race.time = race.endAt = 260
    for (const [i, p] of race.racers.entries()) Object.assign(p, { finish: 210 + i, d: race.track.length })
    for (const page of clients) {
      await page.waitForSelector('#results:visible')
      assert.equal(await page.textContent('#cupStamp span'), label)
    }
    if (leg === 3) assert.equal(await host.textContent('#awardTitle'), 'Random Cup champion')
    await Promise.all(clients.map(p => p.click('#again')))
  }
  await host.waitForSelector('#lobby:visible')
  await host.click('#singleMode')
  await guest.waitForSelector('#singleMode[aria-pressed=true]')
  assert.equal(room.queue.length, 1)
  assert.equal(room.queue[0].name, names[0])
  assert.ok(!external.includes('guest'))
  assert.deepEqual(errors, [])
  console.log('Random Cup, guest previews, four shared heats, reconnect and single-race switch passed.')
} finally {
  await browser?.close()
  await game.close()
}
