import * as T from 'three'
import { glow, illuminate, radialTexture, rng } from './art.js'
import { Sky, Landscape, outcrops, environments } from './scenery.js'
import { kart } from './karts.js'
import { Road } from './road.js'
import { Pickups, Sparks } from './pickups.js'
import { CombatFX, shieldBubble } from './combat-fx.js'
import { makeFrame, clamp, smooth } from './track.js'
import { COUNTDOWN, DRIFT_TIME, FINISH_FLIGHT, KART_SCALE, boostLevel, driftStage, finishSpeed, jumpHeight, jumpTime } from './race.js'
import { Flyover } from './flyover.js'
import { Mirror } from './mirror.js'

const V = T.Vector3
const frame = makeFrame(), eyes = makeFrame(), target = makeFrame()
const point = new V(), trail = new V()
const shadeTexture = radialTexture([[0, '#fff'], [0.58, '#fff9'], [1, '#fff0']])
const shadeGeo = new T.PlaneGeometry(4.5, 3.5).rotateX(-Math.PI / 2)
const shadeMat = new T.MeshBasicMaterial({ color: 0x0d113f, transparent: true, opacity: 0.67,
  map: shadeTexture, depthWrite: false })

// On some folds an earlier strand crosses the launch path past the arch.
// Check once per course, starting just beyond the end of the asphalt.
function clearRunway(track) {
  for (let d = 24; d <= 320; d += 8) {
    track.frame(track.length + d, 0, 0, frame)
    if (!track.hasSpace(frame.pos, 36, track.length, 75)) return d
  }
  return Infinity
}

function speedLines() {
  const rand = rng(33)
  const verts = []
  for (let i = 0; i < 95; i++) {
    const theta = rand() * Math.PI * 2, depth = 1 + rand() * 4
    const x = Math.cos(theta) * depth * 1.22, y = Math.sin(theta) * depth * 0.78
    verts.push(x, y, -depth, x, y, -depth * (1.15 + rand() * 0.34))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  const lines = new T.LineSegments(geo, new T.LineBasicMaterial({
    transparent: true, opacity: 0.42, depthTest: false, depthWrite: false, fog: false,
  }))
  lines.renderOrder = 8
  lines.frustumCulled = false
  return lines
}

export class World {
  constructor(track) {
    this.track = track
    this.runway = clearRunway(track)
    this.scene = new T.Scene()
    this.scene.fog = new T.FogExp2(track.theme.fog, 0.0043)
    this.camera = new T.PerspectiveCamera(63, 1, 0.23, 640)
    this.mirror = new Mirror()
    this.distant = new T.Scene()
    this.horizon = new T.PerspectiveCamera(53, 1, 0.1, 175)
    this.distant.fog = new T.FogExp2(track.theme.farFog, 0.012)
    this.scenery = new Landscape(track.theme)
    this.sky = new Sky(track.theme)
    this.distant.add(this.sky, this.scenery)
    illuminate(this.distant)
    this.road = new Road(track, environments[track.theme.id].road)
    this.pickups = new Pickups(this.track)
    this.sparks = new Sparks()
    this.combat = new CombatFX(track)
    this.outcrops = outcrops(track)
    this.scene.add(this.camera, this.road, this.outcrops, this.pickups.group, this.sparks.mesh, this.combat.group)
    // Rotate the rig with the driver, but keep its origin at the light
    // targets. Translating it would point all lights back at the fold center.
    this.lights = new T.Group()
    illuminate(this.lights)
    this.scene.add(this.lights)
    this.lines = speedLines()
    this.camera.add(this.lines)
    this.models = new Map()
    this.entries = []
  }

  async lineup(entries, me, labels) {
    this.clear()
    this.entries = entries
    const models = await Promise.all(entries.map(e => kart(e.car, e.jet, e.id !== me, e.buffer, e.rival, e.protein)))
    if (this.entries !== entries) {
      for (const model of models) model.userData.dispose()
      return
    }
    models.forEach((model, i) => {
      const entry = entries[i]
      model.scale.setScalar(KART_SCALE)
      const bubble = shieldBubble()
      model.add(bubble)
      const shadow = new T.Mesh(shadeGeo, shadeMat)
      const label = document.createElement('span')
      label.className = 'tag'
      label.textContent = entry.name
      label.hidden = true
      labels.append(label)
      this.scene.add(model, shadow)
      this.models.set(entry.id, { model, shadow, label, bubble, slide: 0 })
    })
  }

  clear() {
    this.flight?.dispose()
    this.flight = null
    this.entries = []
    this.following = null
    this.combat.bursts.length = 0
    for (const { model, shadow, label, bubble } of this.models.values()) {
      label.remove()
      bubble.material.dispose()
      this.scene.remove(model, shadow)
      model.userData.dispose()
    }
    this.models.clear()
  }

  // The host can replace the custom course without refreshing the tab.
  dispose() {
    this.clear()
    this.mirror.dispose()
    const resources = new Set([this.road.lamp])
    for (const scene of [this.scene, this.distant]) {
      scene.traverse(obj => {
        if (obj.isInstancedMesh) resources.add(obj)
        if (obj.geometry && !obj.geometry.userData.shared) resources.add(obj.geometry)
        if (obj.material && !obj.material.userData.shared) {
          resources.add(obj.material)
          const map = obj.material.map
          if (map?.isCanvasTexture && map !== glow) resources.add(map)
        }
      })
    }
    for (const resource of resources) resource.dispose()
  }

  render(renderer, t, dt, race, focus) {
    const { camera, track, horizon } = this
    const { racers, hidden, shots, slicks, time } = race
    const flying = time < -COUNTDOWN
    if (flying) this.flight ??= new Flyover(track)
    else if (this.flight) {
      this.flight.dispose()
      this.flight = null
    }
    const aspect = innerWidth / innerHeight
    const boost = boostLevel(focus, time)
    const departure = focus.finish ? smooth(0, 0.86, time - focus.finish) : 0
    const fovTarget = 59 + 6 * (focus.v / 55) + 8 * boost + (aspect < 1 ? 12 : 0)
    camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 6)
    camera.aspect = horizon.aspect = aspect
    camera.updateProjectionMatrix()
    horizon.updateProjectionMatrix()
    // Frame both lanes around the countdown, then settle behind the driver.
    const grid = racers.length > 1 ? smooth(1, 0, time) : 0
    const d = focus.d, x = focus.x * (1 - grid)
    const refresh = !flying && this.mirror.due(t, focus)
    const section = track.section(d)
    const tube = track.sample(d, 'tube')
    const lift = jumpHeight(focus) * (1 - departure)
    const distance = 9.8 + (aspect < 1 ? 3.6 : 0)
    track.frame(d - distance, x * 0.89, 5.55, eyes)
    track.frame(d + 9.8, x, 0.94, target)
    track.frame(d, x, 0, frame)
    // Looking down the tangent keeps the pilot centered on a cylinder. On
    // bends, borrow some of the path ahead so drivers can anticipate turns.
    const strength = Math.min(1, (aspect < 1 ? 0.57 : 0.32) + 2.2 * section.tube)
    point.copy(frame.pos).addScaledVector(frame.forward, -distance).addScaledVector(frame.up, 5.55)
    camera.position.copy(eyes.pos).lerp(point, strength)
    point.copy(frame.pos).addScaledVector(frame.forward, 9.8).addScaledVector(frame.up, 0.94)
    target.pos.lerp(point, strength)
    if (grid) {
      camera.position.addScaledVector(frame.up, 2.75 * grid)
      target.pos.addScaledVector(frame.up, -0.84 * grid)
    }
    const look = Math.sin(focus.yaw) * (1 - 0.8 * section.tube) * (1 - departure)
    camera.position.addScaledVector(frame.right, -look * 3.2)
    target.pos.addScaledVector(frame.right, look * 3)
    camera.position.addScaledVector(frame.up, lift * (focus.stun ? 0.64 : 0.39))
    target.pos.addScaledVector(frame.up, lift * (focus.stun ? 0.63 : 0.27))
    if (departure) {
      // Let the camera coast up to the arch and look out along the jets.
      camera.position.addScaledVector(frame.forward, 4.3 * departure)
      target.pos.addScaledVector(frame.up, 5.7 * departure)
    }
    // At a helix lip the straight chase line can cut through the pavement
    // behind the kart. Follow the surface from closer in as it uncurls.
    // Move the aim point in the opposite direction to keep the kart in view.
    const behind = d - distance
    const drop = track.sample(behind, 'lift') - track.sample(d, 'lift')
    const opening = track.sample(behind, 'tube') - tube
    const across = Math.abs(x) / section.span
    const pull = Math.max(smooth(2, 5, drop), smooth(0, 0.15, opening) * smooth(0.04, 0.52, across))
    if (pull > 0) {
      track.frame(d - distance / 2, x * 0.9, 6.4 + lift * 0.39, eyes)
      point.subVectors(eyes.pos, camera.position).multiplyScalar(pull)
      camera.position.add(point)
      target.pos.sub(point)
    }
    // Dampen rapid roll in the local cross-section. Limit the lag so the
    // floor always stays under the kart, even on the way out of a tunnel.
    let lag = 0
    if (tube && this.following === focus.id && Math.abs(d - this.lastD) < 14) {
      const angle = Math.atan2(camera.up.dot(frame.right), camera.up.dot(frame.up))
      lag = clamp(angle * Math.exp(-dt * 19), -0.18, 0.18) * tube
    }
    this.following = focus.id
    this.lastD = d
    camera.up.copy(frame.up).addScaledVector(frame.right, Math.tan(lag)).normalize()
    camera.lookAt(target.pos)
    camera.rotateZ(-clamp(focus.vx * 0.005, -0.07, 0.07) * (1 - 0.7 * tube))
    camera.updateMatrixWorld()
    const viewCamera = flying ? this.flight.view(camera, time) : camera
    this.lights.quaternion.copy(viewCamera.quaternion)
    if (flying) this.road.sign.visible = false
    this.road.update(d, flying ? null : camera)
    this.outcrops.update?.(viewCamera.position)
    this.scenery.rotation.z = clamp(-section.bend * 4 - focus.vx * 0.01, -0.23, 0.23)
    this.scenery.position.x = frame.forward.x * 5 + Math.sin(d / 225) * 10
    this.scenery.position.y = 1.6 + frame.forward.y * 2.4 + Math.sin(d / 186) * 2.6
    this.scenery.update(t, aspect)
    this.sky.update(aspect, -this.scenery.position.x / 15)
    this.lines.visible = !!boost
    this.lines.position.z = (t * 5 % 1) * 0.2
    this.lines.material.opacity = (0.3 + Math.sin(t * 24) * 0.14) * boost
    this.pickups.update(d, t, hidden, shots, slicks, time)
    this.combat.update(d, t, shots, racers)
    for (const [id, view] of this.models) {
      const { model, label, shadow, bubble } = view
      const p = racers.find(r => r.id === id)
      const age = p?.finish ? Math.max(0, time - p.finish) : 0
      const visible = !!p && (this.flight?.showRearRows || p.d > d - 3.65) && p.d < d + 205 && age < FINISH_FLIGHT
      view.rear = refresh && !!p && p !== focus && !p.finish && !p.fall && p.d <= d && p.d > d - 155
      model.visible = visible
      shadow.visible = visible && !p.fall && !p.finish
      label.hidden = true
      if (!visible && !view.rear) continue
      bubble.visible = !!p.barrier && !p.finish
      if (p.barrier) {
        bubble.material.uniforms.time.value = t
        bubble.material.uniforms.power.value = p.weak ? 0 : 0.62 + 0.38 * p.blocks / 3
      }
      const drop = p.fall > 0 ? 1.15 - p.fall : 0
      const bob = Math.sin(t * 3.6 + id) * 0.088
      if (p.finish) {
        // Keep scoring and map distance at the line. Track.frame extends the
        // final tangent into open space, so even a curved finish flies clear.
        const climb = age * age * (2.6 + 4.5 * age)
        const settle = 1 - smooth(0, 0.42, age)
        // With constant acceleration, the halfway speed is the mean speed.
        const distance = age * finishSpeed(p, age / 2)
        track.frame(p.d + distance, p.x, 1.27 + jumpHeight(p) * settle + climb, frame)
        model.position.copy(frame.pos)
        model.quaternion.copy(frame.rotation)
        model.rotateY(-p.yaw * settle)
        model.rotateX(0.19 * smooth(0, 0.95, age))
        model.rotateZ(Math.sin(age * 4) * 0.19)
        let scale = KART_SCALE * smooth(FINISH_FLIGHT, 1, age)
        const beyond = distance - this.runway
        if (beyond > 0) {
          // Keep the jets in front of the crossing strand. Move along the
          // sightline and scale equally to preserve the projected flight.
          const depth = point.subVectors(frame.pos, camera.position).dot(frame.forward)
          if (depth > beyond) {
            const pull = (beyond / depth) * (beyond / (beyond + 8))
            model.position.lerp(camera.position, pull)
            scale *= 1 - pull
          }
        }
        model.scale.setScalar(scale)
        model.userData.update(t, 1.3, 1, 0, true, settle)
        view.slide = view.burst = 0
        continue
      }
      track.frame(p.d, p.x, 0, frame)
      // Pop into the slide, swing the tail out and bank the inside jet low.
      // This pose follows the original drift side even while countersteering.
      const side = p.drift ? p.driftSide : 0
      view.slide += (side - view.slide) * (1 - Math.exp(-dt * (side ? 14 : 19)))
      view.stage = driftStage(p.drift) || (!side && p.mini > 0.45 ? p.miniStage : 0)
      view.burst = p.miniStage === 2 ? p.mini / DRIFT_TIME : 0
      const slide = view.slide
      const pop = p.drift < 11 ? Math.sin(Math.PI * p.drift / 11) : 0
      const tumble = p.stun ? 1 - p.stun / p.stunDuration : 0
      const height = jumpHeight(p) + 0.38 * pop
      point.copy(frame.pos).addScaledVector(frame.up, 1.27 + height + bob - 13 * drop * drop)
      model.position.copy(point).addScaledVector(frame.right, Math.sign(p.x) * drop * 3)
      model.quaternion.copy(frame.rotation)
      // The cylinder already rolls the whole kart. Avoid banking it twice.
      const barrel = track.sample(p.d, 'tube')
      const ease = Math.abs(p.d - view.lastD) < 14 ? barrel * Math.exp(-dt * 22) : 0
      const bank = (p.vx + p.shove) * (0.022 - 0.014 * Math.abs(slide))
      const lean = clamp(bank, -0.52, 0.52) * (1 - barrel * 0.56) + slide * (0.29 + pop * 0.19)
      view.lastD = p.d
      view.yaw = p.yaw + ((view.yaw ?? p.yaw) - p.yaw) * ease
      view.lean = lean + ((view.lean ?? lean) - lean) * ease
      model.rotateY(-view.yaw - slide * (0.52 + pop * 0.13) + (p.slip ? Math.sin(t * 18) * 0.65 : 0))
      model.rotateZ(-clamp(view.lean, -0.52, 0.52) + drop * 5 + (p.hit > 1 ? Math.cos(t * 25) * 0.19 : 0))
      model.rotateX(Math.sin(t * 2.7 + id) * 0.026 - drop - Math.sin(p.jump / jumpTime(p) * Math.PI * 2) * 0.21 + pop * 0.14)
      if (tumble) {
        const spin = tumble * (1.45 - 0.45 * tumble)
        model.rotateX(Math.PI * 2 * spin)
        model.rotateZ(Math.PI * 4 * spin)
      }
      model.userData.update(t, p.v / 58, boostLevel(p), slide, view.stage === 2, view.burst)
      shadow.position.copy(frame.pos).addScaledVector(frame.up, 0.24)
      shadow.scale.setScalar(KART_SCALE * Math.max(0.24, 1 - 0.1 * height))
      shadow.quaternion.copy(frame.rotation)
      shadow.rotateY(-view.yaw - slide * 0.52)
      if (p.shield && !p.hit && Math.floor(t * 13) % 4 === 0) model.visible = view.rear = false
      if (!flying && p.id !== focus.id && p.d >= d - 1.8 && p.d < d + 70 && !p.fall) {
        // On the grid, a tag above one kart covers the next kart in its lane.
        const side = time < 0 ? Math.sign(p.x) : 0
        trail.copy(model.position)
        if (side) trail.addScaledVector(frame.right, side * 1.45)
        else trail.addScaledVector(frame.up, 2.05 * KART_SCALE)
        trail.project(camera)
        if (trail.z < 1 && trail.z > 0 && Math.abs(trail.x) < 1 && Math.abs(trail.y) < 0.9) {
          label.hidden = false
          const anchor = side < 0 ? '-100%,-50%' : side > 0 ? '0,-50%' : '-50%,-100%'
          label.style.transform = 'translate(' + anchor + ') translate(' +
            Math.round((1 + trail.x) * innerWidth / 2) + 'px,' + Math.round((1 - trail.y) * innerHeight / 2) + 'px)'
        }
      }
    }
    this.sparks.update(this.models, t)
    renderer.autoClear = false
    if (flying) this.flight.render(renderer, this)
    else {
      renderer.clear()
      renderer.render(this.distant, horizon)
      renderer.clearDepth()
      renderer.render(this.scene, camera)
      if (refresh) this.mirror.capture(renderer, this, focus, t)
      this.mirror.draw(renderer)
    }
    renderer.autoClear = true
  }
}
