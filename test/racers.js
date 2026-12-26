// Exercise the real file picker, worker and multiplayer renderer in two tabs.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { courses } from '../public/assets/molecules.js'
import { buffers } from '../public/race.js'

const game = await serve({ port: 0, local: true })
const { room } = game
const errors = [], sent = []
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
  page.on('request', r => { if (!r.url().startsWith(game.urls[0] + '/')) errors.push(r.url()) })
  page.on('websocket', ws => ws.on('framesent', ({ payload }) => {
    const msg = JSON.parse(payload)
    if (msg.type === 'protein') sent.push(msg)
  }))
  await page.goto(game.urls[0])
  await page.click('#join:enabled')
  await page.waitForSelector('#lobby:visible')
  return page
}

async function choose(page, name, lines) {
  await page.setInputFiles('#racerFile', { name, mimeType: 'text/plain', buffer: Buffer.from(lines.join('\n')) })
  await page.waitForSelector('#useRacer:enabled')
}

async function equip(page, label) {
  await page.fill('#racerLabel', label)
  await page.click('#useRacer')
  await page.waitForSelector('#dialog:not([open])', { state: 'attached' })
  assert.equal(await page.textContent('#model'), label)
  assert.match(await page.textContent('#speedStat'), /km\/h/)
  assert.match(await page.textContent('#accelStat'), /m\/s²/)
}

try {
  browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  const host = await player(false), guest = await player(true)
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
  await equip(host, 'Moon')
  await host.click('#prevJet')
  await host.click('#prevJet')
  await host.click('#prevBuffer')
  await host.click('#prevBuffer')
  assert.equal(await host.textContent('#jetName'), 'Vortex Ring')
  assert.equal(await host.textContent('#bufferName'), 'MES')
  assert.equal(await host.textContent('#model'), 'Moon')
  await host.click('#swatches button:first-child')
  await host.waitForSelector('#uploadRacer:not(.equipped)')
  assert.equal(await host.textContent('#model'), 'RAD29')
  await host.click('#uploadRacer')
  await equip(host, 'Moon')
  await guest.tap('#uploadRacer')
  await choose(guest, 'private.mmcif', cif)
  assert.equal(await guest.inputValue('#racerLabel'), '1XYZ')
  assert.equal(await guest.inputValue('#racerChain'), 'all')
  assert.match(await guest.textContent('#racerCaption'), /^179 residues/)
  for (const [width, height] of [[320, 568], [500, 720], [568, 320], [635, 381], [640, 360], [390, 844]]) {
    await guest.setViewportSize({ width, height })
    const box = await guest.locator('#useRacer').boundingBox()
    assert.ok(box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width)
  }
  await guest.selectOption('#racerChain', '1')
  assert.match(await guest.textContent('#racerCaption'), /^50 residues/)
  assert.equal(await guest.textContent('#racerCounts'), 'α-Helix 0  ·  β-Sheet 25  ·  Loop 25')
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
  for (const msg of sent) {
    assert.deepEqual(Object.keys(msg).sort(), ['chains', 'label', 'type'])
    for (const chain of msg.chains) assert.deepEqual(Object.keys(chain).sort(), ['ss', 'xyz'])
  }
  await guest.reload()
  await guest.waitForSelector('#uploadRacer.equipped')
  assert.equal(await guest.textContent('#model'), 'Star')
  assert.equal(await guest.textContent('#jetName'), 'Pulse Trio')
  assert.equal(await guest.textContent('#bufferName'), 'Citrate')
  assert.equal(room.seats.length, 2)
  assert.deepEqual(room.seats.map(p => p.protein.residues), [129, 50])
  console.log('Local preview, cancellation, PDB, mmCIF, chain selection, mobile, gear, tooltips and reconnect passed.')

  const players = [host, guest]
  for (const page of players) await page.evaluate(async () => {
    const { Podium } = await import('./podium.js')
    const load = Podium.prototype.load
    Podium.prototype.load = async function () {
      await load.call(this)
      window.podiumFolds = this.places.filter(p => p.model?.getObjectByName('envelope')).map(p => p.driver.protein?.id)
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
    room.race.time = 1
    // The flyover hides the previous heat's speed until the first driving frame.
    await Promise.all(players.map(async page => {
      await page.waitForFunction(() => document.querySelector('#race:not(.inFlight) #speed')?.textContent === '0')
      await page.keyboard.down('w')
      await page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 10)
      await page.keyboard.up('w')
    }))
    assert.ok(drivers.every(p => p.d > 0))
    room.race.time = 180
    room.race.racers.forEach((p, i) => { p.finish = 170 + i; p.d = room.track.length })
    await Promise.all(players.map(p => p.waitForSelector('#results:visible')))
    for (const page of players) {
      assert.deepEqual(await page.locator('.result-name small').allTextContents(), ['Moon', 'Star', '1GFL'])
      if (heat === 2) {
        await page.waitForFunction(() => window.podiumFolds?.length === 3)
        assert.deepEqual(await page.evaluate(() => window.podiumFolds.slice(0, 2)), ['Moon', 'Star'])
      }
    }
    await host.click('#again')
  }
  await guest.waitForSelector('#lobby:visible')
  assert.equal(await guest.textContent('#model'), 'Star')
  assert.deepEqual(errors, [])
  console.log('Two custom racers drove in both heats, reached the podium and returned to the garage.')
} finally {
  if (errors.length) console.error(errors)
  await browser?.close()
  game.close()
}
