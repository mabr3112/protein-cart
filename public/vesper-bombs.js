import * as T from 'three'
import { Batch, halo, rot, unlit } from './art.js'
import { band, lathe, local, ring } from './environments/forms.js'
import { makeFrame, smooth, TAU } from './track.js'
import { bombRadius, FALL_SECONDS } from './vesper.js'

const iron = '#201c32', brass = '#ffc66a', red = '#b12b26', hot = '#ff3815', flare = '#fff08e'
const v = local()
const frame = makeFrame(), bay = makeFrame()

function mine() {
  const b = new Batch(), lights = new Batch(unlit)
  lathe(b, v, 10, [[-2.7, 0.62, brass], [-2.32, 1, red], [-1.12, 2.03, iron],
    [0.26, 2.32, brass], [0.56, 2.27, red], [1.32, 1.91, iron], [1.97, 1.02, brass],
    [2.28, 1.12, iron]])
  lights.rod(hot, v(0, -0.86), v(0, -0.32), 2.17, 2.27, 10)
  lights.rod(flare, v(0, -0.65), v(0, -0.5), 2.27, 2.29, 10)
  for (let i = 0; i < 4; i++) {
    const turn = rot(0, i * TAU / 4, 0)
    const p = local(0, 0, 0, 1, turn)
    b.rod(iron, p(1.34, 0.6), p(2.94, 2.76), 0.76, 0.35, 4)
    b.rod(brass, p(2.94, 2.76), p(2.76, 1.21), 0.35, 0.45, 5)
    lights.rod(hot, p(2.76, 1.2), p(2.76, 0.26), 0.45, 0.06, 5)
  }
  const body = b.mesh()
  body.add(lights.mesh(), halo(hot, 13))
  return body
}

function circle(b, r, width, y, color) {
  const rim = scale => ring(24, a => v(scale * Math.sin(a), y, scale * Math.cos(a)))
  band(b, rim(r), rim(r - width), color)
}

// The outer ring marks the true edge. The inner ring closes as the
// bomb falls. Both sit just above the sheet, in its local frame.
function target() {
  const b = new Batch(unlit)
  circle(b, 1.02, 0.16, 0, iron)
  circle(b, 0.98, 0.087, 0.009, hot)
  for (let i = 0; i < 8; i++) {
    const p = local(0, 0.017, 0, 1, rot(0, i * TAU / 8, 0))
    b.tri(p(-0.15, 0, 0.98), p(0.15, 0, 0.98), p(0, 0, 0.59), flare)
  }
  for (const sign of [-1, 1]) b.box(red, 0, 0, 0, 0.85, 0.02, 0.16, rot(0, sign * TAU / 8, 0))
  const countdown = new Batch(unlit)
  circle(countdown, 1, 0.091, 0.04, flare)
  const mark = b.mesh()
  mark.add(countdown.mesh())
  return mark
}

function fireball() {
  const b = new Batch(unlit), sparks = new Batch(unlit)
  // Layer a yellow-white core inside the broken red rim. Broad facets
  // keep it legible against a gold road even at the far end of the run.
  lathe(b, v, 9, [[-0.1, 0.92, '#c52919'], [0.19, 0.97, hot], [0.39, 0.8, '#ff7621'],
    [0.51, 0.74, '#ffb333'], [0.7, 0.56, flare], [0.91, 0.28, '#fffddc']])
  for (let i = 0; i < 9; i++) {
    const p = local(0, 0, 0, 1, rot(0, i * TAU / 9, 0))
    const h = 0.54 + 0.28 * (i % 3)
    b.rod(i % 2 ? '#ff9425' : '#ff6016', p(0.5, 0.03), p(0.78, h), 0.51, 0.027, 5)
    b.rod(flare, p(0.68, 0.02), p(0.89, h * 0.61), 0.33, 0.01, 4)
    sparks.rod(i % 2 ? hot : flare, p(0.63, h * 1.1), p(1.17, h * 1.63), 0.09, 0.042, 4)
  }
  circle(b, 1, 0.05, 0.03, flare)
  const shock = new Batch(unlit)
  circle(shock, 1, 0.056, 0.06, flare)
  const fire = b.mesh()
  fire.add(halo('#ff6e11', 4.7))
  const group = new T.Group()
  group.add(fire, sparks.mesh(), shock.mesh())
  return group
}

export class BombField extends T.Group {
  update(track, bombs, time) {
    for (const model of this.children) model.visible = false
    let index = 0
    for (const b of bombs) {
      if (time < b.drop - 0.55) continue
      let model = this.children[index++]
      if (!model) {
        model = this.children.length ? this.children[0].clone() : new T.Group().add(target(), mine(), fireball())
        this.add(model)
      }
      const [mark, shell, blast] = model.children
      const age = time - b.hit
      track.frame(b.d, b.x, 0.18, frame)
      model.visible = true
      model.position.copy(frame.pos)
      model.quaternion.copy(frame.rotation)
      shell.visible = time >= b.drop && age < 0
      mark.visible = age < 0
      blast.visible = age >= 0
      if (age < 0) {
        mark.scale.setScalar(b.radius)
        mark.rotation.y = -1.6 * age
        mark.children[0].scale.setScalar(0.09 + 0.92 * Math.min(1, -age / FALL_SECONDS))
        if (!shell.visible) continue
        // Start in the actual release bay, even if the sheet curves.
        track.frame(b.origin, b.bay * 9, b.height - 14, bay)
        bay.pos.addScaledVector(bay.forward, b.d - b.origin)
        const f = (time - b.drop) / FALL_SECONDS
        shell.position.copy(bay.pos).sub(frame.pos).applyQuaternion(frame.rotation.invert())
          .lerp(v(0, 2.42), f * (0.32 + 0.68 * f))
        shell.rotation.set(0.14 * Math.sin(7 * age), 4 * age, 0.27 * Math.cos(5 * age))
        shell.children[1].scale.setScalar(14 + 5 * Math.sin(age * 20))
      } else {
        const [fire, sparks, wave] = blast.children
        const r = bombRadius(b, time)
        const flash = smooth(0.57, 0, age)
        const pulse = 0.51 + 0.08 * Math.cos(21 * age) + 1.22 * flash
        fire.scale.set(r, r * pulse, r)
        fire.rotation.y = age * 3.2
        fire.children[0].position.y = 0.47
        sparks.visible = wave.visible = age < 0.57
        sparks.scale.setScalar(r * (0.6 + 1.53 * age))
        sparks.rotation.y = age * 0.48
        sparks.position.y = -31 * age * age
        wave.scale.setScalar(b.radius * smooth(0, 0.57, age) * 1.67)
      }
    }
  }
}
