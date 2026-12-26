import http from 'node:http'
import qrcode from 'qrcode-generator'
import { spawn } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { extname, join, relative } from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { WebSocketServer, WebSocket } from 'ws'
import { Room, simulationLoop } from './room.js'

const sea = process.getBuiltinModule?.('node:sea')
const embedded = sea?.isSea()
const ipv4 = addr => addr.split('.').reduce((n, octet) => n * 256 + Number(octet), 0)

export function interfaces(table = networkInterfaces()) {
  const list = []
  for (const [name, addresses] of Object.entries(table)) {
    if (/^(lo$|tun|tap|tailscale|wg\d|docker|br-|veth|virbr|zt|utun|vpn)/i.test(name)) continue
    for (const a of addresses) {
      if (!a.internal && a.family === 'IPv4' &&
          /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) list.push(a)
    }
  }
  return list
}

// The local server, Pages and standalone builds share one asset list.
const mime = {
  '.txt': 'text/plain', '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
}

export function gameFiles() {
  const base = fileURLToPath(new URL('.', import.meta.url))
  const files = new Map()
  function add(url, file) {
    if (mime[extname(file)]) files.set(url, file)
  }
  const root = join(base, 'public')
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      if (entry.isFile()) add('/' + relative(root, path).replaceAll('\\', '/'), path)
    }
  }
  walk(root)
  for (const name of ['three.module.min.js', 'three.core.min.js']) {
    add('/lib/' + name, join(base, 'node_modules/three/build', name))
  }
  for (const [name, font] of [['body', 'barlow-latin-700-normal'], ['bold', 'barlow-latin-900-italic'],
    ['display', 'barlow-condensed-latin-900-italic'], ['heading', 'alegreya-latin-900-normal']]) {
    const folder = font.split('-latin')[0]
    add('/lib/' + name + '.woff2', join(base, 'node_modules/@fontsource', folder, 'files', font + '.woff2'))
  }
  return files
}

// Cache only browser assets. No directory lookup or filesystem access on request.
function assets() {
  const files = new Map()
  const sources = embedded ? sea.getAssetKeys().map(key => [key, key]) : gameFiles()
  for (const [url, file] of sources) {
    const type = mime[extname(url)]
    const raw = embedded ? Buffer.from(sea.getAsset(file)) : readFileSync(file)
    const zip = raw.length > 1024 && type.startsWith('text/') ? gzipSync(raw) : null
    files.set(url, { type, raw, zip })
  }
  files.set('/', files.get('/index.html'))
  return files
}

export async function serve({ port = 8080, local = false, development = false } = {}) {
  const files = assets()
  const addrs = [{ address: '127.0.0.1', netmask: '255.0.0.0' }, ...local ? [] : interfaces()]
  const servers = []
  const room = new Room(undefined, { development })
  // A Random Cup shares up to four 500-residue paths in one transaction.
  const wss = new WebSocketServer({ noServer: true, maxPayload: 96 * 1024, perMessageDeflate: false })
  wss.on('connection', socket => {
    socket.isAlive = true
    socket.on('pong', () => { socket.isAlive = true })
    const client = {
      send(data) {
        // A paused snapshot has no following tick to replace it.
        if (socket.readyState === WebSocket.OPEN && (data.type !== 'tick' || room.paused || socket.bufferedAmount < 128 * 1024)) {
          if (socket.bufferedAmount > 512 * 1024) return socket.terminate()
          socket.send(JSON.stringify(data))
        }
      },
    }
    let budget = 144, last = performance.now()
    socket.on('message', raw => {
      const now = performance.now()
      budget = Math.min(144, budget + (now - last) * 0.06) - Math.ceil(raw.length / 1024)
      last = now
      if (budget < 0) return socket.close(1008)
      let msg
      try { msg = JSON.parse(raw) } catch { return socket.close(1007) }
      room.handle(client, msg, now)
    })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => room.disconnect(client, performance.now()))
  })

  const urls = []
  for (const { address, netmask } of addrs) {
    function allowed(req) {
      const host = req.headers.host
      const mask = ipv4(netmask)
      return (host === address + ':' + port || (address === '127.0.0.1' && host === 'localhost:' + port))
        && (ipv4(req.socket.remoteAddress) & mask) === (ipv4(address) & mask)
    }
    const server = http.createServer((req, res) => {
      const file = files.get(req.url.split('?')[0])
      if (!allowed(req) || !file || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(404).end()
        return
      }
      const zip = file.zip && /\bgzip\b/.test(req.headers['accept-encoding'])
      const data = zip ? file.zip : file.raw
      res.writeHead(200, {
        'Content-Type': file.type, 'Content-Length': data.length, 'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-cache', 'Vary': 'Accept-Encoding', 'X-Frame-Options': 'DENY',
        ...(zip ? { 'Content-Encoding': 'gzip' } : {}),
      })
      res.end(req.method === 'GET' ? data : undefined)
    })
    server.on('upgrade', (req, socket, head) => {
      if (!allowed(req) || req.url !== '/race' || wss.clients.size >= 48 ||
        (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)) {
        return socket.destroy()
      }
      wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws))
    })
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, address, resolve)
      })
    } catch (e) {
      if (!servers.length) throw e
      console.warn('Skipped ' + address, e.message)
      continue
    }
    port = server.address().port
    urls.push('http://' + address + ':' + port)
    servers.push(server)
  }
  room.url = urls[1] || urls[0]
  const qr = qrcode(0, 'M')
  qr.addData(room.url)
  qr.make()
  files.set('/invite.svg', { type: 'image/svg+xml', raw: Buffer.from(qr.createSvgTag(5, 15)) })
  const timer = simulationLoop(room)
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) socket.terminate()
      else {
        socket.isAlive = false
        socket.ping()
      }
    }
  }, 5000)
  return {
    room, urls, close() {
      clearInterval(timer)
      clearInterval(heartbeat)
      for (const socket of wss.clients) socket.terminate()
      wss.close()
      for (const server of servers) {
        server.close()
        server.closeAllConnections()
      }
    },
  }
}

function openBrowser(url) {
  const [command, ...args] = process.platform === 'win32' ? ['rundll32.exe', 'url.dll,FileProtocolHandler']
    : process.platform === 'darwin' ? ['open'] : ['xdg-open']
  const child = spawn(command, [...args, url], { stdio: 'ignore', windowsHide: true })
  const manual = () => console.warn('Open this address in your browser: ' + url)
  child.once('error', manual)
  child.once('exit', code => { if (code) manual() })
  child.unref()
}

if (embedded || process.argv[1] === fileURLToPath(import.meta.url)) {
  const launch = (embedded || process.argv.includes('--open')) && !process.argv.includes('--no-open')
  const local = process.argv.includes('--local')
  // npm start opts in. Setup installations also use Node, but ship the standard road.
  const development = !embedded && process.argv.includes('--dev')
  let port = Number(process.env.PORT ?? 8080)
  let game
  // Prefer a stable address so browser saves survive between launches.
  for (;;) {
    try {
      game = await serve({ port, local, development })
      break
    } catch (error) {
      if (!launch || process.env.PORT || error.code !== 'EADDRINUSE' || port >= 8090) throw error
      port++
    }
  }
  console.log('Protein Cart  •  ' + game.urls[0])
  for (const url of game.urls.slice(1)) console.log('Invite racers on this network  •  ' + url)
  if (game.urls.length === 1) console.log('This game is only accessible from this computer.')
  if (launch) {
    openBrowser(game.urls[0])
    let stopAt = Date.now() + 120000
    const idle = setInterval(() => {
      if (game.room.clients.size) stopAt = Date.now() + 30000
      else if (Date.now() >= stopAt) {
        clearInterval(idle)
        game.close()
      }
    }, 1000)
  }
}
