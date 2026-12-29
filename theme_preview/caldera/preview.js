import { DefaultLoadingManager } from 'three'
import { courses } from '../../public/circuits.js'
import { KEY, Race, setKeys, STEP, topSpeed } from '../../public/race.js'
import { eruptionMix, raceEffects } from '../../public/sound.js'
import { Track } from '../../public/track.js'
import { World } from '../../public/world.js'
import { rng } from '../../public/random.js'
import { createRenderer } from '../variants/stage.js'

const $ = id => document.getElementById(id)
const track = new Track(courses.findIndex(course => course.name === 'Glyoxalase Gorge'))
const lineup = [{ id: 1, name: 'Pilot', car: 0, jet: 0, buffer: 0 }]
const renderer = createRenderer($('view'))
const textures = new Promise(resolve => { DefaultLoadingManager.onLoad = resolve })
const world = new World(track)
world.mirror.due = () => false
world.mirror.draw = () => {}
await Promise.all([textures, world.lineup(lineup, 1, $('tags'))])
DefaultLoadingManager.onLoad = undefined

// Anchor both the eruption and comparison at the same ramp. For the
// impact, drive the real physics from a repeatable run-up to tyrosine 15.
const ramp = track.lavaSites.get(128)
const target = track.lavaSites.get(15)
const fire = new Audio('assets/effects/' + raceEffects.incinerate + '.mp3')
const collapse = new Audio('assets/effects/' + raceEffects.eruption + '.mp3')
fire.volume = 0.32
let scene = location.hash === '#ash' ? 'ash' : location.hash === '#strike' ? 'strike' : 'eruption'
let level = 5, depth = 50, path = 'hit'
let race, driver, elapsed, last, paused, dirty, ticks
function reset() {
  race = new Race(track, lineup, rng(12))
  race.time = 12
  driver = race.racers[0]
  driver.v = topSpeed(driver)
  driver.d = scene === 'strike' ? target.d - 2.25 * driver.v : ramp.d - 34
  driver.x = scene === 'strike' ? target.x : 0
  ticks = 0
}
function playCollapse() {
  const mix = eruptionMix[level]
  if (scene !== 'eruption' || !mix || elapsed >= mix.duration) return
  collapse.currentTime = elapsed
  collapse.volume = 0.28 * mix.gain * Math.min(1, (mix.duration - elapsed) / mix.fade)
  collapse.play().catch(() => {})
}
function start(play = true) {
  fire.pause()
  fire.currentTime = 0
  collapse.pause()
  reset()
  elapsed = 0
  paused = scene === 'ash' || !play
  if (!paused) playCollapse()
  dirty = true
  $('levels').hidden = scene !== 'eruption'
  $('depths').hidden = scene !== 'ash'
  $('paths').hidden = scene !== 'strike'
  $('playback').hidden = scene === 'ash'
  $('seek').max = scene === 'strike' ? 4.5 : level === 5 ? 12 : 7
  for (const [name, selected] of Object.entries({ scene, level, depth, path })) {
    for (const button of document.querySelectorAll('[data-' + name + ']')) {
      button.setAttribute('aria-pressed', button.dataset[name] === String(selected))
    }
  }
}

for (const button of document.querySelectorAll('[data-scene]')) button.onclick = () => {
  scene = button.dataset.scene
  start()
}
for (const button of document.querySelectorAll('[data-level]')) button.onclick = () => {
  level = Number(button.dataset.level)
  start()
}
for (const button of document.querySelectorAll('[data-depth]')) button.onclick = () => {
  depth = Number(button.dataset.depth)
  start()
}
for (const button of document.querySelectorAll('[data-path]')) button.onclick = () => {
  path = button.dataset.path
  start()
}
$('replay').onclick = () => start()
$('pause').onclick = () => {
  paused = !paused
  if (paused) {
    fire.pause()
    collapse.pause()
  } else if (scene === 'eruption') playCollapse()
  else if (fire.currentTime && !fire.ended) fire.play().catch(() => {})
  dirty = true
}
$('seek').oninput = () => {
  collapse.pause()
  fire.pause()
  fire.currentTime = 0
  elapsed = $('seek').valueAsNumber
  paused = dirty = true
}
addEventListener('resize', () => { dirty = true })

function draw(now) {
  requestAnimationFrame(draw)
  const dt = last ? Math.min((now - last) * 0.001, 0.1) : 0
  last = now
  if (!dirty && paused) return
  if (!collapse.paused) {
    const mix = eruptionMix[level]
    elapsed = collapse.currentTime
    if (elapsed >= mix.duration) collapse.pause()
    else collapse.volume = 0.28 * mix.gain * Math.min(1, (mix.duration - elapsed) / mix.fade)
  } else if (!paused) elapsed += dt
  if (elapsed > $('seek').max) start(false)
  let status
  if (scene === 'strike') {
    const targetTick = Math.round(elapsed / STEP)
    if (ticks > targetTick) reset()
    while (ticks < targetTick) {
      setKeys(driver, KEY.GAS | (path === 'jump' && ticks === 114 ? KEY.JUMP : 0))
      race.step()
      ticks++
    }
    // Only sound the actual hit during playback. Seeking runs the same
    // physics silently, even when it crosses the impact frame.
    if (!paused && race.events.some(([kind]) => kind === 'incinerate')) fire.play().catch(() => {})
    race.events.length = 0
    race.caldera.eruption = null
    status = driver.lavaFall ? 'Caught in lava' : driver.stats.falls ? 'Back on track' :
      driver.jump ? 'Jumping over the pool' : paused && elapsed === 0 && path === 'hit' ?
        'Press Play to hear the incineration' : 'Tyrosine 15 · β-sheet'
  } else {
    const still = scene === 'ash'
    race.time = 12 + (still ? 5 : elapsed)
    race.caldera.eruption = still && !depth ? null : { start: 12, level: still ? 5 : level }
    status = still ? (depth ? 'Peak ash · ' + depth + '% visibility' : 'Clear air') :
      'Eruption ' + level + ' of 5' + (paused && !elapsed && eruptionMix[level] ? ' · Press Play to hear the rumble' :
        level === 5 ? ' · 50% visibility in ash' : '')
  }
  world.render(renderer, race.time, dt, race, driver)
  $('status').textContent = status
  $('seek').value = elapsed
  $('pause').textContent = paused ? 'Play' : 'Pause'
  dirty = false
}

$('controls').hidden = false
start(false)
requestAnimationFrame(draw)
