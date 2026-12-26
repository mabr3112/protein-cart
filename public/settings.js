import { KEY } from './race.js'
import { channels, DEFAULT_VOLUME } from './sound.js'
import { raceScore } from './scores/index.js'

const $ = id => document.getElementById(id)
const actions = {
  gas: ['Accelerate', KEY.GAS, 'KeyW', 'ArrowUp'],
  brake: ['Brake', KEY.BRAKE, 'KeyS', 'ArrowDown'],
  left: ['Steer left', KEY.LEFT, 'KeyA', 'ArrowLeft'],
  right: ['Steer right', KEY.RIGHT, 'KeyD', 'ArrowRight'],
  jump: ['Jump', KEY.JUMP, 'Space', ''],
  drift: ['Drift', KEY.DRIFT, 'AltLeft', 'AltRight'],
  boost: ['Boost', KEY.BOOST, 'ShiftLeft', 'ShiftRight'],
  fire: ['Fire / charge O₂', KEY.FIRE, 'Digit1', 'Numpad1'],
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

export class Settings {
  constructor(storage, sound) {
    this.storage = storage
    this.keys = loadKeys(storage.read('keys'))
    const helper = $('startHelper')
    helper.checked = storage.read('startHelper') !== 'off'
    helper.onchange = () => storage.write('startHelper', helper.checked ? 'on' : 'off')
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
    const savedMix = storage.read('raceMix')
    if (savedMix === 'original' || savedMix === 'overdrive') sound.setRaceMix(savedMix)
    for (const input of $('raceMix').querySelectorAll('input')) {
      input.checked = input.value === sound.raceMix
      input.onchange = () => {
        sound.setRaceMix(input.value)
        this.describeMix(sound)
        storage.write('raceMix', input.value)
      }
    }
    for (const [id, name] of Object.entries(channels)) {
      sound.setLevel(id, Number(storage.read(id) ?? DEFAULT_VOLUME))
      const row = document.createElement('label')
      const slider = document.createElement('input')
      const percent = document.createElement('output')
      slider.type = 'range'
      slider.id = id + 'Volume'
      slider.setAttribute('aria-label', name + ' volume')
      slider.step = 5
      slider.value = sound.levels[id]
      percent.textContent = slider.value + '%'
      slider.oninput = () => {
        percent.textContent = slider.value + '%'
        sound.setLevel(id, slider.valueAsNumber)
        storage.write(id, slider.value)
      }
      row.append(name, percent, slider)
      $('mixer').append(row)
    }
  }

  describeMix(sound) {
    const song = sound.scene === 'race' && raceScore(sound.theme, sound.raceMix)
    $('mixInfo').textContent = song ? song.title + ' · ' + song.bpm + ' BPM' : 'Overdrive plays a darker, faster mix.'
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
