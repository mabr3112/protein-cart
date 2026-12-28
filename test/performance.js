// Measure animation frame intervals for the complete game and HUD in Chrome.
import { chromium } from 'playwright-core'
import { parseArgs } from 'node:util'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { MEGA_COST } from '../public/items.js'
import { BOOST_UNIT, KEY, MAX_PLAYERS, STEP } from '../public/race.js'
import { courseTheme, getTheme } from '../public/themes.js'
import { collectPageErrors, joinLobby, waitForRoom } from './browser-helpers.js'
import { pilot } from './pilot.js'

const { values } = parseArgs({ options: {
  theme: { type: 'string' }, course: { type: 'string' }, karts: { type: 'string' },
  readback: { type: 'boolean' }, effects: { type: 'boolean' }, full: { type: 'boolean' }, stress: { type: 'boolean' },
} })
if ([values.full, values.effects, values.stress].filter(Boolean).length > 1) {
  throw new Error('Choose only one of --full, --effects or --stress.')
}
const course = values.course ?? (values.stress ? 'Fibronectin Run' : courses[0].name)
const index = courses.findIndex(c => c.name === course)
if (index < 0) throw new Error('Use an exact built-in course name.')
const theme = values.theme === undefined ? courseTheme(courses[index], index) : getTheme(values.theme)
const count = Number(values.karts ?? MAX_PLAYERS)
if (!Number.isInteger(count) || count < 1 || count > MAX_PLAYERS) throw new Error('Choose 1–' + MAX_PLAYERS + ' karts.')

// Replay the same moving pack for each effect. Only the disposable test
// room overrides physics. The network, camera, models and HUD run normally.
function replay(race, { gravity, sulfur, distance = 150, speed = 57 }) {
  const start = race.time
  race.step = () => {
    race.time += STEP
    const t = race.time - start
    const d = distance + speed * t
    for (const [i, p] of race.racers.entries()) {
      p.d = d + (i === 0 ? 0 : i < 8 ? 3 + i * 4 : -5 - (i - 8) * 6)
      p.x = i ? (i % 3 - 1) * 3.2 : 1.2 * Math.sin(t * 2)
      p.v = speed
      p.boosting = 0.4
      p.keys = KEY.GAS | KEY.DRIFT
      p.drift = 58
      p.driftSide = i % 2 ? 1 : -1
      p.gravity = i === 0 && gravity ? 5 : 0
      p.sulfur = i === 0 && sulfur ? 2 : 0
    }
    race.shots = [{ id: 1, kind: 'mega', d: d + 20, x: 3 }, { id: 2, kind: 'oxygen', d: d + 45, x: -2 }]
  }
}

// In a full race the pilot also uses pickups and attacks through the
// normal key bindings. Short theme comparisons only steer and jump.
async function useEquipment(page, p, running) {
  while (running() && !p.finish) {
    if (p.charge >= BOOST_UNIT && !p.boosting && p.v > 40) await page.keyboard.press('Shift')
    if (p.ammo && !p.cooldown) {
      const mega = p.ammo >= MEGA_COST
      await page.keyboard.press('1')
      if (mega) await page.keyboard.press('1')
    }
    if (p.inventory.length || p.lipids) await page.keyboard.press('2')
    await page.waitForTimeout(600)
  }
}

async function sample(page, label, duration = 5000) {
  const { dt, width, height, residue } = await page.evaluate(async duration => {
    const canvas = document.getElementById('view')
    const race = document.getElementById('race')
    const dt = []
    const frame = () => new Promise(requestAnimationFrame)
    const start = await frame()
    let last = start
    while (last - start < duration && !race.hidden && !race.classList.contains('watching')) {
      const now = await frame()
      dt.push(now - last)
      last = now
    }
    return { dt, width: canvas.width, height: canvas.height, residue: document.getElementById('residue').textContent }
  }, duration)
  report([label, width + '×' + height, residue].join(' '), dt)
  return dt
}

function report(label, dt) {
  if (!dt.length) return
  dt.sort((a, b) => a - b)
  const fps = dt.length * 1000 / dt.reduce((a, b) => a + b, 0)
  const percentile = q => dt[Math.floor(dt.length * q)].toFixed(1)
  console.log(label, fps.toFixed(1), 'fps, p95', percentile(0.95),
    'ms, p99', percentile(0.99), 'ms, worst', dt.at(-1).toFixed(1), 'ms, ≥25 ms', dt.filter(t => t >= 25).length + '/' + dt.length)
}

const game = await serve({ port: 0, local: true })
let browser
try {
  const args = ['--enable-gpu', '--use-gl=angle', '--use-angle=vulkan', '--disable-vulkan-surface']
  if (values.readback) args.push('--disable-gpu-compositing')
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, args })
  const session = await browser.newBrowserCDPSession()
  const { gpu } = await session.send('SystemInfo.getInfo')
  console.log('GPU compositing', gpu.featureStatus.gpu_compositing)
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  collectPageErrors(page, errors)
  await page.goto(game.urls[0])
  await joinLobby(page)
  console.log(await page.evaluate(() => {
    const gl = document.getElementById('view').getContext('webgl2')
    if (!gl) throw new Error('WebGL 2 unavailable on this graphics backend')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  }))
  if (index) {
    await page.selectOption('#course', String(index))
    await waitForRoom(() => game.room.course === index, 'course selection')
  }
  if (values.theme) {
    await page.click('#myTracks')
    await page.selectOption('#trackTheme', theme.id)
    await page.click('#useCourse')
  }
  await page.selectOption('#bots', String(count - 1))
  await page.click('#start')
  await page.waitForSelector('#race:visible')
  const race = game.room.race
  const { track, racers } = race
  if (track.course.name !== course || track.theme.id !== theme.id || racers.length !== count) {
    throw new Error('Unexpected performance test setup')
  }
  console.log(track.course.name, theme.name, racers.length + ' karts')
  await page.keyboard.down('w')
  // The client predicts the local kart with the actual keyboard state.
  if (values.stress || values.effects) await page.keyboard.down('AltLeft')
  if (values.stress) {
    await waitForRoom(() => race.time >= -2, 'countdown', 20000)
    const tab = await page.context().newCDPSession(page)
    await tab.send('Emulation.setCPUThrottlingRate', { rate: 3 })
  }
  await waitForRoom(() => race.time >= 0, 'race start', 20000)
  if (values.stress) {
    // Include first use of the weapons and the approach to the first slide.
    replay(race, { distance: 35, speed: 65 })
    await sample(page, '3× CPU slowdown', 32000)
  } else if (values.effects) {
    for (const [label, gravity, sulfur] of [
      ['Normal', false, false], ['Centrifuge', true, false], ['Sulfur', false, true],
      ['Both', true, true], ['Recovery', false, false],
    ]) {
      replay(race, { gravity, sulfur })
      await page.waitForTimeout(500)
      if (await page.isVisible('#gravityTime') !== gravity || await page.isVisible('#sulfurTime') !== sulfur) {
        throw new Error('Wrong active effects for ' + label)
      }
      await sample(page, label)
    }
  } else {
    let active = true
    const running = () => active && !race.done
    const driving = pilot(page, race, racers[0], running)
    const equipment = values.full && useEquipment(page, racers[0], running)
    const intervals = []
    try {
      for (let i = 1; (values.full || i <= 5) && running() && !racers[0].finish; i++) {
        const dt = await sample(page, 'Drive ' + i)
        if (values.full) intervals.push(...dt)
      }
      if (values.full) report('Full race', intervals)
    } finally {
      active = false
      await Promise.all([driving, equipment])
    }
  }
  if (values.stress || values.effects) {
    if (!await page.isVisible('#drift.charged') || !await page.isVisible('#chargeBar.active')) {
      throw new Error('Replay lost its drift or boost')
    }
  }
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser?.close()
  game.close()
}
