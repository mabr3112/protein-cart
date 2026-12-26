import { cars, jets } from './race.js'
import { MAX_RACER_RESIDUES, proteinFromChains } from './protein.js'

const $ = id => document.getElementById(id)
const percent = value => Math.round(100 * value) + '%'

// Keep the preview private until the driver chooses Use racer. The existing
// structure worker deals with models, alternate locations and missing labels.
export class RacerImporter {
  constructor(menu, submit, solo) {
    this.menu = menu
    $('racerPrivacy').textContent = solo ? 'Your file and racer stay in this tab.' :
      'Your file stays local. The room sees the label, simplified Cα shape and helix/sheet pattern.'
    $('racerFile').onchange = e => {
      const file = e.target.files[0]
      if (file) this.load(file)
      e.target.value = ''
    }
    $('racerChain').onchange = () => this.select()
    $('useRacer').onclick = () => {
      if (!this.draft || this.sharing) return
      this.sharing = true
      this.status('Fitting jets…')
      this.controls()
      submit({ label: $('racerLabel').value, chains: this.draft.chains })
    }
  }

  open(picked) {
    this.active = true
    this.picked = picked
    this.previousSpin = this.menu.spin
    this.menu.spin = 0
    this.draft = picked.protein || this.last
    $('racerLabel').value = this.draft?.id || ''
    this.preview()
  }

  close() {
    this.active = this.sharing = false
    this.worker?.terminate()
    this.worker = this.data = this.picked = this.draft = null
    $('racerChain').replaceChildren()
    this.menu.spin = this.previousSpin
  }

  shared(error) {
    if (!this.sharing) return
    this.sharing = false
    if (!error) return $('dialog').close()
    this.status(error)
    this.controls()
  }

  controls() {
    $('racerFile').disabled = $('racerLabel').disabled = $('racerChain').disabled = !!this.sharing
    $('racerFields').hidden = !this.data && !this.draft
    $('chainChoice').hidden = !this.data
    $('racerFacts').hidden = !this.draft
    $('useRacer').disabled = !this.draft || !!this.sharing
  }

  status(text) {
    $('racerStatus').textContent = text
    $('racerStatus').hidden = !text
  }

  load(file) {
    this.worker?.terminate()
    this.draft = this.data = null
    this.preview('Reading the structure…')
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

  preview(message = '') {
    this.status(message)
    this.controls()
    const { car, jet, buffer, protein } = this.picked
    const p = this.draft
    const model = p ? { ...p, color: cars[car].color } : protein
    this.menu.show(car, jet, buffer, undefined, model).catch(() => this.status('Could not draw this fold.'))
    $('racerCaption').textContent = (p ? p.residues + ' residues' : 'Current racer') + ' · Drag to turn'
    if (!p) return
    const loop = p.residues - p.helix - p.sheet
    $('racerCounts').textContent = 'α-Helix ' + p.helix + '  ·  β-Sheet ' + p.sheet + '  ·  Loop ' + loop
    const parts = $('racerMix').children
    for (const [i, n] of [p.helix, p.sheet, loop].entries()) parts[i].style.flex = n
    const engine = jets[jet]
    $('racerSpeed').textContent = (p.top * engine.speed * 3.6).toFixed(1) + ' km/h'
    $('racerAccel').textContent = (p.launch * engine.acceleration).toFixed(1) + ' m/s²'
    $('racerHandling').textContent = percent(p.handling * engine.handling)
    $('racerMass').textContent = percent(p.mass)
    const source = p.inferred ? 'Sections estimated from shape' : 'File annotations'
    $('racerSource').textContent = engine.name + ' jets' + (this.data ? ' · ' + source : '')
  }
}
