import { parseStructure, courseFromChain, circuitFromChain } from './structure.js'
import { MIN_RESIDUES, MAX_RESIDUES } from './course.js'
import { eligibleCircuit, MIN_BRIDGE_GAP, MAX_CIRCUIT } from './disulfides.js'
import { CUP_SIZE, MIN_AA, MAX_AA, eligible, entryId, pdbId, shuffled } from './random-cup.js'
import { themes } from './themes.js'

export const limit = 64 * 1024 * 1024
export async function download(id, timeout = 30000) {
  if (!pdbId.test(id)) throw new Error('Enter a PDB ID such as 1LYZ.')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  let bytes = 0
  try {
    const response = await fetch('https://files.rcsb.org/download/' + id.toLowerCase() + '.cif', {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
    })
    if (response.status === 404) throw new Error('PDB ' + id + ' was not found. Check the ID.')
    if (!response.ok) throw new Error('RCSB returned ' + response.status + '. Try again or choose a file.')
    const reader = response.body.getReader()
    const chunks = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) {
        await reader.cancel()
        throw new Error('This structure exceeds 64 MiB. Choose a smaller file.')
      }
      chunks.push(value)
    }
    return new Blob(chunks)
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('PDB lookup timed out. Try again or choose a file.')
    if (error instanceof TypeError) throw new Error('Could not reach RCSB. Check the connection or choose a file.')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

const criterion = (attribute, operator, value) =>
  ({ type: 'terminal', service: 'text', parameters: { attribute, operator, value } })

// Ask for polymer entities so a small chain in a large complex can't qualify
// an unrelated protein. Bound the file size for a draw of several structures.
function query(format) {
  const requirements = format === 'single' ? [
    criterion('entity_poly.rcsb_sample_sequence_length', 'range',
      { from: MIN_RESIDUES, to: MAX_RESIDUES, include_lower: true, include_upper: true }),
  ] : format === 'circuit' ? [
    criterion('entity_poly.rcsb_sample_sequence_length', 'greater', MIN_BRIDGE_GAP),
    criterion('rcsb_polymer_struct_conn.connect_type', 'exact_match', 'disulfide bridge'),
  ] : [
    criterion('entity_poly.rcsb_sample_sequence_length', 'range',
      { from: MIN_AA, to: MAX_AA, include_lower: true, include_upper: true }),
    ...['HELIX_P', 'SHEET'].map(type => criterion('rcsb_polymer_instance_feature_summary.type', 'exact_match', type)),
  ]
  return { type: 'group', logical_operator: 'and', nodes: [
    criterion('entity_poly.rcsb_entity_polymer_type', 'exact_match', 'Protein'),
    criterion('rcsb_entry_info.deposited_atom_count', 'less_or_equal', 18000),
    criterion('rcsb_entry_info.deposited_model_count', 'equals', 1),
    ...requirements,
  ] }
}

async function search(options, format) {
  const request = { query: query(format), return_type: 'polymer_entity',
    request_options: { results_content_type: ['experimental'], ...options } }
  const url = 'https://search.rcsb.org/rcsbsearch/v2/query?json=' + encodeURIComponent(JSON.stringify(request))
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (!response.ok || response.status === 204) throw new Error('No results')
    return await response.json()
  } catch {
    throw new Error('Could not search RCSB. Check the connection or draw from the library.')
  } finally {
    clearTimeout(timer)
  }
}

async function candidates(random, count, format) {
  const { total_count: total } = await search({ return_counts: true }, format)
  if (!Number.isSafeInteger(total) || total < count) throw new Error('Too few proteins returned by RCSB.')
  // Neighbouring IDs often come from one experiment. Interleave shuffled
  // pages from distant parts of the index instead of picking adjacent hits.
  const rows = 32
  const pages = Math.min(format === 'single' ? 1 : CUP_SIZE, Math.ceil(total / rows))
  const results = await Promise.allSettled(Array.from({ length: pages }, async (_, i) => {
    const lo = Math.floor(total * i / pages)
    const hi = Math.floor(total * (i + 1) / pages)
    const start = lo + Math.floor(random() * Math.max(1, hi - lo - rows + 1))
    const result = await search({ paginate: { start, rows: Math.min(rows, hi - lo) } }, format)
    return shuffled(result.result_set || [], random)
  }))
  // Keep the rest of the draw usable when one index page times out.
  const lists = results.filter(r => r.status === 'fulfilled').map(r => r.value)
  if (!lists.length) throw results[0].reason
  const entries = new Map()
  for (let i = 0; i < rows; i++) {
    for (const list of lists) {
      const match = list[i]?.identifier?.match(/^(.+)_(\d+)$/)
      if (match && pdbId.test(match[1])) {
        const id = match[1].toUpperCase()
        if (!entries.has(id)) entries.set(id, match[2])
      }
    }
  }
  return [...entries]
}

function sampleCircuit(id, chain, name, random) {
  for (const [a, b] of shuffled(chain.bridges, random)) {
    if (b - a >= MAX_CIRCUIT) continue
    const course = circuitFromChain(id, chain, [random() < 0.5 ? [a, b] : [b, a]], name)
    if (eligibleCircuit(course)) return course
  }
}

// Keep every chain editable. When redrawing a circuit, preselect a
// qualifying bridge using the same observed trace checks as a Random Cup.
export async function randomProtein(exclude, random = Math.random, circuit = false) {
  const entries = await candidates(random, 1, circuit ? 'circuit' : 'single')
  for (const [id] of entries.filter(([id]) => id !== exclude).slice(0, circuit ? 12 : 4)) {
    try {
      const file = await download(id, 8000)
      const data = parseStructure(await file.text())
      if (data.pdb !== id) continue
      if (!circuit) return data
      for (const [index, chain] of data.chains.entries()) {
        const course = sampleCircuit(id, chain, undefined, random)
        if (course) return { ...data, selection: { index, bridge: course.route[0] } }
      }
    } catch {
      // Some depositions have no resolved protein backbone.
    }
  }
  throw new Error('No playable protein found. Try again or draw from the library.')
}

function courseForEntry(text, id, entity, circuit, random) {
  const { pdb, chains, description } = parseStructure(text, entity)
  if (pdb !== id) return
  const title = description?.trim() || id + (circuit ? ' Circuit' : ' Sprint')
  const name = title.length > 24 ? title.slice(0, 23).replace(/\s\S{0,6}$/, '') + '…' : title
  for (const chain of chains) {
    if (circuit) {
      const course = sampleCircuit(id, chain, name, random)
      if (course) return course
      continue
    }
    if (chain.inferred || chain.ca.length < MIN_AA || chain.ca.length > MAX_AA) continue
    const course = courseFromChain(pdb, chain, 1, chain.ca.length, name)
    if (eligible(course)) return course
  }
}

// Only the host's worker contacts RCSB. Stream accepted cards as we find
// them, with at most two structures in flight and a finite retry budget.
export async function drawRcsbCup(progress, random = Math.random, redraw, circuit = false) {
  const skies = redraw ? [redraw.theme] : shuffled(themes, random).slice(0, CUP_SIZE).map(t => t.id)
  if (!redraw) progress({ themes: skies })
  const exclude = redraw?.exclude ?? []
  const used = new Set(exclude.map(entryId))
  const names = new Set(exclude.map(c => c.name.toLowerCase()))
  const entries = (await candidates(random, skies.length, circuit ? 'circuit' : 'sprint')).filter(([id]) => !used.has(id)).slice(0, 32)
  let found = 0, checked = 0
  async function collect() {
    while (entries.length && found < skies.length) {
      const [id, entity] = entries.shift()
      let course
      try {
        const file = await download(id, 9000)
        course = courseForEntry(await file.text(), id, entity, circuit, random)
      } catch {
        // An unavailable or malformed deposition should not spoil a draw.
      }
      if (found === skies.length) return
      checked++
      // Many entries are separate crystal structures of the same protein.
      if (course && names.has(course.name.toLowerCase())) course = undefined
      if (course) {
        names.add(course.name.toLowerCase())
        course.theme = skies[found++]
      }
      progress({ checked, course })
    }
  }
  if (redraw) {
    await collect()
    if (!found) throw new Error('No new matching protein found. Retry or redraw this race from the library.')
    return
  }
  await Promise.all([collect(), collect()])
  if (found !== CUP_SIZE) throw new Error('Could not find four matching chains. Try a new draw or use the library.')
}
