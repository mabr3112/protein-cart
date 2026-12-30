import { createRenderer, makeStage } from './stage.js'
import { demoKeys } from './pilot.js'
import { branchLane } from '../../public/orchid.js'
import { lavaLane } from '../../public/caldera.js'
import { iceLane } from '../../public/ice.js'
import { raceEffects } from '../../public/sound.js'
import { KEY, STEP, setKeys, BOOST_UNIT, AIR_TIME, SLIDE_BOOST } from '../../public/race.js'
import { rewards } from '../../public/items.js'
import { grades, studies, lineup } from './course.js'

const $ = id => document.getElementById(id)
const query = new URLSearchParams(location.search)
const theme = studies.includes(query.get('theme')) ? query.get('theme') : studies[0]
const index = lineup.find(i => String(i) === query.get('course'))
const grade = grades.includes(Number(query.get('grade'))) ? Number(query.get('grade')) : 40
const renderer = createRenderer($('view'))
export const stage = await makeStage(renderer, theme, query.get('kind') === 'ragged' ? 'ragged' : 'slide', grade, index)
const { track, preview } = stage
const { kind } = preview
const slide = kind === 'slide'
const hazard = track.theme.branches ? 'swat' : track.theme.caldera ? 'incinerate' : null
const impact = slide && hazard ? new Audio('assets/effects/' + raceEffects[hazard] + '.mp3') : null
if (impact) impact.volume = 0.32
const title = slide ? 'β-slide · ' + preview.grade + '%' : 'Ragged helix'
const description = slide
  ? (track.theme.branches ? 'Give loose soil a wide berth. Branches swat you to the side you pass on. ' :
      track.theme.caldera ? 'Steer around the glowing rings or jump over the lava. ' :
      track.theme.ice ? 'Follow the sugar around solid icebergs. ' : '') +
    'Jump for boxes over large gaps and shields or O₂ over small ones. Boost at ' + SLIDE_BOOST * 100 + '% power. Press 2 or tap Item to use your mega shot.'
  : (track.theme.ice ? 'Dodge frozen panels or boost to shatter them. ' : '') +
    'Spikes move one panel per second. Jump through the O₂ to keep your speed. Collect sugar and shields on the road.'
const params = new URLSearchParams({ theme, kind, grade })
$('back').href = 'variants/index.html' + (index === undefined ? '?' + params : '#lineup')
$('loading').hidden = true
$('track').textContent = track.theme.name + ' · ' + title
$('source').textContent = track.course.name + ' · ' + track.course.pdb + ' · ' + preview.first + '–' + preview.last

let running = false, watching = false, complete = false, elapsed = 0, last = 0, debt = 0
let notice = '', until = 0
const pressed = new Map()
const keys = {
  ArrowLeft: KEY.LEFT, KeyA: KEY.LEFT, ArrowRight: KEY.RIGHT, KeyD: KEY.RIGHT,
  KeyS: KEY.BRAKE, ArrowDown: KEY.BRAKE, Space: KEY.JUMP, AltLeft: KEY.DRIFT, AltRight: KEY.DRIFT,
  ShiftLeft: KEY.BOOST, ShiftRight: KEY.BOOST, ArrowUp: KEY.GAS, KeyW: KEY.GAS,
  Digit1: KEY.FIRE, Numpad1: KEY.FIRE, Digit2: KEY.DROP, Numpad2: KEY.DROP,
}

function input() {
  let mask = KEY.GAS
  for (const bit of pressed.values()) mask |= bit
  setKeys(stage.driver, mask)
}
function message(text, duration = 0.62) {
  notice = text
  until = elapsed + duration
}
function draw(dt) {
  const { driver: p, race } = stage
  const onSlide = !!track.section(p.d).slide
  let cue = ''
  const ice = iceLane(race, p, p.x, 2.2)
  if (p.iceFall) cue = p.iceFall === 1 ? 'Ice wall · Boost through!' : 'Iceberg · Go around!'
  else if (p.fall) cue = p.branchFall ? 'Branch swat!' : p.lavaFall ? 'Lava!' : 'Dropped through'
  else if (elapsed < until) cue = notice
  else if (ice !== undefined) cue = ice < p.x ? 'Ice · Left!' : 'Ice · Right!'
  else if (onSlide) {
    const next = preview.cuts.find(c => c.hole && c.end > p.d)
    const dodge = branchLane(race, p, p.x, 2.45)
    const lane = lavaLane(race, p, p.x)
    if (next && next.start - p.d <= 62) {
      cue = p.jump ? 'Airborne' : next.d - p.d < AIR_TIME * 0.62 * p.v ? 'Jump now' : 'Gap ahead'
    } else if (dodge !== undefined) cue = dodge < p.x ? 'Branch · Left!' : 'Branch · Right!'
    else if (lane !== undefined && !p.jump) cue = lane < p.x ? 'Lava · Left!' : 'Lava · Right!'
    else cue = p.boosting ? 'Boost · ' + SLIDE_BOOST * 100 + '%' : 'Downhill · +38%'
  } else if (preview.crest) {
    const { turns } = preview.crest
    const n = Math.min(turns, 1 + Math.floor(preview.crest.phase(p.d) / 14))
    if (n > 0) cue = 'Turn ' + n + ' / ' + turns
  }
  $('cue').textContent = cue
  $('stats').textContent = track.residuesPerSecond(p.v, p.d).toFixed(1) + ' res/s  ·  ' + Math.floor(p.charge / BOOST_UNIT) +
    ' boost  ·  ' + p.ammo + ' O₂' + (p.inventory.length ? '  ·  ' + rewards[p.inventory[0].kind].name : '') + (p.barrier ? '  ·  Shield' : '')
  $('rail').firstElementChild.style.width = Math.max(0, Math.min(100,
    (p.d - preview.start) / (preview.end - preview.start) * 100)) + '%'
  stage.view(race.time, dt)
}

function pause() {
  running = false
  impact?.pause()
  pressed.clear()
  $('center').hidden = false
  $('hold').hidden = $('take').hidden = true
  $('title').textContent = complete ? 'Section clear' : elapsed ? 'Paused' : title
  $('tip').textContent = complete
    ? elapsed.toFixed(2) + ' s · ' + stage.driver.stats.jumps + ' jumps · ' + stage.driver.stats.falls + ' falls'
    : description
  $('go').textContent = complete ? 'Drive again' : elapsed ? 'Resume' : 'Drive'
  document.body.classList.remove('moving')
}

function start(auto = false, reset = false) {
  if (reset || complete) {
    stage.reset()
    if (impact) {
      impact.pause()
      impact.currentTime = 0
    }
    elapsed = debt = until = 0
    complete = false
    pressed.clear()
  }
  if (impact?.currentTime && !impact.ended) impact.play().catch(() => {})
  watching = auto
  running = true
  $('center').hidden = true
  $('take').hidden = !watching
  $('hold').hidden = false
  document.body.classList.add('moving')
  document.activeElement?.blur()
  if (!watching) input()
  last = performance.now()
}

const cues = { crest: 'Crest · −20%', spike: 'Spike hit', iceBreak: 'Ice shattered!', shield: 'Shield', box: 'Item box', oxygen: '+1 O₂',
  sugar: 'Sugar · +1 boost', fire: 'O₂ fired', return: 'Back on track' }
function animate(now) {
  if (running) {
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000)
    last = now
    debt += dt
    const { race, driver } = stage
    while (debt >= STEP) {
      if (watching) setKeys(driver, demoKeys(race, driver, preview))
      for (const [name, id, item] of stage.step()) {
        if (name === 'use') message(rewards[item].name)
        if (cues[name]) message(cues[name])
        if (name === hazard && impact) {
          impact.currentTime = 0
          impact.play().catch(() => {})
        }
      }
      debt -= STEP
      elapsed += STEP
      if (driver.d > preview.end + 15) {
        complete = true
        pause()
        break
      }
    }
    draw(dt)
  }
  requestAnimationFrame(animate)
}

function press(code, bit) {
  if (!running || watching) start()
  pressed.set(code, bit)
  input()
}
function release(code) {
  if (pressed.delete(code) && running) input()
}
function toggle() {
  if (running) pause()
  else start(watching)
}

if (!query.has('photo')) {
  $('controls').hidden = false
  $('go').onclick = () => start()
  $('watch').onclick = () => start(true, true)
  $('restart').onclick = () => start(false, true)
  $('hold').onclick = pause
  $('take').onclick = () => start()
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) return
    if (!running && e.target.closest('button,a') && ['Enter', 'Space'].includes(e.code)) return
    if (!keys[e.code] && !['KeyR', 'Escape', 'Enter'].includes(e.code)) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyR') start(false, true)
    else if (e.code === 'Escape' || e.code === 'Enter') toggle()
    else press(e.code, keys[e.code])
  })
  window.addEventListener('keyup', e => release(e.code))
  for (const button of document.querySelectorAll('[data-key]')) {
    button.onpointerdown = e => {
      button.setPointerCapture(e.pointerId)
      press(e.pointerId, KEY[button.dataset.key])
    }
    button.onlostpointercapture = e => release(e.pointerId)
  }
  window.addEventListener('blur', () => { if (running) pause() })
  window.addEventListener('resize', () => draw(0.2))
  draw(0.2)
  pause()
  if (query.has('watch')) start(true)
  requestAnimationFrame(animate)
}
