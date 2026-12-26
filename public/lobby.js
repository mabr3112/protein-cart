import { buffers, cars, difficulties, jets, raceSpeeds } from './race.js'
import { cupInfo, randomCup } from './circuits.js'
import { trackLevels, TRACK_WIDTH } from './track.js'
import { getTheme } from './themes.js'
import { moleculeIcon } from './chemistry.js'
import { racerModel } from './rivals.js'

const $ = id => document.getElementById(id)

const slowest = Math.min(...cars.map(c => c.top)) * Math.min(...jets.map(j => j.speed))
const fastest = Math.max(...cars.map(c => c.top)) * Math.max(...jets.map(j => j.speed))
const minLaunch = Math.min(...cars.map(c => c.launch)) * Math.min(...jets.map(j => j.acceleration))
const maxLaunch = Math.max(...cars.map(c => c.launch)) * Math.max(...jets.map(j => j.acceleration))

function meter(name, text, amount) {
  $(name + 'Stat').textContent = text
  $(name + 'Bar').style.width = Math.min(100, 100 * amount) + '%'
}

export function showEquipment(picked, speedFactor = 1) {
  const car = racerModel(picked), jet = jets[picked.jet], buffer = buffers[picked.buffer]
  $('model').textContent = car.id
  $('model').title = car.id + ' · ' + car.residues + ' residues · ' + Math.round(100 * car.mass) + '% mass'
  $('model').style.setProperty('--letters', Array.from(car.id).length)
  $('modelKind').textContent = picked.protein ? car.residues + ' aa' : 'RiffDiff'
  $('uploadRacer').classList.toggle('equipped', !!picked.protein)
  const speed = (car.top * jet.speed - slowest) / (fastest - slowest)
  const accel = car.launch * jet.acceleration
  const handling = jet.handling * car.handling
  meter('speed', picked.protein ? (car.top * jet.speed * speedFactor * 3.6).toFixed(1) + ' km/h' :
    'kcat ' + Number(car.kcat.toPrecision(3)) + ' s⁻¹', 0.4 + 0.6 * speed)
  meter('accel', picked.protein ? (accel * speedFactor).toFixed(1) + ' m/s²' :
    'KM ' + Number(car.km.toPrecision(3)) + ' µM', 0.55 + 0.45 * (accel - minLaunch) / (maxLaunch - minLaunch))
  $('jetName').textContent = jet.name
  $('chooseJet').title = jet.name + (jet.acceleration > 1 ? ' · +' + Math.round(100 * (jet.acceleration - 1)) + '% acceleration' : '')
  $('chooseJet').setAttribute('aria-label', 'Change jets · ' + $('chooseJet').title)
  $('jetIcon').querySelector('use').setAttribute('href', '#jet-' + picked.jet)
  $('jetIcon').style.color = jet.color
  $('jetStats').style.setProperty('--tint', jet.color)
  meter('jetSpeed', Math.round(100 * jet.speed) + '%', jet.speed / Math.max(...jets.map(j => j.speed)))
  meter('handling', Math.round(100 * handling) + '%', handling / (1.12 * Math.max(...jets.map(j => j.handling))))
  for (const id of ['chooseBuffer', 'flask']) $(id).setAttribute('aria-label', 'Change buffer · ' + buffer.name)
  $('bufferStats').style.setProperty('--tint', buffer.color)
  const thrust = '+' + Number((buffer.strength * speedFactor).toFixed(1)) + ' m/s'
  meter('strength', thrust, buffer.strength / Math.max(...buffers.map(b => b.strength)))
  $('bufferEffect').textContent = thrust + ' for ' + buffer.duration + ' s · ' + buffer.bars + ' bars'
  meter('duration', buffer.duration + ' s', buffer.duration / Math.max(...buffers.map(b => b.duration)))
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
    $('trackDifficulty').replaceChildren(...trackLevels.map((d, i) => new Option(d.name, i)))
    $('trackDifficulty').onchange = () => send('setup', { trackDifficulty: Number($('trackDifficulty').value) })
    $('raceSpeed').replaceChildren(...raceSpeeds.map(({ name }, i) => new Option(name, i)))
    $('raceSpeed').onchange = () => send('setup', { raceSpeed: Number($('raceSpeed').value) })
    const width = $('trackWidth')
    width.min = TRACK_WIDTH.min
    width.max = TRACK_WIDTH.max
    // Let the host scrub the readout without rebuilding every client's track
    // on every pixel of a drag. Commit the geometry on release.
    width.oninput = () => { $('widthValue').value = width.value + '%' }
    width.onchange = () => send('setup', { trackWidth: width.valueAsNumber })
    $('resetWidth').onclick = () => send('setup', { trackWidth: TRACK_WIDTH.normal })
    $('removeFirst').onclick = () => send('queue', { action: 'remove', index: 0 })
    $('singleMode').onclick = () => {
      if (this.tracks.length > 1) send('queue', { action: 'single' })
      else $('course').focus()
    }
    $('orderToggle').onclick = () => {
      const open = $('orderToggle').getAttribute('aria-expanded') !== 'true'
      $('orderToggle').setAttribute('aria-expanded', open)
    }
    $('showChat').onclick = () => this.chat($('chatPanel').hidden)
    $('showRacers').onclick = () => this.chat(false)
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
    $('lobbyList').hidden = open
    $('chatPanel').hidden = !open
    $('showChat').setAttribute('aria-pressed', open)
    if (open) {
      this.unread = 0
      $('unread').hidden = true
      $('chatText').focus()
      $('messages').scrollTop = $('messages').scrollHeight
    } else $('chatText').blur()
  }

  history(messages) {
    this.chat(false)
    $('messages').replaceChildren()
    $('chatText').value = ''
    this.unread = 0
    $('unread').hidden = true
    for (const msg of messages) this.message(msg, true)
  }

  message(msg, history = false) {
    const log = $('messages')
    const follow = log.scrollTop + log.clientHeight >= log.scrollHeight - 24
    const row = document.createElement('div')
    const name = document.createElement('b')
    name.textContent = msg.name
    name.style.color = cars[msg.car].color
    row.append(name, ' ', msg.text)
    log.append(row)
    if (log.childElementCount > 50) log.firstChild.remove()
    if (follow) log.scrollTop = log.scrollHeight
    if (!history && $('chatPanel').hidden) {
      $('unread').hidden = false
      $('unread').textContent = ++this.unread
    }
  }

  update(room, host) {
    $('difficulty').value = room.difficulty
    $('difficulty').disabled = !host || !$('bots').selectedIndex
    $('trackDifficulty').value = room.trackDifficulty
    $('trackDifficulty').disabled = !host
    $('raceSpeed').value = room.raceSpeed
    $('raceSpeed').disabled = !host
    $('widthTuning').hidden = !room.development
    $('resetWidth').hidden = !host
    $('trackWidth').disabled = !host
    if (room.trackWidth !== this.width || host !== this.host) {
      this.width = room.trackWidth
      $('trackWidth').value = room.trackWidth
      $('widthValue').value = room.trackWidth + '%'
    }
    if (this.host === host && this.drawn === this.tracks) return
    this.host = host
    const list = $('trackOrder')
    const appended = this.drawn && this.tracks.length > this.drawn.length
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
    $('raceCount').textContent = mode === 'grandPrix' ? cup?.name || 'Custom' : ''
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
      title.textContent = (i + 1) + '. ' + track.name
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
