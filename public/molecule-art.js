import { Vector3 } from 'three'
import { atomColor, molecules, sticks } from './chemistry.js'

// The synthases and road pickups share the CCD geometry. Thicken the
// distant bonds so that two phosphates still read separately at speed.
export function molecule(b, code, scale, bondColor, distant = false, tint) {
  sticks(code, (a, c, order) => {
    const r = scale * (order === 1 ? 0.2 : 0.105) * (distant ? 1.55 : 1)
    b.rod(bondColor, new Vector3(...a).multiplyScalar(scale), new Vector3(...c).multiplyScalar(scale), r, r, 6)
  })
  for (const [name, x, y, z] of molecules[code].atoms) {
    const r = (name[0] === 'P' ? 0.62 : 0.51) * scale * (distant ? 1.24 : 1)
    b.ball(tint ?? atomColor(code, name), x * scale, y * scale, z * scale, r, r, r, distant ? 0 : 1)
  }
}
