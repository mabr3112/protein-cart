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

  update(grid) {
    $('rivalCount').textContent = grid.length + ' on the grid'
    this.buttons.forEach((b, i) => {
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
    const r = rivals[index]
    this.index = index
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === index))
    $('rivalCard').style.setProperty('--color', r.color)
    $('rivalName').textContent = r.name
    $('rivalPdb').textContent = r.id + (r.chains.length === 1 ? ' · Chain ' : ' · Chains ') + r.chains
    $('rivalNote').textContent = [r.note, highlights[r.id]].filter(Boolean).join(' ')
    $('rivalJet').querySelector('use').setAttribute('href', '#jet-' + r.jet)
    $('rivalJet').style.color = jets[r.jet].color
    $('rivalJetName').textContent = jets[r.jet].name
    const buffer = buffers[r.buffer]
    $('rivalBufferName').textContent = buffer.name
    moleculeIcon($('rivalBuffer'), buffer.molecule)
    this.menu.spin = 0
    this.menu.show(r.car, r.jet, r.buffer, index).catch(this.onError)
  }

  close() {
    this.active = false
    this.menu.spin = this.previousSpin
  }
}
