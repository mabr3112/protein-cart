import * as T from 'three'
import { Batch, halo, solid, unlit } from './art.js'
import { courses } from './assets/molecules.js'
import { compounds } from './chemistry.js'
import { cartoon } from './fold-mesh.js'
import { molecule } from './molecule-art.js'
import { clamp, makeFrame, smooth, TAU, wrap } from './track.js'
import { PANELS } from './track-elements.js'
import { loadRibosome, ribosomeGeometry, Translation } from './ribosome.js'
import { crestPoint, hoverHeight, HOVER_SCALE, lysozymeAt, LYSOZYME_RADIUS, LYSOZYME_SPEED,
  RELEASE_TIME, ribosomeAt, RIBOSOME_RADIUS } from './polysome.js'

const V = T.Vector3, frame = makeFrame(), pose = new T.Object3D()

// The same hen egg-white lysozyme backbone as Lysozyme Sprint.
function lysozyme() {
  const { ca, helices, sheets } = courses.find(c => c.pdb === '1LYZ')
  const path = ca.map(v => new V(...v))
  const ss = new Uint8Array(path.length)
  for (const [a, b] of helices) ss.fill(1, a - 1, b)
  for (const [a, b] of sheets) ss.fill(2, a - 1, b)
  const bounds = new T.Box3().setFromPoints(path).getBoundingSphere(new T.Sphere())
  for (const v of path) v.sub(bounds.center).multiplyScalar(1 / bounds.radius)
  const geo = cartoon({ path, ss }, true, 0, null, 2.15)
  geo.userData.paint({ mode: 'structure', loop: '#ff8196', helix: '#ff2146', sheet: '#ffcf57' })
  geo.computeBoundingSphere()
  const scale = LYSOZYME_RADIUS / geo.boundingSphere.radius
  return geo.center().scale(scale, scale, scale)
}

// Broken brackets mark the shootable fold.
function sights() {
  const b = new Batch(unlit)
  for (let i = 0; i < 4; i++) {
    const point = (angle, r) => new V(Math.cos(angle) * r, Math.sin(angle) * r, 0)
    for (let j = -3; j < 3; j++) {
      const a = i * TAU / 4 + j * 0.115
      b.quad(point(a, 2.1), point(a, 2.24), point(a + 0.115, 2.24), point(a + 0.115, 2.1), '#ffcd5f')
    }
    const a = i * TAU / 4
    b.tri(point(a - 0.088, 2.51), point(a, 1.98), point(a + 0.088, 2.51), '#fff3ba')
  }
  return b.build()
}

function instances(geo, material, count) {
  const mesh = new T.InstancedMesh(geo, material, count)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}

function stamp(mesh, scale) {
  pose.scale.setScalar(scale)
  pose.updateMatrix()
  mesh.setMatrixAt(mesh.count++, pose.matrix)
}

// One continuous messenger per crest, one closed loop per tunnel Ala.
// The backbone sits on the paving, lifting into each passing cleft.
const channelHeight = 2.04
const step = PANELS / 2
const previous = new V(), point = new V(), axis = new V(), up = new V(0, 1, 0)
const amber = new T.Color('#ff930b'), gold = new T.Color('#ffe159')

function messenger(track, o) {
  const { crest, radius } = o
  const count = crest ? crest.panels.length * 9 : 3 * Math.round(TAU * radius / 2.55)
  const sites = []
  for (let i = 0; i <= count; i++) {
    const u = crest ? i / 9 : TAU * radius * (i / count - 0.5)
    const { d, x } = crest ? crestPoint(crest, u) : { d: o.d, x: u }
    track.frame(d, x, crest?.height ?? 0, frame)
    sites.push({ d, u, base: frame.pos.clone(), normal: frame.up.clone() })
  }
  return { o, sites }
}

class MessengerStrands extends T.Group {
  constructor(track) {
    super()
    this.paths = track.polysome.ribosomes.filter(o => o.offset === 0).map(o => messenger(track, o))
    const capacity = this.paths.reduce((n, path) => n + path.sites.length, 0)
    this.beads = instances(new T.IcosahedronGeometry(1, 0), new T.MeshPhongMaterial({
      shininess: 28, specular: 0xffe6c6, emissive: 0x582300,
    }), capacity)
    this.links = instances(new T.CylinderGeometry(0.13, 0.13, 1, 6, 1, true),
      new T.MeshBasicMaterial({ color: '#ffc146' }), capacity)
    this.add(this.beads, this.links)
  }

  update(track, d, time) {
    const { beads, links } = this
    beads.count = links.count = 0
    for (const { o, sites } of this.paths) {
      const { crest, radius } = o
      const first = crest ? crest.motor(time) % step : ribosomeAt(o, time).x
      let joined = false
      for (let i = 0; i < sites.length; i++) {
        const { d: distance, u, base, normal } = sites[i]
        const gap = track.gap(d, distance)
        if (gap < -125 || gap > 235) { joined = false; continue }
        // All crest riders advance at the same pace, half a turn apart.
        // Clamp at the two open ends so the last rider can't lift the first plate.
        const nearest = crest ? first + step * clamp(Math.round((u - first) / step), 0, 2 * crest.turns - 1) : first
        // On a closed loop the nearest channel repeats every half circumference.
        const delta = crest ? Math.abs((u - nearest) * crest.pitch) : Math.abs(wrap(u - first, radius / 2))
        const height = 0.36 + (channelHeight - 0.36) * smooth(6.6, 2.8, delta)
        point.copy(base).addScaledVector(normal, height)
        if (joined) {
          axis.subVectors(point, previous)
          pose.position.lerpVectors(previous, point, 0.5)
          pose.scale.set(1, axis.length(), 1)
          pose.quaternion.setFromUnitVectors(up, axis.normalize())
          pose.updateMatrix()
          links.setMatrixAt(links.count++, pose.matrix)
        }
        if (crest || i !== sites.length - 1) {
          pose.position.copy(point)
          pose.quaternion.identity()
          beads.setColorAt(beads.count, i % 3 ? gold : amber)
          stamp(beads, i % 3 ? 0.31 : 0.4)
        }
        previous.copy(point)
        joined = true
      }
    }
    if (beads.count) {
      beads.instanceColor.needsUpdate = true
      beads.instanceMatrix.needsUpdate = links.instanceMatrix.needsUpdate = true
    }
  }
}

const ahead = makeFrame(), behind = makeFrame(), basis = new T.Matrix4(), side = new V(), top = new V()

// Orient the local 5′→3′ channel along the strand, including changes
// in the slope of the crest and clockwise vs counterclockwise rings.
function seatRibosome(track, o, at) {
  const { crest } = o
  const height = (crest?.height ?? 0) + channelHeight
  track.frame(at.d, at.x, height, frame)
  if (crest) {
    const u = crest.phase(at.d)
    const a = crestPoint(crest, Math.max(0, u - 0.13))
    const b = crestPoint(crest, Math.min(crest.panels.length, u + 0.13))
    track.frame(a.d, a.x, height, behind)
    track.frame(b.d, b.x, height, ahead)
    axis.subVectors(ahead.pos, behind.pos).normalize()
  } else axis.copy(frame.right).multiplyScalar(Math.sign(o.omega))
  side.crossVectors(axis, frame.up).normalize()
  top.crossVectors(side, axis)
  pose.position.copy(frame.pos)
  pose.quaternion.setFromRotationMatrix(basis.makeBasis(axis, top, side))
}

export class PolysomeArt extends T.Group {
  constructor({ track, scenery }) {
    super()
    this.track = track
    this.scenery = scenery
    this.presses = []
    const { ribosomes, sheets } = track.polysome
    const sugar = new Batch()
    molecule(sugar, compounds.sugar, 0.39, '#ffe367')
    this.folds = instances(lysozyme(), solid, sheets.length)
    this.sights = instances(sights(), unlit, sheets.length)
    this.rewards = instances(sugar.build(), solid, sheets.length)
    this.flashes = new Map()
    this.strands = new MessengerStrands(track)
    this.add(this.folds, this.sights, this.rewards, this.strands)
    loadRibosome(data => {
      this.data = data
      this.movers = instances(ribosomeGeometry(data, 0, true), solid, ribosomes.length)
      this.add(this.movers)
      this.shell = scenery.translation.shells[0].geometry
    })
  }

  select(design) {
    this.shell.dispose()
    this.movers.geometry.dispose()
    this.shell = ribosomeGeometry(this.data, design)
    this.movers.geometry = ribosomeGeometry(this.data, design, true)
    this.scenery.translation.select(this.shell)
    for (const press of this.presses) press.select(this.shell)
  }

  emit(events, time) {
    for (const [kind, , id, source] of events) {
      if (kind === 'sugar' && source === 'lysozyme') this.flashes.set(id, time)
    }
  }

  update(d, { time, hidden }) {
    if (!this.movers) return
    const { track, movers, presses, folds, sights, rewards } = this
    const { ribosomes, sheets } = track.polysome
    movers.count = folds.count = sights.count = rewards.count = 0
    this.strands.update(track, d, time)
    for (const o of ribosomes) {
      const at = ribosomeAt(o, time)
      const gap = track.gap(d, at.d)
      if (gap < -115 || gap > 220) continue
      seatRibosome(track, o, at)
      stamp(movers, RIBOSOME_RADIUS / 124)
    }
    let count = 0
    for (const site of sheets) {
      const gap = track.gap(d, site.d)
      if (gap < -115 || gap > 305) continue
      // Only build and animate machines in the visible stretch, even
      // when a custom protein has hundreds of sheets.
      if (!presses[count]) {
        const press = new Translation(this.data, this.shell, undefined, true)
        press.add(halo('#ffcd84', 390, 0.16))
        presses.push(press)
        this.add(press)
      }
      const press = presses[count++]
      press.visible = true
      const { x, height, scale, age } = lysozymeAt(site, time)
      track.frame(site.d, site.x, hoverHeight(site, time), frame)
      press.position.copy(frame.pos)
      press.quaternion.copy(frame.rotation)
      press.rotateY(0.24 * Math.sin(time * 0.76 + site.phase))
      press.scale.setScalar(HOVER_SCALE)
      press.update(Math.max(0, time + site.phase), 0.21 + 0.79 * Math.min(1, age / (RELEASE_TIME - 0.35)))
      if (hidden.has(site.id)) {
        const start = this.flashes.get(site.id)
        if (start === undefined || time - start >= 0.64) continue
        const elapsed = Math.max(0, time - start)
        const hit = lysozymeAt(site, start)
        track.frame(site.d, hit.x, hit.height + elapsed * 6, frame)
        pose.position.copy(frame.pos)
        pose.quaternion.copy(frame.rotation)
        pose.rotateY(elapsed * 8)
        stamp(rewards, 2.5 * smooth(0.64, 0.32, elapsed))
        continue
      }
      track.frame(site.d, x, height, frame)
      pose.position.copy(frame.pos)
      pose.quaternion.copy(frame.rotation)
      pose.rotateZ(time * LYSOZYME_SPEED * 0.42)
      stamp(sights, scale)
      pose.rotateY(time * LYSOZYME_SPEED * 1.86)
      stamp(folds, scale)
    }
    for (let i = count; i < presses.length; i++) presses[i].visible = false
    for (const mesh of [movers, folds, sights, rewards]) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
  }
}
