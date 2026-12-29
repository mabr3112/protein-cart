import * as T from 'three'
import { halo, rng } from './art.js'
import { ashCover, ashDensity, poolRadius } from './caldera.js'
import { FALL_TIME } from './race.js'
import { makeFrame, smooth, TAU } from './track.js'

const V = T.Vector3, up = new V(0, 1, 0), direction = new V()
const frame = makeFrame(), point = new V(), dummy = new T.Object3D()
const ash = new T.Color('#9c9b9f')
const flame = ['#ff3913', '#ff831a', '#ffcc38', '#fff8ac']
const spatter = ['#611b19', '#a3280e', '#e7420a', '#ff8718']
const smoke = ['#442c3c', '#61313c', '#914139', '#cf5025']
const tint = new T.Color()

// Each fragment is a faceted solid. Stretch the hot ones along their
// instantaneous velocity and shade their undersides with reflected fire.
class Fragments extends T.InstancedMesh {
  constructor(count, fog) {
    const geometry = new T.IcosahedronGeometry(1)
    const { normal } = geometry.attributes
    const colors = []
    for (let i = 0; i < normal.count; i++) {
      const light = 0.94 - normal.getY(i) * 0.24
      colors.push(light, light * light, light * light)
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    super(geometry, new T.MeshBasicMaterial({ vertexColors: true, fog }), count)
    this.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.frustumCulled = false
    this.count = 0
  }

  addRock(position, color, radius, length = radius, axis = up) {
    if (radius <= 0.001 || this.count === this.instanceMatrix.count) return
    dummy.position.copy(position)
    dummy.quaternion.setFromUnitVectors(up, axis)
    dummy.scale.set(radius, length, radius)
    dummy.updateMatrix()
    this.setMatrixAt(this.count, dummy.matrix)
    this.setColorAt(this.count++, tint.set(color))
  }

  finish() {
    this.visible = this.count > 0
    if (!this.visible) return
    this.instanceMatrix.needsUpdate = this.instanceColor.needsUpdate = true
  }
}

// Displacement in panorama coordinates. The first jolt lifts the cone,
// then lateral tremors die away as ash overtakes the summit.
const still = { x: 0, y: 0 }
function craterOffset(t) {
  if (t <= 0 || t >= 3.2) return still
  const power = smooth(0, 0.055, t) * smooth(3.2, 1.15, t)
  return {
    x: power * (0.0048 * Math.sin(31 * t) + 0.0024 * Math.sin(53 * t)),
    y: power * (0.008 * Math.sin(39 * t) + 0.006 * Math.sin(17 * t) + 0.013 * Math.exp(-7 * t)),
  }
}

const plumeDelay = level => 0.8 + level * 0.42
const sprayDelay = level => 0.52 + level * 0.56

class Volcano extends T.Group {
  constructor() {
    super()
    this.rocks = new Fragments(1120, false)
    this.light = halo('#ff7817', 1)
    this.add(this.rocks, this.light)
    const roll = rng(73106)
    this.jets = Array.from({ length: 142 }, () => {
      const start = roll()
      // Once airborne, each fragment keeps the origin it launched from.
      return { start, vx: (roll() - 0.5) * 2, speed: 0.47 + roll() * 0.72, r: 0.12 + roll() ** 3 * 0.54,
        plume: craterOffset(start * plumeDelay(5)), spray: craterOffset(start * sprayDelay(5)) }
    })
  }

  update(eruption, time, sky, horizon) {
    const age = eruption ? time - eruption.start : -1
    const vent = sky.material.uniforms.vent.value
    const shift = eruption?.level === 5 ? craterOffset(age) : still
    vent.z = shift.x
    vent.w = shift.y
    this.visible = age >= 0 && age < 8
    if (!this.visible) return
    const { level } = eruption, { rocks, light } = this
    const view = sky.material.uniforms.view.value
    const width = 100 * horizon.aspect
    this.quaternion.copy(horizon.quaternion)
    this.position.set(0, 0, -50 * horizon.projectionMatrix.elements[5]).applyQuaternion(this.quaternion)
    const sx = width / view.x, sy = 100 / view.y
    const x = (vent.x - view.z) * sx - width / 2
    const y = (vent.y - view.w) * sy - 50
    const power = 0.38 + level * 0.18
    const heat = smooth(0, 0.23, age) * smooth(2.35 + level * 0.48, 0.9, age)
    light.position.set(x + shift.x * sx, y + shift.y * sy, 4)
    light.material.opacity = heat * (0.9 + 0.1 * Math.sin(age * 19))
    light.scale.setScalar(19 + level * 9)
    rocks.count = 0

    // A rolling ash column, lit underneath by the blast.
    for (let i = 0; i < 13 + level * 7; i++) {
      const { start, vx, speed } = this.jets[i]
      const t = age - start * plumeDelay(level)
      if (t <= 0 || t > 3.8) continue
      const r = power * (1.1 + t * 2.75) * smooth(0, 0.28, t) * smooth(3.8, 2.1, t)
      const origin = level === 5 ? this.jets[i].plume : still
      point.set(x + origin.x * sx + t * (vx * (3 + level) + 2.4),
        y + origin.y * sy + t * (5.4 + speed * 7) * power, -3 - i % 4)
      rocks.addRock(point, smoke[Math.max(0, 3 - Math.floor(t * 2.1))], r, r * 0.87)
    }
    // Ballistic sprays fan out, cool and fall behind the cone.
    for (let i = 0; i < 22 + level * 24; i++) {
      const { start, vx, speed, r } = this.jets[i]
      const t = age - start * sprayDelay(level)
      const vy = speed * power * 28, dx = vx * power * 21
      if (t < 0 || t > vy / 14 + 0.11) continue
      const origin = level === 5 ? this.jets[i].spray : still
      for (let j = 0; j < 5; j++) {
        const u = t - j * 0.034
        if (u < 0) break
        const size = r * power * (1 - 0.17 * j) * smooth(-3, 0, (vy - 14 * u) * u)
        point.set(x + origin.x * sx + u * dx, y + origin.y * sy + u * (vy - 14 * u), 1.4)
        direction.set(dx, vy - 28 * u, 0).normalize()
        rocks.addRock(point, flame[Math.max(0, 3 - j)], size, size + 0.48, direction)
      }
    }
    // Hot fallout enters from above. Only the marked β-sheet strikes
    // in the near scene leave a pool on the road.
    for (let i = 0; i < level * 7; i++) {
      const { start, vx, speed, r } = this.jets[100 + i]
      const t = age - 0.38 - start * (1.65 + level * 0.34)
      if (t < 0 || t > 1.8) continue
      const dx = -10 - 12 * speed + vx * 9
      for (let j = 0; j < 10; j++) {
        const u = t - j * 0.026
        point.set(vx * width * 0.53 + dx * u, 56 - (42 * speed + 23 * u) * u, 5)
        direction.set(dx, -42 * speed - 46 * u, 0)
        const size = (r + 0.09) * (2 + level * 0.33) * (1 - j / 10)
        const length = Math.max(size * 1.4, direction.length() * 0.017)
        rocks.addRock(point, j ? flame[Math.floor((10 - j) / 3)] : '#902622', size, length, direction.normalize())
      }
    }
    rocks.finish()
  }
}

// Drape the warning and the cooling crust over the same banked road
// coordinates used by the collision test, including the end of a sheet.
class Pool extends T.Mesh {
  constructor() {
    super(new T.PlaneGeometry(2, 2, 32, 32), new T.ShaderMaterial({
      side: T.DoubleSide, fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), age: { value: 0 }, radius: { value: 0 },
        origin: { value: new T.Vector2() } },
      vertexShader: `
        #include <fog_pars_vertex>
        uniform float age, radius;
        varying vec2 p;
        void main(){
          p = uv * 2. - 1.;
          // A thick, uneven mantle with a short rolled edge. The warning
          // stays flat. As the pool spreads, lift along the road normal.
          float drift = age * .19;
          float folds = sin(p.x*11.+p.y*4.+drift) * sin(p.y*8.-drift);
          float lip = smoothstep(0., .19+.08*folds, radius-length(p));
          float height = lip * radius * (.62 + .14*folds + .09*sin(p.x*5.-p.y*7.));
          vec4 mvPosition = modelViewMatrix * vec4(position + normal*height,1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec2 p;
        uniform float age, radius;
        uniform vec2 origin;
        vec2 cell(vec2 q){
          return fract(sin(vec2(dot(q,vec2(23.1,79.7)),dot(q,vec2(87.5,31.9))))*4172.15);
        }
        float noiseAt(vec2 q){
          vec2 k=floor(q), f=smoothstep(0.,1.,fract(q));
          return mix(mix(cell(k).x,cell(k+vec2(1.,0.)).x,f.x),
                     mix(cell(k+vec2(0.,1.)).x,cell(k+1.).x,f.x),f.y);
        }
        void main(){
          float r=length(p);
          if(r>1.) discard;
          vec3 color;
          if(age<0.){
            float arc=fract(atan(p.y,p.x)*1.91-age*.5);
            if(r<.86 || arc>.79) discard;
            color=mix(vec3(1.,.04,.002),vec3(1.,.85,.13),.5+.5*cos(age*17.));
          }else{
            if(r>radius) discard;
            // Fractured, drifting crust. Heat follows the seams between
            // plates and cools in patches across the surface.
            vec2 q=p*4.3+origin;
            q+=.29*sin(q.yx*1.43+vec2(.13,-.09)*age)+.075*sin(q.yx*4.6+q.xy);
            float grain=noiseAt(q*7.)-.5;
            q+=.09*grain;
            float a=3., b=3.;
            for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
              vec2 k=floor(q)+vec2(float(i),float(j));
              float d=distance(k+.2+.6*cell(k),q);
              b=min(b,max(a,d));
              a=min(a,d);
            }
            float melt=noiseAt(q*.94+age*.035);
            float seam=b-a;
            float glow=1.-smoothstep(.0,.12+.46*melt,seam);
            float crack=1.-smoothstep(.012,.03+.23*melt*melt,seam);
            float heat=.45*melt+.41*glow+.31*crack+.15*grain+.38*exp(-age*1.85);
            color=mix(vec3(.012,.003,.006),vec3(.21,.009,.004),smoothstep(.08,.50,heat));
            color=mix(color,vec3(.76,.054,.003),smoothstep(.46,.79,heat));
            color=mix(color,vec3(.94,.29,.017),smoothstep(.77,1.13,heat));
          }
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }))
  }

  update(track, pool, time) {
    if (this.site !== pool.ca) {
      this.site = pool.ca
      this.material.uniforms.origin.value.set(pool.ca % 11, pool.ca % 17)
      const { position, normal, uv } = this.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        const d = pool.d + (uv.getY(i) * 2 - 1) * pool.radius
        const x = pool.x + (uv.getX(i) * 2 - 1) * pool.radius
        track.frame(d, x, 0.14, frame)
        position.setXYZ(i, frame.pos.x, frame.pos.y, frame.pos.z)
        normal.setXYZ(i, frame.up.x, frame.up.y, frame.up.z)
      }
      position.needsUpdate = normal.needsUpdate = true
      this.geometry.computeBoundingSphere()
      this.geometry.boundingSphere.radius += 1
    }
    this.material.uniforms.age.value = time - pool.hit
    this.material.uniforms.radius.value = poolRadius(pool, time) / pool.radius
  }
}

// Grey ash hides the horizon. The foreground uses real depth fog, so a
// nearby kart, the cockpit and the next few metres of road stay readable.
function ashCloud() {
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { cover: { value: 0 }, time: { value: 0 }, ash: { value: ash } },
    vertexShader: `
      varying vec2 p;
      void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform float cover,time;
      uniform vec3 ash;
      varying vec2 p;
      void main(){
        vec2 q=p*vec2(9.,6.)+vec2(.65,.23)*time;
        float whirl=sin(q.x+sin(2.2*q.y-time))*.55+cos(q.y+.7*q.x)*.45;
        float mist=smoothstep(.0,1.,cover+.7*whirl*cover*(1.-cover));
        gl_FragColor=vec4(ash*(1.+.085*whirl),mist*.985);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.renderOrder = 10
  mesh.frustumCulled = false
  return mesh
}

export function tremor(caldera, track, d, time) {
  let lift = 0
  for (const pool of caldera.lava) {
    const age = time - pool.hit
    if (age < 0 || age > 0.9) continue
    const weight = smooth(140, 24, Math.abs(track.gap(d, pool.d)))
    lift += weight * 0.49 * Math.sin(age * 30) * Math.exp(-4.6 * age)
  }
  return Math.max(-0.5, Math.min(0.5, lift))
}

export class CalderaFX extends T.Group {
  constructor(world) {
    super()
    this.volcano = new Volcano()
    this.ash = ashCloud()
    world.distant.add(this.volcano, this.ash)
    this.density = world.scene.fog.density
    this.color = world.scene.fog.color.clone()
    this.lights = [world.road.lamp, ...Object.values(world.pickups.lights).map(light => light.material)]
      .map(material => ({ material, opacity: material.opacity }))
    this.rocks = new Fragments(2400, true)
    this.add(this.rocks)
    this.pools = []
  }

  update(world, { time, caldera, racers }, focus, distance) {
    const eruption = caldera?.eruption
    this.volcano.update(eruption, time, world.sky, world.horizon)
    const cover = eruption?.level === 5 ? ashCover(time - eruption.start) : 0
    const fog = world.scene.fog
    fog.color.copy(this.color).lerp(ash, cover)
    fog.density = this.density + cover * (ashDensity(distance) - this.density)
    // Additive halos otherwise stay bright even through opaque fog.
    for (const { material, opacity } of this.lights) material.opacity = opacity * (1 - cover)
    this.ash.visible = cover > 0
    this.ash.material.uniforms.cover.value = cover
    this.ash.material.uniforms.time.value = time
    const track = world.track
    this.rocks.count = 0
    let used = 0
    for (const pool of caldera?.lava ?? []) {
      const gap = track.gap(focus.d, pool.d)
      if (gap < -115 || gap > 220) continue
      if (!this.pools[used]) {
        const surface = new Pool()
        this.pools.push(surface)
        this.add(surface)
      }
      const surface = this.pools[used++]
      surface.visible = true
      surface.update(track, pool, time)
      track.frame(pool.d, pool.x, 0.18, frame)
      this.strike(pool, time - pool.hit)
    }
    for (let i = used; i < this.pools.length; i++) this.pools[i].visible = false
    for (const p of racers) {
      if (!p.lavaFall || Math.abs(track.gap(focus.d, p.d)) > 160) continue
      track.frame(p.d, p.x, 0.22, frame)
      this.burn(FALL_TIME - p.fall)
    }
    this.rocks.finish()
  }

  // Local Y follows the road normal, even on a steeply banked strand.
  rock(x, y, z, color, radius, length = radius, dx = 0, dy = 1, dz = 0) {
    point.set(x, y, z).applyQuaternion(frame.rotation).add(frame.pos)
    direction.set(dx, dy, dz).normalize().applyQuaternion(frame.rotation)
    this.rocks.addRock(point, color, radius, length, direction)
  }

  strike(pool, age) {
    const side = Math.sign(pool.x) || 1
    if (age < 0) {
      // A trail of cooling fragments marks the previous positions of
      // the comet. It descends from the sky towards the pulsing ring.
      for (let i = 0; i < 68; i++) {
        const t = -age + i * 0.006, u = i / 68
        const distance = 1.45 + t * (68 - 16 * t)
        const r = (1 - u) * 1.38
        const x = t * side * 12 + r * Math.cos(i * 2.4)
        const z = -t * 13 + r * Math.sin(i * 2.4)
        this.rock(x, distance, z, flame[Math.floor((1 - u) * 3)], r * 0.86, r * 1.86, side * 12, 68 - 32 * t, -13)
      }
      const t = -age
      this.rock(t * side * 12, 1.1 + t * (68 - 16 * t), -t * 13, '#501c2b', 1.72)
      return
    }
    // Heavy clumps thrown up by the impact quickly settle into the crust.
    if (age < 1.1) {
      for (let i = 0; i < 38; i++) {
        const a = i * 2.4, speed = 5.3 + 5.1 * (0.5 + 0.5 * Math.sin(i * 13))
        const x = Math.cos(a), z = Math.sin(a)
        const t = age - i % 4 * 0.024
        const h = t * (speed - 10.8 * t)
        if (t <= 0 || h <= 0) continue
        const radius = pool.radius * (0.08 + t * (0.6 + i % 7 * 0.11))
        const size = (0.13 + i % 6 * 0.067) * (1.3 - t)
        this.rock(x * radius, h, z * radius, spatter[i % 4], size, size * (i % 3 + 1.3), 7 * x, speed - 21.6 * t, 7 * z)
      }
    }
  }

  burn(age) {
    const envelope = smooth(0, 0.09, age) * smooth(1.05, 0.47, age)
    for (let i = 0; i < 88; i++) {
      const a = i * 2.4, t = (age * (1.9 + i % 5 * 0.24) + i * 0.33) % 1
      const h = t * (2.5 + i % 5 * 0.56), r = (1.45 - t) * (0.2 + i % 7 * 0.14)
      const size = (0.56 - 0.5 * t) * envelope
      this.rock(Math.cos(a) * r + 0.3 * Math.sin(age * 31 + h), h, Math.sin(a) * r,
        flame[3 - Math.floor(4 * t)], size, size * 2.7, Math.sin(a + age * 10) * 0.35, 1)
    }
  }
}
