import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

export function launchChrome(gpu = false) {
  const args = gpu
    ? ['--use-gl=angle', '--enable-gpu', '--use-angle=vulkan', '--disable-vulkan-surface', '--disable-gpu-compositing']
    : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  return chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, args })
}

export function collectPageErrors(page, errors) {
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()) })
}

export async function joinLobby(page) {
  await page.click('#join:enabled')
  await page.waitForSelector('#lobby:visible')
}

// Playwright waits for browser state. These checks watch the server's room.
export async function waitForRoom(condition, name, ms = 10000) {
  const end = performance.now() + ms
  while (!condition()) {
    if (performance.now() > end) throw new Error('Timed out waiting for ' + name)
    await delay(25)
  }
}
