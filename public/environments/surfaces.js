// Each indexed shell uses hundredths of an angstrom. All of the bound
// strands following the meshes use the same coordinate frame.
export function readSurfaces(buffer, count) {
  let offset = 0
  function take(Type, n) {
    const data = new Type(buffer, offset, n)
    offset += data.byteLength
    return data
  }
  const chains = Array.from({ length: count }, () => {
    const [vertices, faces] = take(Uint16Array, 2)
    const points = Float32Array.from(take(Int16Array, 3 * vertices), x => x / 100)
    return { points, faces: take(Uint16Array, 3 * faces) }
  })
  const traces = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset)))
  return { chains, traces }
}
