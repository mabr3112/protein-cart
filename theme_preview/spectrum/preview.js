import { DefaultLoadingManager } from 'three'
import { courses } from '../../public/circuits.js'
import { KEY, Race, jumpTime, setKeys, SLIDE_SPEED, STEP, topSpeed } from '../../public/race.js'
import { Track } from '../../public/track.js'
import { World } from '../../public/world.js'
import { auroras, portals, spectrumDefaults } from '../../public/spectrum-art.js'
import { rng } from '../../public/random.js'
import { createRenderer } from '../variants/stage.js'

const $ = id => document.getElementById(id)
const track = new Track(courses.findIndex(course => course.name === 'Atg7 Afterglow'))
const lineup = [{ id: 1, name: 'Pilot', car: 0, jet: 0, buffer: 0 }]
const renderer = createRenderer($('view'))
const textures = new Promise(resolve => { DefaultLoadingManager.onLoad = resolve })
const world = new World(track)
world.mirror.due = () => false
world.mirror.draw = () => {}
await Promise.all([textures, world.lineup(lineup, 1, $('tags'))])
DefaultLoadingManager.onLoad = undefined

// Use real sheet approaches and a repeatable starting heading. Both
// playback and manual jumps go through the ordinary 60 Hz simulation.
const approaches = {
  85: { distance: 90, yaw: .095 },
  45: { distance: 55, yaw: .047 },
  129: { distance: 90, yaw: -.081 },
}
const query = new URLSearchParams(location.search)
if (Object.hasOwn(approaches, query.get('site'))) $('site').value = query.get('site')
let race, driver, gate, mode, result, jump, elapsed, last
let clock = 16, rate = .4
const selected = { ...spectrumDefaults }
const keys = new Map()
function apply() {
  const { aurora, portal } = selected
  world.spectrum.select(aurora, portal)
  const params = new URLSearchParams({ aurora: 'ABC'[aurora], portal: portal + 1, site: $('site').value })
  history.replaceState(null, '', location.pathname + '?' + params)
}

for (const [group, options, codes] of [['aurora', auroras, 'ABC'], ['portal', portals, '123']]) {
  const buttons = options.map((name, i) => {
    const button = document.createElement('button')
    const key = codes[i]
    button.innerHTML = '<kbd>' + key + '</kbd>' + name
    button.onclick = () => {
      selected[group] = i
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button))
      apply()
    }
    keys.set(key, button)
    $(group).append(button)
    return button
  })
  const index = codes.indexOf(query.get(group))
  buttons[index < 0 ? selected[group] : index].click()
}

function start(next = 'view') {
  mode = next
  const idle = mode === 'view', manual = mode === 'drive'
  const ca = Number($('site').value), { distance, yaw } = approaches[ca]
  gate = track.items.find(o => o.ca === ca && o.kind === 'portal')
  race = new Race(track, lineup, rng(123))
  race.time = clock
  driver = race.racers[0]
  driver.d = gate.d - (idle ? 15 : distance)
  driver.v = topSpeed(driver) * (track.section(driver.d).slide ? SLIDE_SPEED : 1)
  driver.x = gate.x
  driver.yaw = idle ? 0 : yaw
  elapsed = 0
  result = ''
  jump = false
  $('status').textContent = manual ? 'Jump through the ring' : ''
  document.querySelector('main').hidden = !idle
  $('play').hidden = idle
  $('jump').hidden = !manual
  $('jump').disabled = false
  $('again').textContent = manual ? 'Retry' : 'Replay'
  last = performance.now()
}

$('site').onchange = () => {
  $('site').blur()
  apply()
  start()
}
$('run').onclick = () => start('auto')
$('drive').onclick = () => start('drive')
$('again').onclick = () => start(mode)
$('back').onclick = () => start()
$('jump').onclick = () => { jump = true }
$('speed').onclick = () => {
  rate = rate === 1 ? .4 : 1
  $('speed').textContent = rate + '×'
}
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target === $('site')) return
  const key = e.key.toUpperCase()
  if (keys.has(key)) keys.get(key).click()
  else if (e.key === 'Escape') start()
  else if (e.code === 'Space') {
    e.preventDefault()
    if (mode === 'drive' && !result) jump = true
    else start(mode === 'view' ? 'auto' : mode)
  }
})

function step() {
  const gap = gate.d - driver.d
  const ready = gap > 0 && gap <= driver.v * jumpTime(driver) * .5
  if (mode === 'auto' && ready && !driver.jump) jump = true
  if (jump) $('jump').disabled = true
  setKeys(driver, KEY.GAS | (jump ? KEY.JUMP : 0))
  jump = false
  race.step()
  const events = race.events.splice(0)
  world.sparks.emit(events, race.time)
  if (events.some(([kind]) => kind === 'portal')) result = 'Spectrum boost!'
  if (driver.fall) result = 'Missed the gap'
  if (!result && driver.d >= gate.d) result = 'Missed the ring'
  if (result) $('status').textContent = result
  else if (mode === 'drive') {
    $('status').textContent = driver.jump ? '' : gap <= driver.v * jumpTime(driver) * .72 ? 'Jump!' : 'Get ready'
  }
}

function frame(now) {
  const dt = Math.max(0, Math.min(.1, (now - last) / 1000))
  last = now
  if (mode === 'view') {
    clock += dt
    race.time = clock
  } else {
    elapsed += dt * rate
    while (elapsed >= STEP) {
      step()
      elapsed -= STEP
      clock = race.time
    }
    if (driver.d > gate.d + 70 || (driver.fall && driver.fall < .4)) start()
  }
  world.render(renderer, clock, dt, race, driver)
  requestAnimationFrame(frame)
}
start()
requestAnimationFrame(frame)
