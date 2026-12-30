// Exercise both solo links with old caches, a cold start and an offline reload.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { joinLobby, launchChrome } from './browser-helpers.js'
import { courses } from '../public/assets/molecules.js'

const prefix = '/a-project/'
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
const failures = []
const version = JSON.parse(await readFile('package.json', 'utf8')).version
const readme = await readFile('README.md', 'utf8')
const link = new URL(readme.match(/\[Play solo in your browser\]\(([^)]+)\)/)[1])
assert.equal(link.href, 'https://mabr3112.github.io/protein-cart/?play')
let previous = false
const server = createServer(async (req, res) => {
  try {
    assert.ok(req.url.startsWith(prefix) && !req.url.includes('..'))
    const path = req.url.split('?')[0].slice(prefix.length) || 'index.html'
    let body = await readFile('dist/pages/' + path)
    // A stale directory index must never replace the release at the play link
    // when the worker fills its offline cache.
    if (req.url === prefix + 'index.html') body = '<title>Stale directory index</title>'
    // The pre-updater cache owns the bare URL and game modules.
    if (previous && path === 'offline.js') body = `
      self.addEventListener('install', e => e.waitUntil(caches.open('old').then(c => c.addAll(['./', './main.js']))))
      self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
      self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request))))
    `
    if (previous && path === 'index.html') body = `
      <title>Old game</title><link rel="icon" href="data:,">
      <script type="module">
        if (!navigator.serviceWorker.controller) await navigator.serviceWorker.register("./offline.js")
        else if (${previous === 'updater'}) await import("./solo-start.js")
      </script>
    `
    if (previous && path === 'main.js') body = 'document.title = "Old game"'
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(body)
  } catch {
    failures.push(req.url)
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await launchChrome()
  const root = 'http://127.0.0.1:' + server.address().port + prefix
  const play = root + link.search
  // The README query escapes legacy caches. Newer caches run the updater
  // even when a player uses a bookmark pointing directly to the bare URL.
  for (const [generation, entry] of [['legacy', play], ['updater', root]]) {
    const returning = await browser.newContext()
    const old = await returning.newPage()
    previous = generation
    await old.goto(root)
    await old.waitForFunction(() => !!navigator.serviceWorker.controller)
    previous = false
    const updated = await returning.newPage()
    updated.on('pageerror', e => failures.push(e.message))
    await updated.goto(entry)
    await updated.waitForSelector('#join:enabled')
    assert.equal(await updated.innerText('#gameVersion'), 'v' + version)
    assert.equal(await old.title(), 'Old game')
    // After the upgrade both links must also launch the same game offline.
    await returning.setOffline(true)
    for (const address of [entry === root ? play : root, root + 'index.html']) {
      await updated.goto(address)
      await updated.waitForSelector('#join:enabled')
      assert.equal(await updated.innerText('#gameVersion'), 'v' + version)
    }
    await returning.close()
  }

  const page = await browser.newPage({ viewport: { width: 1100, height: 680 }, deviceScaleFactor: 0.65 })
  page.on('pageerror', e => failures.push(e.message))
  page.on('websocket', ws => failures.push(ws.url()))
  page.on('console', m => { if (m.type() === 'error') failures.push(m.text()) })
  await page.goto(play)
  await page.waitForSelector('#join:enabled')
  assert.equal(await page.textContent('#connection'), 'Solo')
  assert.equal(await page.innerText('#gameVersion'), 'v' + version)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.context().setOffline(true)
  await page.reload()
  await page.waitForSelector('#gameVersion:visible')
  assert.equal(await page.innerText('#gameVersion'), 'v' + version)
  await page.click('#tutorial')
  await page.waitForSelector('#lesson[open]')
  await page.click('#lessonOK')
  await page.waitForSelector('#launchHint[data-state=now] #launchGauge:visible')
  await page.keyboard.press('Shift')
  await page.waitForSelector('#lesson[open]')
  assert.equal(await page.textContent('#lessonTitle'), 'Driving')
  await page.click('#lessonOK')
  await page.keyboard.down('ArrowUp')
  await page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 0)
  await page.keyboard.up('ArrowUp')
  await page.keyboard.press('Escape')
  await page.click('#quitRace')
  await joinLobby(page)
  assert.ok(await page.isVisible('#gameVersion'))
  assert.equal(await page.innerText('#gameVersion'), 'v' + version)
  assert.ok(await page.isHidden('#invite') && await page.isHidden('#chatPanel'))
  assert.ok(await page.isHidden('#widthTuning'))
  await page.click('#gear')
  for (const id of ['#trackWidth', '#trackBend']) assert.ok(await page.isHidden(id) && await page.isDisabled(id))
  assert.ok(await page.isVisible('#bindings'))
  await page.click('#resume')
  assert.equal(await page.inputValue('#raceSpeed'), '1')
  assert.equal(await page.inputValue('#bots'), '11')
  await page.click('#ringBell')
  await page.waitForSelector('#toast:visible:text("You rang the lobby bell")')
  await page.click('#myTracks')
  await page.waitForSelector('#randomLibrary:enabled')
  await page.click('#randomLibrary')
  await page.waitForSelector('#useCourse:enabled')
  assert.notEqual(await page.inputValue('#customName'), courses[0].name)
  await page.click('#close')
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
  assert.equal(await page.textContent('#jetName'), 'Ironclad')
  assert.equal(await page.textContent('#bufferName'), 'Citrate')
  await page.selectOption('#bots', '2')
  await page.click('#start')
  await page.waitForSelector('#race:visible')
  assert.ok(await page.isHidden('#gameVersion'))
  await page.keyboard.down('Numpad8')
  await page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 0)
  await page.keyboard.up('Numpad8')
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
  // Reload without a connection, then request a deck that the sprint never used.
  await page.reload()
  await joinLobby(page)
  await page.click('#grandPrix')
  await page.click('[data-set="disulfide"]')
  await page.click('[data-cup="disulfide-lantern"]')
  await page.click('#chooseCup')
  await page.waitForSelector('#laps:visible')
  assert.equal(await page.inputValue('#laps'), '3')
  await page.click('#start')
  await page.waitForSelector('#flyFold:visible:text("Full structure")')
  await page.waitForSelector('#flyFold:visible:text("3 laps")')
  await page.waitForFunction(() => document.getElementById('lap').textContent === 'Lap 1 / 3' &&
    performance.getEntriesByName(new URL('./assets/bridges/moonlit-valley.webp', location.href).href).length)
  assert.deepEqual(failures, [])
  console.log('Both solo links passed with an old tab open and a stale index, a cold start, offline reload, custom track and racer, driving and a disulfide cup.')
} finally {
  if (failures.length) console.error(failures)
  await browser?.close()
  server.close()
}
