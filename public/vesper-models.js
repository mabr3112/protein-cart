import { Batch, rot, unlit } from './art.js'
import { band, cap, lathe, local } from './environments/forms.js'

const iron = '#181c34', steel = '#53658b', rim = '#98afc4', jade = '#288c8b'
const copper = '#b5643f', brass = '#efb972', bone = '#f2e3bf', red = '#b73d30'
const lamp = '#ffdb8d', ion = '#67faff', ember = '#ff5327'
const v = local()

// Nose along +Z. Stitch chamfered sections together, with a different
// paint on the bevels, rather than stretching flat wing triangles.
function hull(b, p, sections, trim) {
  let prev
  for (const [i, [z, w, h, color, y = 0]] of sections.entries()) {
    const rim = [[-0.64, 1], [0.64, 1], [1, 0.48], [1, -0.48],
      [0.64, -1], [-0.64, -1], [-1, -0.48], [-1, 0.48]].map(([u, a]) => p(u * w, y + a * h, z))
    if (i === 0 || i === sections.length - 1) cap(b, rim, p(0, y, z), color)
    if (prev) band(b, prev, rim, k => k % 2 && trim ? trim : sections[i - 1][3])
    prev = rim
  }
}

function engine(b, light, x, y, z, size, length) {
  const p = local(x, y, z, size)
  lathe(b, (u, w, h) => p(u, h, w), 8, [
    [-0.7, 0.96, copper], [-0.44, 1, iron], [0.25, 0.84, jade],
    [0.48, 1.09, steel], [2, 1.06, copper], [2.26, 0.83, iron],
  ])
  light.rod('#1c9dff', p(0, 0, -0.75), p(0, 0, -length), size * 0.82, 0, 7)
  light.rod(ion, p(0, 0, -0.8), p(0, 0, -length * 0.63), size * 0.87, size * 0.14, 7)
  light.rod('#eeffff', p(0, 0, -0.82), p(0, 0, -length * 0.36), size * 0.92, size * 0.31, 7)
}

function lens(b, light, x, y, z, r, color) {
  const p = local(x, y, z, r)
  b.rod(iron, p(0, 0, -0.7), p(), r * 1.16, r, 8)
  b.rod(brass, p(), p(0, 0, 0.17), r, r * 0.89, 8)
  light.rod(color, p(0, 0, 0.18), p(0, 0, 0.32), r * 0.82, r * 0.69, 8)
  light.ball('#fff8c2', x, y, z + r * 0.31, r * 0.38, r * 0.38, r * 0.31, 0)
}

function model(b, lights, name) {
  const mesh = b.mesh()
  mesh.name = name
  mesh.add(lights.mesh())
  return mesh
}

export const escorts = ['Kestrel', 'Mantis', 'Badger']
export const carriers = ['Pike', 'Hammerhead', 'Dreadnought']

export function courier(type) {
  const b = new Batch(), lights = new Batch(unlit)
  const paint = [red, jade, steel][type], accent = [bone, brass, copper][type]
  const eye = [ion, '#ff762a', '#ff3824'][type]
  const nose = [6.8, 3.8, 5][type]
  hull(b, v, [[-5, 1.3, 1.1, steel], [-2.7, 2.2, 1.6, paint], [1.4, 1.83, 1.37, paint],
    [nose - 1, type ? 1.5 : 0.91, 0.83, accent, -0.35], [nose, type ? 1.36 : 0.65, 0.66, iron, -0.4]], iron)
  // Recessed cockpit with a continuous luminous windscreen.
  const cockpit = local(0, 1.25, 0)
  hull(b, cockpit, [[-3.1, 0.83, 0.28, accent], [-1.6, 1.25, 1.08, iron],
    [1, 1.18, 0.98, '#193259'], [2.65, 0.66, 0.34, iron, -0.37]])
  hull(lights, cockpit, [[1.13, 1.18, 0.22, eye, 0.39], [2.31, 0.93, 0.17, eye, 0.09],
    [2.72, 0.64, 0.13, eye, -0.11]])
  for (const s of [-1, 1]) {
    const p = (x, y, z) => v(s * x, y, z)
    b.rod(brass, p(1.05, 0, nose - 1.6), p(0.65, -0.23, nose), 0.16, 0.07, 5)
    if (type === 0) {
      // Swept red shoulders and two canted rudders on the engine pods.
      hull(b, (z, y, x) => p(x, y, z + 1.6 - x * 0.55), [[1.1, 3.6, 0.94, red], [3.3, 3, 0.69, red, -0.23],
        [6.1, 1.14, 0.47, bone, 0.37], [6.65, 0.87, 0.45, iron, 0.53]], copper)
      const fin = (x, z, y) => p(2.62 + x + y * 0.35, y, z - 2.3 - y * 0.63)
      hull(b, fin, [[0, 0.42, 2.25, red], [2.98, 0.23, 0.91, bone], [3.41, 0.19, 0.78, iron]])
      engine(b, lights, s * 2.5, -0.2, -4.55, 1.28, 6.2)
      b.rod(iron, p(5.52, 0.25, -2.35), p(5.52, 0.25, 1.75), 0.54, 0.38, 6)
      lens(b, lights, s * 5.52, 0.25, 1.78, 0.37, eye)
    } else if (type === 1) {
      // Inverted gull wings end in forward-swept armored mandibles.
      b.rod(steel, p(0.66, 0, -1.7), p(4.5, 1.06, -1.7), 2.04, 1.45, 6)
      hull(b, local(s * 4.12), [[-4.1, 1.26, 1.26, jade, 0.88], [-1.6, 1.94, 1.58, jade, 0.86],
        [2, 1.54, 1.31, brass, 0.33], [2.5, 1.43, 1.2, iron, 0.15], [6.6, 0.75, 0.71, copper, -1]], steel)
      b.rod(brass, p(4.36, -0.45, 2), p(2.94, -1.62, 7.72), 0.59, 0.08, 5)
      lens(b, lights, s * 4.12, -1, 6.7, 0.64, eye)
      engine(b, lights, s * 4.15, 0.83, -4.6, 1.52, 5.1)
    } else {
      // Boxy four-engine gunship, ribbed side plates and twin chin guns.
      hull(b, local(s * 3.38), [[-4.74, 1.85, 1.93, steel], [-2, 2.3, 2.33, steel],
        [1.75, 2.03, 1.8, copper], [2.31, 1.96, 1.69, iron], [3.05, 1.75, 1.53, iron]], '#323e5b')
      for (let j = 0; j < 3; j++) {
        const z = j * 1.34 - 2.8
        b.box(j === 1 ? copper : steel, s * 5.4, 0, z, 1, 2.8, 1.1, rot(0.23, 0, 0))
        lights.box(ember, s * 5.94, 0, z, 0.08, 1.5, 0.34, rot(0.23, 0, 0))
      }
      for (const y of [-1, 1]) engine(b, lights, s * 3.4, y, -5.42, 1, 6.4)
      b.rod(steel, p(3.35, -0.63, 2.3), p(3.35, -0.63, 5.6), 0.99, 0.7)
      lens(b, lights, s * 3.35, -0.63, 5.6, 0.74, eye)
      lights.box(lamp, s * 3.38, 0.78, 3.1, 2.26, 0.28, 0.17)
    }
  }
  if (type === 1) engine(b, lights, 0, 0, -5.31, 1.37, 6.7)
  lens(b, lights, 0, -0.42, nose + 0.08, 0.49, eye)
  return model(b, lights, escorts[type])
}

// A stepped watchtower and beacon. The carriers share the station's
// oxidized roofs, brasswork and warm strips of cabin lights.
function tower(b, lights, x, y, z, s, paint) {
  const p = local(x, y, z, s)
  lathe(b, p, 8, [[0, 10, iron], [4, 9.5, copper], [5, 9.4, paint], [9, 6, iron],
    [10, 7.5, brass], [11, 7.5, steel], [14, 4.1, paint], [22, 1.15, brass]], 1.4)
  lights.rod(lamp, p(0, 8), p(0, 9), 6.8 * s, 6.6 * s)
  b.rod(brass, p(0, 20), p(0, 29), 1.1 * s, 0.13 * s, 6)
  lights.ball(ember, x, y + 29 * s, z, s, s, s, 0)
}

export function carrier(type) {
  const b = new Batch(), lights = new Batch(unlit)
  const paint = [jade, '#57688a', '#81283b'][type]
  const eye = [ion, '#ff962c', '#ff3823'][type]
  const bow = [76, 46, 34][type]
  hull(b, v, [[-63, 12, 8, copper], [-57, 16, 10, steel], [-28, 17, 11, paint],
    [20, 15, 10, iron], [24, 15, 10, paint], [bow, type ? 12 : 3.2, type ? 8 : 3.6, iron]], '#323952')
  // Hammerhead keeps a flat armored deck between its forward guns and engines.
  if (type !== 1) tower(b, lights, 0, 8, -24, type === 2 ? 1.31 : 1, paint)
  for (const s of [-1, 1]) {
    const p = (x, y, z) => v(x * s, y, z)
    engine(b, lights, s * 7.8, 0.3, -64, 7.1, 7.4)
    if (type === 0) {
      // Long plated beak, backswept fins and two outboard engine booms.
      hull(b, (z, y, x) => p(x, y + 0.44 * x, z + 12 - x * 1.8),
        [[7, 37, 4.7, jade], [24, 19, 3.5, jade], [33, 11, 2.4, brass], [36, 9, 1.8, iron]], copper)
      b.rod(brass, p(13, 4, 36), p(1.7, 2.6, 79), 2.2, 0.42, 6)
      b.rod(copper, p(10, -6.8, 34), p(1.9, -3.4, 76), 2.6, 0.76, 6)
      for (let j = 0; j < 5; j++) {
        const a = 1 - j * 0.13
        b.rod(copper, p(14 * a, 3 * a, 31 + 8 * j), p(10 * a, -7 * a, 36 + 8 * j), 1.2, 1.12, 5)
      }
      hull(b, local(s * 22, -1), [[-51, 5.5, 6, jade], [-18, 5.2, 5, copper], [5, 2.7, 2.8, iron]])
      engine(b, lights, s * 22, -1, -56, 5.9, 6.4)
      lens(b, lights, s * 22, -1, 5, 2.56, eye)
    } else if (type === 1) {
      // A low, broad armored prow with four searchlights and two heavy guns.
      hull(b, (z, y, x) => p(x, y, z + 35), [[0, 14, 9, steel], [19, 15, 10, copper],
        [23, 16, 11, iron], [26, 16, 11, steel], [37, 12, 8, copper], [40, 10, 6, iron]], rim)
      b.box(iron, s * 20, 0, 49.6, 28, 6.7, 4)
      for (const x of [14, 26]) lens(b, lights, s * x, 0, 52.3, 3.65, eye)
      b.box(brass, s * 22, 9, 32, 11, 6, 14)
      for (const x of [20, 24]) b.rod(iron, p(x, 10, 36), p(x, 10, 58), 1.96, 1.41, 6)
      b.rod(steel, p(12, 0, -29), p(27, 0, -42), 14, 9, 8)
      for (const y of [-4.6, 4.6]) engine(b, lights, s * 25, y, -53, 5.2, 6.7)
    } else {
      // Twin flanking hulls frame a furnace. Stepped barbs break up the
      // silhouette along both sides, even looking directly up from the deck.
      hull(b, local(s * 21), [[-56, 8, 8, paint], [-39, 11, 12, iron], [5, 11, 11, paint],
        [34, 10, 11, copper], [39, 10, 11, paint], [62, 7, 8, iron], [70, 5, 5, copper, -3]], steel)
      tower(b, lights, s * 21, 9, -8, 0.7, paint)
      engine(b, lights, s * 21, 0, -58, 8.3, 5.8)
      lens(b, lights, s * 21, -3, 70, 4.42, eye)
      for (let i = 0; i < 6; i++) {
        const z = i * 14 - 38
        const plate = (x, y, u) => p(29 + x + y * 0.29, y, u + z)
        hull(b, plate, [[-8, 4, 8, paint], [0, 5, 10, iron], [6.8, 3.2, 8.4, copper], [10, 1, 6, steel]], copper)
        lights.rod(eye, p(33, 5, z + 5), p(30.8, -5, z + 4), 0.89, 0.55, 5)
      }
    }
    const x = type === 2 ? 20 : 14
    // Recessed gun decks, bands of ports, and ribbed belly armor.
    b.box(iron, s * x, -0.5, -12, 10, 6, 75)
    for (let j = 0; j < 12; j++) {
      const z = j * 6 - 45
      const h = type === 2 ? 10 : 7
      b.box(j % 3 ? steel : paint, s * x, -h, z, 7.7, 4.6, 5.4)
      b.box(copper, s * (x + 4.7), 0, z - 2, 1.7, 7.4, 1)
      for (const k of [-1, 1]) {
        lights.box(lamp, s * (x + 5.05), k * 1.1, z + 0.71, 0.26, 0.91, 3.42)
        lights.box(k === 1 ? eye : lamp, s * (x + k * 1.5), -h - 2.39, z, 1, 0.25, 3.84)
      }
    }
  }
  lens(b, lights, 0, 0, bow + 0.4, [3, 6.9, 10.1][type], eye)
  for (const x of [-9, 0, 9]) {
    const p = local(x, -8, 0)
    lathe(b, p, 8, [[-5.8, 3.8, copper], [-4, 4.36, steel], [1, 4.48, iron]], 1.5)
    lights.rod(ember, p(0, -5.9), p(0, -5.8), 3.25, 3.24)
    b.rod(iron, p(0, -6), p(0, -5.9), 2.43, 2.5)
  }
  return model(b, lights, carriers[type])
}
