import * as T from 'three'
import { Batch, halo, radialTexture, rng, rot, unlit } from './art.js'
import { TAU, smooth } from './track.js'
import { kart } from './karts.js'

const V = T.Vector3
const metals = [0xffbe41, 0xbcdcff, 0xec8047]
const rims = [0xffeb91, 0xf1fbff, 0xffc28e]
const heights = [2.28, 1.53, 1.08]
const enamel = 0x182940
const polar = (a, r, y) => new V(Math.sin(a) * r, y, Math.cos(a) * r)

function tier(rank) {
  const edge = metals[rank], rim = rims[rank], h = heights[rank]
  const frame = new Batch(), glow = new Batch()
  const drum = (b, color, y, z, lower, upper = lower) =>
    b.rod(color, new V(0, y, 0), new V(0, z, 0), lower, upper, 32)
  drum(frame, 0x101932, 0, 0.18, 2.43, 2.34)
  drum(frame, edge, 0.18, 0.28, 2.33, 2.23)
  drum(frame, 0x2d394e, 0.28, h - 0.28, 2.12)
  drum(frame, edge, h - 0.32, h - 0.22, 2.18, 2.31)
  drum(glow, rim, h - 0.22, h - 0.15, 2.3)
  drum(frame, edge, h - 0.15, h, 2.32, 2.2)
  drum(frame, enamel, h, h + 0.02, 2.12)
  drum(glow, edge, h + 0.02, h + 0.032, 1.87)
  drum(frame, 0x42546d, h + 0.032, h + 0.04, 1.8)
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16
    const p = (angle, y, r = 2.145) => polar(a + angle, r, y)
    const panel = (size, width, colour, radius) => frame.quad(
      p(0, h / 2 + size, radius), p(width, h / 2, radius), p(0, h / 2 - size, radius),
      p(-width, h / 2, radius), colour)
    panel((h - 0.54) * 0.47, 0.173, edge, 2.17)
    panel((h - 0.54) * 0.38, 0.136, enamel, 2.18)
    const { x, y, z } = p(0, h / 2, 2.19)
    glow.ball(rim, x, y, z, 0.056, 0.09, 0.056, 0)
  }
  const stand = new T.Group()
  stand.add(frame.mesh(), glow.mesh(unlit))
  return stand
}

// Faceted gold band, eight tapered points, inset garnets and pearl tips.
function regalia() {
  const gold = new Batch(), stones = new Batch()
  const bright = 0xffeb8a, dark = 0xc36a16, metal = 0xffb523
  gold.rod(dark, new V(0, 0, 0), new V(0, 0.16, 0), 0.96, 1.02, 32)
  gold.rod(metal, new V(0, 0.145, 0), new V(0, 0.4, 0), 1.02, 1.08, 32)
  stones.rod(bright, new V(0, 0.09, 0), new V(0, 0.16, 0), 1.035, 1.035, 32)
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8, w = TAU / 16
    const tip = polar(a, 1.3, i % 2 ? 1.01 : 1.23)
    const l = polar(a - w, 1.11, 0.38), r = polar(a + w, 1.11, 0.38)
    const peak = polar(a, 1.14, 0.42)
    gold.tri(l, peak, tip, bright)
    gold.tri(peak, r, tip, metal)
    gold.rod(bright, l, tip, 0.035)
    gold.rod(dark, tip, r, 0.026)
    const center = polar(a, 1.167, 0.405)
    const gem = (mat, t, s) => mat.box(t, center.x, center.y, center.z, s, s, 0.11, rot(0, a, Math.PI / 4))
    gem(gold, dark, 0.33)
    center.add(polar(a, 0.05, 0))
    gem(stones, i % 2 ? 0x7dffff : 0xf42f4c, 0.233)
    stones.ball(0xfffab5, tip.x, tip.y, tip.z, 0.1)
  }
  const crown = new T.Group()
  const light = halo(0xffbb39, 5.2, 0.48)
  light.position.set(0, 0.46, -0.65)
  crown.add(gold.mesh(), stones.mesh(unlit), light)
  return crown
}

// A pair of timed paper fountains. Evaluate trajectories from absolute time
// so a returning spectator sees the same burst, even after missed frames.
function streamers(seed) {
  const rand = rng(seed)
  const palette = [0xffca36, 0xfffa92, 0xff8953, 0x9dffff, 0xff667c, 0xfff6df]
  const count = 280
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide }), count)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const flip = new T.Object3D()
  const pieces = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, new T.Color(palette[i % palette.length]))
    return { start: 3.16 + rand() * 1.33, side: i % 2 ? -1 : 1,
      vx: 0.6 + rand() * 6.5, vy: 8.6 + rand() * 7.6, vz: rand() * 3.3 - 1.24,
      spin: rand() * 8 + 4, size: 0.09 + rand() * 0.15 }
  })
  mesh.update = elapsed => {
    const local = elapsed % 7.8
    mesh.visible = local >= 3.16
    if (!mesh.visible) return
    pieces.forEach(({ start, side, vx, vy, vz, spin, size }, i) => {
      const t = local - start
      const y = 0.4 + (vy - 4.9 * t) * t
      const s = t > 0 && y > 0 ? size : 0
      flip.position.set(side * (7.2 - vx * t) + 0.18 * Math.sin(t * spin), y, -2.95 + t * vz)
      flip.rotation.set(spin * t, i + 4 * t, i - side * t * spin)
      flip.scale.set(s * 0.47, s, 1)
      flip.updateMatrix()
      mesh.setMatrixAt(i, flip.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  return mesh
}

// Fit a new face over the real finish sign when the last kart arrives.
// This stays in perspective with the moving camera and the chequered gate.
function honours(title, winner) {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 384
  const g = canvas.getContext('2d')
  const fill = g.createLinearGradient(0, 0, 0, 384)
  fill.addColorStop(0, '#293e5c')
  fill.addColorStop(0.64, '#111936')
  fill.addColorStop(1, '#090e24')
  g.fillStyle = fill
  g.fillRect(0, 0, 1536, 384)
  g.lineWidth = 12
  g.strokeStyle = '#d29342'
  g.strokeRect(6, 6, 1524, 372)
  g.lineWidth = 4
  g.strokeStyle = '#ffe5a0'
  g.strokeRect(19, 19, 1498, 346)
  for (const side of [-1, 1]) {
    g.save()
    g.translate(768, 188)
    g.scale(side, 1)
    g.fillStyle = '#efb755'
    g.strokeStyle = '#df9d42'
    g.beginPath()
    g.arc(445, -58, 211, 0, 1.17)
    g.stroke()
    for (let i = 0; i < 8; i++) {
      const a = i * 0.145
      g.save()
      g.translate(445 + Math.cos(a) * 211, -58 + Math.sin(a) * 211)
      g.rotate(a)
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(0, 4)
        g.quadraticCurveTo(s * 5, -31, s * 44, -50)
        g.quadraticCurveTo(s * 41, -21, 0, 4)
        g.fill()
      }
      g.restore()
    }
    g.translate(650, -116)
    g.rotate(Math.PI / 4)
    g.fillStyle = '#fff3aa'
    g.fillRect(-15, -15, 30, 30)
    g.restore()
  }
  g.textAlign = 'center'
  g.shadowColor = '#020612'
  g.shadowBlur = 11
  g.shadowOffsetY = 6
  g.font = '700 84px Barlow, sans-serif'
  g.fillStyle = '#ffcd70'
  g.fillText(title.toUpperCase(), 768, 113, 1140)
  g.font = '900 209px Alegreya, Georgia, serif'
  const scale = Math.min(1, 1075 / Math.max(1, g.measureText(winner).width))
  g.font = '900 ' + Math.max(102, 209 * scale) + 'px Alegreya, Georgia, serif'
  g.fillStyle = '#fff6dc'
  const metrics = g.measureText(winner)
  g.fillText(winner, 768, 230 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2, 1075)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const panel = new T.Mesh(new T.PlaneGeometry(12.09, 3.03), new T.MeshBasicMaterial({ map }))
  panel.position.set(0, 9.67, -3.58)
  return panel
}

export class Podium {
  constructor(world, winners, stage, labels, elapsed, title) {
    this.world = world
    this.stage = stage
    this.labels = labels
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.start = performance.now() / 1000 - elapsed
    this.camera = new T.PerspectiveCamera(45, 1, 0.18, 640)
    this.target = new V()
    this.point = new V()
    // Align to the finish straight or the closing bridge. Its local up
    // can point anywhere in the folded world.
    const { track } = world
    const frame = track.frame(track.length)
    this.root = new T.Group()
    // Keep the banner parallel to the gate even when the approach bends.
    this.root.position.copy(frame.pos).addScaledVector(frame.forward, -4.7)
    this.root.quaternion.copy(frame.rotation)
    this.root.updateMatrixWorld()
    this.camera.up.copy(frame.up)
    world.clear()
    world.road.update(track.raceLength)
    this.hidden = [world.pickups.group, world.sparks.mesh, world.combat.group, world.lines, world.road.sign]
    this.restore = this.hidden.map(o => o.visible)
    for (const o of this.hidden) o.visible = false
    this.root.add(this.crown = regalia())
    this.root.add(this.banner = honours(title, winners[0].name))
    this.root.add(this.paper = streamers(track.theme.seed))
    this.shadow = new T.MeshBasicMaterial({ color: 0x050e2a, transparent: true, opacity: 0.85,
      map: radialTexture([[0, '#fff'], [0.52, '#fff9'], [1, '#fff0']]), depthWrite: false })
    this.places = winners.map((driver, i) => {
      const stand = tier(i)
      const x = winners.length === 2 ? (i ? -2.54 : 2.54) : [0, -4.97, 4.97][i]
      const z = i ? -0.75 : 0.95
      stand.position.set(x, 0.1, z)
      const shade = new T.Mesh(new T.PlaneGeometry(4.64, 3.42).rotateX(-Math.PI / 2), this.shadow)
      shade.position.set(x, heights[i] + 0.16, z)
      this.root.add(stand, shade)
      const label = document.createElement('div')
      label.className = 'medal'
      label.style.setProperty('--medal', '#' + rims[i].toString(16))
      const medal = document.createElement('b')
      medal.textContent = i + 1
      const name = document.createElement('span')
      name.textContent = driver.name
      label.append(medal, name)
      labels.append(label)
      return { driver, stand, shade, label, x, z }
    })
    world.scene.add(this.root)
  }

  async load() {
    await Promise.all(this.places.map(async place => {
      const { car, jet, buffer, rival, protein } = place.driver
      const model = await kart(car, jet, false, buffer, rival, protein)
      if (this.closed) return model.userData.dispose()
      place.model = model
      this.root.add(model)
    }))
  }

  animate(elapsed) {
    for (const [i, place] of this.places.entries()) {
      const { model, x, z, stand, shade, label } = place
      // Third, second and first arrive in order from under the chequers.
      const t = elapsed - (this.places.length - 1 - i) * 0.46
      const arrival = smooth(0, 1.33, t)
      const rise = 0.08 + 0.92 * smooth(0.56, 1.76, t)
      const floor = 0.1 + rise * heights[i]
      stand.scale.y = rise
      shade.position.y = floor + 0.06
      shade.visible = arrival > 0.91
      label.style.opacity = smooth(1.02, 1.65, t)
      if (!model) continue
      model.scale.setScalar(i ? 1 : 1.09)
      model.position.set(x, floor + 1.17 + 0.055 * Math.sin(elapsed * 2.85 + i), z - 14 * (1 - arrival))
      const turn = (i === 1 ? 1 : -1) * (0.33 + 0.11 * Math.sin(elapsed * 0.76 + i))
      model.rotation.set(0.054 + 0.22 * (1 - arrival), Math.PI + turn * arrival,
        0.047 * Math.sin(elapsed * 1.9 + i) + 0.23 * (1 - arrival))
      model.userData.update(elapsed, 0.18 + (1 - arrival) * 0.76, false)
    }
    const unfold = smooth(1.72, 2.45, elapsed)
    this.banner.visible = unfold > 0
    // A wide bridge sign would leave the ends of FINISH behind the winner.
    if (this.world.track.closed) this.world.road.gate.setLabel(this.banner.visible ? '' : 'FINISH')
    this.banner.scale.y = unfold
    const drop = smooth(2.35, 3.34, elapsed)
    this.crown.visible = drop > 0
    this.crown.scale.setScalar(smooth(2.35, 2.91, elapsed))
    this.crown.position.set(this.places[0].x, 5.29 + (1 - drop) * 1.6 + 0.095 * Math.sin(elapsed * 2), 1.05)
    this.crown.rotation.set(0.115, (1 - drop) * 2.75 + elapsed * 0.28, 0.06 * Math.sin(elapsed))
    this.paper.update(elapsed)
  }

  frame(elapsed) {
    const { camera, stage, root, target, point } = this
    const w = stage.clientWidth, h = stage.clientHeight
    const orbit = 1 - smooth(0, 3.72, elapsed)
    const z = 16.7 + 4.8 * orbit
    camera.position.set(-5.4 * orbit + 0.72 * Math.sin(elapsed * 0.54), 6.65 + 1.25 * orbit, z)
    camera.position.applyMatrix4(root.matrixWorld)
    camera.lookAt(target.set(0, 4.43, 0).applyMatrix4(root.matrixWorld))
    // Frame the podium in the visible area. The scene continues under the
    // translucent scoreboard and fills the screen when it is folded away.
    const size = Math.max((this.places.length === 3 ? 17.65 : 14) / w, 14.8 / h)
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.5 * size * innerHeight / 16.7))
    camera.setViewOffset(innerWidth, innerHeight, (innerWidth - w) / 2, (innerHeight - h) / 2, innerWidth, innerHeight)
    camera.updateMatrixWorld()
    for (const { x, z, label } of this.places) {
      point.set(x, 0.41, z + 2.18).applyMatrix4(root.matrixWorld).project(camera)
      const left = Math.round((point.x + 1) * innerWidth / 2)
      const top = Math.min(Math.round((1 - point.y) * innerHeight / 2), h - 49)
      label.style.transform = 'translate(' + left + 'px,' + top + 'px) translate(-50%,-35%)'
    }
  }

  draw(renderer, time) {
    const { world, camera } = this
    const elapsed = this.reduced ? 7.72 : Math.max(0, time - this.start)
    this.animate(elapsed)
    this.frame(elapsed)
    const aspect = innerWidth / innerHeight
    world.lights.quaternion.copy(camera.quaternion)
    world.outcrops.update?.(camera.position)
    world.horizon.aspect = aspect
    world.horizon.updateProjectionMatrix()
    world.sky.update(aspect, 0.06 * Math.sin(elapsed * 0.25))
    world.scenery.position.set(0, 1.4, 0)
    world.scenery.rotation.z = 0
    world.scenery.update(elapsed, aspect)
    renderer.autoClear = false
    renderer.clear()
    renderer.render(world.distant, world.horizon)
    renderer.clearDepth()
    renderer.render(world.scene, camera)
    renderer.autoClear = true
  }

  dispose() {
    this.closed = true
    this.labels.replaceChildren()
    this.hidden.forEach((o, i) => { o.visible = this.restore[i] })
    this.world.scene.remove(this.root)
    for (const { model } of this.places) {
      if (!model) continue
      this.root.remove(model)
      model.userData.dispose()
    }
    this.root.traverse(o => {
      if (o.isMesh) o.geometry.dispose()
      if (o.isSprite) o.material.dispose()
    })
    this.paper.dispose()
    this.paper.material.dispose()
    this.banner.material.map.dispose()
    this.banner.material.dispose()
    this.shadow.map.dispose()
    this.shadow.dispose()
  }
}
