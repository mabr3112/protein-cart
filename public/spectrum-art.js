import * as T from 'three'
import { Batch, unlit } from './art.js'
import { JUMP_HEIGHT } from './race.js'
import { rng } from './random.js'
import { skipSite } from './track-math.js'
import { PORTAL_RADIUS, TAU, smooth } from './track.js'

export const auroras = ['Veil', 'Braid', 'Crown']
export const portals = ['Prism', 'Orbit', 'Iris']
export const spectrumDefaults = { aurora: auroras.indexOf('Braid'), portal: portals.indexOf('Iris') }

// Each curtain folds in depth. Its luminous hem and the long rays above
// it travel together, even when the camera rolls or drives through it.
function curtain(time, style, sky) {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    blending: T.AdditiveBlending,
    uniforms: { time, style, sky: { value: sky } },
    vertexShader: `
      uniform float time;
      uniform bool sky;
      varying vec2 v;
      varying float mist;
      void main() {
        vec3 p = position;
        float phase = modelMatrix[3].x * .034 + modelMatrix[3].z * .012;
        float t = time * .32 + phase;
        float u = p.x * 17.;
        float wave = sin(u + t) + .42 * sin(u * 2.3 - t * .6);
        float hem = .09 * wave + .12 * sin(u * .57 - t * .6);
        float bend = .11 * sin(uv.y * 2.4 + t * .7);
        p.z = .13 * wave + .05 * sin(u * 3.4 + t) + bend * uv.y;
        p.x += (.024 + bend * .28) * uv.y * uv.y;
        p.y = uv.y - .24 + hem * (sky ? .8 : .54);
        if (!sky) p.y += .45 * p.x * sin(phase);
        v = vec2(uv.x, uv.y);
        vec4 mv = modelViewMatrix * vec4(p,1.);
        // At arm's length only a faint wash reaches the cockpit.
        mist = sky ? 1. : (.1 + .9 * smoothstep(0.,35.,-mv.z)) *
          (1. - smoothstep(120.,300.,-mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float time;
      uniform int style;
      uniform bool sky;
      varying vec2 v;
      varying float mist;
      float line(float dist, float width) {
        return exp(-abs(dist) / width);
      }
      void main() {
        float t = time * .32;
        float x = v.x * 17.;
        float y = v.y;
        float u = x + sin(x * 1.8 + t * .5) * .31 + .19 * sin(2.4 * y + x + t);
        float rays = .55 + .17*sin(37.*u + t) + .15*cos(89.*u - t) + .13*sin(173.*u + t);
        float a = 0.;
        if (style == 0) {
          // A single, silk-like fold with drifting filaments.
          float h = y - .21 - .038 * sin(4. * u + t);
          float trail = smoothstep(-.04,.05,h) * exp(-(4. + 1.65*sin(3.*u - t)) * max(h,0.));
          a = line(h,.019) * .51 + line(h,.095) * .43 + trail * (.23 + 1.22 * rays * rays);
        } else if (style == 1) {
          // Three luminous cords twist over and under each other.
          for (int j=0; j<3; j++) {
            float angle = 2.3 * x + 1.3 * t + float(j) * 2.0944;
            float h = y - .29 - .141 * sin(angle) - .045 * sin(3.2 * u - t);
            float front = .65 + .32 * cos(angle);
            a += front * (.83 * line(h,.012) + .48 * line(h,.057) +
              .6 * rays * smoothstep(-.03,.06,h) * exp(-6. * max(h,0.)));
          }
        } else {
          // Scalloped fans of upright crystal rays with staggered tips.
          float fan = abs(sin(x * 1.92 - t));
          float ray = u * 4. + t * .19;
          float peak = .24 + .38 * fan + .13 * sin(floor(ray)*8.71);
          float h = y - .13 - .09 * fan;
          float tooth = 1. - abs(fract(ray) * 2. - 1.);
          float tip = peak * (.64 + .36 * tooth);
          float flame = smoothstep(-.06,.08,h) * (1.-smoothstep(tip-.095,tip,h));
          a = .29 * line(h,.1) + .45 * rays * line(h,.24) +
            flame * (.22 + .48 * rays + 1.12 * pow(tooth,5.)) * (.65 + .35 * fan);
        }
        float edge = smoothstep(0.,.16,min(v.x,1.-v.x)) * smoothstep(0.,.12,y) * (1.-smoothstep(.76,1.,y));
        gl_FragColor = vec4(.58,.195,1.,a * edge * mist * (sky ? .71 : .46));
      }`,
  })
}

const polar = (r, a, z = 0) => new T.Vector3(r * Math.cos(a), r * Math.sin(a), z)
const gems = ['#ff4169', '#ff933c', '#ffe568', '#73fa96', '#3ae7ff', '#7592ff', '#d669ff']
const ink = '#231938', gold = '#ffcf7e', light = '#fff6db'

// Combine the bevels, settings and jewels into a single rotating mesh.
function bezel(style) {
  const b = new Batch(unlit)
  const R = PORTAL_RADIUS
  function ring(radius, width, colour, z = 0) {
    const torus = new T.TorusGeometry(radius, width, 6, 72)
    b.shape(torus, colour, 0, 0, z)
    torus.dispose()
  }
  ring(R + .12, .17, ink)
  ring(R + .025, .049, light, .16)
  if (style === 0) {
    ring(R + .62, .1, gold)
    for (let i = 0; i < 28; i++) {
      const t = TAU * i / 28, a = t - .109, c = t + .109
      const color = new T.Color(gems[i % 7])
      const inner = polar(R + .12, t, .19), outer = polar(R + .62, t, .08)
      const l = polar(R + .36, a, .19), r = polar(R + .36, c, .19)
      const top = polar(R + .43, t, .46)
      b.tri(inner, l, top, color)
      b.tri(outer, top, l, color.clone().lerp(new T.Color(light), .5))
      b.tri(inner, top, r, color.clone().multiplyScalar(.47))
      b.tri(outer, r, top, color)
      b.tri(l, polar(R + .12, a, .07), inner, gold)
      b.tri(r, polar(R + .12, c, .07), inner, gold)
    }
  } else if (style === 1) {
    ring(R + .28, .065, '#78faff', .02)
    ring(R + .76, .036, '#eabfff')
    for (const sign of [-1, 1]) {
      const orbit = new T.Quaternion().setFromEuler(new T.Euler(0, .66, sign * .78, 'ZXY'))
      const torus = new T.TorusGeometry(R + 1.09, .052, 6, 72)
      b.shape(torus, sign < 0 ? '#8dfbff' : '#ffc4ff', 0, 0, 0, 1, 1, 1, orbit)
      torus.dispose()
      for (let k = 0; k < 7; k++) {
        const p = polar(R + 1.09, k * TAU / 7 + sign).applyQuaternion(orbit)
        b.ball(gems[k], p.x, p.y, p.z, k % 2 ? .14 : .24, undefined, undefined, 0)
      }
    }
  } else {
    ring(R + .38, .096, '#f5bcff')
    for (let i = 0; i < 21; i++) {
      const a = i * TAU / 21, color = new T.Color(gems[i % 7])
      const start = polar(R + .093, a - .16, .14), end = polar(R + .17, a + .2, .14)
      const tip = polar(R + (i % 3 ? 1.04 : 1.49), a + .4, -.27)
      const ridge = polar(R + .68, a + .15, .55)
      b.tri(start, end, ridge, color.clone().multiplyScalar(.38))
      b.tri(start, tip, ridge, color)
      b.tri(end, tip, ridge, color.clone().lerp(new T.Color(light), .64))
    }
  }
  return b.build()
}

// Fade just as the chase camera passes through. The front and rear views
// share the ring, but each camera sees it at its own distance.
const portalVertex = `
  varying vec2 point;
  varying float fade;
  #ifdef USE_COLOR
    varying vec3 tint;
  #endif
  void main() {
    #ifdef USE_COLOR
      tint = color;
    #endif
    point = uv * 2. - 1.;
    float d = -modelViewMatrix[3].z;
    fade = smoothstep(2.5, 8.5, d) * (1. - smoothstep(120., 265., d));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`

// Reduce Iris saturation in display RGB while preserving hue, HSL
// lightness and the separate opacity of the vortex.
const portalColor = `
  uniform int design;
  vec3 portalColor(vec3 rgb) {
    if (design != 2) return rgb;
    float high = max(rgb.r, max(rgb.g, rgb.b));
    float low = min(rgb.r, min(rgb.g, rgb.b));
    return mix(vec3((high + low) * .5), rgb, .8);
  }`

function setting(design) {
  return new T.ShaderMaterial({
    uniforms: { design },
    vertexColors: true, transparent: true, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: portalVertex,
    fragmentShader: `
      ${portalColor}
      varying vec3 tint;
      varying float fade;
      void main() {
        if (fade < .01) discard;
        gl_FragColor = vec4(tint, fade);
        #include <colorspace_fragment>
        gl_FragColor.rgb = portalColor(gl_FragColor.rgb);
      }`,
  })
}

function vortex(time, design) {
  return new T.ShaderMaterial({
    uniforms: { time, design },
    transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: portalVertex,
    fragmentShader: `
      varying vec2 point;
      varying float fade;
      ${portalColor}
      uniform float time;
      void main() {
        float r = length(point);
        float angle = atan(point.y,point.x) / 6.2831853;
        float depth = -log(.07 + r);
        float hue = angle + .43 * depth + time * .19;
        float wave = hue * 7.;
        if (design == 1) {
          hue = angle - .24 * depth - time * .16;
          wave = 2. * hue + depth * 3. - time * .33;
        } else if (design == 2) {
          hue = 2. * angle + (1.-r)*(1.-r) * .89 + time * .23;
          wave = hue * 5. + .3 * r;
        }
        vec3 color = clamp(abs(fract(hue + vec3(0.,.66667,.33333)) * 6. - 3.) - 1.,.04,1.);
        float arc = fract(wave);
        float shine = pow(.5+.5*cos(wave*6.2831853),9.);
        color = mix(color * (.56 + .48 * arc), vec3(1.), .46 * shine + .23 * pow(r,9.));
        color = mix(vec3(.99,.9,1.), color, smoothstep(.0,.11,r));
        gl_FragColor = vec4(portalColor(color),.5 * fade);
      }`,
  })
}

export class Spectrum extends T.Group {
  constructor(track) {
    super()
    this.track = track
    this.time = { value: 0 }
    this.style = { value: spectrumDefaults.aurora }
    this.design = { value: spectrumDefaults.portal }
    this.sky = new T.Group()
    const plane = new T.PlaneGeometry(1, 1, 128, 8)
    const distant = curtain(this.time, this.style, true)
    for (const [x, y, z, width, height] of [[-9, 15, -72, 213, 38], [12, 31, -108, 330, 54]]) {
      const m = new T.Mesh(plane, distant)
      m.position.set(x, y, z)
      m.scale.set(width, height, height)
      this.sky.add(m)
    }
    const near = curtain(this.time, this.style, false)
    const random = rng(track.theme.seed)
    this.folds = []
    let crossing = 0
    for (let d = 86; d < track.length; d += 150 + 95 * random()) {
      if (track.section(d).tube > .3) continue
      // Draw the same random values even for curtains we skip.
      const yaw = (random() - .5) * 1.55, height = 49 + random() * 33, width = 205 + random() * 90
      const i = crossing++
      // Keep alternate crossings, then thin those by a further 30%.
      if (i % 2 || skipSite(i / 2, .3)) continue
      const f = track.frame(d, track.sample(d, 'offset'))
      const m = new T.Mesh(plane, near)
      m.position.copy(f.pos)
      m.quaternion.copy(f.rotation)
      m.rotateY(yaw)
      m.scale.set(width, height, height)
      this.folds.push({ d, m })
      this.add(m)
    }
    this.gates = []
    const sites = track.items.filter(o => o.kind === 'portal')
    if (!sites.length) return
    const disk = new T.CircleGeometry(PORTAL_RADIUS, 72)
    const material = vortex(this.time, this.design)
    const rim = bezel(this.design.value), enamel = setting(this.design)
    for (const o of sites) {
      const f = track.frame(o.d, o.x, 1.27 + JUMP_HEIGHT)
      const gate = new T.Group()
      gate.position.copy(f.pos)
      gate.quaternion.copy(f.rotation)
      const hoop = new T.Mesh(rim, enamel)
      const field = new T.Mesh(disk, material)
      field.renderOrder = 1
      gate.add(hoop, field)
      this.add(gate)
      this.gates.push({ d: o.d, gate, hoop })
    }
  }

  select(aurora, portal) {
    this.style.value = aurora
    if (portal === this.design.value || !this.gates.length) return
    this.design.value = portal
    this.gates[0].hoop.geometry.dispose()
    const rim = bezel(portal)
    for (const { hoop } of this.gates) hoop.geometry = rim
  }

  update(d, time, drift) {
    this.time.value = time
    this.sky.position.x = drift * .55
    for (const fold of this.folds) {
      const gap = this.track.gap(d, fold.d)
      fold.m.visible = gap > -116 && gap < 320
    }
    for (const { d: at, gate, hoop } of this.gates) {
      const gap = this.track.gap(d, at)
      gate.visible = gap > -115 && gap < 280
      if (!gate.visible) continue
      hoop.rotation.z = time * [.14, -.65, .34][this.design.value]
      gate.scale.setScalar(smooth(-115, -85, gap))
    }
  }
}
