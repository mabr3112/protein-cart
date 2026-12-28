// Render the review stills and optional silent clips from the playable scenes.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { serve } from '../server.js'
import { studies, grades, lineup, raceSection } from '../theme_preview/variants/course.js'

const { values } = parseArgs({ options: {
  output: { type: 'string' }, overwrite: { type: 'boolean' }, movies: { type: 'boolean' },
  theme: { type: 'string' }, races: { type: 'boolean' }, help: { type: 'boolean' },
} })
if (!values.output || values.help) {
  console.log('node tools/preview-variants.js --output DIR [--movies | --races] [--theme ID] [--overwrite]')
  console.log('Stills by default, or use --movies for MP4s using ffmpeg. Themes', studies.join(', '))
  process.exit(values.help ? 0 : 1)
}
if (values.races && values.movies) throw Error('Choose either --movies or --races.')
const views = {
  slide: { deck: [383, 'aerial'], chase: [365], detail: [442], profile: [490, 'profile'] },
  ragged: { deck: [359, 'aerial'], chase: [355], detail: [292], profile: [420, 'profile'] },
}
const jobs = []
const cards = []
if (values.races) {
  for (const index of lineup) {
    const { track, preview } = raceSection(index)
    const { id, name, element } = track.theme
    cards.push({ index, id, name, element, course: track.course.name })
    if (values.theme && values.theme !== id) continue
    const file = join(values.output, id)
    if (!values.overwrite && existsSync(file + '.jpg')) throw Error('Output exists. Pass --overwrite to replace ' + file)
    const { crest, goods, start } = preview
    // Frame the next prize or the crest near the first crown.
    const find = list => list.find(o => o.d > start + 75) ?? list.at(-1)
    const gap = find(goods.filter(o => o.kind === 'box')) ?? find(goods)
    const pose = crest ? [crest.panels[12].start - 22, 'aerial'] : [gap.d - 29]
    jobs.push({ index, file, pose })
  }
  if (!values.overwrite && existsSync(join(values.output, 'index.js'))) throw Error('Output exists. Pass --overwrite to replace the index.')
} else for (const theme of studies) {
  if (values.theme && values.theme !== theme) continue
  for (const kind of Object.keys(views)) {
    for (const grade of kind === 'slide' ? grades : [30]) {
      const file = join(values.output, theme + '-' + (kind === 'slide' ? grade : kind))
      const names = values.movies ? [file + '.mp4'] : Object.keys(views[kind]).map(k => file + '-' + k + '.jpg')
      if (!values.overwrite && names.some(existsSync)) throw Error('Output exists. Pass --overwrite to replace ' + file)
      jobs.push({ theme, kind, grade, file })
    }
  }
}
if (!jobs.length) throw Error('Unknown preview theme')

async function setup() {
  const { stage } = await import('/variants/drive.js')
  const { demoKeys } = await import('/variants/pilot.js')
  const { setKeys } = await import('/race.js')
  const canvas = document.querySelector('canvas')
  const { preview, driver, race } = stage
  window.still = ([d, mode]) => {
    stage.reset()
    const { driver, race } = stage
    // Let the pilot actually take the jump. Render the run-up too, so
    // the still contains the same fading traces as a live descent.
    while (driver.d < d) {
      if (driver.fall || race.time > 32) throw Error('Could not reach the camera')
      setKeys(driver, demoKeys(race, driver, preview))
      stage.step()
      if (!preview.crest && driver.d >= d - 24 && Math.round(race.time * 60) % 4 === 0) {
        stage.view(race.time, 1 / 15)
      }
    }
    stage.view(race.time, 1 / 15, mode)
  }
  window.frame = () => {
    if (driver.d > preview.end + 15) return null
    if (driver.fall || driver.stats.walls || race.time > 23) throw Error('The guided drive missed the section')
    for (let i = 0; i < 2; i++) {
      setKeys(driver, demoKeys(race, driver))
      stage.step()
    }
    stage.view(race.time, 1 / 30)
    return canvas.toDataURL('image/jpeg', 0.94).split(',')[1]
  }
}

async function clip(page, output) {
  const partial = output + '.partial'
  const encoder = spawn(process.env.FFMPEG || 'ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30',
    '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-an', '-pix_fmt', 'yuv420p', '-c:v', 'libx264',
    '-threads', '4', '-crf', '22', '-preset', 'medium', '-movflags', '+faststart', '-f', 'mp4', partial],
  { stdio: ['pipe', 'ignore', 'inherit'] })
  await once(encoder, 'spawn')
  const completion = once(encoder, 'close')
  try {
    for (;;) {
      const data = await page.evaluate(() => window.frame())
      if (!data) break
      if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain')
    }
  } finally {
    encoder.stdin.end()
    if ((await completion)[0]) throw Error('Could not encode ' + output)
  }
  await rename(partial, output)
}

await mkdir(values.output, { recursive: true })
const game = await serve({ port: 0, local: true, development: true, variants: true })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const width = values.movies ? 960 : 1536
  const page = await browser.newPage({ viewport: { width, height: width * 9 / 16 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()) })
  for (const { theme, kind, grade, file, index, pose } of jobs) {
    const query = new URLSearchParams(values.races ? { course: index, photo: 1 } : { theme, kind, grade, photo: 1 })
    await page.goto(game.urls[0] + '/variants/drive.html?' + query, { waitUntil: 'networkidle' })
    if (errors.length) throw Error(errors.join('\n'))
    await page.evaluate(setup)
    if (values.movies) await clip(page, file + '.mp4')
    else for (const [view, position] of pose ? [['', pose]] : Object.entries(views[kind])) {
      await page.evaluate(p => window.still(p), position)
      const frame = await page.screenshot({ type: 'jpeg', quality: 91 })
      await writeFile(file + (view ? '-' + view : '') + '.jpg', frame, { flag: values.overwrite ? 'w' : 'wx' })
    }
    if (errors.length) throw Error(errors.join('\n'))
    console.log('Rendered', file)
  }
  if (values.races) {
    const rows = cards.map(c => '  ' + JSON.stringify(c) + ',').join('\n')
    await writeFile(join(values.output, 'index.js'), '// Generated by tools/preview-variants.js --races\nconst raceCards = [\n' + rows + '\n]\n')
  }
} finally {
  await browser?.close()
  game.close()
}
