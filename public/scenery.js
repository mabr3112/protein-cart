import * as T from 'three'
import { Batch, Paving, glow, illuminate, rng, solid, unlit, radialTexture } from './art.js'
import { kart } from './karts.js'
import { getTheme, MENU_THEME, CUSTOM_THEME } from './themes.js'
import * as islands from './environments/islands.js'
import * as winter from './environments/winter-observatory.js'
import * as glassTide from './environments/glass-tide.js'
import * as vesperStation from './environments/vesper-station.js'
import * as mitochondrion from './environments/mitochondrion.js'
import * as crownOfStorms from './environments/crown-of-storms.js'
import * as midnightTransit from './environments/midnight-transit.js'
import * as lavaCaldera from './environments/caldera-of-bells.js'
import * as orchidFlood from './environments/orchid-flood.js'
import * as cristaCathedral from './environments/crista-cathedral.js'
import * as nuclearTides from './environments/nuclear-tides.js'
import * as golgiNarrows from './environments/golgi-narrows.js'
import * as lastSpectrum from './environments/last-spectrum.js'
import * as polymeraseDrift from './environments/polymerase-drift.js'
import * as polysomePassage from './environments/polysome-passage.js'
import * as shadowOfM87 from './environments/shadow-of-m87.js'
import { ringGlow } from './m87-art.js'

// Keep Three.js out of the server and structure worker. Only the theme ID
// is part of a track file. The menu uses the valley's original island art.
export const environments = {
  [MENU_THEME]: islands,
  [CUSTOM_THEME]: winter,
  'glass-tide': glassTide,
  'vesper-station': vesperStation,
  mitochondrion,
  'crown-of-storms': crownOfStorms,
  'midnight-transit': midnightTransit,
  'caldera-of-bells': lavaCaldera,
  'orchid-flood': orchidFlood,
  'crista-cathedral': cristaCathedral,
  'nuclear-tides': nuclearTides,
  'golgi-narrows': golgiNarrows,
  'last-spectrum': lastSpectrum,
  'polymerase-drift': polymeraseDrift,
  'polysome-passage': polysomePassage,
  'shadow-of-m87': shadowOfM87,
}

const V = T.Vector3
const skies = new Map()
const lantern = '#ffe499'
const iron = '#17203a', bronze = '#be7945', brass = '#efb763'

// View the very distant sky through a moving window. The closer silhouettes have
// their own camera so a full lap around a helix never inverts the horizon.
export class Sky extends T.Mesh {
  constructor(theme = getTheme(MENU_THEME)) {
    let sky = skies.get(theme.sky)
    if (!sky) {
      const texture = new T.TextureLoader().load(theme.sky)
      texture.colorSpace = T.SRGBColorSpace
      sky = { texture, users: 0 }
      skies.set(theme.sky, sky)
    }
    // The Caldera cone can move independently of the rest of the panorama.
    const surface = theme.caldera ? new T.PlaneGeometry(2, 2, 72, 30) : new T.PlaneGeometry(2, 2)
    super(surface, new T.ShaderMaterial({
      depthWrite: false, depthTest: false,
      defines: theme.caldera ? { CALDERA: 1 } : {},
      uniforms: {
        view: { value: new T.Vector4() },
        height: { value: 1 },
        image: { value: sky.texture },
        ...(theme.caldera && { vent: { value: new T.Vector4(0.206, 0.855, 0, 0) } }),
        ...(theme.m87 && { plasma: { value: new T.Vector3() } }),
      },
      vertexShader: `
        uniform vec4 view;
        uniform float height;
        #ifdef CALDERA
          uniform vec4 vent;
        #endif
        varying vec2 uv0;
        void main(){
          #ifdef CALDERA
            // Move the summit as one piece and anchor the foothills.
            // Crop after displacement so a phone crop cannot expose a seam.
            uv0=uv;
            float flank=.05+.43*max(0.,vent.y-uv.y);
            float cone=1.-smoothstep(flank,flank+.09,abs(uv.x-vent.x));
            cone*=smoothstep(.2,.72,uv.y)*(1.-smoothstep(.93,1.,uv.y));
            vec2 screen=(uv+cone*vent.zw-view.zw)/view.xy*2.-1.;
            gl_Position=vec4(screen,1.,1.);
          #else
            uv0=uv*view.xy+view.zw;
            gl_Position=vec4(position.x,.6+(position.y-.6)*height,1.,1.);
          #endif
        }`,
      fragmentShader: `
        uniform sampler2D image;
        uniform float height;
        ${theme.m87 ? ringGlow : ''}
        varying vec2 uv0;
        void main(){
          vec3 c=texture2D(image,uv0).rgb;
          ${theme.m87 ? 'c = accretion(c, uv0);' : ''}
          if(height<1.) c*=smoothstep(0.,.12*(1.-height),min(uv0.y,1.-uv0.y));
          gl_FragColor=vec4(c*vec3(.72,.81,.87),1.);
          #include <colorspace_fragment>
        }`,
    }))
    // The title and several worlds can share a sky. Release a custom
    // world's texture when its last material goes away.
    sky.users++
    this.material.addEventListener('dispose', () => {
      if (--sky.users) return
      sky.texture.dispose()
      skies.delete(theme.sky)
    })
    this.focus = theme.focus
    this.portraitFocus = theme.portraitFocus
    this.portraitHeight = theme.portraitHeight ?? 1
    this.frustumCulled = false
    this.renderOrder = -10
  }

  update(aspect, drift) {
    const wide = T.MathUtils.smoothstep(aspect, 0.6, 1.75)
    // Scale M87 about a point 20% down the screen. In portrait the ring
    // sits between mirror and road, with both black edges fading into space.
    const height = T.MathUtils.lerp(this.portraitHeight, 1, wide)
    this.material.uniforms.height.value = height
    const w = Math.min(1, aspect / (2.4 * height))
    const h = Math.min(1, 2.4 * height / aspect)
    const anchor = T.MathUtils.lerp(this.portraitFocus ?? this.focus, this.focus, wide)
    // Keep landmarks within the narrow phone crop on both sides of a bend.
    const travel = this.portraitFocus === undefined ? 0.18 : Math.min(0.18, w * 0.26)
    this.material.uniforms.view.value.set(w, h, (1 - w) * (anchor + travel * drift), (1 - h) * 0.65)
  }
}

export class Landscape extends T.Group {
  constructor(theme = getTheme(MENU_THEME)) {
    super()
    this.animate = environments[theme.id].far(this, rng(731 + theme.seed), theme)
  }

  update(t, aspect = 16 / 9, intro = false) {
    this.animate?.(t, aspect, intro)
  }
}

// Fade small details into the horizon before the fog turns every far-off
// prop into a solid cutout against the sky. Close objects stay opaque.
const fadeStart = 136, fadeStep = 3, fadeLevels = 32
const haze = Array.from({ length: fadeLevels }, (_, i) => {
  const mat = solid.clone()
  mat.transparent = mat.forceSinglePass = true
  mat.opacity = 1 - (i + 1) / (fadeLevels + 1)
  return mat
})

export function outcrops(track) {
  const { theme } = track
  // Keep the landscape clear of flared sheet tips and the chase camera.
  const clearance = 21 * track.widthScale + 3
  const layout = environments[theme.id]
  const roll = rng(991 + theme.seed)
  const shapes = Array.from({ length: 3 }, (_, variant) => {
    const b = new Batch()
    layout.near(b, variant, roll, theme)
    const geo = b.build()
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    return geo
  })
  if (layout.scatter) return layout.scatter(track, shapes, roll)

  const group = new T.Group()
  group.update = position => {
    for (const mesh of group.children) {
      const d2 = position.distanceToSquared(mesh.position)
      mesh.visible = d2 < (fadeStart + fadeLevels * fadeStep) ** 2
      if (mesh.visible) {
        mesh.material = d2 <= fadeStart ** 2 ? solid : haze[Math.floor((Math.sqrt(d2) - fadeStart) / fadeStep)]
      }
    }
  }
  let variant = 2
  const spacing = layout.solitary ? 2 : 1
  for (let d = 74; d < track.length - 75; d += (96 + roll() * 110) * spacing) {
    // Frame the landmark with the most distinctive prop on the opposite side.
    const firstSide = d === 74 ? ((theme.portraitFocus ?? theme.focus) > 0.5 ? -1 : 1) : (roll() > 0.5 ? 1 : -1)
    const count = layout.solitary || d === 74 ? 1 : 3
    for (let j = 0; j < count; j++) {
      const at = d + j * 31
      const seg = track.section(at)
      if (at >= track.length - 48 || seg.tube || track.section(at - 2).tube || track.section(at + 2).tube) continue
      const side = layout.solitary && Math.abs(seg.bend) > 0.002
        ? -Math.sign(seg.bend) : j === 1 ? -firstSide : firstSide
      const geometry = shapes[variant]
      const size = 9 + roll() * 7
      const x = side * (clearance + geometry.boundingSphere.radius * size + 1 + roll() * 6)
      const sink = (0.15 + roll() * 0.34) * size
      const inside = side * seg.bend > 0.002
      const depth = inside ? Math.max(sink, geometry.boundingBox.max.y * size) : sink
      const frame = track.frame(at, x, -depth)
      const mesh = new T.Mesh(geometry, solid)
      mesh.position.copy(frame.pos)
      mesh.quaternion.copy(frame.rotation)
      mesh.rotateY(layout.yaw?.(frame, side) ?? (roll() - 0.5) * 1.15)
      mesh.scale.setScalar(size)
      mesh.updateMatrix()
      mesh.matrixAutoUpdate = false
      // The center of a lopsided shelf can be well away from its anchor.
      const bounds = geometry.boundingSphere.clone().applyMatrix4(mesh.matrix)
      if (!track.hasSpace(bounds.center, bounds.radius + clearance)) continue
      group.add(mesh)
      variant = (variant + 1) % shapes.length
    }
  }
  return group
}

// A bend of the old aqueduct passes under the kart on the title screen.
function menuRoad() {
  const b = new Batch(), marks = new Batch(), paving = new Paving()
  const path = new T.CatmullRomCurve3([
    new V(7.7, -1.32, -1.6), new V(1.35, -1.13, -4.7), new V(-1.6, -1.34, -9.1),
    new V(1.4, -0.75, -13), new V(7.5, -0.4, -19), new V(2.8, 1.5, -25),
    new V(-9, -1.4, -34), new V(-30, 2.8, -51),
  ])
  const steps = 164
  const points = path.getSpacedPoints(steps)
  const right = points.map((_, i) => {
    const t = path.getTangentAt(i / steps)
    return t.cross(new V(0, 1, 0)).normalize().applyAxisAngle(path.getTangentAt(i / steps),
      0.13 * Math.cos(i * 0.1) - 0.08)
  })
  const at = (i, x, y = 0) => points[i].clone().addScaledVector(right[i], x).add(new V(0, y, 0))
  const lamps = []
  const slate = new T.Color(0.82, 0.78, 1.05)
  for (let i = 0; i < steps; i++) {
    paving.tile(at(i, -1.7), at(i, 1.7), at(i + 1, 1.7), at(i + 1, -1.7), 0, i / 6, 1.8, (i + 1) / 6, slate)
    for (const s of [-1, 1]) {
      const strip = (a, c, h, h2, color, batch = b) => batch.quad(at(i, s * a, h),
        at(i, s * c, h2), at(i + 1, s * c, h2), at(i + 1, s * a, h), color)
      strip(1.51, 1.73, 0.015, 0.07, i % 2 ? '#5d5470' : '#746071')
      strip(1.47, 1.52, 0.013, 0.013, brass)
      strip(1.3, 1.33, 0.009, 0.009, '#4b929c')
      strip(1.73, 1.73, 0.07, -0.03, bronze)
      strip(1.73, 1.73, -0.03, -0.09, '#50bea9', marks)
      strip(1.73, 1.57, -0.09, -0.45, '#383354')
      strip(1.57, 1.57, -0.45, -0.55, iron)
      if (i % 7 === 0 && i > 14) {
        const p = h => at(i, s * 1.65, h)
        b.rod(iron, p(0.01), p(0.28), 0.105, 0.067, 6)
        b.rod(bronze, p(0.26), p(0.31), 0.09, 0.102, 6)
        marks.rod(lantern, p(0.31), p(0.48), 0.079, 0.092, 6)
        b.rod(bronze, p(0.48), p(0.61), 0.122, 0, 6)
        lamps.push(p(0.4))
      }
    }
    if (i % 16 === 0 && i > 12) {
      b.rod('#493c57', at(i, 0, -11), at(i, 0, -0.41), 0.68, 0.89, 8)
      b.rod('#342d4c', at(i, 0, -1.05), at(i, 0, -0.29), 0.96, 1.54, 8)
    }
  }
  const group = new T.Group()
  group.add(b.mesh(), paving.mesh(), marks.mesh(unlit), new T.Points(new T.BufferGeometry().setFromPoints(lamps),
    new T.PointsMaterial({ size: 1.07, map: glow, color: '#ffac3a', transparent: true,
      depthWrite: false, blending: T.AdditiveBlending })))
  return group
}

export class Menu {
  constructor() {
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(45, 1, 0.1, 180)
    this.scene.fog = new T.FogExp2(0x34507b, 0.011)
    illuminate(this.scene)
    this.far = new Landscape()
    this.sky = new Sky()
    this.road = menuRoad()
    this.scene.add(this.sky, this.far, this.road)
    this.spin = 0
    this.preview = new T.Group()
    this.scene.add(this.preview)
    this.shadow = new T.Mesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({
      color: 0x030619, map: radialTexture([[0, '#fffe'], [0.6, '#fff7'], [1, '#fff0']]),
      transparent:true, depthWrite:false, depthTest:false, opacity:0.72,
    }))
    this.shadow.renderOrder = 1
    this.scene.add(this.shadow)
  }

  async show(car, jet, buffer = 0, rival, protein) {
    const key = [car, jet, buffer, rival].join('-')
    const shape = protein?.chains
    if (this.key === key && this.shape === shape) {
      if (protein) this.model?.userData.setAppearance?.(protein.appearance)
      return
    }
    this.key = key
    this.shape = shape
    const model = await kart(car, jet, false, buffer, rival, protein)
    if (this.key !== key || this.shape !== shape) return model.userData.dispose()
    this.model?.userData.dispose()
    this.preview.clear().add(model)
    this.model = model
  }

  render(renderer, t, lobby, anchor) {
    const camera = this.camera
    const aspect = innerWidth / innerHeight
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    this.far.position.x = Math.sin(t * 0.15) * 1.2
    this.far.update(t)
    this.sky.update(aspect, 0.16 * Math.sin(t * 0.08))
    this.road.visible = !lobby
    this.road.position.y = Math.sin(t * 0.5) * 0.03
    const depth = 5.7
    const h = Math.tan(Math.PI / 8) * 2 * depth
    const x = (anchor.x - 0.5) * h * aspect
    const y = (0.5 - anchor.y) * h
    // Hold a steady rear view while the driver fits a protein to the jets.
    const poseTime = this.fitting ? 0 : t
    this.preview.position.set(x, y + Math.sin(poseTime * 1.75) * 0.053, -depth)
    // Adjust the viewing angle independently of the position on the title screen.
    this.preview.lookAt(camera.position)
    this.preview.rotateZ((lobby ? 0 : -0.39) + Math.sin(poseTime * 0.98) * 0.046)
    this.preview.rotateX(lobby ? 0.17 : 0.33)
    const yaw = this.fitting ? 0 : 0.42 + Math.sin(t * 0.42) * 0.33
    this.preview.rotateY(lobby ? yaw + this.spin : 0.82 + Math.sin(t * 0.54) * 0.11)
    const size = anchor.width * h * aspect / 3.85
    this.preview.scale.setScalar(size)
    this.shadow.visible = !lobby
    this.shadow.position.set(x - size * 0.11, y - size * 1.29, -depth)
    this.shadow.scale.set(size * 3.6, size * 0.52, 1)
    this.shadow.rotation.z = -0.14
    this.model?.userData.update(poseTime, lobby ? 0.61 : 1.07, false)
    renderer.render(this.scene, camera)
  }
}
