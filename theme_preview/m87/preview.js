import { DefaultLoadingManager, PerspectiveCamera } from 'three'
import { courses } from '../../public/circuits.js'
import { KEY, Race, STEP, setKeys } from '../../public/race.js'
import { Track, clamp, smooth } from '../../public/track.js'
import { World } from '../../public/world.js'
import { cores, rings, m87Defaults } from '../../public/m87-art.js'
import { Sound } from '../../public/sound.js'
import { rng } from '../../public/random.js'
import { createRenderer } from '../variants/stage.js'

const $ = id => document.getElementById(id)
const track = new Track(courses.findIndex(course => course.name === 'Adaptin Arc'))
const lineup = [{ id: 1, name: 'Pilot', car: 0, jet: 0, buffer: 0 }]
const renderer = createRenderer($('view'))
const camera = new PerspectiveCamera(38, 1, .2, 900)
const textures = new Promise(resolve => { DefaultLoadingManager.onLoad = resolve })
const world = new World(track)
world.mirror.due = () => false
world.mirror.draw = () => {}
await Promise.all([textures, world.lineup(lineup, 1, $('tags'))])
DefaultLoadingManager.onLoad = undefined

const query = new URLSearchParams(location.search)
const selected = { ...m87Defaults }
const keys = new Map()
const sound = new Sound(true)
let last, elapsed, race, driver, well, playing, muted = false, clock = 18
let rate = 1, target = 1, initial = 1, transition = 3
let pivot, drag, inspecting, yaw, pitch

function apply() {
  const { ring, core } = selected
  world.m87.select(ring, core)
  const params = new URLSearchParams({ ring: 'ABC'[ring], core: core + 1, scene: $('scene').value })
  if (inspecting) params.set('view', '3d')
  history.replaceState(null, '', location.pathname + '?' + params)
}

for (const [id, options, codes] of [['ring', rings, 'ABC'], ['core', cores, '123']]) {
  const buttons = options.map((name, i) => {
    const button = document.createElement('button')
    button.innerHTML = '<kbd>' + codes[i] + '</kbd>' + name
    button.onclick = () => {
      selected[id] = i
      buttons.forEach(b => b.setAttribute('aria-pressed', b === button))
      apply()
    }
    keys.set(codes[i], button)
    $(id).append(button)
    return button
  })
  const index = codes.indexOf(query.get(id))
  buttons[index < 0 ? selected[id] : index].click()
}

function audio(on) {
  muted = !on
  sound.set(on)
  if (on) sound.mode('race', clock, track.theme.id, rate)
  $('audio').setAttribute('aria-pressed', on)
}
$('audio').onclick = () => audio($('audio').getAttribute('aria-pressed') !== 'true')
const rates = document.querySelectorAll('[data-rate]')
for (const button of rates) button.onclick = () => {
  initial = rate
  target = Number(button.dataset.rate)
  transition = 0
  if (!muted) audio(true)
  for (const b of rates) b.setAttribute('aria-pressed', b === button)
}

// Orbit the actual track object while parked. Play always uses the race camera.
function inspect(on) {
  inspecting = on
  drag = null
  yaw = .38
  pitch = .23
  $('inspect').lastElementChild.textContent = on ? 'Race view' : '3D view'
  apply()
  // A direct link can open this view before the first race frame.
  if (on) world.render(renderer, clock, 0, race, driver)
}
$('inspect').onclick = () => inspect(!inspecting)
const view = $('view')
view.onpointerdown = e => {
  if (playing || !e.isPrimary || e.button !== 0) return
  if (!inspecting) inspect(true)
  drag = { x: e.clientX, y: e.clientY, yaw, pitch }
  view.setPointerCapture(e.pointerId)
}
view.onpointermove = e => {
  if (!drag || !view.hasPointerCapture(e.pointerId)) return
  yaw = drag.yaw - (e.clientX - drag.x) * .011
  pitch = clamp(drag.pitch + (e.clientY - drag.y) * .008, -.045, 1.49)
}
view.onlostpointercapture = () => { drag = null }

function orbit() {
  const { pos, up, right, forward } = pivot
  const aspect = innerWidth / innerHeight
  const distance = Math.max(17 / aspect, 12.6 + 9.5 * Math.sin(pitch))
  const span = distance * Math.cos(pitch)
  camera.aspect = aspect
  camera.position.copy(pos).addScaledVector(right, span * Math.sin(yaw))
    .addScaledVector(forward, -span * Math.cos(yaw)).addScaledVector(up, distance * Math.sin(pitch))
  camera.up.copy(up)
  camera.lookAt(pos)
  if (aspect < 1) camera.rotateX(-.055)
  camera.updateProjectionMatrix()
  world.m87.update(driver.d, clock, rate)
  const { model, shadow } = world.models.get(driver.id)
  model.visible = shadow.visible = false
  renderer.autoClear = false
  renderer.clear()
  renderer.render(world.distant, world.horizon)
  renderer.clearDepth()
  renderer.render(world.scene, camera)
  renderer.autoClear = true
}

// The two inward passes start on the same line. Only the escape steers.
// Both impacts come from the live gravity and collision code.
function reset(run = false, in3D = false) {
  playing = run
  const scene = $('scene').value
  well = track.wells.find(w => track.residue(w.d) === (scene === 'fall' ? 28 : 216))
  pivot = track.frame(well.d, well.x, well.y)
  $('inspect').hidden = run
  view.classList.toggle('parked', !run)
  race = new Race(track, lineup, rng(87))
  race.time = clock
  driver = race.racers[0]
  const d = well.d - (run ? 49 : 6)
  // Keep the full disk in the parked view, including on narrow phones.
  const offset = Math.min(6.6, Math.max(0, 10 * innerWidth / innerHeight - 4.5))
  const x = run ? (well.inside ? well.x : well.side * (track.sample(well.d, 'span') - 2.75))
    : well.x - well.side * offset
  Object.assign(driver, { d, x, v: run ? 42 : 0, yaw: run ? track.turn(d, well.d, well.x) / 2 : 0 })
  elapsed = 0
  $('status').textContent = ''
  $('play').lastChild.textContent = run ? 'Reset' : 'Play'
  if (run && !muted) audio(true)
  if (!run) {
    sound.engine(0, 0)
    sound.stopEffects()
  }
  inspect(in3D)
}
$('scene').onchange = () => {
  $('scene').blur()
  reset()
}
$('play').onclick = () => reset(!playing)
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target === $('scene')) return
  const key = e.key.toUpperCase()
  if (keys.has(key)) keys.get(key).click()
  else if (e.key === 'Escape') reset()
  else if (e.code === 'Space') {
    e.preventDefault()
    reset(true)
  }
})
addEventListener('resize', () => { if (!playing) reset(false, inspecting) })

function frame(now) {
  const dt = last ? Math.min((now - last) * .001, .1) : 0
  last = now
  transition += dt
  rate = initial + (target - initial) * smooth(0, 3, transition)
  const delta = dt * rate
  clock += delta
  sound.setTimeScale(rate, clock)
  if (playing) {
    elapsed += delta
    while (clock - race.time >= STEP) {
      const dodge = $('scene').value === 'escape' && elapsed - (clock - race.time) < .34
      setKeys(driver, KEY.GAS | (dodge ? well.side > 0 ? KEY.LEFT : KEY.RIGHT : 0))
      race.step()
      for (const [event] of race.events.splice(0)) sound.play(event)
    }
    sound.engine(driver.v, 0, driver.jet)
    const result = driver.captured ? 'Event horizon' : driver.fall ? 'Pulled off course' :
      driver.shield ? 'Back on track' : $('scene').value === 'escape' && driver.d > well.d + 4 ? 'Escaped' : ''
    $('status').textContent = result
    if (elapsed > ($('scene').value === 'escape' ? 2 : 3.55)) reset()
  } else race.time = clock
  race.timeScale = rate
  if (inspecting) orbit()
  else world.render(renderer, clock, delta, race, driver)
  requestAnimationFrame(frame)
}

if (['capture', 'fall', 'escape'].includes(query.get('scene'))) $('scene').value = query.get('scene')
$('clock').hidden = document.querySelector('main').hidden = false
reset(false, query.get('view') === '3d')
requestAnimationFrame(frame)
