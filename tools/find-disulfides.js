// Take an archive-wide census without downloading tens of thousands of structures.
// Polymer sequence positions here are candidates. Check the observed trace again
// in the importer before turning a structure into a road.
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { MIN_BRIDGE_GAP, MAX_CIRCUIT } from '../public/disulfides.js'

const { values: { output, overwrite } } = parseArgs({
  options: { output: { type: 'string' }, overwrite: { type: 'boolean' } },
})
if (!output) throw Error('Usage: node tools/find-disulfides.js --output bridges.tsv[.gz] [--overwrite]')
if (!overwrite && existsSync(output)) throw Error(output + ' exists. Pass --overwrite to replace it.')

async function request(url) {
  for (let retry = 0; ; retry++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
      if (!response.ok) throw Error('RCSB returned ' + response.status)
      const json = await response.json()
      if (json.errors) throw Error(json.errors[0].message)
      return json
    } catch (error) {
      if (retry >= 3) throw error
      await wait(1000 * 2 ** retry)
    }
  }
}

const query = {
  query: { type: 'terminal', service: 'text', parameters: {
    attribute: 'rcsb_entry_info.disulfide_bond_count', operator: 'greater', value: 0,
  } },
  return_type: 'entry', request_options: { return_all_hits: true, results_content_type: ['experimental'] },
}
const search = await request('https://search.rcsb.org/rcsbsearch/v2/query?json=' + encodeURIComponent(JSON.stringify(query)))
const ids = search.result_set.map(r => r.identifier)
if (!ids.length || new Set(ids).size !== search.total_count) throw Error('Incomplete RCSB search results.')
console.log(ids.length + ' experimental entries with reported disulfides')

const site = '{chain:label_asym_id seq:label_seq_id res:label_comp_id sym:symmetry}'
const rows = new Set(), matches = new Set()
async function readBatch(batch) {
  const graphql = '{entries(entry_ids:' + JSON.stringify(batch) + '){rcsb_id polymer_entities{' +
    'polymer_entity_instances{rcsb_polymer_struct_conn{connect_type a:connect_target' + site + ' b:connect_partner' + site + '}}}}}'
  let entries
  try {
    const { data } = await request('https://data.rcsb.org/graphql?query=' + encodeURIComponent(graphql))
    entries = new Map(data.entries.map(e => [e.rcsb_id, e]))
    if (batch.some(id => !entries.has(id))) throw Error('Incomplete response for ' + batch.join(' '))
  } catch (error) {
    // Split very large complexes out of a failing batch.
    if (batch.length === 1) throw error
    const mid = Math.floor(batch.length / 2)
    await readBatch(batch.slice(0, mid))
    await readBatch(batch.slice(mid))
    return
  }
  for (const id of batch) {
    for (const entity of entries.get(id).polymer_entities ?? []) {
      for (const chain of entity.polymer_entity_instances ?? []) {
        for (const { connect_type, a, b } of chain.rcsb_polymer_struct_conn ?? []) {
          if (connect_type !== 'disulfide bridge' || a?.res !== 'CYS' || b?.res !== 'CYS' ||
              a.chain !== b.chain || a.sym !== b.sym || !a.seq || !b.seq) continue
          const gap = Math.abs(b.seq - a.seq)
          if (gap < MIN_BRIDGE_GAP || gap >= MAX_CIRCUIT) continue
          matches.add(id)
          rows.add([id, a.chain, Math.min(a.seq, b.seq), Math.max(a.seq, b.seq)].join('\t'))
        }
      }
    }
  }
}

let next = 0, checked = 0
async function collect() {
  while (next < ids.length) {
    const batch = ids.slice(next, next + 200)
    next += batch.length
    await readBatch(batch)
    checked += batch.length
    if (checked % 3000 === 0 || checked === ids.length) console.log(checked, 'checked,', matches.size, 'matching entries,', rows.size, 'bridges')
  }
}
await Promise.all([collect(), collect()])
await mkdir(dirname(output), { recursive: true })
const tsv = 'pdb\tlabel_asym_id\tfirst_label_seq_id\tlast_label_seq_id\n' + [...rows].sort().join('\n') + '\n'
await writeFile(output, output.endsWith('.gz') ? gzipSync(tsv, { level: 9 }) : tsv, { flag: overwrite ? 'w' : 'wx' })
