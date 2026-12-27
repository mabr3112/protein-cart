// The platform wrappers supply a verified Node distribution. Keep the game
// and its dependencies separate from any developer checkout or system npm.
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { generate } from './output.js'

const { values: { overwrite } } = parseArgs({ options: { overwrite: { type: 'boolean' } } })
const windows = process.platform === 'win32'
const mac = process.platform === 'darwin'
const runtime = resolve('.protein-cart')
const node = windows ? 'node.exe' : 'node'
const launcher = resolve('Play Protein Cart.' + (windows ? 'cmd' : mac ? 'command' : 'desktop'))
const bin = dirname(process.execPath)
const home = windows ? bin : dirname(bin)
const npm = join(home, windows ? '' : 'lib', 'node_modules/npm/bin/npm-cli.js')
if (process.versions.node !== readFileSync('.node-version', 'utf8').trim()) throw Error('Run the platform setup script.')

await generate(runtime, overwrite, async (out, launch) => {
  for (const file of ['LICENSE', 'package.json', 'package-lock.json', 'server.js', 'room.js', 'lobbies.js', 'lobby-worker.js', 'best-times.js', 'public']) {
    cpSync(file, join(out, file), { recursive: true })
  }
  copyFileSync(process.execPath, join(out, node))
  copyFileSync(join(home, 'LICENSE'), join(out, 'NODE-LICENSE'))
  execFileSync(process.execPath, [npm, 'ci', '--ignore-scripts', '--omit=dev', '--no-fund', '--no-audit'], {
    cwd: out, stdio: 'inherit',
  })
  // Test the staged copy before replacing a working installation.
  execFileSync(join(out, node), ['--input-type=module', '-e',
    "import {serve} from './server.js'; (await serve({local:true, port:0})).close()"], { cwd: out, stdio: 'inherit' })
  if (windows) {
    writeFileSync(launch, '@echo off\r\ncd /d "%~dp0"\r\n".protein-cart\\node.exe" ".protein-cart\\server.js" --open %*\r\n')
  } else {
    const script = mac ? launch : join(out, 'play')
    writeFileSync(script, `#!/bin/sh
cd "$(dirname "$0")${mac ? '' : '/..'}" || exit 1
exec .protein-cart/node .protein-cart/server.js --open "$@"
`, { mode: 0o755 })
    if (!mac) {
      const quoted = join(runtime, 'play').replace(/["`$\\]/g, '\\$&').replaceAll('\\', '\\\\').replaceAll('%', '%%')
      writeFileSync(launch, `[Desktop Entry]
Type=Application
Name=Protein Cart
Exec="${quoted}"
Icon=${runtime}/public/assets/icon.svg
Terminal=false
Categories=Game;
`, { mode: 0o755 })
    }
  }
}, launcher)
console.log('Open ' + launcher + ' to play.')
