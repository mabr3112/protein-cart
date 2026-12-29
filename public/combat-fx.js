import * as T from 'three'
import { Batch, glow, rot, unlit } from './art.js'
import { clamp, makeFrame } from './track.js'
import { jumpHeight, SLAM_RADIUS } from './race.js'
import { MEGA_SCALE, TELE_DIVE, TELE_HOVER } from './items.js'
import { CANNON_SCALE, shellHeight } from './vesper.js'

// Draw the rim most brightly so the ship and the track stay visible
// through the bubble. A full shield has a second layer of moving cells.
const shell = new T.SphereGeometry(1, 40, 24)
export function shieldBubble() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: `
      varying vec3 normalV, eye;
      varying vec2 shellUV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        normalV = normalMatrix * normal;
        eye = -mv.xyz;
        shellUV = uv;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float time, power;
      varying vec3 normalV, eye;
      varying vec2 shellUV;
      float cell(vec2 p) {
        p = abs(p);
        return max(p.x, dot(p, vec2(.5, .8660254)));
      }
      void main() {
        float edge = 1. - max(0., dot(normalize(normalV), normalize(eye)));
        float rim = pow(edge, 2.4);
        vec2 tile = vec2(1., 1.73205);
        vec2 pos = shellUV * vec2(20., 8.66025) + vec2(time * .32, 0.);
        float d = min(cell(mod(pos, tile) - .5 * tile), cell(mod(pos + .5 * tile, tile) - .5 * tile));
        float lines = smoothstep(.466, .498, d) * smoothstep(.0, .28, sin(shellUV.y * 3.14159));
        float sweep = pow(.5 + .5 * cos(15. * shellUV.y - 3.6 * time), 18.);
        float sheen = power * (.21 * lines + .13 * sweep);
        vec3 base = mix(vec3(.12,.79,.80), vec3(.025,.31,.98), power);
        vec3 c = mix(base, vec3(.43,1.,1.), min(1., 1.9 * rim + 2. * sheen));
        gl_FragColor = vec4(c, min(1., .035 + power * .042 + (.72 + power * .65) * rim + sheen));
        #include <colorspace_fragment>
      }`,
  })
  const bubble = new T.Mesh(shell, material)
  bubble.scale.set(3.13, 2.34, 3.43)
  bubble.position.y = 0.22
  bubble.visible = false
  return bubble
}

// Armored side pods and a low plow. Leave the protein and both exhausts
// visible from the chase camera. All karts share one set of plates.
function plates() {
  const b = new Batch()
  for (const side of [-1, 1]) {
    const at = (x, y, z) => new T.Vector3(side * x, y, z)
    const nose = at(0, -0.26, -2.6), tip = at(2.17, -0.26, -1.32)
    b.quad(nose, tip, at(2.22, -0.74, -1.36), at(0, -0.74, -2.75), '#9e2931')
    b.rod('#ffdb69', nose, tip, 0.1, 0.1, 5)
    b.box('#441d39', side * 2.06, -0.35, 0, 0.55, 0.66, 3.04)
    for (let i = 0; i < 3; i++) {
      const z = i * 0.99 - 1.48
      const a = at(1.7, 0.01, z), c = at(2.32, 0.17, z + 0.11)
      const e = at(2.69, 0.55, z + 1.12), f = at(1.87, 0.3, z + 0.92)
      const g = at(2.53, -0.56, z + 0.96), h = at(1.93, -0.7, z + 0.86)
      b.quad(a, c, e, f, '#ff762b')
      b.quad(c, e, g, at(2.28, -0.42, z), '#c23728')
      b.quad(e, f, h, g, '#771d39')
      b.rod('#ffc94b', c, e, 0.07, 0.1, 5)
      b.rod('#ffedac', f, e, 0.075, 0.075, 5)
    }
    // A pair of lit bars on the trailing face of the armor.
    for (const y of [0.07, -0.24]) {
      b.box('#ffb32a', side * 2.26, y, 1.62, 0.59, 0.13, 0.12, rot(0, -side * 0.18, side * 0.31))
    }
  }
  return b.build()
}
const plateGeometry = plates()
export function armorPlates() {
  const armor = new T.Mesh(plateGeometry, unlit)
  armor.visible = false
  return armor
}

const wallColors = {
  proline: [0x63384b, 0xb66b53, 0xff793d, 0xffbd3d],
  c14: [0x30203e, 0xb65308, 0xffae13, 0xffef87],
  slam: [0x491444, 0xa51954, 0xff397c, 0xffccd9],
}
const hot = [0xff3911, 0xff820e, 0xffda4c, 0xfffee1]
const blue = [0x1956ff, 0x009dff, 0x57eaff, 0xe6ffff]
const frame = makeFrame()
const point = new T.Object3D()
const origin = new T.Object3D()
const color = new T.Color()

function pool(group, geometry, material, capacity) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.count = 0
  // Give the shader its color attribute even before the first shot.
  mesh.setColorAt(0, color)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
}

// Batch effects by geometry. Each local effect
// keeps its own orientation on a wall, an inside tube or a level road.
function part(mesh, hue, x, y, z, w, h = w, l = w, rx = 0, ry = 0, rz = 0) {
  if (mesh.count === mesh.instanceMatrix.count) return
  point.position.set(x, y, z).applyQuaternion(origin.quaternion).add(origin.position)
  point.rotation.set(rx, ry, rz)
  point.quaternion.premultiply(origin.quaternion)
  point.scale.set(w, h, l)
  point.updateMatrix()
  mesh.setMatrixAt(mesh.count, point.matrix)
  mesh.setColorAt(mesh.count++, color.set(hue))
}

export class CombatFX {
  constructor(track) {
    this.track = track
    this.group = new T.Group()
    this.bursts = []
    // Keep hot particles luminous in dark tunnels and let their centres
    // shade towards white, independently of the direction of the sun.
    const plasma = new T.ShaderMaterial({
      vertexShader: `
        varying vec3 heat;
        void main() {
          vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          float facing = max(0., n.z);
          float shine = max(0., dot(n, vec3(-.35, .43, .83)));
          heat = instanceColor * (.66 + .72 * facing) + pow(shine, 6.) * .16;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec3 heat;
        void main() {
          gl_FragColor = vec4(heat, 1.);
          #include <colorspace_fragment>
        }`,
    })
    const aura = new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide })
    this.flame = pool(this.group, new T.IcosahedronGeometry(1, 1), plasma, 1600)
    this.shards = pool(this.group, new T.OctahedronGeometry(), plasma, 768)
    this.tips = pool(this.group, new T.ConeGeometry(1, 2, 7).rotateX(Math.PI / 2), plasma, 320)
    this.light = pool(this.group, new T.PlaneGeometry(1, 1), aura, 120)
    this.ring = pool(this.group, new T.TorusGeometry(1, 0.026, 5, 40), new T.MeshBasicMaterial(), 96)
  }

  emit(events, now) {
    for (const [kind, , source, d, x, speed] of events) {
      if (kind === 'blast' || kind === 'teleBlast' || kind === 'miss') {
        this.bursts.push({ d, x, at: now, tones: kind === 'blast' ? hot : blue })
      }
      if (kind === 'slam') this.bursts.push({ d, x, at: now, slam: true })
      if (kind === 'wallBreak') this.bursts.push({ d, x, at: now, wall: source, speed })
    }
  }

  anchor(d, x, height) {
    this.track.frame(d, x, height, frame)
    origin.position.copy(frame.pos)
    origin.quaternion.copy(frame.rotation)
  }

  shot(s, time, racers) {
    const tele = s.kind === 'tele'
    const tones = tele ? blue : hot
    const locked = tele && s.age !== null
    const dive = locked ? clamp((s.age - TELE_HOVER) / TELE_DIVE, 0, 1) : 0
    const t = time + s.id
    const target = locked && !s.dodged && racers.find(p => p.id === s.target)
    const lift = target ? jumpHeight(target) * 0.64 : 0
    const height = locked ? 1.25 + (3.77 + lift + 0.1 * Math.sin(t * 9)) * (1 - dive ** 0.78) : tele ? 6.4 : 1.54
    const cannon = s.gun !== undefined
    this.anchor(s.d, s.x, cannon ? shellHeight(this.track, s) : height)
    if (cannon) origin.rotateY(Math.PI + Math.atan(s.slope))
    const scale = cannon ? CANNON_SCALE : 1
    const size = locked ? 0.61 + dive * 0.46 : tele ? 1 : MEGA_SCALE * scale
    const spin = t * 7
    part(this.light, tones[0], 0, 0, 0, 9 * size)
    if (locked) {
      // The blue pair turns nose down. The first movement and a bright
      // white core mark the plunge without displaying a timing meter.
      const orbit = 1.21 * (1 - dive * 0.36)
      const tilt = 0.42 + Math.sin(s.age * 4 + s.age ** 3 * 1.8) * 0.32
      for (const side of [-1, 1]) {
        part(this.ring, tones[2], 0, 0, 0, orbit, orbit, orbit, 1.25, side * tilt)
      }
      origin.rotateX(-Math.PI / 2)
    } else {
      // Lift tongues of fire above the trail so the flame silhouette
      // still reads when the driver looks straight down the shot's axis.
      for (let j = 0; j < 17; j++) {
        const f = (t * 2.7 + j * 0.618) % 1
        const w = 0.42 * (1 - f) * scale
        const x = Math.sin(j * 7.4 + f) * (1.22 - 0.38 * f)
        const y = 0.52 + f * (1.75 - 0.47 * Math.abs(x))
        part(this.tips, tones[f > 0.62 ? 0 : 1], x * scale, y * scale, (0.63 + 1.4 * f) * scale, w, w, w * 3.8, -0.84, -0.3 * x)
      }
    }
    origin.rotateZ(spin)
    for (const side of [-1, 1]) {
      part(this.flame, tones[0], 0.55 * side * size, 0, 0, 0.97 * size)
      part(this.flame, tones[2], 0.56 * side * size, 0, 0, 0.8 * size, 0.82 * size, 1.15 * size)
      part(this.flame, tones[3], 0.56 * side * size, 0, -0.75 * size, 0.5 * size)
    }
    // Tongues of flame peel off the spinning pair. Scatter the hottest
    // flecks into a trail and taper them away from the core.
    for (let j = 0; j < 42; j++) {
      const spark = j > 29
      const f = (t * (2.1 + (j % 5) * 0.14) + j * 0.618) % 1
      const angle = j * 2.4 + f * 0.9
      const r = (0.73 + 0.38 * Math.sin(j * 7) + f * (spark ? 1.3 : -0.56)) * size
      const x = Math.cos(angle) * r, y = Math.sin(angle) * r
      const depth = locked ? 0.28 + f * 1.1 : scale * f * (spark ? 6.1 : 4.1)
      const w = size * (spark ? 0.08 : locked ? 0.29 : 0.48) * (1.1 - f)
      const shade = dive ? 3 : spark ? 2 : Math.max(0, Math.floor(3.55 - 3.9 * f))
      part(spark ? this.flame : this.tips, tones[shade], x, y, depth, w, w, w * (locked ? 2.7 : 3.6), 0.24 * y, -0.24 * x)
    }
    if (locked) {
      origin.quaternion.copy(frame.rotation)
      part(this.light, tones[dive ? 3 : 1], 0, 0, 0.9, dive ? 6 : 2.6)
    } else part(this.light, tones[1], 0, 0, 2.8, 6 * size)
  }

  explosion(burst, age) {
    const { d, x, tones } = burst
    this.anchor(d, x, 1.3)
    const wave = 1 - (1 - age) ** 3
    const radius = 0.6 + wave * 6.9
    part(this.light, tones[1], 0, 0, 0, 15 * (1 - age))
    if (age < 0.48) {
      const r = radius * 1.1
      part(this.ring, tones[2], 0, -0.5, 0, r, r, r * (1 - age), Math.PI / 2)
      part(this.ring, tones[1], 0, 0, 0, r * 0.8, r * 0.8, r * 0.8, 0.37)
    }
    for (let i = 0; i < 54; i++) {
      const a = i * 2.4
      const r = radius * (0.3 + ((i * 0.77) % 1) * 0.8)
      const y = wave * (1.1 + i % 8) - age * age * 10
      const w = (1 - age) ** 2 * (i % 3 ? 0.26 : 1.22)
      const shade = Math.min(3, Math.floor((1 - age) * 2 + i % 3))
      part(this.flame, tones[shade], r * Math.cos(a), y, r * Math.sin(a), w, w, w * 1.6, a, age * 5)
    }
  }

  slam({ d, x }, age) {
    if (age >= 1) return
    this.anchor(d, x, 0.38)
    const radius = SLAM_RADIUS * (1 - (1 - age) ** 3)
    part(this.light, 0x66fff6, 0, 0, 0, 14 * (1 - age))
    part(this.ring, 0x99fff6, 0, 0, 0, radius, radius, 6 * (1 - age), Math.PI / 2)
    for (let i = 0; i < 36; i++) {
      const angle = Math.PI * i / 35
      const w = (1 - age) * 0.22, r = radius * (1 - (i % 5) * 0.1)
      const y = age * (1 - age) * (5 + i % 9)
      part(this.flame, i % 2 ? 0xff438a : 0x40faff, r * Math.cos(angle), y, r * Math.sin(angle), w, 3 * w, w, angle, i)
    }
  }

  breakWall({ d, x, wall, speed }, age) {
    const tones = wallColors[wall]
    const height = this.track.level.proline
    const seconds = age * 0.85
    const fade = 1 - age * age
    this.anchor(d, x, height * 0.5)
    if (age < 0.32) {
      const r = 0.4 + age * 16
      part(this.light, tones[2], 0, 0, 0, 8 * (1 - age / 0.32))
      part(this.ring, tones[3], 0, 0, 0, r, r, r)
    }
    // The outer panels crumble in place. The center splinters carry
    // the kart's momentum down the road, then tumble out of its wake.
    if (wall !== 'proline') {
      const span = this.track.sample(d, 'span'), center = this.track.sample(d, 'offset')
      for (let i = 0; i < 18; i++) {
        this.anchor(d, center + span * ((i + 0.5) / 9 - 1), 0)
        const w = Math.min(1.6, span / 9) * fade
        const y = height * 0.45 + seconds * (3 + i % 5 - 16 * seconds)
        part(this.shards, tones[i % 3], 0, y, -seconds * (i % 7), w, height * 0.48 * fade, 0.48 * fade, age * 9, i, age * i)
      }
    }
    this.anchor(d + speed * seconds * (1 - 0.25 * age), x, 0)
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1
      const f = (i * 0.618) % 1
      const dx = side * (0.25 + 1.65 * f + seconds * (3.4 + i % 7))
      const y = height * ((i * 0.39) % 1) + seconds * (3 + i % 10 - 18 * seconds)
      const z = seconds * (i % 13 - 6)
      const w = (0.12 + 0.57 * f) * fade
      part(this.shards, tones[Math.floor(f * 4)], dx, y, z, w, w * 0.65, w * 0.32, i + age * 9, age * i, side * age * 13)
    }
  }

  ship(p, t) {
    this.anchor(p.d, p.x, 1.2 + jumpHeight(p))
    if (p.slamHeight || p.slamBoost) {
      const strength = p.slamHeight ? 1 : Math.min(1, p.slamBoost * 5)
      part(this.ring, 0x73ffec, 0, -0.5, 0, 1.66, 1.66, 2 * strength, Math.PI / 2)
      for (let i = 0; i < 6; i++) {
        const angle = t * 9 + i * Math.PI / 3
        part(this.light, 0x41ffe9, Math.sin(angle) * 1.66, -0.5, Math.cos(angle) * 1.66, strength)
      }
    }
    if (p.stun && !p.captured) {
      for (let n = 0; n < 6; n++) {
        const f = (t * 1.25 + n * 0.71) % 1
        const w = (1 - f) * 0.31
        part(this.flame, n % 2 ? 0x49446d : 0x706781, Math.sin(n + f) * 0.88, 0.7 + 2.63 * f, f, w)
      }
    }
    if (p.auto) for (const side of [-1, 1]) {
      part(this.light, 0xff9a32, side * 1.36, 0, 1.6, 3.2)
      for (let i = 0; i < 16; i++) {
        const u = (t * 1.88 + i * 0.618) % 1
        const a = i * 2.4 + u * 2
        const w = 0.08 * (1 - u)
        const x = side * (1.26 + 0.36 * u + 0.48 * Math.cos(a))
        part(this.flame, i % 2 ? 0xffeb78 : 0xff972d, x, 0.44 * Math.sin(a), u * 5, w, w, w * 9)
      }
    }
  }

  update(d, t, shots, racers, warmup = false) {
    const meshes = this.group.children
    for (const mesh of meshes) mesh.count = 0
    for (const s of shots) {
      const gap = this.track.gap(d, s.d)
      if ((s.kind === 'mega' || s.kind === 'tele') && gap > -160 && gap < 220) this.shot(s, t, racers)
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i], age = (t - burst.at) / 0.85
      if (age >= 1) this.bursts.splice(i, 1)
      else if (Math.abs(this.track.gap(d, burst.d)) < 165) {
        if (burst.slam) this.slam(burst, Math.max(0, age * 1.8))
        else if (burst.wall) this.breakWall(burst, Math.max(0, age))
        else this.explosion(burst, Math.max(0, age))
      }
    }
    for (const p of racers) {
      if ((p.stun || p.auto || p.slamHeight || p.slamBoost) && !p.finish && !p.fall &&
          Math.abs(this.track.gap(d, p.d)) < 165) this.ship(p, t)
    }
    for (const mesh of meshes) {
      // Zero instances draw no particles, but let Three prepare both
      // the main and mirror programs during the countdown.
      mesh.visible = warmup || !!mesh.count
      if (!mesh.count) continue
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    }
  }
}

// Rasterize the three arms once. Both edges sample the same premultiplied texture.
function spiralTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.translate(256, 256)
  ctx.scale(512 / 208, 512 / 208)
  const arm = new Path2D('M4 0C8 8 2 15-6 14C-24 12-29-12-11-25C18-46 54-13 40 22C20 69-49 63-66 10C-83-46-29-97 35-82C61-76 82-58 96-36')
  for (const [color, width, angle] of [['#8a41ff7a', 6, 0], ['#f0ddff', 0.95, 0], ['#ff98ff', 0.6, 14]]) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.rotate(angle * Math.PI / 180)
    for (let i = 0; i < 3; i++) {
      ctx.stroke(arm)
      ctx.rotate(2 * Math.PI / 3)
    }
    ctx.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.premultiplyAlpha = true
  return texture
}

// Two mirrored strips in one draw. Leave the middle 52% of the screen untouched.
export class GravityLens extends T.Mesh {
  constructor() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute([
      -1, -1, 0, -0.52, -1, 0, -0.52, 1, 0, -1, 1, 0,
      0.52, -1, 0, 1, -1, 0, 1, 1, 0, 0.52, 1, 0
    ], 3))
    geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
    super(geometry, new T.ShaderMaterial({
      depthWrite: false, depthTest: false, transparent: true, premultipliedAlpha: true,
      uniforms: { spiral: { value: spiralTexture() }, lens: { value: new T.Vector3() } },
      vertexShader: `
        varying vec2 edge;
        void main() {
          edge = vec2(1. - abs(position.x), 1. + position.y) * .5;
          gl_Position = vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D spiral;
        uniform vec3 lens;
        varying vec2 edge;
        void main() {
          vec2 p = (edge - vec2(.02, .5)) * vec2(1., lens.x);
          vec2 uv = mat2(lens.y, lens.z, -lens.z, lens.y) * p + .5;
          vec4 swirl = texture2D(spiral, uv) * (.86 * (1. - smoothstep(.04, .22, length(p))));
          float r = length((edge - vec2(.5, .54)) / vec2(.707, .764));
          float a = .267 * smoothstep(.46, .68, r) + .66 * smoothstep(.68, .96, r);
          float border = min(edge.x, min(edge.y, 1. - edge.y) * lens.x);
          float rim = 1. - smoothstep(0., .07 * min(1., lens.x), border);
          vec4 glow = mix(vec4(.39, .12, .76, 1.) * a, vec4(.79, .52, 1., 1.), .36 * rim);
          glow *= 1. - smoothstep(.03, .24, edge.x);
          gl_FragColor = swirl + (1. - swirl.a) * glow;
        }`
    }))
    this.frustumCulled = false
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  }

  prepare(renderer, camera) {
    renderer.initTexture(this.material.uniforms.spiral.value)
    renderer.compile(this, camera)
  }

  update(focus, id, t, aspect) {
    if (focus.id !== id || focus.finish || !(focus.gravity > 0)) return false
    const phase = this.reducedMotion.matches ? 0 : t * 2 * Math.PI / 5.4
    const size = Math.min(0.96 / aspect, 0.56)
    this.material.uniforms.lens.value.set(1 / aspect, Math.cos(phase) / size, Math.sin(phase) / size)
    return true
  }

  dispose() {
    this.geometry.dispose()
    this.material.uniforms.spiral.value.dispose()
    this.material.dispose()
  }
}
