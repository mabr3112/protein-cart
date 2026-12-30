// Keep the calibrated all-helix speeds and raise the old sheet endpoint 5%.
export function proteinStats({ residues, helix, sheet }) {
  const top = 53, launch = 25
  const size = Math.tanh(1.35 * Math.log(residues / 200))
  const share = helix + sheet ? sheet / (helix + sheet) : 0.5
  const sheetTop = top / 1.15 * 1.05
  return {
    residues, helix, sheet,
    scale: 1 + 0.16 * size,
    mass: 1 + 0.25 * size,
    protection: 0.025 * size,
    launch: launch * (1 - 0.05 * size),
    top: top + (sheetTop - top) * share,
    boostStrength: 1 + 0.1575 * share,
    handling: 1 + 0.12 * share,
    regen: 1 + 0.6 * share,
  }
}

// Even at the largest signed coordinate, a complete upload fits in one
// 64 KiB room message. All chains use the same origin and scale.
export const MAX_RACER_RESIDUES = 3072
const LIMIT = 4095
const sizeError = 'Select 3–' + MAX_RACER_RESIDUES + ' residues for your racer.'

export function defaultAppearance(shell) {
  return { rotation: [0, 0, 0, 1], mode: 'structure', shell, helix: '#ff445b', sheet: '#ffce32', loop: '#6bdfff' }
}

// Rotation is a unit quaternion relative to the automatically fitted fold.
export function checkedAppearance(value, shellColor) {
  if (value === undefined) return defaultAppearance(shellColor)
  const { rotation, mode, shell, helix, sheet, loop } = value || {}
  if (!Array.isArray(rotation) || rotation.length !== 4 || !rotation.every(Number.isFinite) ||
      Math.abs(Math.hypot(...rotation) - 1) > 0.00001) throw new Error('Invalid racer rotation.')
  if (!['structure', 'solid', 'spectrum'].includes(mode) ||
      ![shell, helix, sheet, loop].every(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) {
    throw new Error('Invalid racer colors.')
  }
  return { rotation, mode, shell, helix, sheet, loop }
}

export function proteinFromChains(chains) {
  const n = chains.reduce((sum, chain) => sum + chain.ca.length, 0)
  if (n < 3 || n > MAX_RACER_RESIDUES) throw new Error(sizeError)
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (const { ca } of chains) for (const point of ca) {
    point.forEach((v, i) => {
      lo[i] = Math.min(lo[i], v)
      hi[i] = Math.max(hi[i], v)
    })
  }
  const center = lo.map((v, i) => (v + hi[i]) / 2)
  const span = Math.max(...hi.map((v, i) => v - lo[i]))
  if (!Number.isFinite(span) || span < 0.1) throw new Error('The Cα positions do not form a fold.')
  const paths = []
  for (const { ca, sections } of chains) {
    let path
    for (const [i, point] of ca.entries()) {
      const prev = ca[i - 1]
      // Do not stretch a ribbon across missing residues or between chains.
      if (!prev || Math.hypot(point[0] - prev[0], point[1] - prev[1], point[2] - prev[2]) > 7) {
        path = { xyz: [], ss: '' }
        // Continue the N-to-C gradient across gaps without sharing chain IDs.
        if (prev) path.continued = true
        paths.push(path)
      }
      path.xyz.push(...point.map((v, k) => Math.floor((v - center[k]) * (2 * LIMIT / span) + 0.5)))
      path.ss += sections[i] || '-'
    }
  }
  return checkedProtein(paths)
}

// Recount the exact trace peers will draw. No supplied stats, sequence,
// atom names, file names or other fields are passed through to the room.
export function checkedProtein(paths) {
  if (!Array.isArray(paths) || !paths.length || paths.length > 64) {
    throw new Error('Choose a fold with at most 64 continuous ribbon segments.')
  }
  let residues = 0, helix = 0, sheet = 0
  const chains = paths.map((path, index) => {
    const { xyz, ss } = path || {}
    if (typeof ss !== 'string' || !ss.length || residues + ss.length > MAX_RACER_RESIDUES) throw new Error(sizeError)
    residues += ss.length
    if (/[^HE-]/.test(ss) || !Array.isArray(xyz) || xyz.length !== ss.length * 3 ||
        !xyz.every(n => Number.isInteger(n) && Math.abs(n) <= LIMIT)) throw new Error('Invalid racer trace.')
    for (const code of ss) {
      if (code === 'H') helix++
      if (code === 'E') sheet++
    }
    if (path.continued === true && index > 0) return { xyz, ss, continued: true }
    return { xyz, ss }
  })
  if (residues < 3) throw new Error(sizeError)
  const first = chains[0].xyz
  if (!chains.some(({ xyz }) => xyz.some((n, i) => n !== first[i % 3]))) {
    throw new Error('The Cα positions do not form a fold.')
  }
  return { chains, ...proteinStats({ residues, helix, sheet }) }
}
