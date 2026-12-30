// Arc length around a cylinder is a lateral distance in the kart's frame.
export const TAU = Math.PI * 2
export const ROAD_SCALE = 1.1
// The previous 130% width is now the centre of the developer slider.
export const TRACK_WIDTH = { min: 75, max: 125, normal: 100, scale: 1.3 }
export const RADIUS = 7.6 * ROAD_SCALE * 1.2 * 1.1

// Spread omissions evenly across the original sites, rounding to whole rows.
export function skipSite(index, fraction) {
  return Math.round((index + 1) * fraction) > Math.round(index * fraction)
}

// The brass hoops on the tunnel wall are independent of the Cα spiral.
export function* tunnelRings({ start, end }) {
  for (let d = start + 10; d < end - 4; d += 32) yield d
}
export const wrap = (x, radius = RADIUS * TRACK_WIDTH.scale) => x - Math.round(x / (TAU * radius)) * TAU * radius
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
