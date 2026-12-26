import * as T from 'three'
import { glow } from './art.js'
import { clamp, makeFrame } from './track.js'
import { jumpHeight } from './race.js'
import { MEGA_SCALE, TELE_DIVE, TELE_HOVER } from './items.js'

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

const hot = [0xff3911, 0xff820e, 0xffda4c, 0xfffee1]
const blue = [0x1956ff, 0x009dff, 0x57eaff, 0xe6ffff]
const frame = makeFrame()
const point = new T.Object3D()
const origin = new T.Object3D()
const color = new T.Color()

function pool(group, geometry, material, capacity) {
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.count = 0
  // Three creates instanceColor on the first setColorAt. An empty pool
  // must stay out of the render pass until its first update.
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
}

// Batch all shots and blasts into four draw calls. Each local effect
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
    this.tips = pool(this.group, new T.ConeGeometry(1, 2, 7).rotateX(Math.PI / 2), plasma, 320)
    this.light = pool(this.group, new T.PlaneGeometry(1, 1), aura, 120)
    this.ring = pool(this.group, new T.TorusGeometry(1, 0.026, 5, 40), new T.MeshBasicMaterial(), 96)
  }

  emit(events, now) {
    for (const [kind, , , d, x] of events) {
      if (kind === 'blast' || kind === 'teleBlast' || kind === 'miss') {
        this.bursts.push({ d, x, at: now, tones: kind === 'blast' ? hot : blue })
      }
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
    this.anchor(s.d, s.x, height)
    const size = locked ? 0.61 + dive * 0.46 : tele ? 1 : MEGA_SCALE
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
        const w = 0.42 * (1 - f)
        const x = Math.sin(j * 7.4 + f) * (1.22 - 0.38 * f)
        const y = 0.52 + f * (1.75 - 0.47 * Math.abs(x))
        part(this.tips, tones[f > 0.62 ? 0 : 1], x, y, 0.63 + 1.4 * f, w, w, w * 3.8, -0.84, -0.3 * x)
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
      const depth = locked ? 0.28 + f * 1.1 : f * (spark ? 6.1 : 4.1)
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

  ship(p, t) {
    this.anchor(p.d, p.x, 1.2 + jumpHeight(p))
    if (p.stun) {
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

  update(d, t, shots, racers) {
    const meshes = this.group.children
    for (const mesh of meshes) mesh.count = 0
    for (const s of shots) {
      if ((s.kind === 'mega' || s.kind === 'tele') && s.d > d - 160 && s.d < d + 220) this.shot(s, t, racers)
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i], age = (t - burst.at) / 0.85
      if (age >= 1) this.bursts.splice(i, 1)
      else if (Math.abs(burst.d - d) < 165) this.explosion(burst, Math.max(0, age))
    }
    for (const p of racers) {
      if ((p.stun || p.auto) && !p.finish && !p.fall && Math.abs(p.d - d) < 165) this.ship(p, t)
    }
    for (const mesh of meshes) {
      mesh.visible = !!mesh.count
      if (!mesh.count) continue
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    }
  }
}
