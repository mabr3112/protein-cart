// Two independent clients and a temporary real room. Advance the long race
// distances on the server, leaving every transition and results packet live.
import assert from 'node:assert/strict'
import { collectPageErrors, joinLobby, launchChrome } from './browser-helpers.js'
import { serve } from '../server.js'
import { cups } from '../public/circuits.js'
import { proteinInfo } from '../public/protein-info.js'
import { rivals } from '../public/rivals.js'
import { lobby } from '../public/score.js'
import { fanfare } from '../public/scores/podium.js'

const game = await serve({ port: 0, local: true })
const { room } = game
const errors = []
const gpu = process.argv.includes('--gpu')
const browsers = []

async function player(name, phone = false) {
  // Give each device its own renderer. Sharing SwiftShader can stall a
  // reloading guest until the host's podium animation is over.
  const browser = await launchChrome(gpu)
  browsers.push(browser)
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 814 } : { width: 1120, height: 700 },
    deviceScaleFactor: gpu ? 1 : 0.65,
    hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
  })
  collectPageErrors(page, errors)
  await page.goto(game.urls[0])
  await page.evaluate(async () => {
    const { Music } = await import('./music.js')
    const { Podium } = await import('./podium.js')
    const start = Music.prototype.start, draw = Podium.prototype.draw
    Music.prototype.start = function (...args) {
      start.apply(this, args)
      window.cue = this.song.title
    }
    Podium.prototype.draw = function (...args) {
      draw.apply(this, args)
      if (this.places.every(place => place.model)) {
        window.awards = {
          pdb: this.world.track.course.pdb, inWorld: this.root.parent === this.world.scene,
          combatVisible: this.world.combat.group.visible,
          names: this.places.map(p => p.driver.name),
          crowned: this.crown.visible && this.crown.scale.x === 1,
          reduced: this.reduced,
        }
      }
    }
  })
  await joinLobby(page)
  await page.fill('#name', name)
  await page.locator('#name').blur()
  return page
}

try {
  const a = await player('Nova'), b = await player('Orbit', true)
  const clients = [a, b]
  assert.equal(await b.isDisabled('#trackDifficulty'), true)
  assert.deepEqual(await a.locator('#trackDifficulty option').allTextContents(), ['Boomer', 'Easy', 'Medium', 'Hard'])
  await a.selectOption('#trackDifficulty', '3')
  await b.waitForFunction(() => document.getElementById('trackDifficulty').value === '3')
  assert.ok(room.track.level.fullRails)
  await a.selectOption('#trackDifficulty', '1')
  await b.waitForFunction(() => document.getElementById('trackDifficulty').value === '1')
  await a.selectOption('#bots', '2')
  await a.click('#inspectRivals')
  await a.waitForFunction(() => document.getElementById('rivalCount').textContent === '2 on the grid')
  assert.equal(await a.locator('#rivalList .on-grid').count(), 2)
  for (const [i, rival] of rivals.entries()) {
    await a.locator('#rivalList button').nth(i).click()
    await a.waitForFunction(id => performance.getEntriesByName(
      new URL('./assets/rivals/' + id + '.bin', location.href).href).length, rival.id)
    assert.equal(await a.textContent('#rivalName'), rival.name)
    assert.ok((await a.textContent('#rivalPdb')).includes(rival.id))
    assert.ok(rival.note.length > 30 && (await a.textContent('#rivalNote')).includes(rival.note))
  }
  await a.click('#close')
  assert.equal(await a.textContent('#model'), 'RAD35')
  // Race a protein from the second half of the grid through all four
  // heats, the podium and a reconnect on the touch client.
  const pick = rivals.findIndex(r => r.id === '2POL')
  await b.click('#chooseProtein')
  await b.locator('#rivalList button').nth(pick).click()
  await b.click('#useRival')
  await a.waitForFunction(name => document.getElementById('seats').textContent.includes(name), rivals[pick].name)
  await b.click('#grandPrix')
  assert.equal(await b.isVisible('#chooseCup'), false)
  await b.click('[data-cup="prism"]')
  assert.equal(await b.textContent('#pointScale'), '4 · 3 · 2 · 1')
  await a.selectOption('#bots', '6')
  await b.waitForFunction(() => document.getElementById('pointScale').textContent === '8 · 7 · 6 · 5 · 4 · 3 · 2 · 1')
  assert.equal(await b.getAttribute('[data-cup="prism"]', 'aria-pressed'), 'true')
  await a.selectOption('#bots', '2')
  await b.click('#close')
  await a.click('#grandPrix')
  assert.deepEqual(await a.locator('#cupSets button').allTextContents(), ['Standard', 'Disulfides', 'Wild Folds'])
  for (const cup of cups) {
    if (await a.getAttribute('[data-set="' + cup.set + '"]', 'aria-pressed') !== 'true') {
      await a.click('[data-set="' + cup.set + '"]')
    }
    await a.click('[data-cup="' + cup.id + '"]')
    assert.deepEqual(await a.locator('#cupTracks h3').allTextContents(), cup.tracks.map(t => t.name))
    assert.ok((await a.locator('#cupTracks p').allTextContents()).every(note => note.length > 30))
    assert.equal(await a.locator('#cupTracks canvas').count(), 4)
    const lengths = cup.tracks.map(t => t.ca.length * (t.route ? room.laps : 1))
    assert.equal(await a.textContent('#cupLength'), '4 races · ' + lengths.reduce((n, d) => n + d) + ' residues')
    assert.deepEqual(await a.locator('.cupStats strong').allTextContents(), lengths.map(n => n + ' res'))
    assert.equal(room.queue.length, 1)
  }
  const cup = cups.find(c => c.id === 'wild-prism')
  await a.click('[data-set="wild"]')
  await a.click('[data-cup="wild-prism"]')
  await a.click('#chooseCup')
  await b.waitForFunction(() => document.getElementById('orderToggle').textContent === '4 races')
  await b.click('#orderToggle')
  assert.equal(await b.locator('#trackOrder > div').count(), 3)
  await b.click('#orderToggle')
  await b.click('#start')
  await a.click('#start')
  const orders = [[0, 2, 1], [2, 0, 3, 1], [2, 3, 0, 1], [1, 0, 2, 3]]
  for (const [leg, order] of orders.entries()) {
    // The flyover runs while the karts load. Check it as soon as each client enters the heat.
    await Promise.all(clients.map(async p => {
      await p.waitForSelector('#race.inFlight #flyover:visible')
      assert.equal(await p.textContent('#heat'), 'Race ' + (leg + 1) + ' / 4')
    }))
    assert.equal(room.leg, leg)
    assert.equal(room.race.racers[1].rival, pick)
    assert.equal(room.track.course, cup.tracks[leg])
    assert.equal(room.track.trackDifficulty, 1)
    const info = proteinInfo(cup.tracks[leg])
    await Promise.all(clients.map(async p => {
      await p.waitForFunction(() => document.querySelectorAll('#tags .tag').length === 4)
      assert.equal(await p.textContent('#flyHeat'), cup.name + ' · Race ' + (leg + 1) + ' / 4')
      assert.equal(await p.textContent('#flyTitle'), cup.tracks[leg].name)
      assert.equal(await p.textContent('#flyTheme'), room.track.theme.name)
      assert.equal(await p.textContent('#flyProtein strong'), info.name)
      assert.equal(await p.textContent('#flyProtein span'), info.note)
    }))
    const race = room.race
    if (!leg) {
      race.time = 195
      race.blast(race.racers[0], { kind: 'tele', owner: race.racers[1].id })
      race.time = 210
      race.racers[0].finish = 210
      race.racers[0].d = race.track.length
      await a.waitForSelector('#waitProtein:visible')
      assert.equal(await a.textContent('#waitProtein span'), info.note)
      assert.ok(await b.isHidden('#waitProtein'))
    }
    race.time = race.endAt = 260
    race.racers.forEach((r, i) => {
      const place = order.indexOf(i)
      r.finish = place === -1 ? 0 : 210 + place * 2.678
      r.d = race.track.length - (r.finish ? 0 : 600)
    })
    await Promise.all(clients.map(p => p.waitForSelector('#results:visible')))
    assert.equal(await a.textContent('#resultProtein strong'), info.name)
    assert.equal(await b.textContent('#resultProtein span'), info.note)
    assert.deepEqual(await a.locator('.result').allTextContents(), await b.locator('.result').allTextContents())
    const awards = await a.locator('#raceAwards div').allTextContents()
    assert.equal(awards.length, 3)
    assert.equal(awards.some(text => text.includes('Victim - got hit by tele-shot before the finish line.')), !leg)
    for (const p of room.standings.filter(r => !r.bot)) assert.ok(awards.some(text => text.includes(p.name)))
    assert.deepEqual(awards, await b.locator('#raceAwards div').allTextContents())
    assert.equal(await b.textContent('#again'), 'Skip wait · 0/2')
    assert.deepEqual(await a.locator('.result-name span').allTextContents(), room.standings.map(r => r.name))
    assert.ok((await a.locator('.result-name small').allTextContents()).includes(rivals[pick].name))
    assert.deepEqual(await a.locator('.result .total').allTextContents(), room.standings.map(r => String(room.points[r.id])))
    if (!leg) {
      assert.ok((await a.textContent('#standings')).includes('DNF'))
      const bots = room.standings.filter(r => r.bot)
      const names = a.locator('.result-name button')
      assert.deepEqual(await names.allTextContents(), bots.map(p => p.name))
      for (const [i, p] of bots.entries()) {
        await names.nth(i).hover()
        await a.waitForSelector('#rivalFact:visible')
        assert.ok((await a.textContent('#rivalFact')).includes(rivals[p.rival].note))
      }
      await a.hover('#finishTitle')
      assert.ok(await a.isHidden('#rivalFact'))
      await names.first().focus()
      assert.ok(await a.isVisible('#rivalFact'))
      await a.keyboard.press('Escape')
      assert.ok(await a.isHidden('#rivalFact'))
      await b.locator('.result-name button').last().tap()
      await b.waitForSelector('#rivalFact:visible')
      assert.ok((await b.textContent('#rivalFact')).includes(rivals[bots.at(-1).rival].note))
    }
    if (leg < 3) {
      assert.equal(await a.isVisible('#podium'), false)
      await b.waitForFunction(name => document.getElementById('nextRace').textContent.includes(name), cup.tracks[leg + 1].name)
      await Promise.all(clients.map(page => page.click('#again')))
    }
  }
  await Promise.all(clients.map(async page => {
    await page.waitForFunction(() => window.awards?.crowned)
    const awards = await page.evaluate(() => window.awards)
    assert.equal(awards.pdb, cup.tracks[3].pdb)
    assert.ok(awards.inWorld)
    assert.equal(awards.combatVisible, false)
    assert.equal(awards.reduced, page === b)
    assert.deepEqual(awards.names, ['GFP', 'Nova', 'Orbit'])
    assert.equal(await page.textContent('#champion'), 'GFP')
    assert.equal(await page.evaluate(() => window.cue), fanfare.title)
  }))
  await a.click('#podiumView')
  assert.ok(await a.isHidden('.results-panel'))
  assert.ok(await a.isHidden('#raceAwards'))
  await a.click('#podiumView')
  await b.click('#again')
  await a.waitForSelector('#again:text("Skip wait · 1/2")')
  await b.reload()
  await b.waitForSelector('#results.finale:visible')
  assert.equal(await b.textContent('#again'), 'Voted · 1/2')
  // Rejoining skips racing. Wait for the podium to render a frame in
  // that fresh world before checking for shader errors.
  await b.waitForFunction(() => document.querySelector('#medallists .medal')?.style.transform)
  assert.equal(await b.textContent('#champion'), 'GFP')
  assert.deepEqual(await a.locator('.result').allTextContents(), await b.locator('.result').allTextContents())
  assert.deepEqual(await a.locator('#raceAwards div').allTextContents(), await b.locator('#raceAwards div').allTextContents())
  await a.click('#again')
  await Promise.all(clients.map(p => p.waitForSelector('#lobby:visible')))
  assert.equal(await b.textContent('#model'), rivals[pick].name)
  assert.equal(await a.evaluate(() => window.cue), lobby.title)
  assert.equal(room.cup, cup.id)
  assert.deepEqual(room.points, {})
  assert.equal(await a.locator('.medal').count(), 0)
  await a.click('#grandPrix')
  await a.click('#singleRace')
  await a.waitForFunction(() => document.getElementById('trackOrder').childElementCount === 0)
  assert.equal(room.queue[0], cup.tracks[0])
  assert.deepEqual(errors, [])
  console.log('Grand Prix previews, sixteen protein models, four shared score sheets, crowning, music, reconnection and replay passed.')
} finally {
  await Promise.all(browsers.map(browser => browser.close()))
  game.close()
}
