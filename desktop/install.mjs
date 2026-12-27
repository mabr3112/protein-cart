// Install the Linux app and its menu entry together, keeping saves outside the install.
import { cpSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { generate } from '../tools/output.js'
import electron from 'electron'

if (process.platform !== 'linux') throw Error('This installer is for Linux.')
const { values: { overwrite } } = parseArgs({ options: { overwrite: { type: 'boolean' } } })
const data = resolve(process.env.XDG_DATA_HOME || join(homedir(), '.local/share'))
const install = join(data, 'protein-cart-desktop')
const entry = join(data, 'applications/protein-cart.desktop')
const manifest = JSON.parse(readFileSync('package.json', 'utf8'))
mkdirSync(dirname(entry), { recursive: true })

await generate(install, overwrite, async (out, launcher) => {
  cpSync(dirname(electron), out, { recursive: true })
  renameSync(join(out, 'electron'), join(out, 'protein-cart'))
  const app = join(out, 'resources/app')
  const sources = ['LICENSE', 'desktop/main.mjs', 'server.js', 'room.js', 'lobbies.js', 'lobby-worker.js', 'best-times.js', 'public']
  for (const file of [...sources, ...Object.keys(manifest.dependencies).map(name => 'node_modules/' + name)]) {
    cpSync(file, join(app, file), { recursive: true })
  }
  writeFileSync(join(app, 'package.json'), JSON.stringify({
    name: manifest.name, version: manifest.version, productName: 'Protein Cart',
    desktopName: 'protein-cart.desktop', type: 'module', main: 'desktop/main.mjs',
  }))

  const bin = join(install, 'protein-cart').replace(/["`$\\]/g, '\\$&').replaceAll('\\', '\\\\').replaceAll('%', '%%')
  writeFileSync(launcher, `[Desktop Entry]
Type=Application
Name=Protein Cart
Comment=Race on protein tracks solo or with friends on your network
Exec="${bin}"
Icon=${install}/resources/app/public/assets/icon.svg
Terminal=false
Categories=Game;SportsGame;
Actions=Solo;

[Desktop Action Solo]
Name=Play on this computer only
Exec="${bin}" --local
`, { mode: 0o755 })
}, entry)
