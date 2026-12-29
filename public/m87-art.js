import * as T from 'three'
import { CAPTURE_RADIUS, firstWell, releaseLane } from './m87.js'
import { makeFrame, smooth, TAU } from './track.js'
import { rng } from './random.js'

export const rings = ['Ember', 'Lens', 'Jets']
export const cores = ['Orbit', 'Flare', 'Rift']
export const m87Defaults = { ring: 0, core: 1 }

// Work in the painted panorama's coordinates so the orange knots stay
// registered on a bank, in portrait and in the rear-view mirror.
export const ringGlow = `
  uniform vec3 plasma;
  float glowBand(float x) { return exp(-x*x); }
  vec3 accretion(vec3 c, vec2 uv) {
    vec2 p = (uv - vec2(.682,.683))*vec2(2.4,1.);
    float r = length(p);
    if (r < .127 || r > .88) return c;
    float t = plasma.x, warp = plasma.z;
    float a = atan(p.y,p.x);
    float light = .92+.08*sin(2.*a-t*.57)+warp*.22;
    float body = glowBand((r-.254)*10.5);
    float gold = smoothstep(.015,.55,c.r)*light;
    c += gold * (c*vec3(.39,.54,.88) + vec3(.12,.038,.003)*body);
    c += vec3(.067,.009,.001)*glowBand((r-.298)*6.8)*light*smoothstep(.15,.23,r);
    if(plasma.y < .5) return c;
    if(plasma.y < 1.5) {
      // Swept wisps turn up around the silhouette and thin out in the dark.
      float x=p.x, y=p.y+.14*p.x;
      float bend = .192*exp(-pow(abs(x)*5.35,2.4));
      float u = y-bend;
      float v = y+.8*bend;
      float grain = .75+.13*sin(218.*r+4.*a-1.6*t)+.12*sin(576.*r-4.*a+t);
      float streak = glowBand(56.*u)+.57*glowBand(84.*v)+.23*glowBand(17.*u);
      float fade = smoothstep(.128,.18,r)*(1.-smoothstep(.26,.86,abs(x)));
      c += vec3(1.,.276,.039)*streak*grain*fade*(.6+.27*sin(a+1.5)+.2*warp);
      c += vec3(.67,.17,.029)*glowBand((r-.169)*190.)*light;
    } else {
      // Opposed, gently twisting jets beyond the rim.
      vec2 q=mat2(.825,-.565,.565,.825)*p;
      float z=abs(q.y);
      float beam=(q.x+.016*sin(q.y*13.-.4*t))/(.01+.12*z);
      float threads=.56+.25*sin(beam*17.+3.*z-.7*t)+.19*sin(beam*33.+1.4*t);
      float spark=glowBand(beam*1.1)*threads+.32*glowBand(beam*.34);
      c+=vec3(.99,.33,.075)*spark*smoothstep(.145,.245,z)*(1.-smoothstep(.22,.75,z))*light;
    }
    return c;
  }
`

// The shadow writes depth like the racers. Light from the far side of the
// accretion disk curls around it on a separate, translucent spherical shell.
const shapes = [
  { radius: CAPTURE_RADIUS * .42, pitch: -.103, bank: 0, thickness: 1, brightness: 1 },
  { radius: CAPTURE_RADIUS * .42, pitch: .06, bank: -.22, thickness: 1.24, brightness: .8 },
  { radius: CAPTURE_RADIUS * .49, pitch: -.11, bank: .14, thickness: .65, brightness: 1 },
]
const fire = `
  uniform float design, brightness;
  uniform vec3 plasma;
  vec3 heat(float intensity) {
    vec3 coal = vec3(.16,.003,.005);
    vec3 ember = vec3(1.,.061,.004);
    vec3 amber = vec3(1.,.38,.045);
    if (design > 1.5) {
      ember = vec3(.95,.021,.011);
      amber = vec3(1.,.18,.043);
    } else if (design > .5) {
      ember = vec3(1.,.15,.011);
      amber = vec3(1.,.68,.16);
    }
    float t = intensity + .07*plasma.z;
    vec3 c = mix(coal,ember,smoothstep(.04,.55,t));
    c = mix(c,amber,smoothstep(.55,.98,t));
    return brightness * mix(c,vec3(1.,.94,.69),smoothstep(.98,1.27,t));
  }
`

function lens(uniforms) {
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide, transparent: true, depthWrite: false, fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 local, eye;
      void main() {
        local = position;
        eye = -modelViewMatrix[3].xyz * mat3(modelViewMatrix);
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      ${fire}
      uniform mat4 projectionMatrix, modelViewMatrix;
      uniform float radius;
      varying vec3 local, eye;
      void main() {
        // Find the closest point on the sight line to the hole. The near
        // edge of the disk cuts across this glow as the camera passes.
        vec3 ray = normalize(eye-local);
        vec3 p = local-ray*dot(local,ray);
        // Test the depth of the bent light itself, so the road doesn't
        // clip the lower arc where the back of the shell meets the paving.
        vec4 clip = projectionMatrix * (modelViewMatrix * vec4(p,1.));
        if (clip.w <= 3.) discard;
        gl_FragDepth = .5+.5*clip.z/clip.w;
        float r = max(.001,length(p));
        // The upper arc fans out to meet the disk. Its reflection curls
        // tightly underneath. Both settle into a ring from overhead.
        float wing = max(0.,length(p.xz)-radius*.86);
        float bend = wing*wing/(wing+.48+1.5*p.y*p.y);
        float upper = smoothstep(-.35,.24,p.y)*(1.-ray.y*ray.y);
        float h = (r-radius-upper*bend)/(.86+.5*upper);
        vec3 right = normalize(vec3(eye.z,.00001,-eye.x));
        float a = atan(dot(p,cross(normalize(eye),right)),dot(p,right)+.00001);
        float hot = .54-.19*p.x/r+.1*p.y/r;
        float t = plasma.x;
        float eddy = sin(4.*a-1.6*t)+.45*sin(9.*a-2.7*t);
        float stream = h+.023*eddy;
        float line = 1.-smoothstep(.012,.036+fwidth(r),abs(r-radius-.035));
        float detail = 1.-smoothstep(.04,.19,fwidth(h));
        float stripe = sin(39.*stream+1.1*sin(17.*stream+3.*a-t));
        float flare = smoothstep(.68,.94,stripe)*(.5+.5*sin(7.*a+11.*h-t));
        float body = smoothstep(-.05,.24,h)*(1.-smoothstep(.46,1.08,h));
        float light = hot+.1*eddy+detail*(.14*stripe+.32*flare);
        float edge = 1.-smoothstep(2.4,3.98,r);
        float alpha = max(line,body)+.39*(1.-smoothstep(.49,1.14,h));
        vec3 c = heat(max(line*.96,light*body));
        gl_FragColor = vec4(c, min(1.,alpha)*edge*smoothstep(3.,8.,clip.w));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  return new T.Mesh(new T.SphereGeometry(1, 32, 20).scale(4, 2.85, 4), material)
}

// Sweep tapered, diamond-section ribbons around the hole. Each tier turns
// at its own speed. The beveled edges catch light even when seen edge-on.
function disk(uniforms) {
  const random = rng(8703), positions = [], motion = [], indices = []
  function ribbon(start, length, orbit, width, height, lift, speed, heat) {
    const n = Math.ceil(8 * length)
    const phase = random() * TAU
    for (let i = 0; i <= n; i++) {
      const u = i / n, angle = start + length * u
      const taper = Math.pow(Math.sin(Math.PI * u), .55)
      const r = orbit + (.5 - u) * width * 1.7 + .074 * Math.sin(3 * angle + phase)
      const y = lift + .048 * Math.sin(2 * angle + phase)
      const base = positions.length / 3
      const add = (distance, level, light) => {
        positions.push(distance * Math.cos(angle), level, distance * Math.sin(angle))
        motion.push(speed, light * (.58 + .42 * taper))
      }
      add(r - width * taper, y, heat * .69)
      add(r - width * taper * .4, y + height * taper, heat * 1.25)
      add(r + width * taper, y, heat * .3)
      add(r, y - height * taper, heat * .91)
      if (!i) continue
      for (let j = 0; j < 4; j++) {
        const a = base + j, b = base + (j + 1) % 4
        indices.push(a - 4, a, b, a - 4, b, b - 4)
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const r = 1.57 + .45 * i
    const step = TAU / (3 + i), edge = i / 6
    const speed = 3.2 / Math.pow(r, 1.45)
    for (let j = 0; j < 3 + i; j++) {
      const width = (.42 - .23 * edge) * (.8 + .4 * random())
      ribbon(j * step + i, step * (1.46 - .69 * edge), r, width, .13 - .084 * edge,
        (random() - .5) * .154, speed, .92 - .51 * edge + .27 * (random() - .5))
    }
  }
  for (let i = 0; i < 32; i++) {
    const r = 1.9 + random() * 3.22
    ribbon(random() * TAU, .14 + random() * .94, r, .03 + random() * .08,
      .021 + random() * .027, (random() - .5) * .51, 4 / Math.pow(r, 1.5), .55 + random() * .56)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('motion', new T.Float32BufferAttribute(motion, 2))
  geo.setIndex(indices)
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 5.5)
  const material = new T.ShaderMaterial({
    uniforms, fog: true, transparent: true,
    vertexShader: `
      #include <fog_pars_vertex>
      uniform vec3 plasma;
      attribute vec2 motion;
      varying float light, opacity;
      varying vec3 local;
      void main() {
        float a = plasma.x * motion.x;
        vec3 p = position;
        p.xz = mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        local = p;
        light = motion.y - .062*p.x;
        vec4 mvPosition = modelViewMatrix * vec4(p,1.);
        // Clear the chase camera as it crosses the outer wisps on a near miss.
        float approach = smoothstep(5.5,10.5,-modelViewMatrix[3].z);
        opacity = mix(1.,approach,smoothstep(1.6,2.8,length(p.xz))) * smoothstep(2.,5.,-mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      ${fire}
      varying float light, opacity;
      varying vec3 local;
      void main() {
        vec3 normal = normalize(cross(dFdx(local),dFdy(local)));
        float glint = dot(normal,vec3(-.14,.085,.12));
        if (opacity < .01) discard;
        gl_FragColor = vec4(heat(light+glint),opacity);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
  const mesh = new T.Mesh(geo, material)
  mesh.renderOrder = -1 // Write the near edge into the depth buffer before drawing the glow.
  return mesh
}

// A few pinpricks of infalling matter extend beyond the glowing gas.
// Both ends of each streak travel along the same inward spiral.
function debris(uniforms) {
  const rand = rng(8702), vertices = []
  for (let i = 0; i < 96; i++) {
    const phase = rand(), tilt = rand()
    vertices.push(phase, tilt, 0, phase, tilt, 0.001 + 0.003 * rand())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.boundingSphere = new T.Sphere(new T.Vector3(), 8)
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      uniform vec3 plasma;
      varying float intensity;
      void main(){
        float u=fract(position.x+plasma.x*(.12+position.y*.17));
        float f=u+position.z;
        float a=position.y*185.+f*(3.1+f*6.2);
        float tilt=position.y-.5;
        float r=7.28-5.81*f;
        vec3 p=r*vec3(cos(a),tilt*.72*sin(2.*a),sin(a));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        intensity=(.13+.39*abs(tilt*2.))*smoothstep(0.,.4,u)*(1.-smoothstep(.76,1.,u))
                  *(1.-smoothstep(32.,115.,-mv.z));
      }
    `,
    fragmentShader: `
      uniform float brightness;
      varying float intensity;
      void main(){
        gl_FragColor=vec4(brightness*vec3(1.,.29,.048),intensity);
        #include <colorspace_fragment>
      }
    `,
  })
  return new T.LineSegments(geo, material)
}

// The bright lower arc spills onto the road below the shadow.
function reflection(uniforms) {
  const geo = new T.PlaneGeometry(9.1, 7.7).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 coord;
      varying float depth;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        depth=-mv.z;
        coord=uv*2.-1.;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float brightness;
      varying vec2 coord;
      varying float depth;
      void main(){
        float shine=exp(-8.*coord.x*coord.x-5.*coord.y*coord.y);
        gl_FragColor=vec4(brightness*vec3(1.,.18,.009),shine*.56*(1.-smoothstep(50.,160.,depth)));
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(geo, material)
}

const frame = makeFrame(), core = makeFrame()
export class GravityWells extends T.Group {
  constructor(track, sky) {
    super()
    this.track = track
    this.plasma = sky.material.uniforms.plasma.value
    this.design = { value: 0 }
    this.radius = { value: shapes[0].radius }
    this.brightness = { value: 1 }
    const uniforms = {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      plasma: sky.material.uniforms.plasma, design: this.design, radius: this.radius,
      brightness: this.brightness,
    }
    const shadow = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.MeshBasicMaterial({ color: 0 }))
    const glow = lens(uniforms), gas = disk(uniforms), dust = debris(uniforms)
    const floor = reflection(uniforms)
    // At most eight wells can fit in the front and rear viewing distances.
    for (let i = 0; i < 8; i++) {
      const field = new T.Group()
      field.body = new T.Group()
      field.core = shadow.clone()
      field.disk = gas.clone()
      field.body.add(field.core, glow.clone(), field.disk, dust.clone())
      field.floor = floor.clone()
      field.add(field.body, field.floor)
      this.add(field)
    }
    this.select(m87Defaults.ring, m87Defaults.core)
  }

  select(ring, design) {
    this.plasma.y = ring
    this.design.value = design
    const shape = shapes[design]
    this.radius.value = shape.radius
    this.brightness.value = shape.brightness
    for (const field of this.children) {
      field.core.scale.setScalar(shape.radius)
      field.body.rotation.set(shape.pitch, 0, shape.bank)
      field.disk.scale.y = shape.thickness
    }
  }

  update(d, time, rate) {
    const { track, children, plasma } = this
    plasma.x = time
    plasma.z = Math.abs(rate - 1) / 0.15
    const begin = track.local(d - 155)
    const start = firstWell(track.wells, begin)
    let used = 0
    for (let n = 0; n < track.wells.length; n++) {
      const i = start + n
      const wrapped = i >= track.wells.length
      if (wrapped && !track.closed) break
      const well = track.wells[i % track.wells.length]
      if (well.d + (wrapped ? track.length : 0) > begin + 470) break
      const field = children[used++]
      field.visible = true
      field.floor.visible = well.inside
      field.floor.position.y = .12 - well.y
      track.frame(well.d, well.x, well.y, core)
      field.position.copy(core.pos)
      field.quaternion.copy(core.rotation)
    }
    for (let i = used; i < children.length; i++) children[i].visible = false
  }

  // Pull the real model off its racing line. Stretch it towards the core,
  // vanish inside the shadow, then restore it on the safe side of the lane.
  capture(model, p, time, scale) {
    const track = this.track, well = track.wells[p.captured - 1]
    const age = 1 - p.stun / p.stunDuration
    const release = smooth(.75, 1, age)
    const inward = smooth(0, .54, age)
    const twist = TAU * inward * well.side
    const orbit = Math.sin(Math.PI * inward)
    track.frame(p.d, release ? releaseLane(track, p) : p.x, 1.27 + (release ? 0 : p.stunLift), frame)
    track.frame(well.d, well.x, well.y, core)
    model.position.copy(frame.pos)
    model.quaternion.copy(frame.rotation)
    if (!release) {
      model.position.lerp(core.pos, inward)
      model.position.addScaledVector(core.right, 1.65 * orbit * Math.sin(twist))
        .addScaledVector(core.up, orbit * (2.1 + 1.4 * Math.cos(twist)))
      model.rotateZ(twist)
      model.rotateX(orbit * .78)
    } else {
      model.position.addScaledVector(frame.up, (1 - release) * 2.8)
    }
    const size = release || 1 - smooth(.15, .55, age)
    model.scale.setScalar(scale * size)
    model.scale.z *= 1 + 1.8 * inward * orbit
    if (!size) model.visible = false
    model.userData.update(time, 0, 0, 0, false, 0)
  }
}
