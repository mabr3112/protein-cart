import { courses, cups, cupSets, customSlot, pointsForPlace, randomCup } from './circuits.js'
import { sectionCounts } from './course.js'
import { CUP_SIZE, libraryDraw, libraryRedraw } from './random-cup.js'
import { describeProtein } from './protein-info.js'
import { Overview } from './overview.js'
import { MAX_PLAYERS } from './race.js'
import { getTheme, themes } from './themes.js'
import { Track } from './track.js'

const $ = id => document.getElementById(id)
const km = d => (d / 1000).toFixed(2) + ' km'
const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name)

function text(tag, value) {
  const node = document.createElement(tag)
  node.textContent = value
  return node
}

export function composition(course) {
  const bar = document.createElement('div')
  bar.className = 'composition'
  const counts = sectionCounts(course)
  const detail = []
  for (const [kind, n] of Object.entries(counts)) {
    const part = document.createElement('i')
    part.style.flex = n
    bar.append(part)
    detail.push(n + ' ' + kind + ' (' + (100 * n / course.ca.length).toFixed(1) + '%)')
  }
  bar.title = detail.join(' · ')
  bar.setAttribute('role', 'img')
  bar.setAttribute('aria-label', bar.title)
  return bar
}

function backdrop(theme, i) {
  const card = document.createElement('li')
  card.style.setProperty('--sky', 'url(' + theme.sky + ')')
  card.style.setProperty('--focus', theme.focus * 100 + '%')
  card.append(text('b', i + 1))
  return card
}

function drawSlot(id, i) {
  const theme = getTheme(id), card = backdrop(theme, i)
  card.className = 'drawSlot'
  const mark = svg('svg'), use = svg('use')
  mark.setAttribute('aria-hidden', true)
  use.setAttribute('href', '#mark-random')
  mark.append(use)
  card.append(mark, text('span', theme.name))
  return card
}

function raceCard(course, i, { trackDifficulty, trackWidth, trackBend }) {
  const theme = getTheme(course.theme)
  const index = courses.indexOf(course)
  const track = new Track(index < 0 ? customSlot : index, course, trackDifficulty, trackWidth, trackBend)
  const card = backdrop(theme, i)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 195
  const label = document.createElement('div')
  label.append(text('h3', course.name), text('span', theme.name))
  const numbers = document.createElement('div')
  numbers.className = 'cupStats'
  numbers.append(text('small', course.pdb), text('strong', km(track.length)))
  const mix = document.createElement('div')
  mix.className = 'cupMix'
  mix.append(text('span', course.ca.length + ' residues'), composition(course))
  const description = document.createElement('p')
  description.className = 'proteinCaption'
  if (index < 0) {
    const { helix, sheet, loop } = sectionCounts(course)
    const alpha = Math.round(100 * helix / (helix + sheet))
    description.append(text('strong', alpha + '% α · ' + (100 - alpha) + '% β'),
      helix + ' helix residues · ' + sheet + ' sheet · ' + loop + ' loop')
  } else describeProtein(description, course)
  card.append(canvas, label, numbers, mix, description)
  const slot = $('cupTracks').children[i]
  if (slot) slot.replaceWith(card)
  else $('cupTracks').append(card)
  return { canvas, label, model: new Overview(track) }
}

export class CupPicker {
  constructor(send) {
    this.previews = []
    for (const set of cupSets) {
      const button = text('button', set.name)
      button.dataset.set = set.id
      button.onclick = () => this.preview(cups.find(c => c.set === set.id && c.badge === this.cup.badge))
      $('cupSets').append(button)
    }
    for (const cup of cups.filter(c => c.set === cupSets[0].id)) {
      const button = document.createElement('button')
      button.dataset.badge = cup.badge
      const mark = svg('svg'), use = svg('use')
      mark.setAttribute('aria-hidden', true)
      use.setAttribute('href', '#mark-' + cup.badge)
      mark.append(use)
      button.append(mark, text('span', cup.title))
      button.onclick = () => this.preview(cups.find(c => c.id === button.dataset.cup))
      $('cupTabs').append(button)
    }
    $('chooseCup').onclick = () => {
      if (this.random) {
        if (this.selected) return $('dialog').close()
        if (this.lineup.length !== CUP_SIZE || !this.host || this.sharing || this.worker) return
        this.sharing = true
        this.status('Sharing the four tracks…')
        send('cup', { id: randomCup.id, tracks: this.lineup })
        return
      }
      send('cup', { id: this.cup.id })
      $('dialog').close()
    }
    $('drawOnline').onclick = () => this.roll()
    $('drawLibrary').onclick = () => this.roll(true)
    $('singleRace').onclick = () => {
      send('queue', { action: 'single' })
      $('dialog').close()
    }
    $('dialog').addEventListener('close', () => {
      if ($('dialog').open) return
      this.stop()
      this.sharing = false
      this.selected = this.lineup = null
      this.previews = []
    })
  }

  update(room, host, tracks) {
    const changedHost = this.host !== host
    this.host = host
    const { trackDifficulty, trackWidth, trackBend } = room
    if (this.road?.trackDifficulty !== trackDifficulty || this.road.trackWidth !== trackWidth ||
        this.road.trackBend !== trackBend) {
      this.road = { trackDifficulty, trackWidth, trackBend }
      for (const preview of this.previews) {
        const { index, course } = preview.model.track
        preview.model = new Overview(new Track(index, course, trackDifficulty, trackWidth, trackBend))
      }
    }
    $('cupActions').hidden = !host
    $('singleRace').hidden = this.random || room.total === 1
    const length = Math.min(MAX_PLAYERS, room.seats.length + room.bots)
    $('pointScale').textContent = Array.from({ length }, (_, i) => pointsForPlace(length, i + 1)).join(' · ')
    if (!this.random) return
    $('drawTools').hidden = !host
    if (!host && room.cup !== randomCup.id) return $('dialog').close()
    if (this.selected && (this.selected !== tracks || changedHost)) this.showDraw(tracks)
  }

  open(room, host, tracks, random) {
    this.random = random
    $('cupTitle').textContent = random ? randomCup.name : 'Grand Prix'
    $('cupSets').hidden = $('cupTabs').hidden = random
    $('randomPanel').hidden = !random
    this.update(room, host, tracks)
    if (!random) this.preview(cups.find(c => c.id === room.cup) ?? this.cup ?? cups[0])
    else if (room.cup === randomCup.id) this.showDraw(tracks)
    else if (host) this.roll()
  }

  stop() {
    clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = null
  }

  shared(error) {
    if (!this.sharing) return
    this.sharing = false
    if (!error) return $('dialog').close()
    this.status(error, true)
  }

  status(message, error = false) {
    $('drawStatus').textContent = message
    $('drawStatus').classList.toggle('failed', error)
    $('drawStatus').classList.toggle('searching', !!this.worker)
    $('drawOnline').disabled = !!this.worker || this.sharing
    $('drawLibrary').disabled = this.sharing
    $('chooseCup').disabled = this.lineup.length !== CUP_SIZE || this.sharing || !!this.worker
    $('chooseCup').textContent = this.selected ? 'Back to lobby' : 'Use Random Cup'
    $('drawOnline').textContent = this.worker ? 'Searching RCSB…' : this.lineup.length ? 'Redraw from RCSB' : 'Draw from RCSB'
    if (this.host && this.lineup.length === CUP_SIZE) this.raceControls()
    this.length()
  }

  raceControls() {
    for (const [i, preview] of this.previews.entries()) {
      if (!preview.theme) {
        const theme = preview.theme = document.createElement('select')
        theme.setAttribute('aria-label', 'Theme for race ' + (i + 1))
        theme.title = getTheme(this.lineup[i].theme).name
        for (const t of themes) theme.add(new Option(t.name, t.id))
        theme.value = this.lineup[i].theme
        theme.onchange = () => this.replaceRace(i, { ...this.lineup[i], theme: theme.value }, 'Theme changed')

        const redraw = preview.redraw = document.createElement('select')
        redraw.title = 'Redraw protein for race ' + (i + 1)
        redraw.setAttribute('aria-label', redraw.title)
        redraw.add(new Option('↻ Redraw', ''))
        redraw.options[0].disabled = true
        redraw.add(new Option('From RCSB', 'online'))
        redraw.add(new Option('From library', 'library'))
        redraw.value = ''
        redraw.onchange = () => {
          const library = redraw.value === 'library'
          redraw.value = ''
          this.roll(library, i)
        }
        const tools = document.createElement('div')
        tools.className = 'raceEdit'
        tools.append(theme, redraw)
        preview.label.lastChild.replaceWith(tools)
      }
      preview.theme.disabled = preview.redraw.disabled = this.sharing || !!this.worker
      for (const option of preview.theme.options) {
        option.disabled = this.lineup.some((c, j) => i !== j && c.theme === option.value)
      }
    }
  }

  replaceRace(i, course, message) {
    const previous = this.previews[i]
    const focused = document.activeElement
    this.previews[i] = raceCard(course, i, this.road)
    this.stop()
    this.lineup[i] = course
    this.selected = null
    this.status('Race ' + (i + 1) + ' · ' + message)
    if (focused === previous.theme) this.previews[i].theme.focus({ preventScroll: true })
    if (focused === previous.redraw) this.previews[i].redraw.focus({ preventScroll: true })
  }

  showDraw(tracks) {
    this.stop()
    this.selected = tracks
    // Keep edits local until the host shares the whole cup.
    this.lineup = tracks ? tracks.slice() : []
    $('cupTracks').replaceChildren()
    this.previews = this.lineup.map((course, i) => raceCard(course, i, this.road))
    this.status(tracks ? 'Current race order' : '')
  }

  roll(library = false, index) {
    if (!this.host || this.sharing) return
    const single = index !== undefined
    if (single) {
      if (this.worker || this.lineup.length !== CUP_SIZE) return
      if (library) {
        try {
          return this.replaceRace(index, libraryRedraw(courses, this.lineup, index), 'New library protein')
        } catch (e) {
          return this.status(e.message, true)
        }
      }
    } else this.showDraw(null)
    if (library) {
      this.lineup = libraryDraw(courses)
      this.previews = this.lineup.map((course, i) => raceCard(course, i, this.road))
      return this.status('Offline draw · 4 tracks from the library')
    }
    const worker = this.worker = new Worker('./structure-worker.js', { type: 'module' })
    const fail = message => {
      if (worker !== this.worker) return
      this.stop()
      this.status(message, true)
    }
    this.status(single ? 'Finding a new protein for race ' + (index + 1) + '…' :
      'Finding proteins with annotated helices and sheets…')
    this.timer = setTimeout(() => fail('RCSB took too long. Retry or use the library.'), 40000)
    worker.onerror = () => fail('Could not load the draw. Retry or use the library.')
    worker.onmessage = ({ data }) => {
      if (worker !== this.worker) return
      if (data.error) return fail(data.error)
      if (data.themes) return $('cupTracks').replaceChildren(...data.themes.map(drawSlot))
      if (single && !data.course) return
      if (data.course) {
        try {
          if (single) return this.replaceRace(index, data.course, 'New RCSB protein')
          this.previews.push(raceCard(data.course, this.lineup.length, this.road))
          this.lineup.push(data.course)
        } catch {
          return fail('Could not build this road. Try another draw.')
        }
      }
      if (this.lineup.length === CUP_SIZE) this.stop()
      this.status('RCSB · ' + data.checked + ' checked · ' + this.lineup.length + ' of ' + CUP_SIZE + ' tracks ready')
    }
    const redraw = single ? { theme: this.lineup[index].theme,
      exclude: this.lineup.map(({ pdb, name }) => ({ pdb, name })) } : undefined
    worker.postMessage({ type: 'randomCup', redraw })
  }

  length() {
    const length = this.previews.reduce((sum, p) => sum + p.model.track.length, 0)
    $('cupLength').textContent = this.previews.length < CUP_SIZE
      ? this.previews.length + ' / ' + CUP_SIZE + ' tracks' : CUP_SIZE + ' races · ' + km(length)
  }

  preview(cup) {
    this.cup = cup
    for (const button of $('cupSets').children) {
      button.setAttribute('aria-pressed', button.dataset.set === cup.set)
    }
    for (const button of $('cupTabs').children) {
      button.dataset.cup = cups.find(c => c.set === cup.set && c.badge === button.dataset.badge).id
      button.setAttribute('aria-pressed', button.dataset.cup === cup.id)
    }
    $('cupTracks').replaceChildren()
    this.previews = cup.tracks.map((course, i) => raceCard(course, i, this.road))
    $('cupTracks').scrollTop = 0
    this.length()
    $('chooseCup').disabled = false
    $('chooseCup').textContent = 'Use ' + cup.name
  }

  draw(t) {
    for (const { model, canvas } of this.previews) model.draw(canvas, t)
  }
}
