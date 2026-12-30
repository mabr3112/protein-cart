// Render the same race views for each art pass, without joining a live room.
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { serve } from '../server.js'
import { courses } from '../public/circuits.js'
import { Track } from '../public/track.js'
import { getTheme, themes } from '../public/themes.js'

const { values } = parseArgs({ options: {
  theme: { type: 'string' }, output: { type: 'string' }, 'circuit-at': { type: 'string' },
  bridge: { type: 'boolean' }, overwrite: { type: 'boolean' }, help: { type: 'boolean' },
} })
if (values.help || !values.theme || !/\.jpe?g$/i.test(values.output || '')) {
  console.log('node tools/preview-theme.js --theme ID --output FILE.jpg [--bridge] [--circuit-at RESIDUE] [--overwrite]')
  console.log('Use --bridge for the disulfide circuit. Its default view approaches the lap gate.')
  console.log('Use --circuit-at with a residue number for a single view. Zero is the start. The default shows eight views of the classics.')
  console.log('Available themes', themes.map(t => t.id).join(', '))
  process.exit(values.help ? 0 : 1)
}
const theme = getTheme(values.theme)
const output = resolve(values.output)
if (!values.overwrite && existsSync(output)) throw new Error('Output exists. Pass --overwrite to replace ' + output)

// Use the real renderer and HUD with fixed time, positions and inputs. The
// first four widescreen views use 1LYZ and the last two use T4 lysozyme.
// Approach the mixed row on the third sheet, then ATP on a glycine bend.
const classicViews = [
  { course: 0, d: 0 }, { course: 0, d: 1472, x: -1.6 },
  { course: 0, d: 380, x: -12, boost: true }, { course: 0, d: 1183, x: -9 },
  { course: 1, d: 440, x: 1.6 }, { course: 1, d: 548 },
  { course: 0, d: 0, portrait: true }, { course: 1, d: 1036, portrait: true },
]

function circuitView(position) {
  const course = courses.findIndex(c => c.theme === theme.id && !!c.route === !!values.bridge)
  const track = new Track(course)
  if (position === undefined) return { course, d: track.length - 34 }
  const residue = Number(position)
  if (!position.trim() || !Number.isFinite(residue) || residue < 0 || residue > track.residues.length) {
    throw Error('Choose a residue from 1 to ' + track.residues.length + ' on ' + track.course.name + ', or 0 for the start')
  }
  // The HUD counts residues from one. Interpolate within the actual interval.
  const sites = [0, ...track.residues]
  const i = Math.floor(residue)
  const d = sites[i] + (residue - i) * (sites[Math.ceil(residue)] - sites[i])
  return { course, d }
}

const single = values.bridge || values['circuit-at'] !== undefined
const views = single ? [circuitView(values['circuit-at'])] : classicViews

async function setup({ theme, indices }) {
  const $ = id => document.getElementById(id)
  $('title').hidden = $('tools').hidden = true
  $('race').hidden = false
  const T = await import('three')
  const { courses } = await import('/circuits.js')
  const { rivals } = await import('/rivals.js')
  const { Track } = await import('/track.js')
  const { World } = await import('/world.js')
  const { Race } = await import('/race.js')
  const { Hud, ClientRace } = await import('/client-race.js')
  const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, preserveDrawingBuffer: true })
  renderer.info.autoReset = false
  const lineup = [
    { id: 1, name: 'Astra', car: 0, jet: 0, buffer: 0 },
    ...rivals.slice(0, 3).map(({ name, car, jet, buffer }, rival) =>
      ({ id: -1 - rival, bot: true, difficulty: 1, name, car, jet, buffer, rival })),
  ]
  const sound = { mode() {}, play() {}, engine() {} }
  const scenes = []
  for (const i of indices) {
    const track = new Track(i, { ...courses[i], theme })
    const world = new World(track)
    await world.lineup(lineup, 1, $('tags'))
    scenes[i] = world
  }
  window.drawView = async ({ course, d, x = 0, boost = false, portrait }, frame) => {
    document.body.classList.toggle('touch', !!portrait)
    $('tags').replaceChildren()
    const world = scenes[course]
    for (const { label } of world.models.values()) $('tags').append(label)
    const race = new ClientRace(world.track, lineup, 1)
    const grid = new Race(world.track, lineup)
    race.time = -3
    race.racers = grid.racers
    race.endAt = grid.endAt
    const hud = new Hud(race, sound)
    const driver = race.racers[0]
    if (d) {
      race.time = 2 + d / 60
      Object.assign(driver, { d, x, v: boost ? 85 : 62, boosting: +boost, charge: 1630, ammo: 4 })
      for (const [i, p] of race.racers.slice(1).entries()) {
        p.d = d + [-12, 30, 84][i]
        p.x = x + [1.2, -2.6, 1.8][i]
      }
    }
    renderer.setSize(innerWidth, innerHeight)
    renderer.info.reset()
    world.render(renderer, 3 + frame * 2, 0.2, race, driver)
    hud.draw(driver, 1000)
    if (d && !$('launchHint').hidden) throw Error('Stale countdown on mid-race view')
    await document.fonts.ready
    const { calls, triangles } = renderer.info.render
    return { residue: d ? world.track.residue(d) : 0, calls, triangles }
  }
}

const game = await serve({ port: 0, local: true })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.route('**/main.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(game.urls[0])
  await page.evaluate(setup, { theme: theme.id, indices: [...new Set(views.map(v => v.course))] })
  await page.waitForLoadState('networkidle')
  const images = []
  for (const [frame, view] of views.entries()) {
    await page.setViewportSize(single ? { width: 1600, height: 900 } :
      view.portrait ? { width: 390, height: 814 } : { width: 960, height: 540 })
    const stats = await page.evaluate(([v, n]) => window.drawView(v, n), [view, frame])
    console.log(theme.name, courses[view.course].pdb, stats)
    if (single) break
    const shot = await page.screenshot({ animations: 'disabled' })
    images.push('<img src="data:image/png;base64,' + shot.toString('base64') + '">')
  }
  if (errors.length) throw new Error(errors.join('\n'))
  if (!single) {
    await page.setViewportSize({ width: 2326, height: 1636 })
    await page.setContent('<style>body{display:flex;margin:0;background:#080e20}div{display:grid;gap:8px;' +
      'grid-template-columns:repeat(2,960px)}aside{display:grid;gap:8px;margin-left:8px}</style>' +
      '<div>' + images.slice(0, 6).join('') + '</div><aside>' + images.slice(6).join('') + '</aside>')
  }
  const sheet = await page.screenshot({ type: 'jpeg', quality: 94, animations: 'disabled' })
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, sheet, { flag: values.overwrite ? 'w' : 'wx' })
  console.log(output)
} finally {
  await browser?.close()
  game.close()
}
