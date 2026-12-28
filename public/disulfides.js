// A route is an ordered list of inclusive backbone runs in the original
// chain's one-based Cα positions. Each run ends with an S–S crossing to the
// next run. The crossing back to the first run carries the starting grid.
export const MIN_BRIDGE_GAP = 25
export const MAX_CIRCUIT = 200
export const DEFAULT_LAPS = 3
export const MAX_LAPS = 9

export function routeSize(runs) {
  return runs.reduce((n, [a, b]) => n + Math.abs(a - b) + 1, 0)
}

export function reverseRoute(runs) {
  return runs.slice().reverse().map(([a, b]) => [b, a])
}

export function describeRoute(runs) {
  return 'Cα ' + runs.map(pair => pair.join(' → ')).join(' · S–S · ') + ' · S–S back to ' + runs[0][0]
}

// Draws and curated races require a continuous trace and at most 200
// observed residues, including the anchors. Uploads can be longer.
export function eligibleCircuit(course) {
  if (!course.route || course.ca.length <= MIN_BRIDGE_GAP || course.ca.length > MAX_CIRCUIT) return false
  let i = 0
  for (const [k, [a, b]] of course.route.entries()) {
    const gap = Math.abs(b - course.route[(k + 1) % course.route.length][0])
    if (gap < MIN_BRIDGE_GAP || gap >= MAX_CIRCUIT) return false
    const end = i + Math.abs(a - b)
    for (; i < end; i++) {
      if (Math.hypot(...course.ca[i].map((x, j) => x - course.ca[i + 1][j])) > 4.2) return false
    }
    i++
  }
  return true
}

// Walk only junctions, never individual residues. Start at the lowest
// junction of each cycle and leave along the backbone. This visits a simple
// cycle once, independent of which bridge the player later uses as the grid.
// Yield single bridges first. The importer can page through combinations
// without materializing an exponential list on a cysteine-rich protein.
export function* bridgeRoutes(bridges) {
  const links = new Map()
  for (const [a, b] of bridges) {
    yield [[a, b]]
    for (const [from, to] of [[a, b], [b, a]]) {
      if (!links.has(from)) links.set(from, [])
      links.get(from).push(to)
    }
  }
  const sites = [...links.keys()].sort((a, b) => a - b)
  const index = new Map(sites.map((v, i) => [v, i]))
  const used = new Set(), path = []
  // Reject a branch as soon as the remaining junctions cannot get back
  // to the start. In particular a row of disjoint bridges has no combined
  // routes, however many ways there are to walk away from the first one.
  function canReturn(start, from) {
    const stack = [from], seen = new Set(stack)
    while (stack.length) {
      const v = stack.pop(), i = index.get(v)
      if (links.get(v).includes(start)) return true
      for (const w of [sites[i - 1], sites[i + 1], ...links.get(v)]) {
        if (w > start && !used.has(w) && !seen.has(w)) {
          stack.push(w)
          seen.add(w)
        }
      }
    }
    return false
  }
  function* walk(start, from, step) {
    const visited = []
    for (let i = index.get(from) + step; i >= 0 && i < sites.length; i += step) {
      const end = sites[i]
      if (end <= start || used.has(end)) break
      used.add(end)
      visited.push(end)
      for (const to of links.get(end)) {
        if (to === start && path.length) {
          yield [...path, [from, end]]
        } else if (to > start && !used.has(to) && canReturn(start, to)) {
          path.push([from, end])
          used.add(to)
          yield* walk(start, to, 1)
          yield* walk(start, to, -1)
          used.delete(to)
          path.pop()
        }
      }
      if (links.get(start).every(v => v <= start || used.has(v))) break
    }
    for (const v of visited) used.delete(v)
  }
  for (const start of sites) {
    if (links.get(start).some(v => v > start)) yield* walk(start, start, 1)
  }
}

// Revalidate the compact route on load and on the host. A route can change
// direction only over a bridge, and cannot use a residue twice.
export function checkedRoute(runs, ca, traits) {
  const invalid = () => { throw Error('Invalid disulfide circuit.') }
  if (!Array.isArray(runs) || !runs.length || runs.length > ca.length / 2 || !traits) invalid()
  const route = runs.map(pair => {
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] ||
        !pair.every(n => Number.isSafeInteger(n) && n > 0)) invalid()
    return pair.slice()
  })
  if (routeSize(route) !== ca.length) invalid()
  const sorted = route.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((a, b) => a[0] - b[0])
  if (sorted.some(([a], i) => i && a <= sorted[i - 1][1])) invalid()
  let end = -1
  for (const [i, [a, b]] of route.entries()) {
    end += Math.abs(b - a) + 1
    const next = (end + 1) % ca.length
    if (Math.abs(b - route[(i + 1) % route.length][0]) < MIN_BRIDGE_GAP ||
        traits[end] !== 'C' || traits[next] !== 'C' || !bridgeSpan(ca[end], ca[next])) invalid()
  }
  return route
}

// Cα distance is a sanity check on a declared bond, never evidence of one.
export function bridgeSpan(a, b) {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  return d >= 0.1 && d <= 8.5
}
