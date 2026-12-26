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
  '1EZG': 'This beetle protein winds into a short β-helix. The gold disulfide bridges hold its turns together.',
  '2POL': 'Two matching chains close around DNA like a bracelet. The ring helps a polymerase stay on the strand.',
  '1J4N': 'Water passes through a narrow pore in the middle of this membrane protein. Try turning it end on.',
  '1HK0': 'Two similar domains sit side by side in this human lens protein. Both are packed with β-sheets.',
  '1AVD': 'This egg-white protein holds biotin deep in a barrel of β-strands. Look for the small molecule inside.',
  '1TBG': 'Seven blades form a β-propeller. A second, smaller chain curls around the rim of this visual signaling protein.',
  '1FHA': 'This bundle of helices is one of 24 pieces of a hollow cage that stores iron.',
  '1U19': 'Seven helices surround retinal. Light changes the shape of retinal and starts a signal in the eye.',
  '1SMD': 'This enzyme in saliva starts breaking down starch. Its large central domain wraps helices around a barrel.',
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
