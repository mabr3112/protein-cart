import { moleculeIcon } from './chemistry.js'
import { buffers, jets } from './race.js'
import { rivals } from './rivals.js'

const $ = id => document.getElementById(id)
const facts = {
  '1GFL': 'A barrel of eleven β-strands shelters the part of this jellyfish protein that glows green.',
  '2HHB': 'Four chains, four hemes. Each heme can carry one oxygen molecule through the blood.',
  '4INS': 'Two small chains form this hormone that helps control blood sugar. The gold links are disulfide bridges.',
  '1UBQ': 'Just 76 residues long, ubiquitin can tag other proteins for recycling.',
  '1CLL': 'The four bright blue dots are calcium ions. Calmodulin senses calcium signals inside cells.',
  '2VB1': 'Found in egg white and tears, lysozyme cuts through the sugar chains in bacterial cell walls.',
  '1MBN': 'This muscle protein stores oxygen with a single heme. The structure comes from a sperm whale.',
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

  update(count) {
    $('rivalCount').textContent = count + ' on the grid'
    this.buttons.forEach((b, i) => {
      b.classList.toggle('on-grid', i < count)
      b.setAttribute('aria-label', rivals[i].name + (i < count ? ' · On the grid' : ' · Reserve'))
    })
  }

  open() {
    this.active = true
    this.previousSpin = this.menu.spin
    this.select(this.index)
  }

  select(index) {
    const r = rivals[index]
    this.index = index
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === index))
    $('rivalCard').style.setProperty('--color', r.color)
    $('rivalName').textContent = r.name
    $('rivalPdb').textContent = r.id + (r.chains.length === 1 ? ' · Chain ' : ' · Chains ') + r.chains
    $('rivalNote').textContent = facts[r.id]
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
