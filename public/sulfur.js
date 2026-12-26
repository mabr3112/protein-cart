import * as T from 'three'

// Two concentric surfaces share a draw call. A hot twisting core lights
// the two golden ribbons and rising droplets in the translucent outer skin.
export function sulfurColumn(count) {
  const vertices = [], faces = []
  const sides = 28, rings = 42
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
  const column = new T.InstancedMesh(mesh, material, count)
  column.instanceMatrix.setUsage(T.DynamicDrawUsage)
  column.frustumCulled = false
  column.count = 0
  return column
}
