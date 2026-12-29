import * as T from 'three'
import { makeFrame } from './track.js'
import { jumpHeight } from './race.js'

const driver = makeFrame(), behind = makeFrame()

// Render into a small texture and flip only the image. A kart to the pilot's
// left stays on the left in the glass. The main view keeps its own cadence.
export class Mirror {
  constructor() {
    this.element = document.getElementById('rearView')
    this.camera = new T.PerspectiveCamera(36, 4, 0.25, 155)
    this.target = new T.WebGLRenderTarget(1, 1)
    this.overlay = new T.Scene()
    this.screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    this.screen.position.z = 1
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({
      map: this.target.texture, depthTest: false, depthWrite: false,
      color: new T.Color(1.33, 1.36, 1.45),
    }))
    const uv = this.quad.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
    this.overlay.add(this.quad)
    this.viewport = new T.Vector4()
    this.last = -1
  }

  resize() {
    const rect = this.element.getBoundingClientRect()
    this.width = innerWidth
    this.height = innerHeight
    this.box = new T.Vector4(rect.left, innerHeight - rect.bottom, rect.width, rect.height)
    const w = Math.max(1, Math.min(640, Math.round(rect.width * 1.5)))
    const h = Math.max(1, Math.round(w * rect.height / Math.max(1, rect.width)))
    this.target.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.last = -1
  }

  due(t, focus) {
    if (this.width !== innerWidth || this.height !== innerHeight) this.resize()
    return t - this.last >= 0.032 || focus.id !== this.id || Math.abs(focus.d - this.d) > 12
  }

  capture(renderer, world, p, t) {
    this.last = t
    this.id = p.id
    this.d = p.d
    const { track, scene, distant, horizon, models, lights, lines, sparks } = world
    const { camera } = this
    track.frame(p.d, p.x, 0, driver)
    track.frame(p.d - 16, p.x, 1.5, behind)
    camera.position.copy(driver.pos).addScaledVector(driver.forward, 3.2)
      .addScaledVector(driver.up, 2.8 + jumpHeight(p) * 0.24)
    camera.up.copy(driver.up)
    // Follow the bend on open roads. A cylinder needs the driver's local
    // tangent as the road behind can already be unrolling.
    const tube = track.section(p.d).tube
    behind.pos.lerp(driver.pos.addScaledVector(driver.forward, -16).addScaledVector(driver.up, 1.5), 0.42 + tube * 0.58)
    camera.lookAt(behind.pos)
    for (const { model, shadow, rear } of models.values()) {
      model.visible = rear
      shadow.visible = rear
    }
    lights.quaternion.copy(camera.quaternion)
    lines.visible = sparks.mesh.visible = false
    const density = scene.fog.density
    scene.fog.density = Math.max(0.014, density)
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(distant, horizon)
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    scene.fog.density = density
    sparks.mesh.visible = true
  }

  draw(renderer) {
    renderer.getViewport(this.viewport)
    renderer.setViewport(this.box)
    renderer.render(this.overlay, this.screen)
    renderer.setViewport(this.viewport)
  }

  dispose() {
    this.target.dispose()
    this.quad.material.dispose()
    this.quad.geometry.dispose()
  }
}
