import { defaultTuning, KEY, TUNING_LIMITS } from './race.js'
import { TRACK_BEND, TRACK_WIDTH, trackLevels } from './track.js'
import { channels, DEFAULT_VOLUME } from './sound.js'
import { raceScore } from './scores/index.js'

const $ = id => document.getElementById(id)
const actions = {
  gas: ['Accelerate', KEY.GAS, 'ArrowUp', 'KeyW'],
  brake: ['Brake', KEY.BRAKE, 'ArrowDown', 'KeyS'],
  left: ['Steer left', KEY.LEFT, 'ArrowLeft', 'KeyA'],
  right: ['Steer right', KEY.RIGHT, 'ArrowRight', 'KeyD'],
  jump: ['Jump', KEY.JUMP, 'Space', ''],
  drift: ['Drift', KEY.DRIFT, 'AltLeft', 'AltRight'],
  boost: ['Boost', KEY.BOOST, 'ShiftLeft', 'ShiftRight'],
  fire: ['Fire O₂', KEY.FIRE, 'Digit1', 'Numpad1'],
  mute: ['Toggle sound', 'mute', 'KeyM', ''],
  fullscreen: ['Fullscreen', 'fullscreen', 'KeyF', ''],
  drop: ['Use item / drop lipid', KEY.DROP, 'Digit2', 'Numpad2'],
}
const defaults = () => Object.fromEntries(Object.entries(actions).map(([id, row]) => [id, row.slice(2)]))
const keyNames = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  AltLeft: 'Alt', AltRight: 'R Alt',
  ShiftLeft: 'Shift', ShiftRight: 'R Shift', Semicolon: ';', Period: '.', Slash: '/', Backslash: '\\',
  BracketLeft: '[', BracketRight: ']', Comma: ',', Minus: '−', Equal: '=', Quote: "'", Backquote: '`',
}
function label(code) {
  return keyNames[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')
}

function allowed(code) {
  return typeof code === 'string' && (Object.hasOwn(keyNames, code) ||
    /^(Key[A-Z]|Digit[0-9]|Space|Enter|Numpad(?:[0-9]|Enter|Add|Subtract|Multiply|Divide|Decimal)|PageUp|PageDown|Home|End|Insert|Delete)$/.test(code))
}

function loadKeys(value) {
  try {
    const saved = JSON.parse(value)
    const keys = defaults(), used = new Set()
    for (const id of Object.keys(keys)) {
      // Preserve older customised layouts, including pilots already using 2.
      if (id === 'drop' && !saved.drop && (saved.version ?? 1) < 3) {
        const choices = ['Digit2', 'Numpad2', 'KeyL', 'Digit3', ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', c => 'Key' + c)]
        const main = choices.find(code => !used.has(code))
        keys.drop = [main, main === 'Digit2' && !used.has('Numpad2') ? 'Numpad2' : '']
        continue
      }
      if (!Array.isArray(saved[id]) || saved[id].length !== 2) return defaults()
      for (const [i, code] of saved[id].entries()) {
        if (i === 1 && code === '') continue
        if (!allowed(code) || used.has(code)) return defaults()
        used.add(code)
      }
      keys[id] = saved[id]
    }
    // Older layouts stored every default alongside the user's changes.
    if (!saved.version && keys.drift[0] === 'KeyE' && !keys.drift[1] &&
        !used.has('AltLeft') && !used.has('AltRight')) keys.drift = actions.drift.slice(2)
    return keys
  } catch {
    return defaults()
  }
}

const prompt = 'Select a key to change it. Esc always opens the menu.'

function addSlider(container, id, name, label = name) {
  const row = document.createElement('label')
  const slider = document.createElement('input')
  const percent = document.createElement('output')
  slider.type = 'range'
  slider.id = id
  slider.setAttribute('aria-label', label)
  slider.oninput = () => { percent.value = slider.value + '%' }
  row.append(name, percent, slider)
  $(container).append(row)
  return slider
}

export class Settings {
  constructor(storage, sound, send) {
    this.storage = storage
    this.setupTuning(send)
    this.setupKeys()
    this.setupAudio(sound)

    const bell = $('muteBell')
    bell.checked = storage.read('muteBell') === 'on'
    bell.onchange = () => storage.write('muteBell', bell.checked ? 'on' : 'off')
    const helper = $('startHelper')
    helper.checked = storage.read('startHelper') === 'on'
    helper.onchange = () => storage.write('startHelper', helper.checked ? 'on' : 'off')
    const reel = $('reelSize')
    reel.value = storage.read('reelSize') === '200' ? '200' : '150'
    $('race').dataset.reelSize = reel.value
    reel.onchange = () => {
      $('race').dataset.reelSize = reel.value
      storage.write('reelSize', reel.value)
    }
  }

  setupTuning(send) {
    // Rebuild every client's road only when the host releases the slider.
    this.trackSliders = {}
    for (const [key, limits] of [['trackWidth', TRACK_WIDTH], ['trackBend', TRACK_BEND]]) {
      const input = $(key)
      const output = $(input.getAttribute('aria-describedby'))
      input.min = limits.min
      input.max = limits.max
      input.oninput = () => { output.value = input.value + '%' }
      input.onchange = () => send('setup', { [key]: input.valueAsNumber })
      this.trackSliders[key] = input
    }
    $('resetWidth').onclick = () => send('setup', { trackWidth: TRACK_WIDTH.normal })
    $('resetBend').onclick = () => send('setup', { trackBend: this.level.bend })

    this.sliders = {}
    for (const key of Object.keys(defaultTuning)) {
      const name = key[0].toUpperCase() + key.slice(1)
      const slider = addSlider('tuningSliders', 'tune' + name, name)
      slider.min = TUNING_LIMITS.min
      slider.max = TUNING_LIMITS.max
      slider.onchange = () => {
        const tuning = {}
        for (const [id, input] of Object.entries(this.sliders)) tuning[id] = input.valueAsNumber
        send('tuning', { tuning })
      }
      this.sliders[key] = slider
    }
    $('resetTuning').onclick = () => send('tuning', { tuning: defaultTuning })
  }

  setupKeys() {
    this.keys = loadKeys(this.storage.read('keys'))
    this.buttons = {}
    for (const [id, [name]] of Object.entries(actions)) {
      const row = document.createElement('div')
      row.append(name)
      this.buttons[id] = [0, 1].map(i => {
        const button = document.createElement('button')
        button.id = 'key-' + id + '-' + i
        button.setAttribute('aria-label', name + (i ? ' alternate key' : ' key'))
        button.onclick = () => {
          this.refresh()
          this.listen = { id, i }
          button.className = 'listening'
          button.textContent = '…'
          $('bindHelp').textContent = 'Press a key. Esc cancels.' + (i ? ' Backspace clears the alternate.' : '')
        }
        row.append(button)
        return button
      })
      $('bindings').append(row)
    }
    $('resetKeys').onclick = () => {
      this.keys = defaults()
      this.save()
    }
    $('dialog').addEventListener('close', () => { if (this.listen) this.refresh() })
    this.refresh()
  }

  setupAudio(sound) {
    const { storage } = this
    const savedMix = storage.read('raceMix')
    if (savedMix === 'original' || savedMix === 'overdrive') sound.setRaceMix(savedMix)
    for (const input of $('raceMix').querySelectorAll('input')) {
      input.checked = input.value === sound.raceMix
      input.onchange = () => {
        sound.setRaceMix(input.value)
        this.describeMix(sound.raceMix, sound.theme)
        storage.write('raceMix', input.value)
      }
    }
    for (const [id, name] of Object.entries(channels)) {
      sound.setLevel(id, Number(storage.read(id) ?? DEFAULT_VOLUME))
      const slider = addSlider('mixer', id + 'Volume', name, name + ' volume')
      slider.step = 5
      slider.value = sound.levels[id]
      slider.oninput()
      slider.addEventListener('input', () => {
        sound.setLevel(id, slider.valueAsNumber)
        storage.write(id, slider.value)
      })
    }
  }

  update(room, id) {
    const host = id !== undefined && id === room.host
    const editTrack = room.development && host && room.phase === 'lobby'
    $('trackTuning').hidden = !editTrack
    this.level = trackLevels[room.trackDifficulty]
    $('resetBend').title = 'Reset to ' + this.level.name + ' (' + this.level.bend + '%)'
    for (const [key, input] of Object.entries(this.trackSliders)) {
      input.disabled = !editTrack
      if (this[key] === room[key]) continue
      this[key] = room[key]
      input.value = room[key]
      input.oninput()
    }
    $('drivingTuning').hidden = !(room.development && host && room.paused)
    for (const [key, slider] of Object.entries(this.sliders)) {
      if (this.tuning?.[key] === room.tuning[key]) continue
      slider.value = room.tuning[key]
      slider.oninput()
    }
    this.tuning = room.tuning
  }

  describeMix(mix, theme) {
    const song = theme && raceScore(theme, mix)
    $('mixInfo').textContent = song ? song.title + ' · ' + song.bpm + ' BPM' : 'Each theme has its own Overdrive and Original tracks.'
  }

  keyLabel(action) {
    return label(this.keys[action][0])
  }

  refresh(message = prompt) {
    this.listen = null
    this.mapping = Object.create(null)
    for (const [id, pair] of Object.entries(this.keys)) {
      for (const [i, code] of pair.entries()) {
        const button = this.buttons[id][i]
        button.className = ''
        button.textContent = code ? label(code) : '–'
        if (code) this.mapping[code] = actions[id][1]
      }
    }
    // The physical number pad can also drive. Explicit bindings take priority.
    for (const [id, num] of Object.entries({ gas: 8, brake: 5, left: 4, right: 6 })) {
      if (this.keys[id][0] === actions[id][2]) this.mapping['Numpad' + num] ??= actions[id][1]
    }
    for (const kbd of document.querySelectorAll('kbd[data-bind]')) {
      const code = this.keys[kbd.dataset.bind][Number(kbd.hasAttribute('data-alt'))]
      kbd.textContent = label(code)
      kbd.hidden = !code
    }
    $('watch').title = 'Switch kart with ' + this.keys.left.concat(this.keys.right).filter(Boolean).map(label).join(' / ')
    $('bindHelp').textContent = message
  }

  save(message) {
    this.storage.write('keys', JSON.stringify({ version: 3, ...this.keys }))
    this.refresh(message)
  }

  // Capture before the racing and browser shortcuts. Swapping two assigned
  // keys keeps every action accessible without duplicate bindings.
  capture(event) {
    if (!this.listen) return false
    event.preventDefault()
    const { id, i } = this.listen
    if (event.repeat) return true
    if (event.code === 'Escape') {
      this.refresh()
      return true
    }
    const code = i && event.code === 'Backspace' ? '' : event.code
    const alt = code === 'AltLeft' || code === 'AltRight'
    if (code !== '' && (!allowed(code) || (!alt && (event.altKey || event.ctrlKey)) || event.metaKey)) {
      $('bindHelp').textContent = 'Use a letter, number, Alt, Shift, arrow or other single key.'
      return true
    }
    const old = this.keys[id][i]
    let message
    if (code && code !== old) {
      for (const [other, pair] of Object.entries(this.keys)) {
        const j = pair.indexOf(code)
        if (j === -1) continue
        if (!old && j === 0) {
          $('bindHelp').textContent = 'Already assigned to ' + actions[other][0] + '. Pick another key.'
          return true
        }
        this.keys[other][j] = old
        message = 'Swapped with ' + actions[other][0] + '.'
      }
    }
    this.keys[id][i] = code
    this.save(message)
    return true
  }
}
