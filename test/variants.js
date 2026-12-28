// Exercise the same offline and hosted pages used for the art review.
import assert from 'node:assert/strict'
import { serve } from '../server.js'
import { collectPageErrors, launchChrome } from './browser-helpers.js'

const game = await serve({ port: 0, local: true, development: true, variants: true })
const browser = await launchChrome()
const errors = []
const gallery = game.urls[0] + '/variants/index.html'

async function fits(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map(image => image.decode()))
  })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 0.7 })
  collectPageErrors(page, errors)
  await page.goto(new URL('../theme_preview/index.html', import.meta.url).href)
  await page.click('#trials')
  await fits(page)
  assert.ok(await page.isHidden('#drive'))
  assert.equal(await page.locator('#lineup img').count(), 16)
  assert.equal(await page.locator('#lineup a+a').count(), 0)
  await page.click('[data-view=movie]')
  await page.waitForFunction(() => document.querySelector('video').currentTime > 0.1)
  await page.goto(gallery)
  assert.ok(await page.isVisible('#drive'))
  assert.equal(await page.locator('#slideRaces a+a').count(), 8)
  assert.equal(await page.locator('#raggedRaces a+a').count(), 8)
  await page.click('#lineupLink')
  await page.getByRole('link', { name: 'Drive BPTI Eclipse' }).click()
  await page.waitForSelector('#go:visible')
  const marks = await page.evaluate(async () => {
    const { stage } = await import('/variants/drive.js')
    const { demoKeys } = await import('/variants/pilot.js')
    const { setKeys } = await import('/race.js')
    const { driver, world, track, preview, race } = stage
    const box = preview.goods.find(o => o.kind === 'box')
    const model = world.models.get(1).model
    const up = track.frame(preview.start).up
    let rows = 0, height = 0, tilt = 0, signs = 0, contacts = 0
    const prizes = []
    for (let i = 0; i < 600 && driver.d < box.d + 36; i++) {
      setKeys(driver, demoKeys(race, driver, preview))
      for (const [name] of stage.step()) if (['box', 'oxygen'].includes(name)) prizes.push(name)
      if (i % 3 || Math.abs(driver.d - box.d) > 46) continue
      stage.view(race.time, 0.05)
      if (world.road.sign.visible) signs++
      if (driver.jump) {
        height++
        if (world.models.get(1).marks?.at(-1)?.time === race.time) contacts++
      } else {
        rows = Math.max(rows, world.traces.count)
        tilt = Math.max(tilt, up.angleTo(model.up.clone().applyQuaternion(model.quaternion)))
      }
    }
    return { rows, height, tilt, contacts, signs, prizes, closed: track.closed }
  })
  assert.ok(marks.closed && marks.rows > 0 && marks.height > 0)
  assert.ok(Math.abs(marks.tilt - 0.3 * Math.atan(0.4)) < 0.001, 'kart pitches 30% above level on the 40% slide')
  assert.equal(marks.contacts + marks.signs, 0)
  assert.deepEqual(marks.prizes, ['oxygen', 'box'])
  await page.click('#back')
  await page.waitForSelector('#lineup:visible')
  await page.goto(gallery)
  const images = new Set()
  for (const kind of ['slide', 'ragged']) {
    await page.click('[data-kind=' + kind + ']')
    for (const theme of await page.locator('#themes button').all()) {
      await theme.click()
      for (const grade of kind === 'slide' ? [20, 30, 40] : [null]) {
        if (grade) await page.click('[data-grade="' + grade + '"]')
        for (const camera of ['deck', 'chase', 'detail', 'profile']) {
          await page.click('[data-view=' + camera + ']')
          await fits(page)
          const image = await page.locator('#shot').evaluate(el => [el.src, el.naturalWidth, el.naturalHeight])
          assert.deepEqual(image.slice(1), [1536, 864])
          images.add(image[0])
        }
        await page.click('[data-view=movie]')
        await page.waitForFunction(() => document.querySelector('video').currentTime > 0.1)
        await page.click('[data-view=deck]')
      }
    }
  }
  assert.equal(images.size, 48)
  await page.click('[data-kind=slide]')
  await page.keyboard.press('3')
  await page.click('#drive')
  await page.waitForSelector('#go:visible')
  assert.match(await page.textContent('#track'), /Orchid Flood.*40%/)
  await page.click('#go')
  await page.waitForFunction(async () => {
    const { stage } = await import('/variants/drive.js')
    return !!stage.track.section(stage.driver.d).slide
  })
  assert.ok(await page.isEnabled('[data-key=BOOST]'))
  await page.keyboard.press('Shift')
  await page.keyboard.press('1')
  await page.waitForFunction(async () => {
    const { driver } = (await import('/variants/drive.js')).stage
    return driver.stats.boosts === 1 && driver.ammo === 4
  })
  await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Dropped through')
  await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Back on track')
  await page.keyboard.press('Escape')
  assert.equal(await page.textContent('#title'), 'Paused')
  await page.keyboard.press('r')
  await page.keyboard.press('Space')
  await page.waitForFunction(async () => (await import('/variants/drive.js')).stage.driver.stats.jumps === 1)
  await page.keyboard.press('Escape')
  await page.click('#watch')
  await page.waitForFunction(() => document.querySelector('#title').textContent === 'Section clear')
  assert.match(await page.textContent('#tip'), /2 jumps · 0 falls/)
  await page.click('#back')
  assert.equal(await page.getAttribute('[data-grade="40"]', 'aria-pressed'), 'true')
  await page.close()

  const phone = await browser.newPage({ viewport: { width: 320, height: 720 }, hasTouch: true })
  collectPageErrors(phone, errors)
  await phone.goto(gallery)
  await fits(phone)
  await phone.tap('[data-kind=ragged]')
  await fits(phone)
  await phone.tap('#drive')
  await phone.tap('#watch')
  await phone.waitForFunction(() => document.querySelector('#cue').textContent.includes('Turn'))
  await phone.tap('#take')
  assert.ok(await phone.isHidden('#take'))
  await phone.tap('[data-key=JUMP]')
  await phone.waitForFunction(async () => (await import('/variants/drive.js')).stage.driver.stats.jumps > 0)
  await phone.tap('#hold')
  await phone.tap('#watch')
  await phone.waitForFunction(() => document.querySelector('#title').textContent === 'Section clear')
  assert.match(await phone.textContent('#tip'), /0 falls/)
  assert.deepEqual(errors, [])
  console.log('Passed 64 views, 12 clips, skid marks, jump rewards, manual and guided drives, recovery, keyboard and touch.')
} finally {
  await browser.close()
  game.close()
}
