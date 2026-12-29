import { courseOptions, courses, customSlot } from './circuits.js'
import { entryId } from './random-cup.js'
import { checkedCourse } from './course.js'
import { circuitFromChain, courseFromChain } from './structure.js'
import { readStructure } from './structure-reader.js'
import { bridgeRoutes, describeRoute, MAX_CIRCUIT, reverseRoute, routeSize } from './disulfides.js'
import { Overview } from './overview.js'
import { OrchidBranches } from './orchid.js'
import { Track } from './track.js'
import { CUSTOM_THEME, getTheme, themes } from './themes.js'
import { listTracks, saveTrack, removeTrack, loadTrack, downloadTrack, readTrackFile, savedTheme } from './saved-tracks.js'

const $ = id => document.getElementById(id)

export class CourseImporter {
  constructor(submit) {
    const label = t => t.name + (t.ice ? ' · Frozen rings and β-slides' : t.element === 'slide' ? ' · β-slide' : ' · Ragged helix') +
      (t.atpRain ? ' · ATP rain' : t.branches ? ' · Branches' : t.caldera ? ' · Lava comets' :
        t.station ? ' · Cannons and lasers' : t.polysome ? ' · Ribosomes and lysozymes' :
        t.polymerase ? ' · Nucleobase rows' : t.spectrum ? ' · Jump portals' : '')
    $('trackTheme').replaceChildren(...themes.map(t => new Option(label(t), t.id)))
    for (const theme of themes) {
      const tile = document.createElement('button')
      tile.type = 'button'
      tile.textContent = theme.name
      tile.title = label(theme)
      tile.dataset.theme = theme.id
      tile.style.setProperty('--sky', 'url(' + theme.sky + ')')
      tile.style.setProperty('--focus', theme.focus * 100 + '%')
      tile.onclick = () => {
        $('trackTheme').value = theme.id
        this.edited()
      }
      $('themeGrid').append(tile)
    }
    $('savedList').before(...courseOptions(true))
    $('sourceLibrary').onclick = () => this.open(true, this.current, this.host, this.append, this.slot)
    $('sourcePdb').onclick = () => this.open(false, this.current, this.host, this.append, this.slot)
    $('randomProtein').onclick = () => this.random()
    $('randomLibrary').onclick = () => {
      const previous = this.preview?.track.course ?? this.current.course
      const options = courses.filter(c => entryId(c) !== entryId(previous) && (!previous.route || c.route))
      const next = options[Math.floor(Math.random() * options.length)]
      $('savedTracks').value = 'builtin-' + courses.indexOf(next)
      this.choose()
    }
    $('pdbLookup').onsubmit = event => {
      event.preventDefault()
      const id = $('pdbId').value.trim().toUpperCase()
      if (!id) return this.status('Enter a PDB ID such as 1LYZ.')
      $('pdbFile').value = ''
      this.load(id)
    }
    $('trackTheme').onchange = $('customName').oninput = () => this.edited()
    $('savedTracks').onchange = () => this.choose()
    $('openTrack').onclick = () => $('trackFile').click()
    $('trackFile').onchange = () => this.openFile($('trackFile').files[0])
    $('saveTrack').onclick = () => this.save()
    $('deleteTrack').onclick = () => this.remove()
    $('downloadTrack').onclick = () => downloadTrack(this.course())
    $('pdbFile').onchange = () => {
      $('pdbId').value = ''
      this.load($('pdbFile').files[0])
    }
    $('chain').onchange = () => this.select()
    $('routeChoice').onchange = () => this.selectRoute()
    $('direction').onchange = $('startBridge').onchange = () => this.rebuild()
    $('moreRoutes').onclick = () => this.addRoutes()
    for (const id of ['firstCa', 'lastCa']) $(id).oninput = () => {
      this.resetPreview()
      clearTimeout(this.timer)
      this.timer = setTimeout(() => this.rebuild(), 160)
    }
    $('useCourse').onclick = () => {
      if (!this.preview || !this.host) return
      this.sharing = true
      this.controls()
      this.status('Sharing the course…')
      submit(this.course(), this.append, this.slot)
    }
    $('dialog').addEventListener('close', () => {
      if (!$('dialog').open) this.clear()
    })
  }

  open(library, track, host, append = false, slot) {
    this.clear()
    this.slot = slot
    $('trackTheme').value = slot === undefined ? CUSTOM_THEME : track.theme.id
    this.append = append
    this.library = library
    this.current = track
    $('editorTitle').textContent = append ? 'Add a race' : library ? 'My tracks' : 'Build a course'
    $('useCourse').textContent = append ? 'Add to series' : 'Use course'
    $('backToCup').hidden = slot === undefined
    if (slot !== undefined) {
      $('editorTitle').textContent = 'Edit race ' + (slot + 1)
      $('useCourse').textContent = 'Replace race ' + (slot + 1)
    }
    $('trackSource').hidden = !host
    $('sourceLibrary').setAttribute('aria-pressed', library)
    $('sourcePdb').setAttribute('aria-pressed', !library)
    $('trackLibrary').hidden = $('openTrack').hidden = !library
    $('pdbFields').hidden = library
    $('randomFormat').value = track.closed ? 'circuit' : 'sprint'
    $('savedTracks').value = append ? (track.index === 0 ? 'builtin-1' : 'builtin-0') : 'lobby'
    this.lobby(track, host)
    if (library) {
      this.choose()
      this.run(listTracks(), keys => this.options(keys))
    }
  }

  lobby(track, host) {
    this.host = host
    $('useCourse').hidden = !host
    $('trackPrivacy').textContent = host
      ? 'Saves stay in this browser. Racing shares the name, theme, chain ID, selected Cα path, sequence, sections and bridge route.'
      : 'Save in this browser or download a copy. Only the host can change the lobby course.'
    // Keep an open draft intact if the host switches courses as a guest saves.
    const origin = this.slot !== undefined ? 'Current race' : this.current === track ? 'Lobby' : 'Previous course'
    $('lobbyChoice').textContent = origin + ' · ' + this.current.course.name
    this.controls()
  }

  buildTrack(course, index = customSlot) {
    const { trackDifficulty, trackWidth, trackBend, circuitLaps } = this.current
    return new Track(index, course, trackDifficulty, trackWidth, trackBend, circuitLaps)
  }

  shared(error) {
    if (!this.sharing) return
    this.sharing = false
    if (!error) return $('dialog').close()
    this.status(error)
    this.controls()
  }

  course() {
    return checkedCourse({ ...this.preview.track.course,
      name: $('customName').value, theme: $('trackTheme').value })
  }

  edited() {
    // Choosing scenery during a fetch must leave its progress or error visible.
    if (this.preview) {
      this.status('')
      const { track, yaw, pitch } = this.preview
      const theme = $('trackTheme').value
      if (theme !== track.theme.id) {
        this.drawCourse(this.buildTrack({ ...track.course, theme }), this.previewSource)
        Object.assign(this.preview, { yaw, pitch })
      }
    }
    this.controls()
  }

  controls() {
    const busy = !!this.pending || this.sharing
    const ready = !!this.preview
    const [name, themeId] = this.savedKey ?? []
    const saved = name === $('customName').value && savedTheme(themeId) === $('trackTheme').value
    for (const id of ['savedTracks', 'openTrack', 'pdbFile', 'pdbId', 'fetchPdb', 'sourceLibrary', 'randomProtein', 'randomLibrary',
      'sourcePdb', 'randomFormat', 'chain', 'firstCa', 'lastCa', 'customName', 'trackTheme', 'routeChoice', 'direction', 'startBridge', 'moreRoutes']) {
      $(id).disabled = busy
    }
    $('trackEditor').hidden = !ready
    $('trackTools').hidden = !ready && !this.library
    $('downloadTrack').hidden = !ready
    $('downloadTrack').disabled = $('deleteTrack').disabled = busy
    $('deleteTrack').hidden = !this.library || !saved
    $('saveTrack').disabled = busy || !ready || saved
    $('saveTrack').querySelector('span').textContent = saved ? 'Saved' : this.savedKey ? 'Save copy' : 'Save track'
    $('saveTrack').querySelector('use').setAttribute('href', saved ? '#ic-check' : '#ic-save')
    $('useCourse').disabled = busy || !ready || !this.host
    const theme = getTheme($('trackTheme').value)
    $('importCourse').style.setProperty('--sky', 'url(' + theme.sky + ')')
    $('importCourse').style.setProperty('--focus', theme.focus * 100 + '%')
    $('themeBanner').hidden = ready || this.library
    $('themeBanner').textContent = theme.name
    const grid = $('themeGrid')
    for (const tile of grid.children) {
      tile.disabled = busy
      const selected = tile.dataset.theme === theme.id
      if (selected && tile.getAttribute('aria-pressed') !== 'true') {
        requestAnimationFrame(() => {
          grid.scrollLeft = tile.offsetLeft - grid.offsetLeft - (grid.clientWidth - tile.offsetWidth) / 2
        })
      }
      tile.setAttribute('aria-pressed', selected)
    }
  }

  status(text) {
    $('importStatus').textContent = text
    $('importStatus').hidden = !text
  }

  clear() {
    this.cancelRead?.()
    clearTimeout(this.timer)
    this.cancelRead = this.pending = this.data = this.file = this.current = null
    this.slot = undefined
    this.routes = this.iterator = null
    this.sharing = this.library = false
    $('pdbId').value = $('pdbFile').value = $('trackFile').value = ''
    $('fileChoice').hidden = true
    $('savedList').replaceChildren()
    $('chain').replaceChildren()
    $('chainFields').hidden = true
    this.resetPreview()
  }

  resetPreview() {
    this.preview = this.savedKey = null
    this.status('')
    this.controls()
  }

  // Ignore any file or database operation that finished after the dialog closed.
  async run(promise, done) {
    this.pending = promise
    this.controls()
    try {
      const result = await promise
      if (this.pending === promise) done(result)
    } catch (e) {
      if (this.pending === promise) this.status(e.message)
    } finally {
      if (this.pending === promise) {
        this.pending = null
        this.controls()
      }
    }
  }

  options(keys) {
    $('savedList').replaceChildren(...keys.map(([name, id]) => {
      const theme = themes.find(t => t.id === savedTheme(id))
      return new Option(name + ' · ' + (theme?.name || 'Theme unavailable'), JSON.stringify([name, id]))
    }))
    $('savedList').hidden = !keys.length
  }

  choose() {
    this.resetPreview()
    const key = $('savedTracks').value
    if (key.startsWith('builtin-')) return this.show(this.buildTrack(undefined, Number(key.slice(8))))
    if (key === 'lobby') return this.show(this.current)
    if (key === 'file') return this.show(this.file)
    const stored = JSON.parse(key)
    this.run(loadTrack(stored), course => {
      this.show(this.buildTrack(course))
      this.savedKey = stored
    })
  }

  openFile(file) {
    if (!file) return
    $('trackFile').value = ''
    this.resetPreview()
    $('savedTracks').selectedIndex = -1
    this.run(readTrackFile(file), course => {
      this.file = this.buildTrack(course)
      $('fileChoice').textContent = 'File · ' + course.name
      $('fileChoice').hidden = false
      $('savedTracks').value = 'file'
      this.show(this.file)
    })
  }

  save() {
    const course = this.course()
    this.run(saveTrack(course), key => {
      this.savedKey = key
      $('customName').value = course.name
      if (this.library) {
        const label = course.name + ' · ' + getTheme(course.theme).name
        $('savedList').hidden = false
        const value = JSON.stringify(key)
        $('savedList').append(new Option(label, value))
        $('savedTracks').value = value
      }
      this.status('Saved to My tracks in this browser.')
    })
  }

  remove() {
    const key = this.savedKey
    if (!confirm('Delete “' + key[0] + '” (' + getTheme(savedTheme(key[1])).name + ') from this browser?')) return
    this.run(removeTrack(key), () => {
      $('savedTracks').selectedOptions[0].remove()
      $('savedList').hidden = !$('savedList').childElementCount
      $('savedTracks').value = 'lobby'
      this.choose()
      this.status('Deleted the saved copy. The lobby course is unchanged.')
    })
  }

  show(track, source) {
    if (this.library) {
      $('customName').value = track.course.name
      $('trackTheme').value = track.theme.id
    }
    this.drawCourse(track, source)
    this.controls()
  }

  drawCourse(track, source) {
    const { course } = track
    this.preview = new Overview(track)
    this.previewSource = source
    $('previewPdb').textContent = course.pdb
    $('courseLength').textContent = (track.raceLength / 1000).toFixed(2) + ' km'
    $('courseStats').textContent = course.ca.length + ' Cα · ' + (track.closed ? track.lapLabel : track.pads.length + ' pads')
    const slides = track.slides.length, ragged = track.raggedHelices.length
    $('courseElement').textContent = slides ? slides + (slides === 1 ? ' β-slide' : ' β-slides') :
      ragged ? ragged + (ragged === 1 ? ' ragged helix' : ' ragged helices') :
      track.theme.element === 'slide' ? 'No qualifying β-slide' : 'No qualifying outer helix'
    if (track.ice) {
      const walls = track.ice.filter(o => o.kind === 'iceWall').length
      const bergs = track.ice.length - walls
      $('courseElement').textContent = [
        slides && (slides + (slides === 1 ? ' β-slide' : ' β-slides')),
        ragged && (ragged + (ragged === 1 ? ' ragged helix' : ' ragged helices')),
        walls && (walls + (walls === 1 ? ' ice wall' : ' ice walls')),
        bergs && (bergs + (bergs === 1 ? ' iceberg' : ' icebergs')),
      ].filter(Boolean).join(' · ') || 'No qualifying ice sections'
    }
    if (track.theme.atpRain) {
      const count = track.items.filter(o => o.kind === 'atp').length
      $('courseElement').textContent += ' · ' + count + (track.closed ? ' ATP per lap' : ' ATP')
    }
    if (track.polysome) {
      const { sheets, ribosomes } = track.polysome
      $('courseElement').textContent += ' · ' + sheets.length + (sheets.length === 1 ? ' lysozyme' : ' lysozymes') +
        ' · ' + ribosomes.length + (ribosomes.length === 1 ? ' moving ribosome' : ' moving ribosomes')
    }
    if (track.theme.polymerase) {
      const count = new Set(track.items.filter(o => o.kind === 'base').map(o => o.ca)).size
      $('courseElement').textContent += ' · ' + count + (count === 1 ? ' base row' : ' base rows')
    }
    if (track.theme.spectrum) {
      const count = track.items.filter(o => o.kind === 'portal').length
      $('courseElement').textContent += ' · ' + count + (count === 1 ? ' jump portal' : ' jump portals')
    }
    if (track.theme.branches) {
      const count = new OrchidBranches(track).sites.size
      $('courseElement').textContent += ' · up to ' + count + (count === 1 ? ' branch site' : ' branch sites')
    }
    if (track.theme.caldera) {
      const count = track.lavaSites.size
      $('courseElement').textContent += ' · ' + count + (count === 1 ? ' lava site' : ' lava sites')
    }
    if (track.station) {
      const { cannons, lasers } = track.station
      $('courseElement').textContent += ' · ' + cannons.length + ' cannons · ' +
        lasers.length + (lasers.length === 1 ? ' laser ring' : ' laser rings')
    }
    $('longCircuit').hidden = !track.closed || course.ca.length <= MAX_CIRCUIT
    $('longCircuit').textContent = 'Over 200 residues. This circuit will be very, very long. You can reduce the lap count in the lobby.'
    const h = course.helices.length, s = course.sheets.length
    $('courseSource').textContent = track.closed ? (track.length / 1000).toFixed(2) + ' km per lap · ' +
      course.route.length + (course.route.length === 1 ? ' bridge' : ' bridges') :
      source || h + (h === 1 ? ' helix' : ' helices') + ' · ' + s + (s === 1 ? ' sheet' : ' sheets')
  }

  random() {
    const circuit = $('randomFormat').value === 'circuit'
    const exclude = this.data?.pdb ?? entryId(this.current.course)
    $('pdbFile').value = $('pdbId').value = ''
    this.load({ type: 'randomProtein', exclude, circuit })
  }

  load(file) {
    if (!file) return
    this.cancelRead?.()
    clearTimeout(this.timer)
    this.resetPreview()
    this.data = null
    $('chainFields').hidden = true
    const random = file.type === 'randomProtein'
    this.status(random ? file.circuit ? 'Finding a disulfide circuit at RCSB…' : 'Finding a random protein at RCSB…' :
      typeof file === 'string' ? 'Loading ' + file + ' from RCSB…' : 'Reading the structure…')
    this.cancelRead = readStructure(file, data => {
      if (data.error) return this.status(data.error)
      this.data = data
      if (random) $('pdbId').value = data.pdb
      $('customName').value = this.autoName = data.pdb + ' Sprint'
      $('chain').replaceChildren(...data.chains.map(({ id, ca, bridges }, i) =>
        new Option((id || 'Unnamed') + ' · ' + ca.length + ' Cα' + (bridges.length ? ' · ' + bridges.length + ' S–S' : ''), i)))
      $('chainFields').hidden = false
      if (data.selection) $('chain').selectedIndex = data.selection.index
      this.select(data.selection?.bridge)
    })
  }

  select(bridge) {
    const chain = this.data.chains[$('chain').selectedIndex]
    $('firstCa').max = $('lastCa').max = chain.ca.length
    $('firstCa').value = 1
    $('lastCa').value = chain.ca.length
    this.iterator = bridgeRoutes(chain.bridges)
    this.routes = [null]
    $('routeChoice').replaceChildren(new Option('Sprint · select a range', 0))
    $('routeFields').hidden = !chain.bridges.length
    $('direction').value = 'forward'
    if (chain.bridges.length) this.addRoutes()
    if (bridge) {
      const [a, b] = bridge
      const choice = chain.bridges.findIndex(([u, v]) => u === Math.min(a, b) && v === Math.max(a, b)) + 1
      while (this.routes.length <= choice && !$('moreRoutes').hidden) this.addRoutes()
      $('routeChoice').selectedIndex = choice
      if (a > b) $('direction').value = 'reverse'
    }
    this.selectRoute()
  }

  addRoutes() {
    for (let i = 0; i < 64; i++) {
      const { done, value: runs } = this.iterator.next()
      $('moreRoutes').hidden = done
      if (done) return
      const spans = runs.map(([a], i) => {
        const b = runs.at(i - 1)[1]
        return Math.min(a, b) + '–' + Math.max(a, b)
      })
      const label = 'Circuit · ' + routeSize(runs) + ' Cα · ' + spans.join(' / ')
      $('routeChoice').add(new Option(label, this.routes.length))
      this.routes.push(runs)
    }
  }

  selectRoute() {
    const route = this.routes[$('routeChoice').selectedIndex]
    for (const id of ['firstCa', 'lastCa']) $(id).parentElement.hidden = !!route
    $('directionField').hidden = !route
    $('gridBridge').hidden = !route || route.length === 1
    $('startBridge').replaceChildren(...(route ?? []).map(([a], i) =>
      new Option('Cys ' + route.at(i - 1)[1] + '–' + a, i)))
    this.rebuild()
  }

  rebuild() {
    clearTimeout(this.timer)
    if (!this.data) return
    const chain = this.data.chains[$('chain').selectedIndex]
    const first = $('firstCa').valueAsNumber, last = $('lastCa').valueAsNumber
    const choice = $('routeChoice').selectedIndex
    const runs = this.routes[choice]
    this.resetPreview()
    try {
      let course, name
      if (runs) {
        const grid = $('startBridge').selectedIndex
        let route = [...runs.slice(grid), ...runs.slice(0, grid)]
        const reverse = $('direction').value === 'reverse'
        if (reverse) route = reverseRoute(route)
        const gridLabel = route.length > 1 ? '.' + (grid + 1) : ''
        const chainLabel = this.data.chains.length > 1 ? ' ' + chain.id : ''
        const suffix = choice + gridLabel + (reverse ? ' R' : '')
        const title = this.data.pdb + chainLabel
        name = title + ' Circuit ' + suffix
        if (name.length > 24) name = title.slice(0, 19 - suffix.length) + ' S–S ' + suffix
        $('rangeHelp').textContent = describeRoute(route) + '. Positions start at 1 on this chain.'
        course = circuitFromChain(this.data.pdb, chain, route, name)
      } else {
        name = this.data.pdb + ' Sprint'
        $('rangeHelp').textContent = 'Full chain by default. Positions start at the first Cα.' +
          (chain.bridges.length ? ' Choose a circuit above to race laps.' : ' No same-chain disulfides 25 or more positions apart.')
        course = courseFromChain(this.data.pdb, chain, first, last)
      }
      if ($('customName').value === this.autoName) $('customName').value = this.autoName = name
      this.show(this.buildTrack({ ...course, theme: $('trackTheme').value }),
        chain.inferred ? 'Sections estimated from shape' : 'File annotations')
    } catch (e) {
      this.status(e.message)
    }
  }
}
