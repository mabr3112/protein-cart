import { Euler, Quaternion } from 'three'
import { cars, colors, jets, refillSeconds } from './race.js'
import { rivals } from './rivals.js'
import { defaultAppearance, MAX_RACER_RESIDUES, proteinFromChains } from './protein.js'

const $ = id => document.getElementById(id)
const percent = value => Math.round(100 * value) + '%'

// Keep the preview private until the driver chooses Use racer. The existing
// structure worker deals with models, alternate locations and missing labels.
export class RacerImporter {
  constructor(menu, submit, solo) {
    this.menu = menu
    this.speedFactor = 1
    $('racerPrivacy').textContent = solo ? 'Your file and racer stay in this tab.' :
      'Files stay local. The room sees your label, Cα shape, helix/sheet pattern, pose and colors.'
    $('racerLookup').onsubmit = e => {
      e.preventDefault()
      const id = $('racerPdbId').value.trim().toUpperCase()
      if (!id) return this.status('Enter a PDB ID such as 1LYZ.')
      this.load(id)
    }
    $('racerFile').onchange = e => {
      const file = e.target.files[0]
      if (file) this.load(file)
      e.target.value = ''
    }
    $('racerChain').onchange = () => this.select()
    $('racerShape').onkeydown = e => {
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (!arrow) return
      e.preventDefault()
      this.drag(arrow[0] * 10, arrow[1] * 10)
    }
    $('rollLeft').onclick = () => this.rotate(0, 0, Math.PI / 12)
    $('rollRight').onclick = () => this.rotate(0, 0, -Math.PI / 12)
    $('resetPose').onclick = () => {
      this.inspect(false)
      this.appearance = { ...this.appearance, rotation: this.defaults.rotation }
      this.draw()
    }
    $('inspectKart').onclick = () => this.inspect(!this.inspecting)
    for (const button of $('racerModes').querySelectorAll('[data-mode]')) {
      button.onclick = () => this.paint({ mode: button.dataset.mode })
    }
    for (const input of $('racerColors').querySelectorAll('input')) {
      input.oninput = () => this.paint({ [input.dataset.part]: input.value })
    }
    for (const [i, color] of colors.entries()) {
      const swatch = document.createElement('button')
      swatch.style.backgroundColor = color
      swatch.title = ['Cyan', 'Coral', 'Violet', 'Lime', 'Amber', 'Pink'][i]
      swatch.onclick = () => this.paint({ shell: color })
      $('solidColors').append(swatch)
    }
    $('resetColors').onclick = () => this.paint({ ...this.defaults, rotation: this.appearance.rotation })
    $('useRacer').onclick = () => {
      if (!this.draft || this.sharing) return
      this.sharing = true
      this.status('Fitting jets…')
      this.controls()
      submit({ label: $('racerLabel').value, chains: this.draft.chains, appearance: this.appearance })
    }
  }

  open(picked) {
    this.active = true
    this.picked = picked
    this.previousSpin = this.menu.spin
    this.draft = picked.protein || this.last
    this.defaults = defaultAppearance((rivals[picked.rival] ?? cars[picked.car]).color)
    this.appearance = this.draft?.appearance || this.defaults
    $('racerLabel').value = this.draft?.id || ''
    this.preview()
  }

  close() {
    this.active = this.sharing = false
    this.worker?.terminate()
    this.worker = this.data = this.picked = this.draft = null
    $('racerChain').replaceChildren()
    $('racerPdbId').value = ''
    this.menu.spin = this.previousSpin
    this.menu.fitting = false
  }

  shared(error) {
    if (!this.sharing) return
    this.sharing = false
    if (!error) return $('dialog').close()
    this.status(error)
    this.controls()
  }

  controls() {
    for (const control of $('importRacer').querySelectorAll('button, input, select')) control.disabled = !!this.sharing
    $('racerFields').hidden = !this.data && !this.draft
    $('chainChoice').hidden = !this.data
    $('racerHint').hidden = !!this.draft
    $('racerFacts').hidden = $('racerPose').hidden = $('racerPaint').hidden = !this.draft
    $('useRacer').disabled = !this.draft || !!this.sharing
  }

  status(text) {
    $('racerStatus').textContent = text
    $('racerStatus').hidden = !text
  }

  load(file) {
    this.worker?.terminate()
    this.draft = this.data = null
    this.appearance = this.defaults
    const lookup = typeof file === 'string'
    $('racerPdbId').value = lookup ? file : ''
    this.preview(lookup ? 'Loading ' + file + ' from RCSB…' : 'Reading the structure…')
    const worker = this.worker = new Worker('./structure-worker.js', { type: 'module' })
    worker.onerror = () => {
      worker.terminate()
      if (worker === this.worker) this.status('Could not read the file. Try a PDB or mmCIF file.')
    }
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (worker !== this.worker) return
      if (data.error) return this.status(data.error)
      this.data = data
      const total = data.chains.reduce((sum, chain) => sum + chain.ca.length, 0)
      const choices = data.chains.map(({ id, ca }, i) => new Option((id || 'Unnamed') + ' · ' + ca.length + ' aa', i))
      if (choices.length > 1) choices.unshift(new Option('All · ' + total + ' aa', 'all'))
      $('racerChain').replaceChildren(...choices)
      $('racerLabel').value = data.pdb
      if (total > MAX_RACER_RESIDUES) {
        const index = data.chains.findIndex(c => c.ca.length <= MAX_RACER_RESIDUES)
        if (index >= 0) {
          $('racerChain').value = index
          return this.select('This assembly has ' + total + ' residues. Showing one chain to fit the ' + MAX_RACER_RESIDUES + ' limit.')
        }
      }
      this.select()
    }
    worker.postMessage(file)
  }

  select(message) {
    const key = $('racerChain').value
    const chains = key === 'all' ? this.data.chains : [this.data.chains[key]]
    try {
      this.draft = proteinFromChains(chains)
      this.draft.inferred = chains.some(c => c.inferred)
      this.preview(message)
    } catch (error) {
      this.draft = null
      this.preview(error.message)
    }
  }

  inspect(enabled) {
    this.inspecting = enabled
    this.menu.spin = 0
    $('inspectKart').setAttribute('aria-pressed', enabled)
    const p = this.draft
    const action = enabled || !p ? 'Drag to turn kart' : 'Drag to rotate protein'
    $('racerCaption').textContent = (p ? p.residues + ' residues' : 'Current racer') + ' · ' + action
  }

  drag(dx, dy) {
    if (this.sharing) return
    if (this.inspecting || !this.draft) this.menu.spin += dx * 0.017
    else this.rotate(dy * Math.PI / 180, dx * Math.PI / 180, 0)
  }

  rotate(x, y, z) {
    if (this.inspecting) this.inspect(false)
    // Apply each gesture in kart coordinates, even after turning upside down.
    const turn = new Quaternion().setFromEuler(new Euler(x, y, z))
    const pose = new Quaternion().fromArray(this.appearance.rotation)
    this.appearance = { ...this.appearance, rotation: turn.multiply(pose).normalize().toArray() }
    this.draw()
  }

  paint(changes) {
    this.appearance = { ...this.appearance, ...changes }
    const { mode, helix, sheet, loop } = this.appearance
    for (const button of $('racerModes').querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.mode === mode)
    }
    for (const input of $('racerColors').querySelectorAll('input')) {
      const part = input.dataset.part
      input.parentElement.hidden = part !== 'shell' && mode !== 'structure'
      input.value = this.appearance[part]
    }
    $('shellLabel').textContent = mode === 'solid' ? 'Protein' : 'Shell'
    $('solidColors').hidden = mode !== 'solid'
    $('racerSpectrum').hidden = mode !== 'spectrum'
    for (const [i, color] of [helix, sheet, loop].entries()) {
      $('racerMix').children[i].style.setProperty('--accent', color)
    }
    this.draw()
  }

  draw() {
    const { car, jet, buffer, protein, rival } = this.picked
    const appearance = this.appearance
    const model = this.draft ? { ...this.draft, color: appearance.shell, appearance } : protein
    this.menu.show(car, jet, buffer, model ? undefined : rival, model).catch(() => this.status('Could not draw this fold.'))
  }

  preview(message = '') {
    this.status(message)
    this.controls()
    this.inspect(false)
    const p = this.draft
    this.menu.fitting = !!p
    if (!p) return this.draw()
    this.paint()
    const loop = p.residues - p.helix - p.sheet
    $('racerCounts').textContent = 'α-Helix ' + p.helix + '  ·  β-Sheet ' + p.sheet + '  ·  Loop ' + loop
    const parts = $('racerMix').children
    for (const [i, n] of [p.helix, p.sheet, loop].entries()) parts[i].style.flex = n
    this.updateSpeed()
    const engine = jets[this.picked.jet]
    $('racerHandling').textContent = percent(p.handling * engine.handling)
    $('racerMass').textContent = percent(p.mass)
    const source = p.inferred ? 'Sections estimated from shape' : 'File annotations'
    $('racerSource').textContent = engine.name + ' jets · ' + Math.round(refillSeconds(p)) + 's refill' + (this.data ? ' · ' + source : '')
  }

  updateSpeed(track = this.track, factor = this.speedFactor) {
    this.track = track
    this.speedFactor = factor
    if (!this.active || !this.draft) return
    const engine = jets[this.picked.jet]
    $('racerSpeed').textContent = track.residuesPerSecond(this.draft.top * engine.speed * factor).toFixed(1) + ' res/s'
    $('racerAccel').textContent = (this.draft.launch * engine.acceleration * factor).toFixed(1) + ' m/s²'
  }
}
