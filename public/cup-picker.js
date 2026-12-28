import { courses, cups, cupSets, customSlot, pointsForPlace, randomCup } from './circuits.js'
import { MAX_TRACK_BYTES, sectionCounts } from './course.js'
import { describeRoute } from './disulfides.js'
import { CUP_SIZE, libraryDraw, libraryRedraw } from './random-cup.js'
import { describeProtein } from './protein-info.js'
import { Overview } from './overview.js'
import { getTheme, themes } from './themes.js'
import { Track } from './track.js'

const $ = id => document.getElementById(id)
const km = d => (d / 1000).toFixed(2) + ' km'
const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name)
const sprintCriteria = $('drawCriteria').textContent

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
    detail.push(n + ' ' + (kind === 'bridge' ? 'bridge anchors' : kind) + ' (' + (100 * n / course.ca.length).toFixed(1) + '%)')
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

function raceCard(course, i, { trackDifficulty, trackWidth, trackBend, laps }) {
  const theme = getTheme(course.theme)
  const index = courses.indexOf(course)
  const track = new Track(index < 0 ? customSlot : index, course, trackDifficulty, trackWidth, trackBend, laps)
  const card = backdrop(theme, i)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 195
  const label = document.createElement('div')
  label.append(text('h3', course.name), text('span', theme.name))
  const numbers = document.createElement('div')
  numbers.className = 'cupStats'
  numbers.append(text('small', course.pdb), text('strong', km(track.raceLength)))
  const mix = document.createElement('div')
  mix.className = 'cupMix'
  mix.append(text('span', course.ca.length + (track.closed ? ' Cα · ' + track.lapLabel : ' residues')), composition(course))
  const description = document.createElement('p')
  description.className = 'proteinCaption'
  if (index < 0 && track.closed) {
    description.append(text('strong', course.route.length + (course.route.length === 1 ? ' bridge' : ' bridges')),
      describeRoute(course.route))
  } else if (index < 0) {
    const { helix, sheet, loop } = sectionCounts(course)
    const alpha = Math.round(100 * helix / (helix + sheet || 1))
    description.append(text('strong', helix + sheet ? alpha + '% α · ' + (100 - alpha) + '% β' : 'All loops'),
      helix + ' helix residues · ' + sheet + ' sheet · ' + loop + ' loop')
  } else describeProtein(description, course)
  card.append(canvas, label, numbers, mix, description)
  const slot = $('cupTracks').children[i]
  if (slot) slot.replaceWith(card)
  else $('cupTracks').append(card)
  return { canvas, label, numbers, mix, model: new Overview(track) }
}

export class CupPicker {
  constructor(send, edit) {
    this.previews = []
    this.edit = edit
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
      if (this.random || this.custom) {
        if (this.selected) return $('dialog').close()
        if (this.lineup.length !== CUP_SIZE || !this.host || this.sharing || this.worker) return
        const draft = { id: this.custom ? 'custom' : randomCup.id, tracks: this.lineup }
        if (new Blob([JSON.stringify({ type: 'cup', ...draft })]).size > MAX_TRACK_BYTES) {
          return this.status('This series exceeds 2 MiB. Shorten a course or add the races individually.', true)
        }
        this.sharing = true
        this.status('Sharing the four tracks…')
        send('cup', draft)
        return
      }
      send('cup', { id: this.cup.id })
      $('dialog').close()
    }
    $('drawOnline').onclick = () => this.roll()
    $('drawLibrary').onclick = () => this.roll(true)
    $('drawFormat').onchange = () => this.roll(this.library)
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
    const { trackDifficulty, trackWidth, trackBend, laps } = room
    const rebuild = this.road?.trackDifficulty !== trackDifficulty || this.road.trackWidth !== trackWidth ||
      this.road.trackBend !== trackBend
    if (rebuild || this.road.laps !== laps) {
      this.road = { trackDifficulty, trackWidth, trackBend, laps }
      for (const preview of this.previews) {
        const { index, course } = preview.model.track
        if (rebuild) preview.model = new Overview(new Track(index, course, trackDifficulty, trackWidth, trackBend, laps))
        else preview.model.track.setLaps(laps)
        const { track } = preview.model
        preview.numbers.lastChild.textContent = km(track.raceLength)
        if (track.closed) preview.mix.firstChild.textContent = course.ca.length + ' Cα · ' + track.lapLabel
      }
      this.length()
    }
    $('cupActions').hidden = !host
    $('singleRace').hidden = this.random || room.total === 1
    const length = room.seats.length + room.bots
    $('pointScale').textContent = Array.from({ length }, (_, i) => pointsForPlace(length, i + 1)).join(' · ')
    if (!this.random) {
      if (this.selected && this.selected !== tracks) {
        return this.preview(this.cup, room.cup === 'custom' ? tracks : undefined)
      }
      if (changedHost && this.previews.length) this.raceControls()
      return
    }
    $('drawTools').hidden = !host
    if (!host && room.cup !== randomCup.id) return $('dialog').close()
    if (this.selected && (this.selected !== tracks || changedHost)) this.showDraw(tracks)
  }

  open(room, host, tracks, random) {
    this.random = random
    this.custom = false
    $('cupStatus').hidden = true
    $('cupTitle').textContent = random ? randomCup.name : 'Grand Prix'
    $('cupSets').hidden = $('cupTabs').hidden = random
    $('randomPanel').hidden = !random
    this.update(room, host, tracks)
    if (!random) this.preview(cups.find(c => c.id === room.cup) ?? this.cup ?? cups[0],
      room.cup === 'custom' ? tracks : undefined)
    else if (room.cup === randomCup.id) this.showDraw(tracks)
    else if (host) {
      $('drawFormat').value = 'sprint'
      this.roll()
    }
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
    const status = $(this.random ? 'drawStatus' : 'cupStatus')
    status.hidden = !message
    status.textContent = message
    status.classList.toggle('failed', error)
    status.classList.toggle('searching', !!this.worker)
    $('drawOnline').disabled = !!this.worker || this.sharing
    $('drawLibrary').disabled = this.sharing
    $('drawFormat').disabled = this.sharing
    $('chooseCup').disabled = this.lineup.length !== CUP_SIZE || this.sharing || !!this.worker
    $('chooseCup').textContent = this.selected ? 'Back to lobby' : this.custom ? 'Use custom Grand Prix' : 'Use Random Cup'
    $('drawOnline').textContent = this.worker ? 'Searching RCSB…' : this.lineup.length ? 'Redraw from RCSB' : 'Draw from RCSB'
    if (this.host && this.lineup.length === CUP_SIZE) this.raceControls()
    this.length()
  }

  raceControls() {
    for (const [i, preview] of this.previews.entries()) {
      if (!this.random) {
        if (!preview.edit) {
          const button = preview.edit = text('button', 'PDB')
          button.className = 'editProtein'
          button.setAttribute('aria-label', 'Import protein for race ' + (i + 1))
          button.onclick = () => this.edit(i, preview.model.track)
          preview.label.lastChild.append(button)
        }
        preview.edit.hidden = !this.host
        preview.edit.disabled = this.sharing
        continue
      }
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
        redraw.add(new Option('PDB ID or file…', 'pdb'))
        redraw.value = ''
        redraw.onchange = () => {
          const source = redraw.value
          redraw.value = ''
          if (source === 'pdb') this.edit(i, preview.model.track)
          else this.roll(source === 'library', i)
        }
        const tools = document.createElement('div')
        tools.className = 'raceEdit'
        tools.append(theme, redraw)
        preview.label.lastChild.replaceWith(tools)
      }
      preview.theme.disabled = preview.redraw.disabled = this.sharing || !!this.worker
      for (const option of preview.theme.options) {
        option.disabled = !this.custom && this.lineup.some((c, j) => i !== j && c.theme === option.value)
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
    this.custom = false
    this.selected = tracks
    if (tracks) {
      this.library = false
      $('drawFormat').value = tracks[0].route ? 'circuit' : 'sprint'
    }
    this.circuit = $('drawFormat').value === 'circuit'
    $('drawCriteria').textContent = this.circuit
      ? 'Disulfide bridges · 25–199 positions apart · up to 200 residues per lap'
      : sprintCriteria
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
    } else {
      this.library = library
      this.showDraw(null)
    }
    if (library) {
      this.lineup = libraryDraw(courses, Math.random, this.circuit)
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
      this.circuit ? 'Finding disulfide bridges…' : 'Finding proteins with annotated helices and sheets…')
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
    worker.postMessage({ type: 'randomCup', redraw, circuit: this.circuit })
  }

  length() {
    const length = this.previews.reduce((sum, p) => sum + p.model.track.raceLength, 0)
    $('cupBridge').hidden = !this.previews.some(p => p.model.track.closed)
    $('cupLength').textContent = this.previews.length < CUP_SIZE
      ? this.previews.length + ' / ' + CUP_SIZE + ' tracks' : CUP_SIZE + ' races · ' + km(length)
  }

  preview(cup, tracks) {
    this.cup = cup
    this.selected = tracks
    this.lineup = (tracks ?? cup.tracks).slice()
    this.custom = !!tracks
    $('cupStatus').hidden = true
    for (const button of $('cupSets').children) {
      button.setAttribute('aria-pressed', button.dataset.set === cup.set)
    }
    for (const button of $('cupTabs').children) {
      button.dataset.cup = cups.find(c => c.set === cup.set && c.badge === button.dataset.badge).id
      button.setAttribute('aria-pressed', !this.custom && button.dataset.cup === cup.id)
    }
    $('cupTracks').replaceChildren()
    this.previews = this.lineup.map((course, i) => raceCard(course, i, this.road))
    this.raceControls()
    $('cupTracks').scrollTop = 0
    if (this.custom) return this.status('Custom Grand Prix · Current race order')
    this.length()
    $('chooseCup').disabled = false
    $('chooseCup').textContent = 'Use ' + cup.name
  }

  draw(t) {
    for (const { model, canvas } of this.previews) model.draw(canvas, t)
  }
}
