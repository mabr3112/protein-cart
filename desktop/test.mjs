// Run Electron with disposable saves and no real internet relay.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { _electron as electron } from 'playwright-core'
import { WebSocket } from 'ws'
import executablePath from 'electron'

const root = fileURLToPath(new URL('.', import.meta.url))
const installed = process.argv.includes('--installed')
const data = process.env.XDG_DATA_HOME || join(homedir(), '.local/share')
const site = 'https://cart.example.ts.net'

async function race(mode) {
  const profile = await mkdtemp(join(tmpdir(), 'cart-electron-'))
  let instance, guest, origin
  try {
    const args = ['--user-data-dir=' + profile]
    if (!installed) args.push(root)
    if (mode === 'offline') args.push('--local')
    instance = await electron.launch({
      executablePath: installed ? join(data, 'protein-cart-desktop/protein-cart') : executablePath,
      args,
      env: { ...process.env, PUBLIC_URL: mode === 'proxy' ? site : '', PORT: '0' },
      timeout: 20000,
    })
    assert.equal(await instance.evaluate(({ app }) => app.getPath('userData')), profile)
    const page = await instance.firstWindow()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.waitForSelector('#join:enabled')
    origin = new URL(page.url()).origin
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/)
    const win = await instance.browserWindow(page)
    assert.equal(await page.title(), 'Protein Cart')
    assert.equal(await win.evaluate(w => w.isMenuBarVisible()), false)
    assert.equal(await win.evaluate(w => w.webContents.getLastWebPreferences().sandbox), true)
    assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
    assert.ok(await page.evaluate(() => document.querySelector('#view').getContext('webgl2') !== null))
    if (mode === 'offline') {
      for (const full of [true, false]) {
        // Playwright's page keyboard bypasses Electron's native input handler.
        await win.evaluate(w => {
          for (const type of ['keyDown', 'keyUp']) w.webContents.sendInputEvent({ type, keyCode: 'F11' })
        })
        for (let i = 0; i < 50 && await win.evaluate(w => w.isFullScreen()) !== full; i++) await delay(50)
        assert.equal(await win.evaluate(w => w.isFullScreen()), full)
      }
      await page.keyboard.press('f')
      await page.waitForFunction(() => !!document.fullscreenElement)
      await page.keyboard.press('f')
      await page.waitForFunction(() => !document.fullscreenElement)
      assert.ok(await page.evaluate(() => performance.getEntriesByType('resource').every(
        entry => new URL(entry.name).origin === location.origin)))
    }
    await page.click(mode === 'proxy' ? '#createPrivate' : '#join')
    await page.waitForSelector('#lobby:visible')
    await page.selectOption('#bots', '0')
    if (mode !== 'offline') {
      await page.click('#invite')
      const url = new URL(await page.textContent('#url'))
      await page.click('#close')
      if (mode === 'proxy') {
        assert.equal(url.origin, site)
        assert.match(url.hash, /^#[A-Z2-9]{6}$/)
      } else assert.notEqual(url.hostname, '127.0.0.1')
      const target = mode === 'proxy' ? origin : url.origin
      guest = new WebSocket(target.replace('http:', 'ws:') + '/race', {
        headers: { Host: url.host }, origin: url.origin,
      })
      await once(guest, 'open')
      guest.send(JSON.stringify({ type: 'hello' }))
      if (mode === 'proxy') assert.equal(JSON.parse((await once(guest, 'message'))[0]).type, 'entrance')
      guest.send(JSON.stringify({ type: mode === 'proxy' ? 'enter' : 'join', code: url.hash.slice(1) }))
      await page.waitForSelector('#seats .seat:nth-child(2)')
      guest.send(JSON.stringify({ type: 'ready', ready: true }))
    }
    await page.click('#start:enabled')
    await page.waitForSelector('#race:visible')
    assert.deepEqual(errors, [])
    console.log('Electron race passed:', mode)
  } finally {
    guest?.terminate()
    await instance?.close()
    await rm(profile, { recursive: true, force: true })
  }
  await assert.rejects(fetch(origin))
}

await race('offline')
await race('proxy')
if (process.argv.includes('--lan')) await race('lan')
