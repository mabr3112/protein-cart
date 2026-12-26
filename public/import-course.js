import { courseOptions, customSlot } from './circuits.js'
import { checkedCourse, MAX_RESIDUES } from './course.js'
import { courseFromChain } from './structure.js'
import { Overview } from './overview.js'
import { Track } from './track.js'
import { CUSTOM_THEME, getTheme, themes } from './themes.js'
import { listTracks, saveTrack, removeTrack, loadTrack, downloadTrack, readTrackFile } from './saved-tracks.js'

const $ = id => document.getElementById(id)

export class CourseImporter {
  constructor(submit) {
    $('trackTheme').replaceChildren(...themes.map(t => new Option(t.name, t.id)))
    for (const theme of themes) {
      const tile = document.createElement('button')
      tile.type = 'button'
      tile.textContent = theme.name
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
    $('sourceLibrary').onclick = () => this.open(true, this.current, this.host, this.append)
    $('sourcePdb').onclick = () => this.open(false, this.current, this.host, this.append)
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
      submit(this.course(), this.append)
    }
    $('dialog').addEventListener('close', () => {
      if (!$('dialog').open) this.clear()
    })
  }

  open(library, track, host, append = false) {
    this.clear()
    $('trackTheme').value = CUSTOM_THEME
    this.append = append
    this.library = library
    this.current = track
    $('editorTitle').textContent = append ? 'Add a race' : library ? 'My tracks' : 'Build a course'
    $('useCourse').textContent = append ? 'Add to series' : 'Use course'
    $('trackSource').hidden = !host
    $('sourceLibrary').setAttribute('aria-pressed', library)
    $('sourcePdb').setAttribute('aria-pressed', !library)
    $('trackLibrary').hidden = $('openTrack').hidden = !library
    $('pdbFields').hidden = library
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
      ? 'Saves stay in this browser. Racing shares the course name, theme, chain ID, Cα path, sections and Pro/Gly positions.'
      : 'Save in this browser or download a copy. Only the host can change the lobby course.'
    // Keep an open draft intact if the host switches courses as a guest saves.
    const origin = this.current === track ? 'Lobby' : 'Previous course'
    $('lobbyChoice').textContent = origin + ' · ' + this.current.course.name
    this.controls()
  }

  buildTrack(course, index = customSlot) {
    const { trackDifficulty, trackWidth, trackBend } = this.current
    return new Track(index, course, trackDifficulty, trackWidth, trackBend)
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
    if (this.preview) this.status('')
    this.controls()
  }

  controls() {
    const busy = !!this.pending || this.sharing
    const ready = !!this.preview
    const saved = this.savedKey === JSON.stringify([$('customName').value, $('trackTheme').value])
    for (const id of ['savedTracks', 'openTrack', 'pdbFile', 'pdbId', 'fetchPdb', 'sourceLibrary',
      'sourcePdb', 'chain', 'firstCa', 'lastCa', 'customName', 'trackTheme']) {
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
    this.worker?.terminate()
    clearTimeout(this.timer)
    this.worker = this.pending = this.data = this.file = this.current = null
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
      const theme = themes.find(t => t.id === id)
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
    this.run(loadTrack(JSON.parse(key)), course => {
      this.show(this.buildTrack(course))
      this.savedKey = key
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
      this.savedKey = JSON.stringify(key)
      $('customName').value = course.name
      if (this.library) {
        const label = course.name + ' · ' + getTheme(course.theme).name
        $('savedList').hidden = false
        $('savedList').append(new Option(label, this.savedKey))
        $('savedTracks').value = this.savedKey
      }
      this.status('Saved to My tracks in this browser.')
    })
  }

  remove() {
    const key = JSON.parse(this.savedKey)
    if (!confirm('Delete “' + key[0] + '” (' + getTheme(key[1]).name + ') from this browser?')) return
    this.run(removeTrack(key), () => {
      $('savedTracks').selectedOptions[0].remove()
      $('savedList').hidden = !$('savedList').childElementCount
      $('savedTracks').value = 'lobby'
      this.choose()
      this.status('Deleted the saved copy. The lobby course is unchanged.')
    })
  }

  show(track, source) {
    const { course } = track
    this.preview = new Overview(track)
    if (this.library) {
      $('customName').value = course.name
      $('trackTheme').value = track.theme.id
    }
    $('previewPdb').textContent = course.pdb
    $('courseLength').textContent = (track.length / 1000).toFixed(2) + ' km'
    $('courseStats').textContent = course.ca.length + ' Cα · ' + track.pads.length + ' pads'
    const h = course.helices.length, s = course.sheets.length
    $('courseSource').textContent = source || h + (h === 1 ? ' helix' : ' helices') + ' · ' + s + (s === 1 ? ' sheet' : ' sheets')
    this.controls()
  }

  load(file) {
    if (!file) return
    this.worker?.terminate()
    clearTimeout(this.timer)
    this.resetPreview()
    this.data = null
    $('chainFields').hidden = true
    this.status(typeof file === 'string' ? 'Loading ' + file + ' from RCSB…' : 'Reading the structure…')
    const worker = this.worker = new Worker('./structure-worker.js', { type: 'module' })
    worker.onerror = () => this.status('Could not read the file. Try a PDB or mmCIF file.')
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (worker !== this.worker) return
      if (data.error) return this.status(data.error)
      this.data = data
      $('customName').value = data.pdb + ' Sprint'
      $('chain').replaceChildren(...data.chains.map(({ id, ca }, i) =>
        new Option((id || 'Unnamed') + ' · ' + ca.length + ' Cα', i)))
      $('chainFields').hidden = false
      this.select()
    }
    worker.postMessage(file)
  }

  select() {
    const chain = this.data.chains[$('chain').selectedIndex]
    $('firstCa').max = $('lastCa').max = chain.ca.length
    $('firstCa').value = 1
    $('lastCa').value = Math.min(chain.ca.length, MAX_RESIDUES)
    $('rangeHelp').textContent = 'Positions count from 1 along the chain.' +
      (chain.ca.length > MAX_RESIDUES ? ' Select up to ' + MAX_RESIDUES + ' positions per race.' : '')
    this.rebuild()
  }

  rebuild() {
    clearTimeout(this.timer)
    if (!this.data) return
    const chain = this.data.chains[$('chain').selectedIndex]
    const first = $('firstCa').valueAsNumber, last = $('lastCa').valueAsNumber
    this.resetPreview()
    try {
      const course = courseFromChain(this.data.pdb, chain, first, last)
      this.show(this.buildTrack(course), chain.inferred ? 'Sections estimated from shape' : 'File annotations')
    } catch (e) {
      this.status(e.message)
    }
  }
}
