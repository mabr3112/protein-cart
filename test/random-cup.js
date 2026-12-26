// Exercise the real search worker, LAN room and four heat transitions.
// By default feed the worker local mmCIF fixtures. --online uses RCSB.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { eligible } from '../public/random-cup.js'
import { sectionCounts } from '../public/course.js'
import { getTheme, themes } from '../public/themes.js'

const flags = new Set(process.argv.slice(2))
const game = await serve({ port: 0, local: !flags.has('--lan') })
const { room, urls } = game
const errors = [], external = []
const fixtures = courses.filter(eligible).slice(0, 4)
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
  await page.click('#join')
  await page.waitForSelector('#lobby:visible')
  return page
}

try {
  if (flags.has('--lan')) assert.ok(urls[1])
  browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: flags.has('--gpu') ? ['--use-gl=angle', '--enable-gpu', '--use-angle=vulkan',
      '--disable-vulkan-surface', '--disable-gpu-compositing'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  const host = await player(urls[0], false)
  const guest = await player(urls[1] || urls[0], true)
  const clients = [host, guest]
  assert.ok(await guest.isDisabled('#randomCup'))
  assert.equal(await host.getAttribute('#singleMode', 'aria-pressed'), 'true')
  await host.click('#loadPdb')
  assert.equal(await host.locator('#themeGrid button').count(), themes.length)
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
  await host.click('#close')
  assert.deepEqual(room.queue, [courses[0]])
  await host.unroute(search)
  if (!flags.has('--online')) {
    await host.route(search, route => {
      const request = JSON.parse(new URL(route.request().url()).searchParams.get('json'))
      assert.equal(request.return_type, 'polymer_entity')
      const length = request.query.nodes.find(n => n.parameters.attribute === 'entity_poly.rcsb_sample_sequence_length')
      assert.deepEqual(length.parameters.value, { from: 150, to: 500, include_lower: true, include_upper: true })
      const json = request.request_options.return_counts ? { total_count: 4 }
        : { result_set: fixtures.map(c => ({ identifier: idOf(c) + '_1' })) }
      return route.fulfill({ json, headers })
    })
    await host.route('https://files.rcsb.org/**', route => {
      const course = fixtures.find(c => route.request().url().endsWith(idOf(c).toLowerCase() + '.cif'))
      return route.fulfill({ body: cif(course), headers })
    })
  }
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
    await host.click('#again')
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
