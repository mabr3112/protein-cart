import * as T from 'three'
import { previewTrack, raceSection } from './course.js'
import { World } from '../../public/world.js'
import { giveItem, MAX_AMMO, Race, topSpeed } from '../../public/race.js'
import { rng } from '../../public/random.js'

const lineup = [{ id: 1, car: 0, name: 'Pilot', jet: 0, buffer: 0 }]

// The review and the stills use the same WebGL scene and driving simulation.
export async function makeStage(renderer, theme, kind, grade, index) {
  const section = index === undefined ? null : raceSection(index)
  const track = section?.track ?? previewTrack(theme, kind, grade)
  const preview = section?.preview ?? track.preview
  kind = preview.kind
  // The drive menu draws a single frame, so wait for the road and sky
  // textures as well as the kart before displaying it.
  const textures = new Promise(resolve => { T.DefaultLoadingManager.onLoad = resolve })
  const world = new World(track)
  // Use the entire window for the road while trying a single section.
  world.mirror.due = () => false
  world.mirror.draw = () => {}
  await Promise.all([textures, world.lineup(lineup, 1, document.getElementById('tags'))])
  T.DefaultLoadingManager.onLoad = undefined
  let race, driver
  function reset() {
    world.ice?.clearBursts()
    race = new Race(track, lineup, rng(42))
    driver = race.racers[0]
    Object.assign(driver, { d: preview.start - 20, v: topSpeed(driver), x: 0 })
    // The short descent may start beyond the last regular oxygen row.
    if (kind === 'slide') {
      driver.ammo = MAX_AMMO
      giveItem(driver, 'mega')
    }
    race.time = 12
  }
  reset()
  const camera = new T.PerspectiveCamera(42, innerWidth / innerHeight, 0.3, 1900)
  function step() {
    race.step()
    const events = race.events.splice(0)
    world.sparks.emit(events, race.time)
    world.ice?.emit(events, race.time)
    world.polysome?.emit(events, race.time)
    return events
  }
  function view(time, dt, mode = 'chase', angle = 0) {
    const d = driver.d
    world.scenery.visible = mode === 'chase'
    world.outcrops.visible = mode === 'chase'
    world.render(renderer, time, dt, race, driver)
    if (mode === 'chase') return
    const { start, end } = preview
    const overview = mode === 'profile'
    const center = overview ? (start + end) / 2 : d + 9
    const f = track.frame(center)
    const home = track.frame(start)
    const span = (end - start)
    const up = kind === 'slide' ? home.up : f.up
    const heading = overview
      ? track.frame(end).pos.sub(home.pos).projectOnPlane(up).normalize()
      : f.forward.clone().projectOnPlane(up).normalize()
    const side = heading.clone().cross(up).normalize()
    const focus = overview ? home.pos.clone().lerp(track.frame(end).pos, 0.5) : f.pos
    const aspect = innerWidth / innerHeight
    const width = kind === 'slide' ? 87 : 72
    const distance = overview ? 1.54 * span / aspect : width * 1.42 / Math.min(aspect, 1.8)
    const theta = angle + (overview ? 0 : kind === 'slide' ? 0.66 : 0.98)
    camera.position.copy(focus).addScaledVector(side, distance * Math.cos(theta))
      .addScaledVector(heading, -distance * Math.sin(theta))
      .addScaledVector(up, distance * (overview ? 0.28 : kind === 'slide' ? 0.78 : 0.45))
    camera.aspect = aspect
    camera.far = Math.max(1400, distance * 2)
    camera.up.copy(up)
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    world.road.sign.visible = false
    const fog = world.scene.fog.density
    world.scene.fog.density = overview ? 0.00052 : 0.0025
    renderer.autoClear = false
    renderer.clear()
    renderer.render(world.distant, world.horizon)
    renderer.clearDepth()
    renderer.render(world.scene, camera)
    renderer.autoClear = true
    world.scene.fog.density = fog
  }
  return { track, preview, world, get race() { return race }, get driver() { return driver },
    view, reset, step, dispose: () => world.dispose() }
}

export function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    renderer.setSize(innerWidth, innerHeight)
  }
  resize()
  window.addEventListener('resize', resize)
  return renderer
}
