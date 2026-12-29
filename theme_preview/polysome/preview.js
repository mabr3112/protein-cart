import * as T from 'three'
import { illuminate, rot } from '../../public/art.js'
import { courses } from '../../public/circuits.js'
import { proteinInSight } from '../../public/polysome.js'
import { KEY, setKeys, STEP, topSpeed } from '../../public/race.js'
import { designs, ribosomeGeometry, Translation } from '../../public/ribosome.js'
import { createRenderer, makeStage } from '../variants/stage.js'
import { demoKeys } from '../variants/pilot.js'

const $ = id => document.getElementById(id)
const renderer = createRenderer($('view'))
const index = courses.findIndex(c => c.name === 'Ras Relay')
export const stage = await makeStage(renderer, null, null, null, index)
const { world, track } = stage
const { polysome } = world
const data = polysome.data
const models = designs.map((_, i) => ribosomeGeometry(data, i))
const studio = new T.Scene()
illuminate(studio)
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 3000)
camera.position.z = 1100
const together = new Translation(data, models[0], models.map((_, i) => [(i - 1) * 389, 0, 0, 1, rot(0, -0.15, 0)]))
const singles = models.map(geo => new Translation(data, geo))
together.shells.forEach((s, i) => { s.geometry = models[i] })
studio.add(together, ...singles)

const views = {
  compare: [],
  translation: ['Yeast 80S  /  9R9O', 'The ribosome reads mRNA from 5′ to 3′, adding one residue per codon. Drag to rotate.'],
  sheet: ['Ras Relay  /  β-sheet', 'Shoot the pink lysozyme for sugar. Fire when the button glows.'],
  crest: ['Ras Relay  /  Ragged helix', 'Ribosomes follow the gold mRNA along the crest. A collision costs the same as a spike.'],
  tunnel: ['Ras Relay  /  Inside helix', 'Two ribosomes circle each mRNA loop half a turn apart. Look for three sugars at each serine and threonine.'],
}
const section = {
  sheet: { start: track.polysome.sheets[2].d - 67, end: track.polysome.sheets[2].d + 67, time: 4.65 },
  crest: { ...track.raggedHelices[0], hold: track.raggedHelices[0].crest.panels[10].d, time: 8.18 },
  tunnel: { ...track.helices[3], hold: track.residues[129] - 40, time: 14.6 },
}
const nav = [...document.querySelectorAll('nav button')]
const params = new URLSearchParams(location.search)
let mode = Object.hasOwn(views, params.get('view')) ? params.get('view') : 'compare'
const savedDesign = Math.max(0, ['A', 'B', 'C'].indexOf(params.get('design')))
let selected = 0, clock = 0, last, accumulated = 0, drive = false, paused = false, speed = 1
let drag, turn = 0, tilt = 0, noticeUntil = 0

function save() {
  const query = new URLSearchParams({ view: mode, design: 'ABC'[selected] })
  history.replaceState(null, '', location.pathname + '?' + query)
}

function choose(i) {
  if (selected !== i) polysome.select(i)
  selected = i
  document.body.classList.toggle('reef', i === 0)
  buttons.forEach((b, n) => b.setAttribute('aria-pressed', n === i))
  save()
}

const buttons = designs.map(({ name, finish, large, small }, i) => {
  const b = document.createElement('button')
  b.innerHTML = '<kbd>' + 'ABC'[i] + '</kbd><span><strong>' + name + '</strong><small>' + finish + '</small></span>' +
    '<span class="colors"><b style="--swatch:' + large[1] + '"></b><b style="--swatch:' + small[1] + '"></b></span>'
  b.onclick = () => {
    choose(i)
    if (mode === 'compare') openView('translation')
  }
  $('choices').append(b)
  return b
})

function pause(value) {
  paused = value
  $('pause').classList.toggle('paused', value)
  $('pause').setAttribute('aria-label', value ? 'Play' : 'Pause')
  $('pause').title = (value ? 'Play' : 'Pause') + ' (space)'
}

function reset(run = false) {
  drive = run
  clock = accumulated = turn = tilt = noticeUntil = 0
  $('result').textContent = ''
  $('drive').textContent = run ? 'Hold view' : 'Run section'
  if (!(mode in section)) return
  stage.reset()
  const { start, time, hold } = section[mode]
  world.camera.clearViewOffset()
  if (!run && mode === 'sheet') world.camera.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * 0.1, innerWidth, innerHeight)
  // Frame the full loop when parked. Driving keeps the normal chase camera.
  if (!run && mode === 'tunnel') world.camera.setViewOffset(innerWidth, innerHeight,
    -innerWidth * 0.2, -innerHeight * 0.65, innerWidth * 1.4, innerHeight * 1.4)
  stage.race.time = time
  Object.assign(stage.driver, { d: run ? start - 15 : hold ?? start,
    v: run ? topSpeed(stage.driver) : 0, ammo: 3 })
  polysome.flashes.clear()
  world.following = null
}

function openView(view) {
  mode = view
  document.body.dataset.mode = mode
  document.body.classList.toggle('track', mode in section)
  nav.forEach(button => button.setAttribute('aria-pressed', button.value === mode))
  $('actions').hidden = !(mode in section)
  $('fire').hidden = mode !== 'sheet'
  document.querySelector('h2').textContent = views[mode][0] ?? ''
  document.querySelector('p').textContent = views[mode][1] ?? ''
  reset()
  save()
}

function fire() {
  if (mode !== 'sheet') return
  pause(false)
  const p = stage.driver
  p.ammo = 3
  setKeys(p, p.keys | KEY.FIRE)
  setKeys(p, p.keys & ~KEY.FIRE)
}

$('pause').onclick = () => pause(!paused)
$('reset').onclick = () => reset(drive)
$('drive').onclick = () => { pause(false); reset(!drive) }
$('fire').onclick = fire
$('speed').onclick = () => {
  speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1
  $('speed').textContent = speed + '×'
}
nav.forEach(b => { b.onclick = () => openView(b.value) })
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.code === 'Space') { e.preventDefault(); pause(!paused) }
  if (e.code === 'Digit1') fire()
  const i = ['KeyA', 'KeyB', 'KeyC'].indexOf(e.code)
  if (i !== -1) buttons[i].click()
})
$('view').onpointerdown = e => {
  if (mode !== 'translation') return
  drag = { x: e.clientX, y: e.clientY, turn, tilt }
  $('view').setPointerCapture(e.pointerId)
  document.body.classList.add('turning')
}
$('view').onpointermove = e => {
  if (!drag) return
  turn = drag.turn + (e.clientX - drag.x) * 0.011
  tilt = T.MathUtils.clamp(drag.tilt + (e.clientY - drag.y) * 0.008, -1.32, 1.32)
}
$('view').onlostpointercapture = () => {
  drag = null
  document.body.classList.remove('turning')
}

function showModels() {
  const aspect = innerWidth / innerHeight
  const compare = mode === 'compare'
  const stacked = compare && matchMedia('(orientation:portrait)').matches
  world.sky.update(aspect, 0.14 * Math.sin(clock * 0.18))
  world.scenery.visible = false
  renderer.autoClear = false
  renderer.clear()
  renderer.render(world.distant, world.horizon)
  renderer.clearDepth()
  const top = document.querySelector('header').getBoundingClientRect().bottom
  const bottom = document.querySelector('main').getBoundingClientRect().top
  const available = Math.max(0.35, (bottom - top) / innerHeight)
  const width = stacked ? Math.max(585, 1680 * aspect) : Math.max(compare ? 1148 : 450, 423 * aspect / available)
  const height = width / aspect
  const centerY = (innerHeight - top - bottom) / 2 * height / innerHeight
  Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
  camera.updateProjectionMatrix()
  together.visible = compare && !stacked
  if (together.visible) {
    together.position.y = centerY - 49 + 4 * Math.sin(clock)
    together.update(clock)
  }
  singles.forEach((model, i) => {
    model.visible = stacked || (!compare && i === selected)
    if (!model.visible) return
    const box = buttons[i].getBoundingClientRect()
    const y = (0.5 - (box.top + box.bottom) / 2 / innerHeight) * height
    model.position.set(stacked ? -0.225 * width : 0, (stacked ? y : centerY) - 48 + 4 * Math.sin(clock), 0)
    model.rotation.set(tilt, turn - 0.23 + Math.sin(clock * 0.53) * 0.35, -0.07)
    model.update(clock)
  })
  renderer.render(studio, camera)
  renderer.autoClear = true
}

function raceView(dt) {
  accumulated += dt
  while (accumulated >= STEP) {
    const { driver, race } = stage
    if (drive) setKeys(driver, demoKeys(race, driver, section[mode]))
    for (const [kind, , , source] of stage.step()) {
      const result = source === 'lysozyme' ? '+1 sugar' : kind === 'lysozyme' ? 'Lysozyme hit!' :
        kind === 'ribosome' ? 'Ribosome hit!' : kind === 'sugar' ? '+1 sugar' : ''
      if (result) {
        $('result').textContent = result
        noticeUntil = clock + 1
      }
    }
    accumulated -= STEP
    if (driver.d > section[mode].end + 15 || driver.fall) reset(drive)
  }
  if (clock > noticeUntil) $('result').textContent = ''
  if (mode === 'sheet') $('fire').classList.toggle('ready', proteinInSight(stage.race, stage.driver))
  stage.view(20 + clock, dt)
}

function frame(now) {
  const dt = paused ? 0 : Math.min(0.1, (now - (last ?? now)) / 1000) * speed
  last = now
  clock += dt
  if (mode in section) raceView(dt)
  else showModels()
  requestAnimationFrame(frame)
}
choose(savedDesign)
openView(mode)
$('loading').hidden = true
document.querySelector('main').hidden = false
requestAnimationFrame(frame)
