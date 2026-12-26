import * as T from 'three'
import { COUNTDOWN, FLYOVER } from './race.js'
import { clamp, makeFrame, SCALE, smooth, TAU } from './track.js'

const V = T.Vector3
const SIDES = 16

// A single strip with two poses. The first traces the actual Cα helix turns
// and flattens sheet zigzags. The second follows the unrolled race surface,
// including the lead-in, inner cylinders and finish straight.
function ribbon(track, ca) {
  const { course, residues } = track
  const last = ca.length - 1
  const helix = new Uint8Array(ca.length), strandEnd = new Uint16Array(ca.length)
  for (const [a, b] of course.helices) helix.fill(1, a - 1, b)
  for (const [a, b] of course.sheets) strandEnd.fill(b, a - 1, b)
  const trace = new T.CatmullRomCurve3(ca.map((p, i) => {
    if (!i || i === last || helix[i]) return p
    return p.clone().multiplyScalar(0.5).addScaledVector(ca[i - 1], 0.25).addScaledVector(ca[i + 1], 0.25)
  }))
  const steps = Math.min(8, Math.floor(4000 / last))
  const rows = last * steps + 1 + 16
  const position = new Float32Array(rows * SIDES * 3)
  const deck = new Float32Array(position.length), profile = new Float32Array(position.length)
  const indices = []
  const center = new V(), side = new V(), normal = new V(), tangent = new V()
  const point = new V(), frame = makeFrame(), road = makeFrame()
  for (let k = 0; k < rows; k++) {
    const s = (k - 8) / steps
    const u = clamp(s, 0, last)
    const i = Math.round(u), j = Math.min(last - 1, Math.floor(u))
    const d = s < 0 ? T.MathUtils.lerp(-15 * track.step, residues[0], k / 8) : s > last
      ? T.MathUtils.lerp(track.length + 11 * track.step, residues[last], (rows - 1 - k) / 8)
      : T.MathUtils.lerp(residues[j], residues[j + 1], u - j)
    track.frame(d, 0, 0, frame)
    trace.getPoint(u / last, center)
    trace.getTangent(u / last, tangent)
    const alpha = helix[i], beta = strandEnd[i]
    // Aim the flat face along the helix axis. Transport the side through
    // loops and keep its sign continuous where adjacent ribbons meet.
    normal.copy(alpha ? frame.forward : beta || !k ? frame.right : side).projectOnPlane(tangent)
    if (normal.lengthSq() < 0.001) normal.copy(frame.up).projectOnPlane(tangent)
    if (normal.lengthSq() < 0.001) normal.copy(frame.right).projectOnPlane(tangent)
    if (normal.dot(side) < 0) normal.negate()
    side.copy(normal).normalize()
    normal.crossVectors(tangent, side)
    const tip = beta - 0.5 - u
    const width = alpha ? 21 : beta ? (tip < 1 ? 5 + 38 * tip : 24) : 9
    const thick = alpha || beta ? 4.8 : 9
    const cap = Math.sqrt(Math.max(0, 1 - ((s - u) * steps / 8) ** 2))
    const span = track.sample(d, 'span'), offset = track.sample(d, 'offset')
    for (let a = 0; a < SIDES; a++) {
      const x = Math.cos(a * TAU / SIDES), y = Math.sin(a * TAU / SIDES)
      const idx = k * SIDES + a
      point.copy(center).addScaledVector(side, x * width * cap)
        .addScaledVector(normal, y * thick * cap).addScaledVector(tangent, (s - u) * steps)
        .toArray(position, idx * 3)
      // At map scale exaggerate the width a little, except on the grid
      // where the actual starting line comes into view.
      track.frame(d, offset + x * span, 1.45 * y, road)
      point.copy(road.pos).sub(frame.pos).multiplyScalar(1 + 0.72 * smooth(20, 180, d))
        .add(frame.pos).toArray(deck, idx * 3)
      profile[idx * 3] = d / track.length
      profile[idx * 3 + 1] = x
      profile[idx * 3 + 2] = s !== u ? 0 : alpha ? 1 : beta ? -1 : 0
      if (k) {
        const next = k * SIDES + (a + 1) % SIDES
        indices.push(idx - SIDES, next - SIDES, idx, idx, next - SIDES, next)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(position, 3))
  geo.setAttribute('deck', new T.BufferAttribute(deck, 3))
  geo.setAttribute('profile', new T.BufferAttribute(profile, 3))
  geo.setIndex(indices)
  return geo
}

// A light sweeps from the C-terminus back to the starting grid. Shade the
// moving surface itself so twists and turns keep their depth as they unfold.
function paint(length) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { sweep: { value: 0 }, lengthM: { value: length } },
    vertexShader: `
      attribute vec3 deck, profile;
      uniform float sweep;
      varying vec3 vProfile, view;
      varying float change;
      void main() {
        vProfile = profile;
        change = smoothstep(0., .24, sweep + clamp(profile.x, 0., 1.) - 1.);
        vec4 mv = modelViewMatrix * vec4(mix(position, deck, change), 1.);
        view = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vProfile, view;
      varying float change;
      uniform float lengthM;
      void main() {
        vec3 n = normalize(cross(dFdx(view), dFdy(view)));
        vec3 eye = normalize(-view);
        vec3 light = normalize(vec3(-.4,.74,.57));
        float lit = dot(n,light);
        float rim = pow(1.-clamp(dot(n,eye),0.,1.), 2.8);
        float gloss = pow(max(0.,dot(n,normalize(eye+light))), 19.);
        float helix = max(0., vProfile.z), sheet = max(0., -vProfile.z);
        vec3 color = mix(vec3(.055,.76,.95), vec3(1.,.092,.105), helix);
        color = mix(color, vec3(1.,.61,.055), sheet);
        float dist = vProfile.x * lengthM;
        float edge = smoothstep(.78,.93,abs(vProfile.y));
        float dash = 1.-smoothstep(.10,.18,abs(fract(dist/25.)-.5));
        vec3 pavement = mix(vec3(.13,.18,.38), color, .13+.62*(helix+sheet));
        color = mix(color, pavement, change);
        color *= .34 + .55*smoothstep(-.4,.62,lit) + .21*smoothstep(.57,.61,lit);
        color += vec3(.7,.82,1.) * (rim*.29 + gloss*.46);
        color += change * (edge * vec3(1.,.57,.14) + dash * (1.-smoothstep(.05,.13,abs(vProfile.y))) * vec3(.7,.9,1.));
        color += vec3(.47,1.,1.) * (4. * change * (1.-change));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  })
}

export class Flyover {
  constructor(track, still = matchMedia('(prefers-reduced-motion: reduce)').matches) {
    this.camera = new T.PerspectiveCamera()
    this.scene = new T.Scene()
    this.grid = track.frame(0)
    this.target = new V()
    const ca = track.course.ca.map(p => new V(...p).multiplyScalar(SCALE))
    this.fold = new T.Sphere().setFromPoints(ca)
    this.direction = this.target.subVectors(this.grid.pos, this.fold.center).dot(this.grid.right) < 0 ? -1 : 1
    this.model = new T.Mesh(ribbon(track, ca), paint(track.length))
    this.model.frustumCulled = false
    this.scene.add(this.model)
    this.still = still
    this.screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
    this.screen.position.z = 1
    const plane = new T.PlaneGeometry(2, 2)
    const layer = { transparent: true, depthTest: false, depthWrite: false }
    this.veil = new T.Mesh(plane, new T.MeshBasicMaterial({ ...layer, color: 0x04071c, opacity: 0.48 }))
    this.image = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
    this.transition = new T.Mesh(plane, new T.MeshBasicMaterial({ ...layer, map: this.image.texture }))
  }

  // Use the shared clock, including for a guest who arrives during the orbit.
  view(chase, time) {
    const { grid, fold, target, camera, still } = this
    const t = clamp(time + COUNTDOWN + FLYOVER, 0, FLYOVER)
    const { aspect, fov } = chase
    const angle = Math.atan(Math.tan(T.MathUtils.degToRad(fov / 2)) * Math.min(aspect, 1))
    const outer = (fold.radius + 32) * 1.25 / Math.sin(angle)
    const turn = still ? 0 : smooth(-1, 5.2, t)
    const zoom = still ? 0 : smooth(2.15, 5.35, t)
    const yaw = this.direction * (1.94 - 1.94 * turn)
    const pitch = 0.35 + 0.42 * Math.sin(turn * Math.PI)
    // Let long, extended chains join the same final approach as short
    // folds. Stop aiming at the fold before diving through its center.
    const dive = still ? 0 : smooth(2.15, 3.85, t)
    const radius = T.MathUtils.lerp(Math.log(outer), Math.log(Math.min(outer, 1500)), dive)
    const distance = Math.exp(T.MathUtils.lerp(radius, Math.log(15), zoom))
    const offset = (1 - dive) * Math.min(1, distance / (fold.radius + 1))
    target.copy(grid.pos).lerp(fold.center, offset)
    camera.aspect = aspect
    camera.fov = fov
    camera.far = Math.max(640, outer * 3)
    camera.near = chase.near
    camera.updateProjectionMatrix()
    camera.up.copy(grid.up)
    camera.position.copy(target)
      .addScaledVector(grid.forward, -distance * Math.cos(yaw) * Math.cos(pitch))
      .addScaledVector(grid.right, distance * Math.sin(yaw) * Math.cos(pitch))
      .addScaledVector(grid.up, distance * Math.sin(pitch))
    camera.lookAt(target)
    camera.rotateX(-0.064 * (1 - zoom))
    camera.rotateY(0.13 * smooth(0.9, 1.5, aspect) * (1 - zoom))
    const settle = still ? 0 : smooth(4.15, FLYOVER - 0.08, t)
    camera.position.lerp(chase.position, settle)
    camera.quaternion.slerp(chase.quaternion, settle)
    camera.updateMatrixWorld()
    this.detail = smooth(3.12, 3.92, t)
    // On wide screens the trailing rows pass below the camera before
    // the chase view takes over. A taller or static view never passes them.
    this.showRearRows = !still && aspect >= 1 && settle < 0.99
    this.model.material.uniforms.sweep.value = (t - 1.12) * 0.75
    this.live = still ? chase : camera
    return this.live
  }

  render(renderer, world) {
    const sky = () => {
      renderer.clear()
      renderer.render(world.distant, world.horizon)
      renderer.clearDepth()
    }
    // Dissolve the finished image, not the individual triangles. Only
    // allocate the second view during the brief handoff to the real road.
    if (this.detail < 1) {
      if (this.detail > 0) {
        const { width, height } = renderer.domElement
        const scale = Math.min(1, 1280 / Math.max(width, height))
        this.image.setSize(Math.round(width * scale), Math.round(height * scale))
        renderer.setRenderTarget(this.image)
      }
      sky()
      renderer.render(this.veil, this.screen)
      renderer.render(this.scene, this.camera)
      if (!this.detail) return
      renderer.setRenderTarget(null)
    }
    sky()
    renderer.render(world.scene, this.live)
    if (this.detail < 1) {
      this.transition.material.opacity = 1 - this.detail
      renderer.render(this.transition, this.screen)
    }
  }

  dispose() {
    this.model.geometry.dispose()
    this.model.material.dispose()
    this.veil.geometry.dispose()
    this.veil.material.dispose()
    this.transition.material.dispose()
    this.image.dispose()
  }
}
