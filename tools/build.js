// Build a static solo site or a native launcher for this OS and CPU.
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { gameFiles, gameHtml } from '../server.js'
import { generate } from './output.js'
import { checkHost } from '../test/standalone.js'

const read = file => readFileSync(file, 'utf8')
function notices(desktop) {
  const names = ['three', '@fontsource/barlow', '@fontsource/barlow-condensed', '@fontsource/alegreya']
  if (desktop) names.push('ws')
  const texts = ['Protein Cart\n' + read('LICENSE')]
  for (const name of names) texts.push(name + '\n' + read('node_modules/' + name + '/LICENSE'))
  if (desktop) {
    const mit = read('node_modules/ws/LICENSE')
    texts.push('qrcode-generator\nCopyright (c) 2009 Kazuhiko Arase\n\n' + mit.slice(mit.indexOf('Permission is hereby')))
    const bin = dirname(process.execPath)
    texts.push('Node.js\n' + read(join(process.platform === 'win32' ? bin : dirname(bin), 'LICENSE')))
  }
  return texts.join('\n\n')
}

async function pages(out) {
  const files = gameFiles()
  files.set('/solo-start.js', 'tools/solo-start.js')
  for (const [url, file] of files) {
    const to = join(out, url)
    mkdirSync(dirname(to), { recursive: true })
    if (url !== '/index.html') copyFileSync(file, to)
  }
  const index = join(out, 'index.html')
  const html = gameHtml().replace('data-mode="lan"', 'data-mode="solo"')
    .replace('src="./main.js"', 'src="./solo-start.js"')
  if (!html.includes('data-mode="solo"') || !html.includes('src="./solo-start.js"')) throw Error('Missing solo entry point')
  writeFileSync(index, html)
  writeFileSync(join(out, 'notices.txt'), notices(false))
  await build({
    entryPoints: ['tools/solo-worker.js'], bundle: true, format: 'esm', minify: true,
    alias: { 'node:crypto': './tools/worker-crypto.js' }, outfile: join(out, 'solo-worker.js'),
  })
  const paths = [...files.keys()].map(url => url.slice(1)).concat('solo-worker.js', 'notices.txt').sort()
  const hash = createHash('sha256')
  for (const path of paths) hash.update(path).update(readFileSync(join(out, path)))
  const config = 'const version = "' + hash.digest('hex') + '", paths = ' + JSON.stringify(paths)
  writeFileSync(join(out, 'offline.js'), config + '\n' + read('tools/offline.js'))
}

async function desktop(out) {
  if (Number(process.versions.node.split('.')[0]) < 26) throw Error('Use the official Node.js 26 distribution for standalone builds.')
  const mac = process.platform === 'darwin', win = process.platform === 'win32'
  if (!mac && !win && process.platform !== 'linux') throw Error('Unsupported desktop platform')
  const work = mkdtempSync(join(tmpdir(), 'protein-cart-'))
  try {
    const label = 'ProteinCart-' + (mac ? 'macOS' : win ? 'Windows' : 'Linux') + '-' + process.arch
    const name = label + (mac ? '.dmg' : win ? '.exe' : '.tar.gz')
    const result = join(out, name)
    const app = join(work, 'image/Protein Cart.app')
    const binary = mac ? join(app, 'Contents/MacOS/ProteinCart') : win ? result : join(work, 'ProteinCart')
    mkdirSync(dirname(binary), { recursive: true })
    const main = join(work, 'main.mjs')
    await build({
      entryPoints: ['server.js'], bundle: true, platform: 'node', format: 'esm', outfile: main,
      banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
      define: { 'process.env.WS_NO_BUFFER_UTIL': 'true', 'process.env.WS_NO_UTF_8_VALIDATE': 'true' },
    })
    const licenses = join(work, 'notices.txt')
    writeFileSync(licenses, notices(true))
    const assets = Object.fromEntries(gameFiles())
    assets['/index.html'] = join(work, 'index.html')
    writeFileSync(assets['/index.html'], gameHtml())
    assets['/notices.txt'] = licenses
    const config = join(work, 'sea.json')
    writeFileSync(config, JSON.stringify({
      main, mainFormat: 'module', output: binary, disableExperimentalSEAWarning: true,
      execArgvExtension: 'none', assets,
    }))
    execFileSync(process.execPath, ['--build-sea', config], { stdio: 'inherit' })
    if (!win) chmodSync(binary, 0o755)
    if (mac) {
      writeFileSync(join(app, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Protein Cart</string>
<key>CFBundleIdentifier</key><string>game.protein-cart.launcher</string>
<key>CFBundleExecutable</key><string>ProteinCart</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>${JSON.parse(read('package.json')).version}</string>
<key>LSUIElement</key><true/>
</dict></plist>`)
      execFileSync('codesign', ['--force', '--sign', '-', app], { stdio: 'inherit' })
    }
    await checkHost(binary)
    if (mac) execFileSync('hdiutil', ['create', '-volname', 'Protein Cart', '-srcfolder', dirname(app), result])
    else if (!win) execFileSync('tar', ['-czf', result, '-C', work, 'ProteinCart'])
    const sha = createHash('sha256').update(readFileSync(result)).digest('hex')
    writeFileSync(result + '.sha256', sha + '  ' + name + '\n')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

const { positionals, values } = parseArgs({ options: { overwrite: { type: 'boolean' } }, allowPositionals: true })
const [kind] = positionals
if (positionals.length !== 1 || !['pages', 'desktop'].includes(kind)) throw Error('Choose pages or desktop')
await generate(resolve('dist', kind), values.overwrite, kind === 'pages' ? pages : desktop)
