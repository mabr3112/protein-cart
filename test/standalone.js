import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import WebSocket from 'ws'

// Exercise the finished program without opening a browser on the build machine.
export async function checkHost(binary, args = []) {
  const cwd = mkdtempSync(join(tmpdir(), 'empty-cart-'))
  const child = spawn(binary, [...args, '--local', '--no-open'], {
    env: { ...process.env, PORT: '0' }, cwd, stdio: ['ignore', 'pipe', 'inherit'],
  })
  const finished = once(child, 'close')
  const timeout = setTimeout(() => child.kill(), 30000)
  const players = []
  try {
    const lines = createInterface({ input: child.stdout })
    const [line] = await Promise.race([
      once(lines, 'line'),
      finished.then(([code, signal]) => { throw Error('Host exited before starting (' + (signal || code) + ')') }),
    ])
    const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    assert.ok(url, line)
    for (const path of ['/', '/lib/body.woff2', '/lib/three.module.min.js', '/assets/RAD35.bin', '/invite.svg']) {
      const file = await fetch(url + path)
      assert.equal(file.status, 200, path)
      if (path === '/') {
        const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
        assert.ok((await file.text()).includes('>v' + version + '</span>'))
      } else assert.ok((await file.arrayBuffer()).byteLength)
    }
    for (const name of ['Host', 'Guest']) {
      const socket = new WebSocket(url.replace('http:', 'ws:') + '/race', { origin: url })
      players.push(socket)
      await once(socket, 'open')
      socket.send('{"type":"hello"}')
      socket.send(JSON.stringify({ type: 'join', name }))
      const state = await new Promise((resolve, reject) => {
        socket.on('message', data => {
          const msg = JSON.parse(data)
          if (msg.type === 'room' && msg.seats.length === players.length) resolve(msg)
        })
        socket.once('close', () => reject(Error('Lost connection to packaged host')))
      })
      assert.equal(state.seats.at(-1).name, name)
      assert.equal(state.development, false)
      assert.equal(state.trackWidth, 100)
      assert.equal(state.raceSpeed, 1)
    }
    console.log('Verified assets, QR invite and two players on ' + url)
  } finally {
    clearTimeout(timeout)
    for (const socket of players) socket.terminate()
    child.kill()
    try { await finished } finally { rmSync(cwd, { recursive: true, force: true }) }
  }
}
