import { moleculeIcon } from './chemistry.js'
import { buffers, jets } from './race.js'
import { rivals } from './rivals.js'

const $ = id => document.getElementById(id)
const highlights = {
  '4INS': 'The gold links are disulfide bridges.',
  '1CLL': 'The four bright blue dots are calcium ions.',
  '1J4N': 'Try turning it end on.',
  '1AVD': 'Look for the small molecule inside.',
}

export class RivalView {
  constructor(menu, onError) {
    this.menu = menu
    this.onError = onError
    this.index = 0
    this.buttons = rivals.map((r, i) => {
      const button = document.createElement('button')
      button.style.setProperty('--color', r.color)
      const diamond = document.createElement('i')
      const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const use = document.createElementNS(mark.namespaceURI, 'use')
      use.setAttribute('href', '#ic-flag')
      mark.append(use)
      mark.setAttribute('aria-hidden', true)
      button.append(diamond, r.name, mark)
      button.onclick = () => this.select(i)
      $('rivalList').append(button)
      return button
    })
  }

  update(grid, uploads, host, picked) {
    this.picked = picked
    this.host = host
    if (this.uploads !== uploads) {
      const selected = this.uploads?.[this.index - rivals.length]
      this.uploads = uploads
      for (const button of this.buttons.splice(rivals.length)) button.remove()
      for (const r of uploads) {
        const button = document.createElement('button')
        button.className = 'upload'
        button.textContent = r.id
        button.title = 'Lobby racer · ' + r.residues + ' residues'
        const index = this.buttons.length
        button.onclick = () => this.select(index)
        this.buttons.push(button)
        $('rivalList').append(button)
      }
      if (selected) {
        const i = uploads.findIndex(r => r.version === selected.version)
        this.index = i < 0 ? 0 : rivals.length + i
      }
      if (this.active) this.select(this.index)
    }
    $('removeProtein').hidden = !host || this.index < rivals.length
    $('rivalCount').textContent = grid.length + ' on the grid'
    this.buttons.forEach((b, i) => {
      if (i >= rivals.length) return
      const active = grid.includes(i)
      b.classList.toggle('on-grid', active)
      b.setAttribute('aria-label', rivals[i].name + (active ? ' · On the grid' : ' · Reserve'))
    })
  }

  open(index = this.index) {
    this.active = true
    this.previousSpin = this.menu.spin
    this.select(index)
    this.buttons[index].scrollIntoView({ block: 'nearest' })
  }

  select(index) {
    const protein = this.uploads[index - rivals.length]
    const r = protein ? { ...protein, name: protein.id, jet: this.picked.jet, buffer: this.picked.buffer } : rivals[index]
    $('removeProtein').hidden = !protein || !this.host
    $('useRival').textContent = protein ? 'Use racer' : 'Use setup'
    this.index = index
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === index))
    $('rivalCard').style.setProperty('--color', r.color)
    $('rivalName').textContent = r.name
    $('rivalPdb').textContent = protein ? 'Lobby upload #' + r.version : r.id + (r.chains.length === 1 ? ' · Chain ' : ' · Chains ') + r.chains
    $('rivalNote').textContent = protein
      ? r.residues + ' residues · ' + r.helix + ' helix · ' + r.sheet + ' sheet. Keeps your current jets and buffer.'
      : [r.note, highlights[r.id]].filter(Boolean).join(' ')
    $('rivalJet').querySelector('use').setAttribute('href', '#jet-' + r.jet)
    $('rivalJet').style.color = jets[r.jet].color
    $('rivalJetName').textContent = jets[r.jet].name
    const buffer = buffers[r.buffer]
    $('rivalBufferName').textContent = buffer.name
    moleculeIcon($('rivalBuffer'), buffer.molecule)
    this.menu.spin = 0
    this.menu.show(0, r.jet, r.buffer, protein ? undefined : index, protein).catch(this.onError)
  }

  close() {
    this.active = false
    this.menu.spin = this.previousSpin
  }
}
