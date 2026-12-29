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
    const { KEY, MAX_AMMO, setKeys } = await import('/race.js')
    const { driver, world, track, preview, race } = stage
    const box = preview.goods.find(o => o.kind === 'box')
    const model = world.models.get(1).model
    const up = track.frame(preview.start).up
    let rows = 0, height = 0, tilt = 0, signs = 0, contacts = 0
    const prizes = []
    // The test kart starts full. Spend a round before reaching the airborne O₂.
    if (driver.ammo === MAX_AMMO) setKeys(driver, KEY.FIRE)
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
  const trial = await page.evaluateHandle(async () => (await import('/variants/drive.js')).stage)
  await page.click('#go')
  await page.waitForFunction(({ track, driver }) => !!track.section(driver.d).slide, trial)
  assert.ok(await page.isEnabled('[data-key=BOOST]'))
  await page.keyboard.press('Shift')
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await page.waitForFunction(({ driver, race }) => driver.stats.boosts === 1 && driver.ammo === 2 &&
    !driver.inventory.length && race.shotId === 2, trial)
  await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Dropped through')
  await page.waitForFunction(() => document.querySelector('#cue').textContent === 'Back on track')
  await page.keyboard.press('Escape')
  assert.equal(await page.textContent('#title'), 'Paused')
  await page.keyboard.press('r')
  await page.keyboard.press('Space')
  await page.waitForFunction(({ driver }) => driver.stats.jumps === 1, trial)
  await page.keyboard.press('Escape')
  await page.click('#watch')
  // Both claws on the Orchid trial must face the oncoming kart on the slope.
  await page.waitForFunction(({ race }) =>
    race.branches.length === 2 && race.time - race.branches[1].born > 2.4, trial)
  const facing = await trial.evaluate(({ world, track, race }) => {
    return world.garden.children.filter(root => root.visible).map((root, i) => {
      const { forward } = track.frame(race.branches[i].d)
      return root.getWorldDirection(forward.clone()).dot(forward)
    })
  })
  assert.ok(facing.length === 2 && facing.every(dot => dot < -0.999))
  await page.waitForFunction(() => document.querySelector('#title').textContent === 'Section clear')
  assert.match(await page.textContent('#tip'), /3 jumps · 0 falls/)
  // The wrist starts moving upstream before impact, then sweeps an open
  // palm out to the passing side. Check both ends of each growing limb.
  const poses = await trial.evaluate(async ({ world, race, track, driver }) => {
    const { swatReach } = await import('/orchid.js')
    const root = race.branches[0]
    const start = root.born + 3
    const swat = { start, victims: [driver.id] }
    const offset = 6
    const gap = Math.sqrt(swatReach(track, root) ** 2 - offset ** 2)
    return [-0.5, -0.07, 0, 0.2, 0.7].map(t => {
      const kart = { ...driver, v: 50, x: root.x + offset, d: root.d - gap + Math.min(0, t * 50),
        branchStart: start, branchFall: 1, branchHeight: 0 }
      world.garden.update(root.d, [{ ...root, swat: t < 0 ? null : swat }], start + t, [kart], kart)
      const [base, elbow, palm] = world.garden.children[0].children[2].children
      return { x: palm.position.x, y: palm.position.y, z: palm.position.z, curl: palm.children[0].rotation.x,
        lengths: [base.position.distanceTo(elbow.position) / base.scale.y,
          elbow.position.distanceTo(palm.position) / elbow.scale.y] }
    })
  })
  const [raised, wound, hit, swung, reset] = poses
  assert.ok(raised.y > 3.8 && wound.z > 4 && wound.y < 2.5 && wound.x < hit.x)
  assert.ok(hit.curl < -0.5 && hit.x < 6 && swung.x > 8)
  assert.ok(reset.y > 3.8 && Math.abs(reset.x - raised.x) > 0.5)
  assert.ok(poses.every(p => p.lengths.every(n => Math.abs(n - raised.lengths[0]) < 0.001)))
  await page.click('#back')
  assert.equal(await page.getAttribute('[data-grade="40"]', 'aria-pressed'), 'true')

  const polysome = game.urls[0] + '/polysome/index.html'
  await page.goto(polysome)
  await page.waitForSelector('#choices button')
  await fits(page)
  await page.click('#pause')
  assert.equal(await page.locator('#choices button').count(), 3)
  for (const letter of 'BCA') {
    await page.keyboard.press(letter)
    assert.equal(await page.textContent('#choices [aria-pressed=true] kbd'), letter)
    const sizes = await page.evaluate(async () => {
      const { stage } = await import('/polysome/preview.js')
      const { shell, movers } = stage.world.polysome
      return [shell, movers.geometry].map(g => g.attributes.position.count / 3)
    })
    assert.ok(sizes[1] > 0 && sizes[1] < sizes[0] / 2)
  }
  await page.click('button[value=sheet]')
  await page.evaluate(async () => {
    const { stage } = await import('/polysome/preview.js')
    stage.race.time = 7.5
  })
  await page.waitForSelector('#fire.ready')
  await page.keyboard.press('1')
  await page.waitForFunction(() => document.getElementById('result').textContent === '+1 sugar')
  assert.equal(await page.evaluate(async () => (await import('/polysome/preview.js')).stage.driver.stats.sugars), 1)
  for (const view of ['crest', 'tunnel']) {
    await page.click('button[value=' + view + ']')
    const threaded = await page.evaluate(async () => {
      const { stage } = await import('/polysome/preview.js')
      const { Line3, Matrix4, Vector3 } = await import('three')
      await new Promise(resolve => requestAnimationFrame(resolve))
      const { movers, strands: { links } } = stage.world.polysome
      const matrix = new Matrix4(), strand = new Line3(), v = new Vector3()
      // The midpoint of the bound message is on the local X axis.
      // A strand segment must cross the channel and point along it.
      for (let i = 0; i < movers.count; i++) {
        movers.getMatrixAt(i, matrix)
        const center = new Vector3().setFromMatrixPosition(matrix)
        const axis = new Vector3().setFromMatrixColumn(matrix, 0).normalize()
        let aligned = false
        for (let j = 0; j < links.count && !aligned; j++) {
          links.getMatrixAt(j, matrix)
          strand.start.set(0, -0.5, 0).applyMatrix4(matrix)
          strand.end.set(0, 0.5, 0).applyMatrix4(matrix)
          aligned = strand.closestPointToPoint(center, true, v).distanceTo(center) < 0.1 &&
            Math.abs(strand.delta(v).normalize().dot(axis)) > 0.98
        }
        if (!aligned) return false
      }
      return movers.count > 0
    })
    assert.ok(threaded, 'The mRNA should pass through each moving ribosome in the ' + view)
  }

  const spectrum = game.urls[0] + '/spectrum/index.html'
  await page.goto(spectrum)
  await page.waitForSelector('#run:visible')
  const curtains = await page.evaluate(async () => {
    const { Spectrum } = await import('/spectrum-art.js')
    const { Track } = await import('/track.js')
    const { courses } = await import('/circuits.js')
    return courses.filter(c => c.theme === 'last-spectrum').map(c => {
      const spectrum = new Spectrum(new Track(courses.indexOf(c), c, 1))
      return [spectrum.sky.children.length, spectrum.folds.length, Math.round(spectrum.folds[1].d)]
    })
  })
  // Keep both sky layers and skip 30% of the previous 27, 50 and 20 crossings.
  assert.deepEqual(curtains, [[2, 19, 887], [2, 35, 887], [2, 14, 887]])
  assert.equal(await page.textContent('#aurora [aria-pressed=true] kbd'), 'B')
  assert.equal(await page.textContent('#portal [aria-pressed=true] kbd'), '3')
  for (const [letter, number] of [['C', '1'], ['A', '2'], ['B', '3']]) {
    await page.keyboard.press(letter)
    await page.keyboard.press(number)
    assert.equal(await page.textContent('#aurora [aria-pressed=true] kbd'), letter)
    assert.equal(await page.textContent('#portal [aria-pressed=true] kbd'), number)
  }
  await page.selectOption('#site', '129')
  await page.click('#run')
  await page.waitForFunction(() => document.getElementById('status').textContent === 'Spectrum boost!')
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
  await phone.goto(spectrum)
  await phone.tap('#portal button:first-of-type')
  await phone.tap('#aurora button:last-child')
  assert.match(phone.url(), /aurora=C&portal=1/)
  await fits(phone)
  await phone.tap('#drive')
  await phone.waitForFunction(() => document.getElementById('status').textContent === 'Missed the gap')
  assert.deepEqual(errors, [])
  console.log('Passed 64 views, 12 clips, skid marks, jump rewards, manual and guided drives, recovery, keyboard and touch.')
} finally {
  await browser.close()
  game.close()
}
