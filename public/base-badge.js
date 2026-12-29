import { bases } from './polymerase.js'

// Keep active timers legible at a glance, even on a phone.
export function baseBadge(letter) {
  const { color, name } = bases[letter]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  canvas.setAttribute('aria-label', name)
  const c = canvas.getContext('2d')
  c.translate(128, 128)
  const hex = (r, fill) => {
    c.beginPath()
    for (let i = 0; i < 6; i++) c.lineTo(r * Math.sin(i * Math.PI / 3), -r * Math.cos(i * Math.PI / 3))
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  const shade = c.createLinearGradient(-18, -110, 30, 115)
  shade.addColorStop(0, '#fff')
  shade.addColorStop(0.35, color)
  shade.addColorStop(0.82, '#193454')
  shade.addColorStop(1, color)
  const ink = '#08182b'
  hex(128, ink)
  hex(124, shade)
  hex(112, ink)
  hex(106, color)
  c.save()
  c.clip()
  c.fillStyle = '#ffffff52'
  c.beginPath()
  c.moveTo(-100, -100)
  c.lineTo(100, -100)
  c.lineTo(100, -64)
  c.lineTo(-100, 26)
  c.fill()
  c.restore()
  c.font = 'italic 900 138px Heavy, Arial, sans-serif'
  c.textAlign = 'center'
  c.fillStyle = '#ffffffaa'
  c.fillText(letter, -4, 51)
  c.fillStyle = ink
  c.fillText(letter, -4, 46)
  return canvas
}
