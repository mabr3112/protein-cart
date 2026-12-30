import { buffers, bufferStrength, cars, difficulties, hitRetention, jets, racerMass, raceSpeeds, refillSeconds, wallRetention } from './race.js'
import { cupInfo, randomCup } from './circuits.js'
import { trackLevels } from './track.js'
import { getTheme } from './themes.js'
import { moleculeIcon } from './chemistry.js'
import { racerModel, rivals } from './rivals.js'
import { rockets } from './rocket.js'
import { MAX_LAPS } from './disulfides.js'

const $ = id => document.getElementById(id)

const lineup = [...cars, ...rivals]
const slowest = Math.min(...lineup.map(c => c.top)) * Math.min(...jets.map(j => j.speed))
const fastest = Math.max(...lineup.map(c => c.top)) * Math.max(...jets.map(j => j.speed))
const minLaunch = Math.min(...lineup.map(c => c.launch)) * Math.min(...jets.map(j => j.acceleration))
const maxLaunch = Math.max(...lineup.map(c => c.launch)) * Math.max(...jets.map(j => j.acceleration))
const maxMass = 1.25 + Math.max(...jets.map(j => j.mass))
const maxStrength = Math.max(...buffers.map(b => b.strength)) * Math.max(...lineup.map(c => c.boostStrength))
const percent = fraction => Math.round(1000 * fraction) / 10 + '%'

function meter(name, text, amount) {
  $(name + 'Stat').textContent = text
  $(name + 'Bar').style.width = Math.min(100, 100 * amount) + '%'
}

export function showEquipment(picked, track, speedFactor, cruise) {
  const car = racerModel(picked), jet = jets[picked.jet], buffer = buffers[picked.buffer]
  const mass = racerMass(picked)
  const massLabel = mass.toFixed(2) + ' Race-Dalton'
  const rad = !picked.protein && picked.rival === undefined
  const name = car.name ?? car.id
  $('model').textContent = name
  $('model').title = car.id + ' · ' + car.residues + ' residues · ' + massLabel
  $('model').style.setProperty('--letters', Array.from(name).length)
  $('modelKind').textContent = rad ? 'RiffDiff' : picked.protein ? car.residues + ' aa' : car.id
  $('chooseProtein').classList.toggle('equipped', picked.rival !== undefined)
  $('uploadRacer').classList.toggle('equipped', !!picked.protein)
  const speed = (car.top * jet.speed - slowest) / (fastest - slowest)
  const accel = car.launch * jet.acceleration
  const handling = jet.handling * car.handling
  $('kcatStat').textContent = rad ? 'kcat ' + Number(car.kcat.toPrecision(3)) + ' s⁻¹' : ''
  meter('speed', track.residuesPerSecond(car.top * jet.speed * speedFactor * cruise).toFixed(2) + ' res/s', 0.4 + 0.6 * speed)
  meter('accel', track.residuesPerSecond(accel * speedFactor).toFixed(2) + ' res/s²', 0.55 + 0.45 * (accel - minLaunch) / (maxLaunch - minLaunch))
  meter('mass', massLabel, mass / maxMass)
  const gauge = $('massGauge')
  gauge.title = $('massRating').title = 'Racer and jets combined. Heavier karts get pushed less. You keep ' +
    percent(hitRetention(picked)) + ' of your speed on an O₂ hit, ram or slam and ' + percent(wallRetention(picked)) + ' on a wall hit.'
  gauge.setAttribute('aria-valuenow', mass)
  gauge.setAttribute('aria-valuemax', maxMass)
  gauge.setAttribute('aria-valuetext', massLabel + '. ' + gauge.title)
  $('jetName').textContent = jet.name
  const audio = rockets[picked.jet]
  const launch = Math.round(100 * (jet.acceleration - 1))
  $('chooseJet').title = jet.name + (launch ? ' · ' + (launch > 0 ? '+' : '') + launch + '% acceleration' : '') +
    (jet.mass ? ' · ' + (jet.mass > 0 ? '+' : '') + jet.mass.toFixed(2) + ' Race-Dalton' : '') +
    ' · Engine: ' + audio.motor.name + ' · Boost sound: ' + audio.name
  $('chooseJet').setAttribute('aria-label', 'Change jets · ' + $('chooseJet').title)
  $('jetIcon').querySelector('use').setAttribute('href', '#jet-' + picked.jet)
  $('jetIcon').style.color = jet.color
  $('jetStats').style.setProperty('--tint', jet.color)
  meter('jetSpeed', Math.round(100 * jet.speed) + '%', jet.speed / Math.max(...jets.map(j => j.speed)))
  meter('handling', Math.round(100 * handling) + '%', handling / (1.12 * Math.max(...jets.map(j => j.handling))))
  for (const id of ['chooseBuffer', 'flask']) $(id).setAttribute('aria-label', 'Change buffer · ' + buffer.name)
  $('bufferStats').style.setProperty('--tint', buffer.color)
  const strength = bufferStrength(picked) - car.top * jet.speed * (cruise - 1)
  const thrust = '+' + track.residuesPerSecond(strength * speedFactor).toFixed(2) + ' res/s'
  meter('strength', thrust, strength / maxStrength)
  $('bufferEffect').textContent = thrust + ' for ' + buffer.duration + ' s · ' + buffer.bars + ' bars'
  meter('duration', buffer.duration + ' s', buffer.duration / Math.max(...buffers.map(b => b.duration)))
  $('refillStat').textContent = 'Refill ' + Math.round(refillSeconds(car)) + 's'
  meter('capacity', buffer.bars + ' bars', buffer.bars / Math.max(...buffers.map(b => b.bars)))
  $('bufferIcon').style.color = $('flask').style.color = buffer.color
  if ($('flask').dataset.molecule !== buffer.molecule) {
    $('flask').dataset.molecule = buffer.molecule
    $('bufferName').textContent = buffer.name
    $('bufferName').style.color = buffer.color
    $('bufferPH').textContent = 'pH ' + buffer.ph
    $('bufferNote').textContent = buffer.note
    $('bufferTip').textContent = buffer.tip
    // Both flask sizes use this gradient. Update its stops directly so the
    // previous liquid can't linger while the button's color transitions.
    for (const stop of $('liquid').children) stop.setAttribute('stop-color', buffer.color)
    moleculeIcon($('bufferMolecule'), buffer.molecule)
  }
}

function button(label, text, click) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.title = label
  btn.setAttribute('aria-label', label)
  btn.textContent = text
  btn.onclick = click
  return btn
}

export class Lobby {
  constructor(send) {
    this.tracks = []
    this.send = send
    $('difficulty').replaceChildren(...difficulties.map((d, i) => new Option(d.name, i)))
    $('difficulty').onchange = () => send('setup', { difficulty: Number($('difficulty').value) })
    const levels = trackLevels.map((d, i) => new Option(d.name, i))
    $('trackDifficulty').replaceChildren(levels.pop(), ...levels)
    $('trackDifficulty').onchange = () => send('setup', { trackDifficulty: Number($('trackDifficulty').value) })
    $('raceSpeed').replaceChildren(...raceSpeeds.map(({ name }, i) => new Option(name, i)))
    const speeds = raceSpeeds.map(({ name, factor, cruise }) => name + ' ' + percent(factor * cruise)).join(' · ')
    $('paceGuide').textContent = speeds
    $('raceSpeed').title = 'Cruising speed for all racers · ' + speeds
    $('raceSpeed').onchange = () => send('setup', { raceSpeed: Number($('raceSpeed').value) })
    $('laps').replaceChildren(...Array.from({ length: MAX_LAPS }, (_, i) =>
      new Option(i ? (i + 1) + ' laps' : '1 lap', i + 1)))
    $('laps').onchange = () => send('setup', { laps: Number($('laps').value) })
    $('removeFirst').onclick = () => send('queue', { action: 'remove', index: 0 })
    $('singleMode').onclick = () => {
      if (this.tracks.length > 1) send('queue', { action: 'single' })
      else $('course').focus()
    }
    $('orderToggle').onclick = () => {
      const open = $('orderToggle').getAttribute('aria-expanded') !== 'true'
      $('orderToggle').setAttribute('aria-expanded', open)
    }
    $('showChat').onclick = () => this.chat(!$('roomPanel').classList.contains('chatting'))
    $('ringBell').onclick = () => {
      send('bell')
      $('ringBell').disabled = true
      setTimeout(() => { $('ringBell').disabled = false }, 3000)
    }
    $('chatForm').onsubmit = e => {
      e.preventDefault()
      const text = $('chatText').value.trim()
      if (text) send('chat', { text })
      $('chatText').value = ''
      $('chatText').focus()
    }
    $('chatText').onkeydown = event => {
      if (event.key === 'Escape') this.chat(false)
    }
  }

  chat(open) {
    $('roomPanel').classList.toggle('chatting', open)
    const button = $('showChat')
    button.title = open ? 'Collapse chat' : 'Expand chat'
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-expanded', open)
    button.querySelector('use').setAttribute('href', open ? '#ic-collapse' : '#ic-expand')
    if (open) $('chatText').focus()
    else $('chatText').blur()
    $('chatLog').scrollTop = 0
  }

  history(messages) {
    this.chat(false)
    $('messages').replaceChildren()
    $('chatText').value = ''
    for (const msg of messages) this.message(msg)
  }

  message(msg) {
    const log = $('messages')
    const row = document.createElement('div')
    const name = document.createElement('b')
    name.textContent = msg.name
    name.style.color = racerModel(msg).color
    row.append(name, ' ', msg.text)
    log.append(row)
    if (log.childElementCount > 50) log.firstChild.remove()
  }

  update(room, host) {
    $('difficulty').value = room.difficulty
    $('difficulty').disabled = !host || !$('bots').selectedIndex
    $('trackDifficulty').value = room.trackDifficulty
    $('trackDifficulty').disabled = !host
    $('raceSpeed').value = room.raceSpeed
    $('raceSpeed').disabled = !host
    $('laps').value = room.laps
    $('laps').disabled = !host
    $('laps').hidden = !this.tracks.some(t => t.circuit || t.route)
    if (this.host === host && this.drawn === this.tracks) return
    this.host = host
    const list = $('trackOrder')
    const appended = !room.cup && this.drawn && this.tracks.length > this.drawn.length
    this.drawn = this.tracks
    const count = this.tracks.length
    $('removeFirst').hidden = !host || count <= 1
    $('addRace').hidden = !host
    const cup = cupInfo(room.cup)
    const mode = count <= 1 ? 'singleMode' : cup === randomCup ? 'randomCup' : 'grandPrix'
    for (const button of $('raceModes').children) button.setAttribute('aria-pressed', button.id === mode)
    $('singleMode').disabled = !host
    $('singleMode').title = count > 1 ? 'Keep the first race only' : 'Choose one course'
    $('randomCup').disabled = !host && cup !== randomCup
    $('courseLabel').textContent = count > 1 ? 'Race 1' : 'Course'
    $('editTheme').disabled = !host
    $('raceCount').textContent = cup?.set === 'disulfide' ? cup.title : mode === 'grandPrix' ? cup?.name || 'Custom' : ''
    $('raceCount').title = cup?.name ?? ''
    $('orderToggle').textContent = count + ' races'
    $('orderToggle').hidden = count <= 1
    if (count <= 1 || cup) $('orderToggle').setAttribute('aria-expanded', false)
    else if (appended) $('orderToggle').setAttribute('aria-expanded', true)
    if (count) {
      const theme = getTheme(this.tracks[0].theme)
      $('themeName').textContent = theme.name
      $('editTheme').style.setProperty('--sky', 'url(' + theme.sky + ')')
      $('editTheme').style.setProperty('--focus', theme.focus * 100 + '%')
    }
    const rows = document.createDocumentFragment()
    for (let i = 1; i < count; i++) {
      const row = document.createElement('div')
      const title = document.createElement('span')
      const theme = document.createElement('em')
      const track = this.tracks[i]
      title.textContent = (i + 1) + '. ' + track.name + (track.circuit || track.route ? ' · S–S' : '')
      theme.textContent = getTheme(track.theme).name
      row.title = track.name + ' · ' + track.pdb + ' · ' + theme.textContent
      row.append(title, theme)
      if (host) {
        const act = (action, to) => () => this.send('queue', { action, index: i, to })
        const down = button('Move race ' + (i + 1) + ' down', '↓', act('move', i + 1))
        down.disabled = i === count - 1
        row.append(button('Move race ' + (i + 1) + ' up', '↑', act('move', i - 1)), down,
          button('Remove race ' + (i + 1), '×', act('remove')))
      }
      rows.append(row)
    }
    list.replaceChildren(rows)
    if (cup) list.scrollTop = 0
    else if (appended) list.scrollTop = list.scrollHeight
  }
}
