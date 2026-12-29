import * as T from 'three'
import { courier, carrier } from './vesper-models.js'
import { smooth, TAU } from './track-math.js'
import { carrierFlight, escortFlight, placeCarrier, stationFleet } from './vesper.js'

const v = (x, y, z) => new T.Vector3(x, y, z)

// Place the ends of the route on the painted hub and illuminated lower
// quay. Undo the current crop so the boats meet the wheel even on a phone.
export class DockTraffic extends T.Group {
  constructor() {
    super()
    const boat = courier(stationFleet.escort)
    this.add(boat, boat.clone(), boat.clone(), boat.clone())
  }

  update({ sky, scenery, horizon }, time, dockType = stationFleet.dock) {
    scenery.moor(dockType)
    const crop = sky.material.uniforms.view.value
    const scale = 66 * Math.tan(horizon.fov * Math.PI / 360)
    const dock = (u, w) => v((2 * (u - crop.z) / crop.x - 1) * scale * horizon.aspect,
      (2 * (w - crop.w) / crop.y - 1) * scale, -66).applyQuaternion(horizon.quaternion)
    const hub = dock(0.3, 0.64), quay = dock(0.329, 0.395)
    const port = v(26.4, 0.95, -46.6).applyQuaternion(scenery.quaternion).add(scenery.position)
    for (const [i, boat] of this.children.entries()) {
      const out = i % 2 === 0
      const t = (time / (14 + i * 2) + 10 + i * 0.273) % 1
      const u = smooth(0, 0.95, t)
      const mooring = i < 2 ? hub : quay
      const a = out ? mooring : port, b = out ? port : mooring
      const bow = v(0, [11, 4, -5, 15][i], 13 + 3 * i)
      boat.position.lerpVectors(a, b, u).addScaledVector(bow, Math.sin(Math.PI * u))
      boat.lookAt(b.clone().sub(a).addScaledVector(bow, Math.PI * Math.cos(Math.PI * u)).add(boat.position))
      boat.rotateZ((out ? 1 : -1) * Math.sin(TAU * u + i) * 0.47)
      boat.scale.setScalar((0.16 + 0.09 * Math.sin(Math.PI * u)) * smooth(0, 0.11, t) * smooth(0.95, 0.83, t))
      boat.visible = boat.scale.x > 0.004
    }
  }
}

export function flyShips(group, track, passes, time) {
  for (const ship of group.children) ship.visible = false
  for (const pass of passes) {
    const { large, side, d, along, model: type = large ? stationFleet.carrier : stationFleet.escort } = pass
    const { height, across, lead } = large ? carrierFlight : escortFlight
    const age = time - pass.cross
    if (age < -lead || age > lead) continue
    const frame = track.frame(d)
    for (let i = 0; i < (large ? 1 : 2); i++) {
      let ship = group.children.find(s => !s.visible && s.userData.large === large && s.userData.type === type)
      if (!ship) {
        ship = large ? carrier(type) : courier(type)
        ship.userData.type = type
        ship.userData.large = large
        group.add(ship)
      }
      const t = age - i * 0.31
      ship.visible = true
      if (large) {
        placeCarrier(ship, frame, pass, t)
        continue
      }
      ship.position.copy(frame.pos).addScaledVector(frame.up, height + i * 4 + 4 * t * t)
        .addScaledVector(frame.right, side * across * t).addScaledVector(frame.forward, -along * t)
      ship.quaternion.copy(frame.rotation)
      ship.rotateY(Math.atan2(side * across, along))
      ship.rotateX(-Math.atan2(8 * t, Math.hypot(across, along)))
      ship.rotateZ(side * 0.49 * Math.cos(3 * t + i))
      ship.scale.setScalar(1.22)
    }
  }
}
