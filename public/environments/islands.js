import * as T from 'three'
import { Batch, glow, solid, unlit } from '../art.js'
import { TAU } from '../track.js'

const V = T.Vector3
const lantern = '#ffe499'
const iron = '#17203a', bronze = '#be7945', brass = '#efb763'

// Crooked trunks and uneven shelves of foliage catch the moonlight.
export function pine(batch, base, size, roll, snow) {
  const lean = (roll() - 0.5) * 0.32
  const p = (h, dx = 0, dz = 0) => new V(base.x + size * (dx + lean * h * h),
    base.y + h * size, base.z + dz * size)
  batch.rod('#442639', p(-0.1), p(0.82), size * 0.064, size * 0.018, 5)
  const tone = roll()
  const leaves = snow ? ['#214456', '#235367', '#3b7684'] :
    tone < 0.18 ? ['#5b3246', '#963e43', '#da6743'] :
    tone < 0.65 ? ['#0b2f3b', '#105054', '#20826a'] : ['#162c46', '#15435b', '#296e78']
  for (let k = 0; k < 3; k++) {
    const ring = []
    const h = 0.16 + k * 0.225
    const peak = p(h + 0.47)
    for (let j = 0; j < 8; j++) {
      const t = TAU * j / 8 + k
      const r = (0.32 - k * 0.066) * (0.76 + roll() * 0.38)
      ring.push(p(h + roll() * 0.08, Math.sin(t) * r, Math.cos(t) * r))
    }
    for (let j = 0; j < 8; j++) {
      const a = ring[j], b = ring[(j + 1) % 8]
      batch.tri(a, b, peak, leaves[k])
      batch.tri(b, a, p(h - 0.03), '#111f34')
      if (snow) batch.tri(a.clone().lerp(peak, 0.29), b.clone().lerp(peak, 0.35),
        peak.clone().add(new V(0, size * 0.015, 0)), '#93c8e3')
    }
  }
}

function tower(b, lights, base, size, snow) {
  const p = (h, x = 0, z = 0) => new V(base.x + x * size, base.y + h * size, base.z + z * size)
  const ring = (a, h, radius, r2, color) => b.rod(color, p(a), p(h), size * radius, size * r2, 8)
  ring(-0.05, 0.64, 0.23, 0.133, '#494056')
  for (let i = 1; i < 5; i++) ring(i * 0.125, i * 0.125 + 0.012, 0.24 - i * 0.018, 0.235 - i * 0.018, '#242d46')
  ring(0.57, 0.64, 0.14, 0.188, bronze)
  ring(0.64, 0.79, 0.17, 0.16, iron)
  ring(0.79, 0.85, 0.21, 0.17, '#813d46')
  ring(0.84, 1.17, 0.19, 0.012, snow ? '#5498a5' : '#93434a')
  ring(1.11, 1.28, 0.032, 0.008, brass)
  const top = p(1.28)
  lights.ball(lantern, top.x, top.y, top.z, size * 0.018)
  for (let j = 0; j < 8; j++) {
    const x = Math.sin(j * TAU / 8), z = Math.cos(j * TAU / 8)
    lights.rod('#ffd287', p(0.67, x * 0.163, z * 0.163), p(0.76, x * 0.158, z * 0.158), size * 0.019)
    if (j % 2 === 0) lights.rod('#fba651', p(0.31, x * 0.19, z * 0.19), p(0.35, x * 0.18, z * 0.18), size * 0.013)
    b.rod('#492d40', p(0.82, x * 0.196, z * 0.196), p(1.16), size * 0.012, size * 0.003, 4)
  }
}

function island(b, lights, falls, x, y, z, s, landmark, roll, snow) {
  const at = (u, h, v) => new V(x + u * s, y + h * s, z + v * s)
  const rim = Array.from({ length: 11 }, (_, i) => {
    const t = TAU * i / 11, r = 0.84 + roll() * 0.25
    return [Math.sin(t) * r, Math.cos(t) * r]
  })
  const tier = (h, r, variance) => rim.map(([u, v]) => at(u * r, h - roll() * variance, v * r))
  const ledge = tier(-0.1, 1, 0.14)
  const middle = tier(-0.34, 0.92, 0.29)
  const low = tier(-0.75, 0.53, 0.43)
  const grass = tier(0.01, 0.96, 0.05)
  const bottom = at(-0.22, -1.68, 0)
  const stone = ['#27283f', '#3a324b', '#1d293f', '#46364f', '#303650']
  for (let i = 0; i < rim.length; i++) {
    const k = (i + 1) % rim.length
    b.tri(at(0, 0.06, 0), grass[i], grass[k], snow ? '#95c5d3' : '#37685b')
    b.quad(grass[i], ledge[i], ledge[k], grass[k], snow ? '#638ba4' : '#1a4948')
    b.quad(ledge[i], middle[i], middle[k], ledge[k], stone[i % 5])
    b.quad(middle[i], low[i], low[k], middle[k], stone[(i * 3) % 5])
    b.tri(low[i], bottom, low[k], '#1b223d')
    const [u, v] = rim[i]
    if (i % 3 === 1) {
      const cliff = at(u * 0.84, -0.07, v * 0.84)
      b.rod(stone[k % 5], at(u * 0.56, -0.73 - roll() * 0.6, v * 0.56), cliff, s * 0.04, s * 0.21, 5)
    }
    if (i % 2 === 0) {
      b.rod(snow ? '#5289a1' : '#0a373b', grass[i], at(u * 1.14, -0.45 - roll() * 0.5, v * 1.14), s * 0.045, 0, 4)
    }
  }
  for (let j = 0; j < 11; j++) {
    const theta = roll() * TAU, r = 0.44 + roll() * 0.48
    pine(b, at(Math.cos(theta) * r, -0.01, Math.sin(theta) * r), s * (0.24 + roll() * 0.56), roll, snow)
  }
  if (landmark) {
    tower(b, lights, at(0, 0, 0), s * 1.58, snow)
    tower(b, lights, at(-0.5, 0, 0.3), s * 0.87, snow)
    const edge = grass[0].clone().lerp(grass[1], 0.4)
    edge.z += s * 0.06
    for (const [offset, width, length] of [[0, 0.21, 2.75], [-0.24, 0.05, 1.75]]) {
      const base = edge.clone().add(new V(offset * s, 0.03, 0))
      const q = (dx, dy) => base.clone().add(new V(dx * s, -dy * s, dy * s * 0.07))
      falls.push(q(0, 0), q(width, 0), q(width * 0.83, length), q(0, length))
    }
  }
}

export function waterfalls(points) {
  const geo = new T.BufferGeometry().setFromPoints(points)
  const uv = [], faces = []
  for (let i = 0; i < points.length; i += 4) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    faces.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  return new T.Mesh(geo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 v;
      void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 v;
      uniform float time;
      void main(){
        float rays=sin(v.x*34.+sin(v.y*7.-time*2.7))*.08+sin(v.y*39.-4.*time+v.x*19.)*.035;
        gl_FragColor=vec4(vec3(.33,.74,.92)+rays,.83*(1.-smoothstep(.21,1.,v.y)));
      }`,
  }))
}

function motes(roll, snow) {
  const geo = new T.BufferGeometry()
  const xyz = []
  for (let i = 0; i < 250; i++) {
    const d = 12 + roll() * 40
    xyz.push((roll() - 0.5) * d * 2.6, (roll() - 0.5) * d * 1.4, -d)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const mat = new T.PointsMaterial({ map: glow, size: snow ? 0.3 : 0.46,
    color: snow ? '#a9efff' : '#ffc76e', transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  return new T.Points(geo, mat)
}

export function far(group, roll, theme) {
  const rocks = new Batch(), lights = new Batch(), falls = []
  for (const [x, y, z, size, landmark] of [
    [-55, -4.1, -64, 7.7, true], [-31, -8, -49, 6.6, true], [-16, 1.5, -63, 3.2],
    [6, -6.9, -61, 4.1], [21, -6.4, -38, 4.6, true], [42, 0.1, -50, 5.2],
    [66, -8.6, -72, 10.1, true], [-25, -9, -23, 5], [30, -10, -26, 4.5],
    [-9, -14, -36, 3.2], [12, -15, -29, 4.7], [-8, -6.2, -24, 1.7],
  ]) island(rocks, lights, falls, theme.snow ? -x : x, y, z, size, landmark, roll, theme.snow)
  const streams = waterfalls(falls), dust = motes(roll, theme.snow)
  group.add(rocks.mesh(), lights.mesh(unlit), streams, dust)
  return t => {
    streams.material.uniforms.time.value = t
    dust.position.x = Math.sin(t * 0.25) * 1.9
    dust.position.y = Math.sin(t * 0.43) * 1.35
    dust.material.opacity = 0.75 + 0.24 * Math.sin(t * 1.6)
  }
}

export function near(b, variant, roll, { snow }) {
  island(b, b, [], 0, 0, 0, 1, variant === 2, roll, snow)
  if (variant === 1) {
    for (let i = 0; i < 3; i++) {
      pine(b, new V(i * 0.32 - 0.32, 0, i % 2 * 0.33), 1.24 + i * 0.21, roll, snow)
    }
  }
}

// Keep the original Moonlit Valley layout and the order of its seeded draws.
export function scatter(track, shapes, roll) {
  const group = new T.Group()
  for (let d = 74; d < track.length - 75; d += 82 + roll() * 119) {
    const seg = track.section(d)
    if (seg.tube) continue
    const side = roll() > 0.5 ? 1 : -1
    for (let j = 0; j < (d < 80 ? 2 : 3); j++) {
      const size = 6 + roll() * 7
      const x = (seg.width + size * 1.46 + roll() * 5) * (j === 1 ? -side : side)
      const frame = track.frame(d + j * 31, x, -(0.19 + roll() * 0.56) * size)
      if (!track.hasSpace(frame.pos, size * 1.36 + 11)) continue
      const mesh = new T.Mesh(shapes[Math.floor(roll() * shapes.length)], solid)
      mesh.position.copy(frame.pos)
      mesh.quaternion.copy(frame.rotation)
      mesh.rotateY(roll() * TAU)
      mesh.scale.setScalar(size)
      mesh.updateMatrix()
      mesh.matrixAutoUpdate = false
      group.add(mesh)
    }
  }
  return group
}
