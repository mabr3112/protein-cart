import * as T from 'three'
import { illuminate } from '../../public/art.js'
import { courses } from '../../public/circuits.js'
import { Hud } from '../../public/client-race.js'
import { dock, docks } from '../../public/environments/vesper-station.js'
import { boostLevel, KEY, Race, setKeys, STEP, topSpeed } from '../../public/race.js'
import { rng } from '../../public/random.js'
import { raceEffects, Sound } from '../../public/sound.js'
import { Track } from '../../public/track.js'
import { carrier, carriers, courier, escorts } from '../../public/vesper-models.js'
import { bombLane, flightPlan, stationFleet } from '../../public/vesper.js'
import { World } from '../../public/world.js'

const $ = id => document.getElementById(id)
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true })
const main = document.querySelector('main'), play = document.querySelector('aside')
const tabs = [...document.querySelectorAll('nav button')]
const slots = [...document.querySelectorAll('section button')]
const names = [escorts, carriers, docks]
const selected = [stationFleet.escort, stationFleet.carrier, stationFleet.dock]
let tab = 1, yaw, pitch, drag, last = 0, race, driver, hud, lane, clock
const scene = new T.Scene()
illuminate(scene)
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000)
camera.position.z = 300
const models = [courier, carrier, dock].map((build, group) => names[group].map((_, i) => {
  const mesh = build(i)
  // Center the hull rather than its long exhaust plume.
  mesh.position.z = [1.7, 11, 0][group]
  if (group === 2) mesh.position.y = i === 2 ? -0.5 : -0.27
  return new T.Group().add(mesh)
}))

function resize() {
  renderer.setPixelRatio(Math.min(1.7, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
addEventListener('resize', resize)

function select(group, index = selected[group]) {
  if (tab !== group || yaw === undefined) {
    yaw = [-0.76, -0.89, -0.35][group]
    pitch = [0.36, 0.21, 0.11][group]
  }
  tab = group
  selected[group] = index
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === group))
  slots.forEach((b, i) => {
    b.querySelector('span').textContent = names[group][i]
    b.setAttribute('aria-pressed', i === index)
  })
  if (!$('run').disabled) $('run').textContent = tab === 0 ? 'Escort flyby  ›' : 'Bombing run  ›'
}
tabs.forEach((button, i) => { button.onclick = () => select(i) })
slots.forEach((button, i) => {
  button.onclick = () => select(tab, i)
  button.onpointerdown = e => {
    button.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, yaw, pitch }
  }
  button.onpointermove = e => {
    if (!drag) return
    yaw = drag.yaw + (e.clientX - drag.x) * 0.012
    pitch = T.MathUtils.clamp(drag.pitch + (e.clientY - drag.y) * 0.012, -1.5, 1.5)
  }
  button.onlostpointercapture = () => { drag = null }
})
select(tab)

function review(now) {
  const narrow = innerHeight >= innerWidth
  renderer.autoClear = false
  renderer.clear()
  renderer.setScissorTest(true)
  for (const [i, button] of slots.entries()) {
    const bounds = button.getBoundingClientRect()
    const width = bounds.width * (narrow ? 0.58 : 0.97), height = bounds.height * (narrow ? 0.94 : 0.7)
    const x = bounds.x + bounds.width * (narrow ? 0.69 : 0.5) - width / 2
    const y = innerHeight - bounds.y - bounds.height * (narrow ? 0.5 : 0.47) - height / 2
    renderer.setViewport(x, y, width, height)
    renderer.setScissor(x, y, width, height)
    const size = [10.5, 105, [2.28, 2.03, 2.65][i]][tab]
    const scale = size / Math.min(width, height * (tab === 2 ? 1 : 1 + 0.41 * Math.cos(pitch)))
    camera.left = -(camera.right = scale * width)
    camera.bottom = -(camera.top = scale * height)
    camera.updateProjectionMatrix()
    const ship = models[tab][i]
    ship.rotation.set(pitch, yaw + (drag ? 0 : Math.sin(now / 2500) * 0.13), 0)
    scene.add(ship)
    renderer.render(scene, camera)
    scene.remove(ship)
  }
  renderer.setScissorTest(false)
  renderer.setViewport(0, 0, innerWidth, innerHeight)
}

const cues = ['carrier', 'bomb'].map(id => {
  const audio = new Audio('/assets/effects/' + raceEffects[id] + '.mp3')
  audio.volume = 0.62
  const stop = () => {
    audio.pause()
    audio.currentTime = 0
    $(id).classList.remove('playing')
  }
  audio.onended = stop
  $(id).onclick = () => {
    const playing = !audio.paused
    cues.forEach(clear => clear())
    if (playing) return
    $(id).classList.add('playing')
    audio.play().catch(stop)
  }
  return stop
})

// Run a single real approach on Mog1 with automatic throttle and lane
// steering. The chosen carrier uses the same release clock as a race.
const track = new Track(courses.findIndex(c => c.name === 'Mog1 Junction'), undefined, 1)
const lineup = [{ id: 1, name: 'Pilot', car: 0, jet: 0, buffer: 0 }]
const sound = new Sound(true)
sound.startMusic = sound.sequence = () => {}
const world = new World(track)
world.mirror.due = () => false
world.mirror.draw = () => {}
const attack = flightPlan(track, () => 0.5).find(flight => flight.raid)
const target = attack.d
const start = 16
function launch() {
  cues.forEach(stop => stop())
  sound.unlock()
  sound.stopEffects()
  // Replaying rewinds the race clock. Don't rewind old sparks with it.
  for (const spark of world.sparks.pool) spark.until = -1
  world.combat.bursts.length = 0
  race = new Race(track, lineup, rng(101))
  Object.assign(race, { time: start, focus: 1, id: 1 })
  driver = race.racers[0]
  Object.assign(driver, { d: target - 325, v: topSpeed(driver), x: 0 })
  race.station.dock = selected[2]
  race.station.plan = [tab === 0
    ? { d: target - 115, along: 50, large: false, side: -1, model: selected[0] }
    : { ...attack, model: selected[1] }]
  hud = { race, sound, roll() {} }
  lane = clock = 0
  main.hidden = true
  play.hidden = false
  $('steer').hidden = tab === 0
  $('status').textContent = ''
  last = performance.now()
}

function step() {
  const look = 12 + driver.v * .21
  const aim = track.sample(driver.d + look, 'offset') + lane * 11
  const error = Math.atan2(aim - driver.x, look) + track.turn(driver.d, driver.d + look, driver.x) * .44 -
    driver.yaw - driver.turn * .095
  setKeys(driver, KEY.GAS | (Math.abs(error) < .04 ? 0 : error > 0 ? KEY.RIGHT : KEY.LEFT))
  race.step()
  const events = race.events.splice(0)
  world.sparks.emit(events, race.time)
  world.combat.emit(events, race.time)
  Hud.prototype.events.call(hud, events)
  sound.engine(driver.v, boostLevel(driver, race.time, false), driver.jet)
  const dodge = bombLane(race, driver, driver.x)
  $('status').textContent = tab === 0 ? '' : driver.stun ? 'Direct hit!' : driver.d > target + 39 ? 'Clear!' :
    dodge !== undefined ? (dodge < driver.x ? 'Bombs · Left!' : 'Bombs · Right!') : lane ? '' : 'Choose a lane'
}

function back() {
  race = null
  sound.engine(0, 0)
  sound.stopEffects()
  play.hidden = true
  main.hidden = false
}
$('run').onclick = $('replay').onclick = launch
$('back').onclick = back
$('left').onclick = () => { lane = -1 }
$('right').onclick = () => { lane = 1 }
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'Escape' && race) back()
  if (race && ['ArrowLeft', 'a'].includes(e.key)) lane = -1
  if (race && ['ArrowRight', 'd'].includes(e.key)) lane = 1
  if (!race && ['1', '2', '3'].includes(e.key)) select(tab, Number(e.key) - 1)
})

function frame(now) {
  const dt = Math.max(0, Math.min(.15, (now - last) / 1000))
  last = now
  if (!race) review(now)
  else {
    clock += dt
    while (clock >= STEP) {
      step()
      clock -= STEP
    }
    world.render(renderer, race.time, dt, race, driver)
    if (race.time > start + (tab ? 8.2 : 5.2)) back()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
await world.lineup(lineup, 1, $('tags'))
$('run').disabled = false
select(tab)
