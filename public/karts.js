import * as T from 'three'
import { Batch, halo, rot, unlit } from './art.js'
import { buffers, jets } from './race.js'
import { racerModel } from './rivals.js'
import { foldMesh, ribbonPainter } from './fold-mesh.js'
import { TAU, clamp } from './track.js'

const V = T.Vector3
const cache = new Map()
const shellMaterial = new T.MeshPhongMaterial({
  vertexColors: true, shininess: 18, specular: 0x685343, side: T.DoubleSide,
})
const ribbonMaterial = new T.MeshPhongMaterial({
  vertexColors: true, shininess: 14, specular: 0x454161, side: T.DoubleSide,
})

function envelope(tint) {
  return new T.ShaderMaterial({
    transparent: true,
    uniforms: { tint: { value: new T.Color(tint) } },
    vertexShader: `
      varying vec3 vNormal, vEye;
      void main(){
        vNormal = normalMatrix * normal;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vEye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec3 vNormal, vEye;
      void main(){
        vec3 n=normalize(vNormal), v=normalize(vEye);
        vec3 l=normalize(vec3(-0.65,0.82,0.54));
        float edge=pow(1.-max(0.,dot(n,v)),2.);
        float spec=pow(max(0.,dot(n,normalize(l+v))),34.);
        float light=dot(n,l)*0.43+0.57;
        vec3 base=mix(tint*vec3(.04,.08,.28), tint*1.05, light);
        base += edge*mix(tint, vec3(.82,.99,1.), .42)+spec*1.3;
        float outline=smoothstep(.5,.94,edge)*.45;
        base=mix(base,vec3(.012,.036,.135),outline);
        gl_FragColor=vec4(base, .175+.56*edge+.48*spec+.25*outline);
        #include <colorspace_fragment>
      }`,
  })
}

function decode(buffer) {
  let offset = 0
  function take(Type, n) {
    const data = new Type(buffer, offset, n)
    offset += data.byteLength
    return data
  }
  function positions(n) {
    return Float32Array.from(take(Int16Array, n * 3), v => v / 16000)
  }
  const [size, levels] = take(Uint16Array, 2)
  const xyz = positions(size)
  const path = Array.from({ length: size }, (_, i) => new V().fromArray(xyz, i * 3))
  const ss = take(Uint8Array, size)
  const surfaces = []
  for (let i = 0; i < levels; i++) {
    offset += offset % 2
    const [n, faces] = take(Uint16Array, 2)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(positions(n), 3))
    geo.setAttribute('normal', new T.BufferAttribute(take(Int8Array, n * 3), 3, true))
    offset += offset % 2
    geo.setIndex(new T.BufferAttribute(take(Uint16Array, faces * 3), 1))
    surfaces.push(geo)
  }
  // Rival entries can have multiple chains. Each starts a new spline.
  const chains = []
  for (let start = 0, i = 1; i <= size; i++) {
    if (i !== size && !(ss[i] & 128)) continue
    ss[start] &= 127
    chains.push({ path: path.slice(start, i), ss: ss.subarray(start, i) })
    start = i
  }
  let details
  if (offset < buffer.byteLength) {
    const [n, bonds] = take(Uint16Array, 2)
    const p = positions(n)
    const edges = take(Uint16Array, bonds * 2)
    const kinds = take(Uint8Array, n)
    const atoms = Array.from({ length: n }, (_, i) => new V().fromArray(p, i * 3))
    // Heme atoms and iron, calcium, the fluorescent core and disulfides.
    const colors = [0xffab45, 0x7edcff, 0xff532e, 0xffef99, 0x65ffff, 0xceff19, 0xffdd2e]
    const radii = [0.018, 0.02, 0.02, 0.05, 0.065, 0.028, 0.032]
    const b = new Batch()
    atoms.forEach(({ x, y, z }, i) => {
      const r = radii[kinds[i]]
      b.ball(colors[kinds[i]], x, y, z, r, r, r, r > 0.04 ? 1 : 0)
    })
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i], c = edges[i + 1]
      b.rod(colors[kinds[a]], atoms[a], atoms[c], 0.014, 0.014, 5)
    }
    details = b.build()
  }
  return { chains, surfaces, details }
}

// Sweep a flattened ribbon along helical C-alpha arcs and a round tube through turns.
function cartoon(chain, low, index, scheme, thickness) {
  const { path, ss } = chain
  const geo = new T.BufferGeometry()
  const colors = [], positions = [], faces = []
  const curve = new T.CatmullRomCurve3(path)
  const count = (path.length - 1) * (path.length > 650 ? (low ? 1 : 2) : (low ? 2 : 5))
  const sides = low ? 6 : 10
  const p = curve.getPoints(count)
  const side = new V(0, 0, 1)
  const palette = scheme ?? ['#ff286d', '#ff2940', '#ff8b07', '#4b40ff', '#0beded', '#942cff', '#ff1c55', '#ffcd09']
  let stage = index
  for (let i = 0; i <= count; i++) {
    const progress = i / count * (path.length - 1)
    const k = Math.round(progress)
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(count, i + 1)]
    const tangent = c.clone().sub(a).normalize()
    const axis = b.clone().sub(a).cross(c.clone().sub(b)).normalize()
    if (axis.dot(side) < 0) axis.negate()
    if (axis.lengthSq() > 0) side.lerp(axis, ss[k] ? 0.62 : 0.18)
    side.projectOnPlane(tangent).normalize()
    if (!side.lengthSq()) side.set(0, 1, 0).projectOnPlane(tangent).normalize()
    const normal = new V().crossVectors(tangent, side)
    const weight = j => ss[clamp(j, 0, ss.length - 1)] ? 1 : 0
    const f = (weight(k - 1) + weight(k) * 2 + weight(k + 1)) / 4
    if (i && ss[k] && !ss[k - 1] && Math.round((i - 1) / count * (path.length - 1)) !== k) stage++
    // Custom ribbons start white so the painter can reuse this shading for every color.
    const color = new T.Color(thickness ? 0xffffff
      : ss[k] ? palette[stage % palette.length] : '#ffecc0')
    for (let j = 0; j < sides; j++) {
      const t = TAU * j / sides
      const w = Math.cos(t) * (0.034 + 0.054 * f) * (thickness ?? 1)
      const h = Math.sin(t) * (0.034 - 0.016 * f) * (thickness ?? 1)
      const v = b.clone().addScaledVector(side, w).addScaledVector(normal, h)
      positions.push(v.x, v.y, v.z)
      const shade = 1 - f * Math.pow(Math.abs(Math.cos(t)), 9) * 0.29
      colors.push(color.r * shade, color.g * shade, color.b * shade)
      if (i) {
        const u = i * sides + j, next = i * sides + (j + 1) % sides
        faces.push(u - sides, next - sides, u, u, next - sides, next)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  if (thickness) geo.userData.paint = ribbonPainter(chain, geo.attributes.color, sides)
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

function buildBody(info, index, low, { chains, surface, details, thickness }) {
  const group = new T.Group()
  for (const [i, chain] of chains.entries()) {
    if (chain.path.length < 2) continue
    const ribbon = cartoon(chain, low, index + i, info.ribbon, thickness)
    group.add(new T.Mesh(ribbon, ribbonMaterial))
  }
  if (details) group.add(new T.Mesh(details, unlit))
  let lining
  if (!low) {
    lining = new T.Mesh(surface, new T.MeshBasicMaterial({
      color: new T.Color(info.color).multiplyScalar(0.26), side: T.BackSide,
      transparent: true, opacity: 0.6, depthWrite: false,
    }))
    lining.renderOrder = 1
    group.add(lining)
  }
  const shell = new T.Mesh(surface, envelope(info.color))
  shell.name = 'envelope'
  shell.renderOrder = 2
  group.add(shell)
  if (thickness) group.userData.paint = appearance => {
    shell.material.uniforms.tint.value.set(appearance.shell)
    lining?.material.color.set(appearance.shell).multiplyScalar(0.26)
    for (const part of group.children) part.geometry.userData.paint?.(appearance)
  }
  return group
}

// Only the fixed library is cached by ID. Uploaded folds can have the same
// name as one another or a library entry and never request an asset by name.
async function prepareCar({ car, rival, protein }, low, info) {
  if (protein) return buildBody(info, car, low, foldMesh(protein, low))
  if (!cache.has(info.id)) {
    const base = rival === undefined ? './assets/' : './assets/rivals/'
    const loading = fetch(base + info.id + '.bin').then(async res => {
      if (!res.ok) throw new Error('Missing kart ' + info.id)
      const { chains, surfaces, details } = decode(await res.arrayBuffer())
      const bodies = []
      return low => {
        const level = Number(low)
        bodies[level] ??= buildBody(info, car, low, { chains, surface: surfaces[level], details })
        return bodies[level].clone()
      }
    })
    cache.set(info.id, loading)
    loading.catch(() => cache.delete(info.id))
  }
  return (await cache.get(info.id))(low)
}

const ink = '#0c1027', metal = '#4c4a60', white = '#f1deb2', steel = '#97a0ad'
const hardware = new Map()

// Each nacelle is a stack of tapered rings with a hollow exhaust and side fins.
function makeEngines(type, low) {
  const key = type * 2 + Number(low)
  if (hardware.has(key)) return hardware.get(key)
  const hull = new Batch(), lights = new Batch()
  const accent = ['#16608d', '#b53036', '#66339d', '#006859', '#9d2648'][type]
  const trim = ['#ed9c42', '#ffb74f', '#dc558b', '#68ffd0', '#ffcc3e'][type]
  const plasma = jets[type].color
  const exits = []
  for (const sign of [-1, 1]) {
    const x = sign * 1.13, y = -0.06
    const r = [0.335, 0.377, 0.228, 0.46, 0.205][type]
    const at = (u, v, w) => new V(x + sign * u, y + v, w)
    const panel = (a, b, c, d, color) => hull.quad(at(...a), at(...b), at(...c), at(...d), color)
    if (type === 3) {
      // Swept vanes straddle the wide, open turbine.
      for (const s of [-1, 1]) {
        panel([0.25, s * 0.24, -0.45], [0.73, s * 0.52, -0.7], [0.64, s * 0.44, 0.12], [0.28, s * 0.22, 0.5], accent)
        hull.rod(trim, at(0.73, s * 0.52, -0.7), at(0.64, s * 0.44, 0.12), 0.026, 0.054, 6)
      }
    } else if (type === 4) {
      // Three narrow bells in a triangular cluster with a split tail.
      for (const s of [-1, 1]) {
        panel([0.16, 0, -0.8], [0.77, s * 0.6, 0.85], [0.45, s * 0.31, 0.66], [0.15, 0, 0.37], accent)
        hull.rod(trim, at(0.21, 0, -0.76), at(0.77, s * 0.6, 0.85), 0.049, 0.014, 5)
      }
    } else {
      const tip = type === 1 ? 0.93 : 0.78
      panel([0.04, 0.09, -0.63], [tip, 0.16, 0.26], [tip, 0.16, 0.56], [0.07, 0.04, 0.48], white)
      panel([0.11, 0.1, -0.38], [tip, 0.17, 0.35], [tip, 0.17, 0.52], [0.13, 0.07, -0.06], trim)
      panel([0.2, 0.05, 0.05], [tip, 0.17, 0.52], [tip, 0.17, 0.57], [0.12, 0.07, 0.54], accent)
      panel([tip, 0.16, 0.24], [tip + 0.04, 0.45, 0.49], [tip + 0.04, 0.45, 0.62], [tip, 0.16, 0.57], accent)
      hull.rod(ink, at(0.13, 0.01, 0.49), at(tip, 0.12, 0.55), 0.052, 0.033, 5)
      hull.box(accent, x + sign * 0.12, y + 0.33, 0.2, 0.075, 0.4, 0.4, rot(0.55, 0, -sign * 0.25))
      hull.box(trim, x + sign * 0.16, y + 0.49, 0.3, 0.083, 0.065, 0.41, rot(0.55, 0, -sign * 0.25))
    }
    const pods = type === 4 ? [[0, 0.24], [-0.21, -0.13], [0.21, -0.13]]
      : type === 2 ? [[0, -0.225], [0, 0.225]] : [[0, 0]]
    for (const [u, v] of pods) {
      const cx = x + sign * u, cy = y + v
      const slices = type === 3 ? (low ? 16 : 32) : (low ? 9 : 16)
      const point = (z, radius, i) => new V(cx + Math.cos(i * TAU / slices) * r * radius,
        cy + Math.sin(i * TAU / slices) * r * radius, z)
      function band(z, radius, z2, radius2, color, batch = hull) {
        for (let k = 0; k < slices; k++) {
          const c = typeof color === 'function' ? color(k) : color
          batch.quad(point(z, radius, k), point(z, radius, k + 1),
            point(z2, radius2, k + 1), point(z2, radius2, k), c)
        }
      }
      exits.push([cx, cy, r])
      if (type === 3) {
        band(-0.56, 0.7, -0.51, 0.98, trim)
        band(-0.51, 0.98, -0.31, 1.04, accent)
        band(-0.31, 1.04, 0.36, 0.95, i => i % 4 === 0 ? ink : steel)
        band(0.36, 0.95, 0.52, 1.14, trim)
        band(0.52, 1.14, 0.73, 1.13, accent)
        band(0.73, 1.13, 0.8, 1, i => i % 4 === 0 ? trim : metal)
        band(0.8, 1, 0.8, 0.83, '#ffffff', lights)
        band(0.8, 0.83, 0.7, 0.7, ink)
        band(0.7, 0.7, 0.62, 0.64, trim)
        band(0.62, 0.64, -0.56, 0.7, i => i % 2 ? accent : ink)
        continue
      }
      band(-0.98, 0, -0.98, 0.66, ink)
      band(-1, 0.63, -0.93, 0.85, steel)
      band(-0.93, 0.85, -0.78, 0.97, accent)
      band(-0.78, 0.97, -0.68, 0.99, trim)
      band(-0.68, 0.99, -0.36, 1, white)
      band(-0.36, 1, -0.29, 1.01, accent)
      band(-0.29, 1.01, 0.05, 1.04, i => i < slices / 2 ? white : steel)
      band(0.05, 1.04, 0.23, 1.08, accent)
      band(0.23, 1.08, 0.31, 1.08, trim)
      band(0.31, 1.08, 0.44, 1.03, white)
      band(0.44, 1.03, 0.51, 0.96, metal)
      band(0.51, 0.96, 0.71, 0.89, i => i % 2 ? ink : metal)
      band(0.71, 0.89, 0.76, 0.91, ink)
      band(0.76, 0.91, 0.8, 0.86, trim)
      band(0.8, 0.86, 0.8, 0.69, ink)
      band(0.8, 0.69, 0.8, 0.59, '#ffffff', lights)
      band(0.8, 0.59, 0.7, 0.47, accent)
      band(0.7, 0.48, 0.7, 0, '#fffdf1', lights)
      if (!low && type !== 4) {
        for (let i = 0; i < 4; i++) {
          hull.box(ink, x + sign * r * 0.93, cy + 0.09, -0.61 + i * 0.07,
            0.03, 0.125, 0.036, rot(0.31, 0, 0))
        }
      }
    }
  }
  // Two nested plumes per nozzle. Keep their centers fixed as each cone
  // expands, including the stacked pair on the Plasma Twin.
  const flame = new Batch(), origins = []
  const profile = type === 3 ? [[0, 0.92], [0.12, 0.87], [0.27, 0.74], [0.56, 0.6], [1, 0.26]]
    : type === 4 ? [[0, 0.56], [0.21, 0.55], [0.45, 0.3], [0.51, 0.36], [1, 0]]
    : [[0, 0.55], [0.09, 0.58], [0.22, 0.45], [0.34, 0.49],
      [0.51, 0.32], [0.63, 0.33], [0.81, 0.16], [1, 0]]
  for (const [x, y, r] of exits) {
    const point = (angle, [z, rad]) => new V(x + r * Math.cos(angle) * rad, y + r * Math.sin(angle) * rad, z)
    for (const core of [0, 1]) {
      for (let i = 0; i < 10; i++) {
        const a = i * TAU / 10, b = (i + 1) * TAU / 10
        for (let j = 1; j < profile.length; j++) {
          flame.quad(point(a, profile[j - 1]), point(b, profile[j - 1]),
            point(b, profile[j]), point(a, profile[j]), plasma)
          for (let k = 0; k < 6; k++) origins.push(x, y, core)
        }
      }
    }
  }
  const tail = flame.build()
  tail.setAttribute('nozzle', new T.Float32BufferAttribute(origins, 3))
  const plume = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(plasma) }, surge: { value: 0 }, time: { value: 0 } },
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 nozzle;
      uniform float surge, time;
      varying float distanceOut, core;
      void main(){
        float z = distanceOut = position.z;
        core = nozzle.z;
        float ripple = sin(z*24.-time*39.+nozzle.x);
        float size = (1.-core*.45)*(1.+surge*smoothstep(.0,.13,z)*(1.23+.14*ripple));
        vec2 xy = nozzle.xy+(position.xy-nozzle.xy)*size;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(xy, z*(1.-core*.21), 1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float surge, time;
      varying float distanceOut, core;
      void main(){
        float z=distanceOut;
        float hot=1.-smoothstep(.0,.36+core*.48,z);
        float wave=pow(.5+.5*cos(z*24.-time*15.),4.)*surge;
        vec3 color=mix(tint,vec3(1.),min(1.,hot*.77+core*.24+wave*.16));
        float fade=1.-smoothstep(.31,1.,z);
        gl_FragColor=vec4(color,fade*(.32+.41*core+.13*wave));
        #include <colorspace_fragment>
      }`,
  })
  const result = { hull: hull.build(), lights: lights.build(), flame: tail, plume, exits }
  hardware.set(key, result)
  return result
}

const hoverHeight = 0.1

// Find the nearest point of the actual fold on each side. The two short
// clips meet the jet housings directly, even on an asymmetric protein.
function mounts(fold, scale, spread) {
  const points = fold.getObjectByName('envelope').geometry.attributes.position
  const clips = new Batch()
  const v = new V(), anchor = new V()
  for (const sign of [-1, 1]) {
    const socket = new V(sign * 0.94, -0.06, 0)
    let distance = Infinity
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i).applyQuaternion(fold.quaternion).multiply(scale)
      v.y += hoverHeight
      v.x /= spread
      const d = socket.distanceToSquared(v)
      if (d < distance) {
        anchor.copy(v)
        distance = d
      }
    }
    clips.rod(metal, anchor, socket, 0.085, 0.11, 6)
    clips.ball(steel, anchor.x, anchor.y, anchor.z, 0.08, 0.128, 0.15)
    clips.ball(ink, socket.x, socket.y, socket.z, 0.126, 0.15, 0.16)
  }
  return clips.build()
}

export async function kart(car, jet, low = false, buffer = 0, rival, protein) {
  const entry = { car, rival, protein }
  const info = racerModel(entry)
  const group = new T.Group()
  // The kart's idle animation moves the mount, preserving the driver's pose inside it.
  const fold = await prepareCar(entry, low, info)
  const body = new T.Group().add(fold)
  let appearance = protein?.appearance
  if (appearance) {
    fold.quaternion.fromArray(appearance.rotation).normalize()
    fold.userData.paint(appearance)
  }
  body.scale.set(1.16, 1.18, 1.19).multiplyScalar(info.scale)
  body.position.y = hoverHeight
  group.add(body)
  const kit = makeEngines(jet, low)
  const engines = new T.Group()
  const exhaust = new T.Mesh(kit.flame, kit.plume.clone())
  // Only the geometry is shared. Racers can fit the same jet to different tanks.
  const tint = buffers[buffer].color
  exhaust.material.uniforms.tint.value.set(tint)
  exhaust.renderOrder = 3
  exhaust.position.z = 0.77
  const spread = 1 + (info.scale - 1) * 0.55
  engines.scale.x = spread
  const clips = new T.Mesh(mounts(fold, body.scale, spread), shellMaterial)
  engines.add(clips)
  if (appearance) group.userData.setAppearance = next => {
    if (next.rotation.some((v, i) => v !== appearance.rotation[i])) {
      fold.quaternion.fromArray(next.rotation).normalize()
      clips.geometry.dispose()
      clips.geometry = mounts(fold, body.scale, spread)
    }
    if (['mode', 'shell', 'helix', 'sheet', 'loop'].some(key => next[key] !== appearance[key])) {
      fold.userData.paint(next)
    }
    appearance = next
  }
  group.add(engines)
  const nozzle = unlit.clone()
  nozzle.color.set(tint)
  engines.add(new T.Mesh(kit.hull, shellMaterial), new T.Mesh(kit.lights, nozzle), exhaust)
  const flares = []
  if (!low) {
    for (const [x, y, r] of kit.exits) {
      const sprite = halo(tint, r * 4.3)
      sprite.position.set(x, y, 1.07)
      flares.push({ sprite, r })
      engines.add(sprite)
    }
  }
  const normal = new T.Color(tint), hot = new T.Color('#ff467b')
  let surge = 0, last = 0, heat = 0
  group.userData.update = (t, thrust, boost, slide = 0, charged = false, burst = 0) => {
    const dt = Math.max(0, t - last)
    last = t
    surge += (Number(boost) - surge) * (1 - Math.exp(-dt * (boost ? 22 : 11)))
    body.rotation.y = Math.sin(t * 0.96) * 0.077
    body.position.y = hoverHeight + 0.032 * Math.sin(t * 2.85)
    // Keep the fold steady. Only the two attached jets vibrate at stage II.
    heat += ((charged ? 1 : burst) - heat) * (1 - Math.exp(-dt * 19))
    const shake = heat * (Math.sin(t * 85) + 0.52 * Math.cos(t * 119))
    const punch = burst * burst
    engines.scale.set(spread * (1 + 0.15 * heat), 1 + 0.34 * heat, 1 + 0.26 * heat)
    engines.rotation.x = surge * 0.13 + shake * 0.025
    engines.rotation.y = body.rotation.y + slide * 0.09
    engines.rotation.z = shake * 0.034
    engines.position.y = body.position.y - hoverHeight + surge * 0.05 + shake * 0.03
    nozzle.color.copy(normal).lerp(hot, heat)
    exhaust.material.uniforms.tint.value.copy(nozzle.color)
    exhaust.material.uniforms.surge.value = surge + 0.48 * heat + 0.8 * punch
    exhaust.material.uniforms.time.value = t
    const pulse = jet === 4 ? 1.13 + 0.15 * Math.sin(t * 24) : jet === 3 ? 0.78 : 1 + 0.061 * Math.sin(t * 43)
    exhaust.scale.z = (0.2 + 0.86 * thrust + 3.2 * surge + 0.78 * Math.abs(slide) + heat + 1.8 * punch) * pulse
    for (const { sprite, r } of flares) {
      sprite.material.color.copy(nozzle.color)
      sprite.scale.setScalar(r * (4.3 + 4 * surge + 3.3 * heat + 4 * punch))
      sprite.material.opacity = Math.min(1, 0.34 + 0.36 * thrust + 0.33 * surge + 0.23 * heat)
    }
  }
  group.userData.dispose = () => {
    clips.geometry.dispose()
    if (protein) {
      // The translucent shell and its lining share a surface.
      for (const geo of new Set(fold.children.map(part => part.geometry))) geo.dispose()
      for (const part of fold.children) {
        if (part.material !== ribbonMaterial) part.material.dispose()
      }
    }
    nozzle.dispose()
    exhaust.material.dispose()
    flares.forEach(({ sprite }) => sprite.material.dispose())
  }
  return group
}
