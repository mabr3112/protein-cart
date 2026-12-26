// Measure presentation intervals, including the cost of the HUD, in a 1080p browser.
import { chromium } from 'playwright-core'
import { parseArgs } from 'node:util'
import { serve } from '../server.js'
import { getTheme, MENU_THEME } from '../public/themes.js'
import { pilot } from './pilot.js'

const { values } = parseArgs({ options: { theme: { type: 'string' }, readback: { type: 'boolean' } } })
const theme = getTheme(values.theme ?? MENU_THEME)
const game = await serve({ port: 0, local: true })
let browser
try {
  const args = ['--enable-gpu', '--use-gl=angle', '--use-angle=vulkan', '--disable-vulkan-surface']
  if (values.readback) args.push('--disable-gpu-compositing')
  else args.push('--enable-features=Vulkan')
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, args })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', err => console.error(err))
  await page.addInitScript(() => {
    window.intervals = []
    let last = 0
    function frame(t) {
      if (last > 0) window.intervals.push(t - last)
      last = t
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await page.goto(game.urls[0])
  console.log(await page.evaluate(() => {
    const gl = document.getElementById('view').getContext('webgl2')
    if (!gl) throw new Error('WebGL 2 unavailable on this graphics backend')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  }))
  await page.click('#join')
  await page.click('#myTracks')
  await page.selectOption('#trackTheme', theme.id)
  await page.click('#useCourse')
  await page.selectOption('#bots', '7')
  await page.click('#start')
  await page.waitForSelector('#race:visible')
  const { track, racers } = game.room.race
  if (track.theme.id !== theme.id || racers.length !== 8) throw new Error('Unexpected performance test setup')
  console.log(track.course.name, theme.name, racers.length + ' karts')
  await page.keyboard.down('w')
  let running = true
  const driving = pilot(page, game.room.race, racers[0], () => running)
  await page.waitForTimeout(800)
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => { window.intervals.length = 0 })
    await page.waitForTimeout(5000)
    const { dt, width, height, residue } = await page.evaluate(() => {
      const canvas = document.getElementById('view')
      return { dt: window.intervals, width: canvas.width, height: canvas.height,
        residue: document.getElementById('residue').textContent }
    })
    dt.sort((a, b) => a - b)
    const fps = dt.length * 1000 / dt.reduce((a, b) => a + b, 0)
    console.log(width + '×' + height, residue, fps.toFixed(1), 'fps, p95 frame interval',
      dt[Math.floor(dt.length * 0.95)].toFixed(1), 'ms')
  }
  running = false
  await driving
} finally {
  await browser?.close()
  game.close()
}
