import * as T from 'three'
import { ORBIT_HEIGHT } from './track.js'

// A pair of parametrized surfaces share a draw call per hazard type.
function surface(count, sides, rings, shader) {
  const vertices = [], faces = []
  for (const layer of [0, 1]) {
    for (let j = 0; j <= rings; j++) {
      for (let i = 0; i <= sides; i++) {
        const n = vertices.length / 3
        vertices.push(i / sides, j / rings, layer)
        if (i && j) faces.push(n - sides - 2, n - 1, n, n - sides - 2, n, n - sides - 1)
      }
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  mesh.setIndex(faces)
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    ...shader,
  })
  const instance = new T.InstancedMesh(mesh, material, count)
  instance.instanceMatrix.setUsage(T.DynamicDrawUsage)
  instance.frustumCulled = false
  instance.count = 0
  return instance
}

// A hot twisting core lights two ribbons and rising droplets in the outer skin.
export function sulfurColumn(count) {
  return surface(count, 28, 42, {
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying vec3 uvw;
      varying float phase;
      void main(){
        uvw = position;
        float a = position.x * 6.2831853;
        float h = position.y;
        phase = time * 2.4 + mod(instanceMatrix[3].x, 6.28);
        float twist = h * 8.8 - phase;
        float pulse = sin(h * 23. - phase * 3.);
        float foot = 1. - smoothstep(0., .14, h);
        float width = mix(.24 + .03*pulse, .76 + .05*pulse, position.z);
        width *= 1. - .32*h - .52*smoothstep(.72, 1., h);
        vec2 center = (.12 + .04*pulse) * vec2(sin(twist), cos(twist)) * (1.-foot);
        vec2 p = center + mix(width, .99, foot) * vec2(cos(a), sin(a));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p.x,h,p.y,1.);
      }`,
    fragmentShader: `
      varying vec3 uvw;
      varying float phase;
      void main(){
        float h = uvw.y;
        float a = uvw.x * 6.2831853;
        float heat = .5 + .5*sin(a * 3. - h * 18. + phase * 2.);
        float foot = 1.-smoothstep(.01,.13,h);
        vec3 yellow = vec3(1.,.79,.018);
        vec3 amber = vec3(1.,.29,.006);
        vec3 col = mix(yellow,vec3(1.,1.,.56),heat);
        float alpha = .85;
        if (uvw.z > .5) {
          float coil = .5+.5*cos(2.*a - h*16. + phase*1.6);
          float stripe = smoothstep(.83,.95,coil);
          float k = floor(uvw.x*17.);
          vec2 speck = fract(vec2(uvw.x*17.,h*3.1-phase*(.46+.06*sin(k))+sin(k*43.))) - .5;
          float glint = 1.-smoothstep(.04,.21,abs(speck.x)+1.4*abs(speck.y));
          col = mix(amber,yellow,smoothstep(.87,.99,coil));
          col = mix(col,vec3(1.,1.,.77),glint);
          alpha = .065 + .18*heat*coil + .7*stripe + .95*glint;
        }
        col = mix(col, mix(amber,yellow,step(0.,sin(12.*a))),foot);
        alpha = max(alpha,foot) * (1.-smoothstep(.69,1.,h));
        gl_FragColor = vec4(col,alpha);
        #include <colorspace_fragment>
      }`,
  })
}

// On exposed helices the spill flows inward from one eleven-panel
// brass segment. It spreads to a full quarter-turn on the road.
export function sulfurCascade(count, radius) {
  return surface(count, 56, 20, {
    uniforms: { time: { value: 0 }, radius: { value: radius }, height: { value: ORBIT_HEIGHT } },
    vertexShader: `
      uniform float time, radius, height;
      varying vec3 uvw;
      varying float phase;
      void main(){
        uvw = position;
        phase = time + mod(instanceMatrix[3].x, 6.28);
        float u = position.x, v = position.y;
        bool pool = position.z > .5;
        float h = pool ? 0. : v;
        float a = (u - .5) * 1.57079633 * (1. - h/12.);
        float wave = sin(50.*u + 4.*phase + 7.*h) + .4*sin(23.*u - 3.*phase);
        float lip = smoothstep(.91,1.,h);
        float z = .15*wave + .57*lip;
        float r = radius + .08 + height*h;
        if (pool) {
          z = (2.*v-1.) * (1.44+.24*wave) * smoothstep(0.,.07,min(u,1.-u));
          r += .06 + .24*exp(-5.*z*z) + .035*wave;
        }
        vec3 p = vec3(r*sin(a), r*cos(a), z);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 uvw;
      varying float phase;
      void main(){
        float u = uvw.x, h = uvw.y;
        vec3 gold = vec3(1.,.44,.004), lemon = vec3(1.,.86,.015), light = vec3(1.,1.,.67);
        float t = phase * 3.;
        float flow = u*11. + .11*sin(8.*h+t+21.*u) + .04*sin(15.*h+2.*t);
        float lane = floor(flow);
        float width = abs(fract(flow)-.5);
        float speed = .68 + .21*sin(lane*13.);
        float drop = fract(h*1.65 + phase*speed + sin(lane*3.1))-.5;
        float bead = length(vec2(width,drop*2.7));
        float feed = .45 + .27*sin(23.*u+phase) + .15*cos(79.*u-t);
        float rim = smoothstep(.7,1.,h) + 1.-smoothstep(.0,.13,h);
        float body = feed - width*1.5 + .90*rim + .08*sin(h*17.+t);
        float stream = smoothstep(.12,.24,body);
        float pearl = 1.-smoothstep(.12,.22,bead);
        float glint = smoothstep(.39,.66,body) + pearl + .11*sin(h*24.+t*2.);
        vec3 color = mix(gold,lemon,stream);
        color = mix(color,light,clamp(glint*.75,0.,1.));
        float alpha = .08 + .79*max(stream,pearl) + .1*rim;
        if (uvw.z > .5) {
          float wash = abs(2.*h-1.);
          float foam = smoothstep(.78,.89,wash) + .55*smoothstep(.72,.99,sin(26.*wash-t*3.+28.*u));
          color = mix(lemon,light,foam);
          alpha = .93;
        }
        gl_FragColor = vec4(color,alpha*smoothstep(.0,.017,min(u,1.-u)));
        #include <colorspace_fragment>
      }`,
  })
}
