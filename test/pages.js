// Exercise a Pages project URL, including a cold start and an offline reload.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { chromium } from 'playwright-core'
import { courses } from '../public/assets/molecules.js'

const prefix = '/a-project/'
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
const failures = []
const server = createServer(async (req, res) => {
  try {
    assert.ok(req.url.startsWith(prefix) && !req.url.includes('..'))
    const path = req.url.slice(prefix.length) || 'index.html'
    const body = await readFile('dist/pages/' + path)
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' }).end(body)
  } catch {
    failures.push(req.url)
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1100, height: 680 }, deviceScaleFactor: 0.65 })
  page.on('pageerror', e => failures.push(e.message))
  page.on('websocket', ws => failures.push(ws.url()))
  page.on('console', m => { if (m.type() === 'error') failures.push(m.text()) })
  await page.goto('http://127.0.0.1:' + server.address().port + prefix)
  await page.waitForSelector('#join:enabled')
  assert.equal(await page.textContent('#connection'), 'Solo')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await page.reload()
  await page.click('#join')
  await page.waitForSelector('#lobby:visible')
  assert.ok(await page.isHidden('#invite') && await page.isHidden('#chatPanel'))
  assert.ok(await page.isHidden('#widthTuning'))
  await page.click('#gear')
  for (const id of ['#trackWidth', '#trackBend']) assert.ok(await page.isHidden(id) && await page.isDisabled(id))
  assert.ok(await page.isVisible('#bindings'))
  await page.click('#resume')
  assert.equal(await page.inputValue('#raceSpeed'), '1')
  // The full roster, including previously unseen models, is cached offline.
  await page.click('#prevCar')
  await page.waitForSelector('#chooseProtein.equipped')
  assert.equal(await page.textContent('#model'), 'Amylase')
  await page.click('#chooseProtein')
  assert.equal(await page.locator('#rivalList button').count(), 16)
  assert.equal(await page.textContent('#rivalPdb'), '1SMD · Chain A')
  await page.click('#close')
  await page.click('#nextCar')
  await page.waitForSelector('#chooseProtein:not(.equipped)')
  assert.match(await page.textContent('#speedStat'), / res\/s$/)
  await page.click('#loadPdb')
  const pdb = courses[0].ca.map((xyz, i) => 'ATOM  ' + String(i + 1).padStart(5) + '  CA  ALA A' +
    String(i + 1).padStart(4) + '    ' + xyz.map(x => x.toFixed(3).padStart(8)).join('') + '  1.00  0.00           C')
  await page.setInputFiles('#pdbFile', {
    name: 'solo.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(pdb.join('\n')),
  })
  await page.waitForSelector('#useCourse:enabled')
  await page.selectOption('#trackTheme', 'polymerase-drift')
  await page.click('#useCourse')
  await page.waitForSelector('#dialog:not([open])', { state: 'attached' })
  await page.click('#uploadRacer')
  await page.setInputFiles('#racerFile', {
    name: 'solo.pdb', mimeType: 'chemical/x-pdb', buffer: Buffer.from(pdb.join('\n')),
  })
  await page.waitForSelector('#useRacer:enabled')
  assert.match(await page.textContent('#racerPrivacy'), /stay in this tab/)
  await page.fill('#racerLabel', 'Offline fold')
  await page.click('#useRacer')
  await page.waitForSelector('#dialog:not([open])', { state: 'attached' })
  await page.click('#prevJet')
  await page.click('#prevBuffer')
  assert.equal(await page.textContent('#model'), 'Offline fold')
  assert.equal(await page.textContent('#jetName'), 'Pulse Trio')
  assert.equal(await page.textContent('#bufferName'), 'Citrate')
  await page.selectOption('#bots', '2')
  await page.click('#start')
  await page.waitForSelector('#race:visible')
  await page.keyboard.down('w')
  await page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 0)
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#race.paused')
  assert.ok(await page.isHidden('#drivingTuning') && await page.isHidden('#widthTuning'))
  await page.waitForFunction(() => document.getElementById('menuTitle').textContent === 'Race paused')
  // The worker sends the paused room and its final tick separately. Let
  // the HUD draw that tick before checking that the clock stays frozen.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const frozen = await page.textContent('#time')
  await page.waitForTimeout(300)
  assert.equal(await page.textContent('#time'), frozen)
  await page.keyboard.press('Escape')
  await page.waitForFunction(t => document.getElementById('time').textContent !== t, frozen)
  assert.ok(await page.locator('#tags .tag').count() >= 2)
  assert.deepEqual(failures, [])
  console.log('Solo page passed at a nested URL, including offline reload, custom track and racer, bots and driving.')
} finally {
  if (failures.length) console.error(failures)
  await browser?.close()
  server.close()
}
