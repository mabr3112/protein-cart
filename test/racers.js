// Exercise the real file picker, worker and multiplayer renderer in two tabs.
import assert from 'node:assert/strict'
import { joinLobby, launchChrome, waitForRoom } from './browser-helpers.js'
import { serve } from '../server.js'
import { courses } from '../public/assets/molecules.js'
import { buffers, cars, jets, raceSpeeds } from '../public/race.js'
import { rivals } from '../public/rivals.js'

const game = await serve({ port: 0, local: true })
const { room } = game
const errors = [], sent = []
const lookup = 'https://files.rcsb.org/download/1xyz.cif'
let browser

const pdb = courses[0].ca.map((xyz, i) => 'ATOM  ' + String(i + 1).padStart(5) + '  CA  ALA A' +
  String(i + 1).padStart(4) + '    ' + xyz.map(x => x.toFixed(3).padStart(8)).join('') + '  1.00  0.00           C')
const cif = ['data_1XYZ', 'loop_', '_atom_site.label_atom_id', '_atom_site.label_asym_id',
  '_atom_site.label_seq_id', '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
  ...courses[0].ca.map((p, i) => ['CA', 'A', i + 1, ...p].join(' ')),
  ...courses[0].ca.slice(0, 50).map(([x, y, z], i) => ['CA', 'B', i + 1, x + 24, y, z].join(' ')),
  '_struct_sheet_range.beg_label_asym_id B', '_struct_sheet_range.end_label_asym_id B',
  '_struct_sheet_range.beg_label_seq_id 1', '_struct_sheet_range.end_label_seq_id 25']

async function player(phone) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    hasTouch: phone, deviceScaleFactor: 0.7,
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('request', r => { if (!r.url().startsWith(game.urls[0] + '/') && r.url() !== lookup) errors.push(r.url()) })
  page.on('websocket', ws => ws.on('framesent', ({ payload }) => {
    const msg = JSON.parse(payload)
    if (msg.type === 'protein') sent.push(msg)
  }))
  await page.goto(game.urls[0])
  await joinLobby(page)
  await page.evaluate(async () => {
    const { Menu } = await import('./scenery.js')
    const show = Menu.prototype.show
    Menu.prototype.show = async function (...args) {
      await show.apply(this, args)
      window.preview = this.model
    }
  })
  return page
}

const pose = page => page.evaluate(() => window.preview.getObjectByName('envelope').parent.quaternion.toArray())

async function drag(page) {
  const { x, y, width, height } = await page.locator('#racerShape').boundingBox()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 60, y + height / 2 - 35, { steps: 4 })
  await page.mouse.up()
}

async function choose(page, name, lines) {
  await page.setInputFiles('#racerFile', { name, mimeType: 'text/plain', buffer: Buffer.from(lines.join('\n')) })
  await page.waitForSelector('#useRacer:enabled')
}

async function equip(page, label) {
  await page.fill('#racerLabel', label)
  const speed = await page.textContent('#racerSpeed')
  const mass = await page.textContent('#racerMass')
  await page.click('#useRacer')
  await page.waitForSelector('#dialog:not([open])', { state: 'attached' })
  assert.equal(await page.textContent('#model'), label)
  const { protein, jet, buffer } = room.seats.find(p => p.protein?.id === label)
  const factor = raceSpeeds[room.raceSpeed].factor
  const expected = room.track.residuesPerSecond(protein.top * jets[jet].speed * factor * 1.1)
  assert.equal(speed, expected.toFixed(2) + ' res/s')
  assert.equal(await page.textContent('#speedStat'), speed)
  const strength = '+' + room.track.residuesPerSecond((buffers[buffer].strength * protein.boostStrength - protein.top * jets[jet].speed * 0.1) * factor).toFixed(2) + ' res/s'
  assert.equal(await page.textContent('#strengthStat'), strength)
  assert.ok((await page.textContent('#bufferEffect')).startsWith(strength))
  assert.equal(mass, (protein.mass + jets[jet].mass).toFixed(2) + ' RD')
  assert.equal(await page.textContent('#massStat'), mass.replace(' RD', ' Race-Dalton'))
  assert.match(await page.textContent('#accelStat'), /res\/s²/)
}

try {
  browser = await launchChrome()
  const host = await player(false), guest = await player(true)
  assert.deepEqual(await host.locator('#raceSpeed option').allTextContents(), ['Relaxed', 'Medium', 'Fast'])
  // The default racer appears once, with no duplicate selector below its name.
  assert.equal(await host.textContent('#model'), cars[0].id)
  assert.equal(await host.getByRole('button', { name: cars[0].id, exact: true }).count(), 0)
  const speed = room.track.residuesPerSecond(cars[0].top * jets[0].speed * raceSpeeds[room.raceSpeed].factor * 1.1)
  assert.equal(await host.textContent('#speedStat'), speed.toFixed(2) + ' res/s')
  assert.equal(await host.textContent('#massStat'), '1.00 Race-Dalton')
  assert.match(await host.textContent('#kcatStat'), /^kcat .* s⁻¹$/)
  assert.match(await host.textContent('#accelStat'), / res\/s²$/)
  await host.click('#chooseProtein')
  const index = rivals.findIndex(r => r.id === '2POL')
  const clamp = rivals[index]
  await host.locator('#rivalList button').nth(index).click()
  await host.click('#useRival')
  await guest.waitForFunction(name => document.getElementById('seats').textContent.includes(name), clamp.name)
  assert.equal(room.seats[0].rival, index)
  assert.equal(await host.textContent('#model'), clamp.name)
  assert.equal(await host.textContent('#refillStat'), 'Refill 29s')
  const strength = (buffers[clamp.buffer].strength * clamp.boostStrength - clamp.top * jets[clamp.jet].speed * 0.1) * raceSpeeds[room.raceSpeed].factor
  assert.equal(await host.textContent('#strengthStat'), '+' + room.track.residuesPerSecond(strength).toFixed(2) + ' res/s')
  assert.equal(await host.textContent('#kcatStat'), '')
  assert.equal(await host.textContent('#jetName'), jets[clamp.jet].name)
  assert.equal(await host.textContent('#massStat'), (clamp.mass + jets[clamp.jet].mass).toFixed(2) + ' Race-Dalton')
  assert.equal(await host.textContent('#bufferName'), buffers[clamp.buffer].name)
  for (let i = 0; i <= index; i++) await host.click('#prevCar')
  await host.selectOption('#raceSpeed', '2')
  const fast = room.track.residuesPerSecond(cars[0].top * jets[clamp.jet].speed * raceSpeeds[2].factor)
  await host.waitForFunction(speed => document.getElementById('speedStat').textContent === speed, fast.toFixed(2) + ' res/s')
  assert.equal(room.seats[0].rival, undefined)
  await host.selectOption('#raceSpeed', '1')
  await host.click('#nextJet')
  assert.equal(await host.textContent('#jetName'), 'Ironclad')
  assert.equal(await host.textContent('#jetSpeedStat'), '110%')
  assert.equal(await host.textContent('#massStat'), '1.30 Race-Dalton')
  assert.match(await host.getAttribute('#massGauge', 'title'), /55%.*37%/)
  assert.match(await host.getAttribute('#chooseJet', 'title'), /-10% acceleration.*Earthmover.*Backfire/)
  assert.equal(await host.getAttribute('#jetIcon use', 'href'), '#jet-5')
  await host.click('#nextJet')
  await host.click('#prevBuffer')
  await host.click('#prevCar')
  assert.equal(await host.textContent('#model'), rivals.at(-1).name)
  assert.equal(await host.textContent('#jetName'), jets[0].name)
  assert.equal(await host.textContent('#bufferName'), buffers[0].name)
  await host.click('#nextCar')
  await guest.waitForFunction(() => document.getElementById('seats').textContent.includes('RAD35'))
  assert.equal(await host.textContent('#model'), 'RAD35')
  for (const b of buffers) {
    await host.hover('#flask')
    await host.waitForSelector('#bufferHelp:visible')
    assert.equal(await host.textContent('#bufferName'), b.name)
    assert.equal(await host.textContent('#bufferPH'), 'pH ' + b.ph)
    assert.equal(await host.textContent('#bufferNote'), b.note)
    assert.equal(await host.textContent('#bufferTip'), b.tip)
    assert.equal(await host.getAttribute('#flask', 'data-molecule'), b.molecule)
    await host.click('#flask')
  }
  await host.hover('#model')
  assert.ok(await host.isHidden('#bufferHelp'))
  await host.focus('#prevBuffer')
  await host.keyboard.press('Tab')
  assert.ok(await host.isVisible('#bufferHelp'))
  await host.click('#uploadRacer')
  await host.setInputFiles('#racerFile', { name: 'invalid.pdb', mimeType: 'text/plain', buffer: Buffer.from('END') })
  await host.waitForFunction(() => document.getElementById('racerStatus').textContent.includes('Cα'))
  assert.ok(await host.isDisabled('#useRacer'))
  const assembly = Array.from('ABCDEFGHIJKLMNOPQRSTUVWX').flatMap(chain =>
    pdb.map(line => line.slice(0, 21) + chain + line.slice(22)))
  await choose(host, 'large.pdb', assembly)
  assert.equal(await host.inputValue('#racerChain'), '0')
  assert.match(await host.textContent('#racerStatus'), /3096 residues/)
  await host.selectOption('#racerChain', 'all')
  assert.ok(await host.isDisabled('#useRacer'))
  await choose(host, 'private.pdb', pdb)
  assert.match(await host.textContent('#racerSource'), /estimated/)
  await host.click('#close')
  assert.equal(sent.length, 0)
  assert.equal(room.proteins.size, 0)
  await host.click('#uploadRacer')
  await choose(host, 'private.pdb', pdb)
  await host.click('[data-mode=solid]')
  await host.click('#solidColors button:last-child')
  assert.equal(await host.inputValue('#shellColor'), '#ff65b6')
  await host.click('#resetColors')
  for (const [part, color] of Object.entries({ shell: '#e040ff', helix: '#ff00aa', sheet: '#ff8822', loop: '#00ff88' })) {
    await host.fill('#' + part + 'Color', color)
  }
  await drag(host)
  const rotated = await pose(host)
  assert.ok(Math.abs(rotated[0]) > 0.1 && Math.abs(rotated[1]) > 0.1)
  await host.click('#inspectKart')
  await drag(host)
  assert.deepEqual(await pose(host), rotated)
  await host.click('#resetPose')
  assert.deepEqual(await pose(host), [0, 0, 0, 1])
  await host.press('#racerShape', 'ArrowUp')
  await host.click('#rollLeft')
  const fitted = await pose(host)
  assert.ok(fitted[0] < 0 && fitted[2] > 0)
  await equip(host, 'Moon')
  await host.click('#uploadRacer')
  await host.click('#resetPose')
  await host.click('#resetColors')
  await host.click('#close')
  await host.waitForFunction(() => window.preview.getObjectByName('envelope').material.uniforms.tint.value.getHexString() === 'e040ff')
  assert.deepEqual(await pose(host), fitted)
  await host.click('#prevJet')
  await host.click('#prevJet')
  await host.click('#prevJet')
  await host.click('#prevBuffer')
  await host.click('#prevBuffer')
  assert.equal(await host.textContent('#jetName'), 'Vortex Ring')
  assert.equal(await host.textContent('#jetSpeedStat'), '99%')
  assert.match(await host.getAttribute('#chooseJet', 'title'), /Maglev/)
  assert.equal(await host.textContent('#bufferName'), 'MES')
  assert.equal(await host.textContent('#model'), 'Moon')
  await host.click('#nextCar')
  await host.waitForSelector('#uploadRacer:not(.equipped)')
  assert.equal(await host.textContent('#model'), 'RAD35')
  assert.equal(await host.textContent('#massStat'), '1.10 Race-Dalton')
  assert.equal(await host.getAttribute('#massGauge', 'aria-valuenow'), '1.1')
  assert.match(await host.getAttribute('#massGauge', 'title'), /53%.*35%/)
  assert.ok(await host.locator('#massBar').evaluate(el => Math.abs(parseFloat(el.style.width) - 100 * 1.1 / 1.55) < 0.01))
  await host.click('#prevJet')
  assert.equal(await host.textContent('#jetName'), 'Plasma Twin')
  assert.equal(await host.textContent('#jetSpeedStat'), '101%')
  assert.equal(await host.textContent('#handlingStat'), '117%')
  assert.equal(await host.textContent('#massStat'), '0.60 Race-Dalton')
  assert.match(await host.getAttribute('#chooseJet', 'title'), / · -0\.40 Race-Dalton/)
  assert.match(await host.getAttribute('#massGauge', 'title'), /48%.*30%/)
  await host.click('#nextJet')
  await host.click('#uploadRacer')
  assert.deepEqual(await pose(host), fitted)
  assert.equal(await host.inputValue('#helixColor'), '#ff00aa')
  await equip(host, 'Moon')
  await guest.tap('#uploadRacer')
  await choose(guest, 'private.mmcif', cif)
  assert.equal(await guest.inputValue('#racerLabel'), '1XYZ')
  await guest.fill('#racerPdbId', 'bad')
  await guest.tap('#fetchRacer')
  await guest.waitForSelector('#racerStatus:text("Enter a PDB ID")')
  assert.ok(await guest.isDisabled('#useRacer'))
  await guest.context().route(lookup, route => route.fulfill({
    headers: { 'Access-Control-Allow-Origin': '*' }, body: cif.join('\n'),
  }))
  await guest.fill('#racerPdbId', '1xyz')
  await guest.press('#racerPdbId', 'Enter')
  await guest.waitForSelector('#useRacer:enabled')
  assert.equal(await guest.inputValue('#racerChain'), 'all')
  assert.match(await guest.textContent('#racerCaption'), /^179 residues/)
  for (const [width, height] of [[320, 568], [500, 720], [568, 320], [635, 381], [640, 360], [390, 844]]) {
    await guest.setViewportSize({ width, height })
    const box = await guest.locator('#useRacer').boundingBox()
    assert.ok(box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width)
  }
  await guest.tap('[data-mode=spectrum]')
  await guest.selectOption('#racerChain', '1')
  assert.ok(await guest.isVisible('#racerSpectrum'))
  await guest.tap('#rollRight')
  assert.match(await guest.textContent('#racerCaption'), /^50 residues/)
  assert.equal(await guest.textContent('#racerCounts'), 'α-Helix 0  ·  β-Sheet 25  ·  Loop 25')
  assert.match(await guest.textContent('#racerSource'), /25s refill/)
  assert.match(await guest.textContent('#racerSource'), /annotations/)
  assert.equal(room.proteins.size, 1)
  await equip(guest, 'Star')
  await guest.tap('#prevJet')
  await guest.tap('#flask')
  await guest.waitForSelector('#bufferHelp:visible')
  await guest.tap('#prevBuffer')
  await guest.tap('#prevBuffer')
  await host.waitForFunction(() => document.querySelector('#seats').textContent.includes('Star'))
  assert.equal(sent.length, 3)
  assert.deepEqual(sent[0].appearance, sent[1].appearance)
  assert.equal(sent[2].appearance.mode, 'spectrum')
  assert.ok(sent[2].appearance.rotation[2] < 0)
  for (const msg of sent) {
    assert.deepEqual(Object.keys(msg).sort(), ['appearance', 'chains', 'label', 'type'])
    assert.deepEqual(Object.keys(msg.appearance).sort(), ['helix', 'loop', 'mode', 'rotation', 'sheet', 'shell'])
    for (const chain of msg.chains) assert.deepEqual(Object.keys(chain).sort(), ['ss', 'xyz'])
  }
  await guest.reload()
  await guest.waitForSelector('#uploadRacer.equipped')
  assert.equal(await guest.textContent('#model'), 'Star')
  assert.equal(await guest.textContent('#jetName'), 'Ironclad')
  assert.equal(await guest.textContent('#bufferName'), 'Citrate')
  await guest.tap('#uploadRacer')
  assert.ok(await guest.isVisible('#racerSpectrum'))
  await guest.tap('#close')
  assert.equal(room.seats.length, 2)
  assert.deepEqual(room.seats.map(p => p.protein.residues), [129, 50])
  console.log('Local preview, cancellation, PDB, mmCIF, chain selection, mobile, gear, tooltips and reconnect passed.')

  const players = [host, guest]
  for (const page of players) await page.evaluate(async () => {
    const { World } = await import('./world.js')
    const { Podium } = await import('./podium.js')
    const matches = (model, driver) => {
      const { rotation, shell } = driver.protein.appearance
      const surface = model.getObjectByName('envelope')
      return surface.parent.quaternion.toArray().every((v, i) => Math.abs(v - rotation[i]) < 1e-8) &&
        '#' + surface.material.uniforms.tint.value.getHexString() === shell
    }
    const lineup = World.prototype.lineup
    World.prototype.lineup = async function (...args) {
      await lineup.apply(this, args)
      window.raceFits = this.entries.filter(e => e.protein).map(e => matches(this.models.get(e.id).model, e))
    }
    const load = Podium.prototype.load
    Podium.prototype.load = async function () {
      await load.call(this)
      window.podiumFolds = this.places.filter(p => p.model?.getObjectByName('envelope')).map(p => p.driver.protein?.id)
      window.podiumFits = this.places.filter(p => p.driver.protein).map(p => matches(p.model, p.driver))
    }
  })
  await host.selectOption('#bots', '1')
  room.handle(room.seats[0].client, { type: 'queue', action: 'add', index: 1 }, performance.now())
  await guest.tap('#start')
  await host.click('#start:enabled')
  for (let heat = 1; heat <= 2; heat++) {
    await Promise.all(players.map(p => p.waitForFunction(n => document.querySelectorAll('#tags .tag').length === 3 &&
      document.getElementById('heat').textContent === 'Race ' + n + ' / 2', heat)))
    const drivers = room.race.racers.slice(0, 2)
    assert.deepEqual(drivers.map(p => p.protein.id), ['Moon', 'Star'])
    for (const page of players) assert.deepEqual(await page.evaluate(() => window.raceFits), [true, true])
    room.race.time = 1
    // The flyover hides the previous heat's speed until the first driving frame.
    await Promise.all(players.map(async (page, i) => {
      await page.waitForFunction(() => document.querySelector('#race:not(.inFlight) #speed')?.textContent === '0.0')
      await page.keyboard.down('w')
      await page.waitForFunction(() => Number(document.getElementById('speed').textContent) >= 0.3)
      // The second grid slot is still behind the line when its speed first rises.
      await waitForRoom(() => drivers[i].d > 0, drivers[i].protein.id + ' crossing the start line')
      await page.keyboard.up('w')
    }))
    room.race.time = 180
    room.race.racers.forEach((p, i) => { p.finish = 170 + i; p.d = room.track.length })
    await Promise.all(players.map(p => p.waitForSelector('#results:visible')))
    for (const page of players) {
      assert.deepEqual(await page.locator('.result-name small').allTextContents(), ['Moon', 'Star', '1GFL'])
      if (heat === 2) {
        await page.waitForFunction(() => window.podiumFolds?.length === 3)
        assert.deepEqual(await page.evaluate(() => window.podiumFolds.slice(0, 2)), ['Moon', 'Star'])
        assert.deepEqual(await page.evaluate(() => window.podiumFits), [true, true])
      }
    }
    await Promise.all(players.map(p => p.click('#again')))
  }
  await guest.waitForSelector('#lobby:visible')
  assert.equal(await guest.textContent('#model'), 'Star')
  await guest.tap('#chooseProtein')
  await guest.locator('#rivalList .upload', { hasText: 'Moon' }).tap()
  assert.ok(await guest.isHidden('#removeProtein'))
  await guest.tap('#useRival')
  await guest.waitForFunction(() => document.getElementById('model').textContent === 'Moon')
  await host.click('#chooseProtein')
  host.once('dialog', dialog => dialog.accept())
  await host.click('#removeProtein')
  await guest.waitForFunction(() => document.getElementById('model').textContent === 'RAD35')
  await host.waitForFunction(() => document.querySelectorAll('#rivalList .upload').length === 1)
  assert.equal(await host.textContent('#rivalList .upload'), 'Star')
  assert.deepEqual(errors, [])
  console.log('Two custom racers drove in both heats, reached the podium and returned to the garage.')
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  game.close()
}
