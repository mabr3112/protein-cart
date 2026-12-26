// Browser-side import. Keep only the cartoon and residues that affect racing.
// The raw structure and numbering used to match annotations stay local.
import { checkedCourse, MIN_RESIDUES } from './course.js'

const traitsByResidue = new Map(Object.entries({
  PRO: 'P', GLY: 'G', VAL: 'V', LEU: 'L', ILE: 'I', GLU: 'E', GLN: 'Q',
  ASP: 'D', ASN: 'N', SER: 'S', THR: 'T', TYR: 'Y', CYS: 'C',
}))

function readPdb(text, record) {
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    const type = line.slice(0, 6).trim()
    if (type === 'ENDMDL' || type === 'END') break
    if (type === 'HEADER') record.id = line.slice(62, 66).trim()
    if (type === 'ATOM' || type === 'HETATM') {
      if (line.slice(12, 16).trim() !== 'CA') continue
      const symbol = line.slice(76, 78).trim()
      if ((symbol && symbol !== 'C') || line.slice(17, 20).trim() === 'CA') continue
      record.atom(line.slice(21, 22).trim(), line.slice(22, 27).trim(),
        [30, 38, 46].map(i => line.slice(i, i + 8).trim()), line[16]?.trim(), line.slice(54, 60).trim(),
        line.slice(17, 20).trim())
    } else if (type === 'HELIX' && line.length >= 37 && line[19] === line[31]) {
      record.range('H', line[19].trim(), line.slice(21, 26).trim(), line.slice(33, 38).trim())
    } else if (type === 'SHEET' && line.length >= 37 && line[21] === line[32]) {
      record.range('E', line[21].trim(), line.slice(22, 27).trim(), line.slice(33, 38).trim())
    }
  }
}

// Stream the few mmCIF categories we use. Quoted and multiline fields in
// unrelated tables still count toward the current row's column count.
function* tokens(text) {
  let block = false
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    if (line[0] === ';') {
      block = !block
      if (block) yield ''
      continue
    }
    if (block) continue
    for (const [v] of line.matchAll(/'(?:[^']|'(?!\s|$))*'(?=\s|$)|"(?:[^"]|"(?!\s|$))*"(?=\s|$)|\S+/g)) {
      if (v.startsWith('#')) break
      yield v
    }
  }
}

function readCif(text, record) {
  let model
  const keep = new Set(['_atom_site', '_struct_conf', '_struct_sheet_range', '_entry', '_entity'])
  const nonPolymers = new Set(), candidates = []
  function consume(group, r) {
    if (group === '_entry') record.id = r.id
    if (group === '_entity') {
      if (r.id && r.type && r.type.toLowerCase() !== 'polymer') nonPolymers.add(r.id)
      if (record.entity && r.id === record.entity) record.description = r.pdbx_description
    }
    if (group === '_atom_site') {
      if (record.entity && r.label_entity_id !== record.entity) return
      if ((r.label_atom_id || r.auth_atom_id) !== 'CA' || (r.type_symbol && r.type_symbol !== 'C') ||
          (r.label_comp_id || r.auth_comp_id) === 'CA') return
      model ??= r.pdbx_pdb_model_num
      if (model !== r.pdbx_pdb_model_num) return
      const seq = r.auth_seq_id || r.label_seq_id
      candidates.push([r.label_entity_id, r.auth_asym_id || r.label_asym_id || '', seq && seq + (r.pdbx_pdb_ins_code || ''),
        [r.cartn_x, r.cartn_y, r.cartn_z], r.label_alt_id, r.occupancy, r.label_comp_id || r.auth_comp_id])
    }
    if (group === '_struct_sheet_range' || group === '_struct_conf') {
      const type = group === '_struct_sheet_range' || r.conf_type_id?.startsWith('STRN') ? 'E'
        : r.conf_type_id?.startsWith('HELX') ? 'H' : ''
      const chain = r.beg_auth_asym_id || r.beg_label_asym_id || ''
      if (!type || chain !== (r.end_auth_asym_id || r.end_label_asym_id || '')) return
      record.range(type, chain, (r.beg_auth_seq_id || r.beg_label_seq_id) + (r.pdbx_beg_pdb_ins_code || ''),
        (r.end_auth_seq_id || r.end_label_seq_id) + (r.pdbx_end_pdb_ins_code || ''))
    }
  }
  const input = tokens(text)
  const next = () => input.next().value
  const value = v => v === '?' || v === '.' ? '' : /^['"]/.test(v) ? v.slice(1, -1) : v
  const boundary = v => v === undefined || /^(?:_|loop_$|stop_$|data_|save_)/i.test(v)
  const singles = new Map()
  let word = next(), started = false
  while (word !== undefined) {
    if (/^data_/i.test(word)) {
      if (started) break
      started = true
      record.id = word.slice(5)
    } else if (word.toLowerCase() === 'loop_') {
      const fields = []
      word = next()
      let group
      while (word?.startsWith('_')) {
        const [category, field] = word.toLowerCase().split('.')
        group ??= category
        fields.push(field)
        word = next()
      }
      if (!fields.length) throw new Error('Empty mmCIF table.')
      const read = keep.has(group)
      while (!boundary(word)) {
        const row = read ? Object.create(null) : null
        for (const field of fields) {
          if (word === undefined) throw new Error('Incomplete mmCIF row.')
          if (row) row[field] = value(word)
          word = next()
        }
        if (row) consume(group, row)
      }
      continue
    } else if (word.startsWith('_')) {
      const [group, field] = word.toLowerCase().split('.')
      const v = next()
      if (keep.has(group)) {
        if (!singles.has(group)) singles.set(group, Object.create(null))
        singles.get(group)[field] = value(v)
      }
    }
    word = next()
  }
  for (const [group, row] of singles) consume(group, row)
  // A ligand can share both the author chain and a CA atom name with
  // the protein. Its entity type can appear after the coordinates.
  for (const [id, ...atom] of candidates) {
    if (!nonPolymers.has(id)) record.atom(...atom)
  }
}

// Approximate unannotated designs for gameplay. Mark sustained tight turns
// as cylinders and straighter stretches as arrows. This is a visual heuristic.
function inferSections(ca) {
  const shape = Array(ca.length).fill('')
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  for (let i = 0; i + 3 < ca.length; i++) {
    const span = distance(ca[i], ca[i + 3])
    const bend = distance(ca[i], ca[i + 2])
    if (span > 4.3 && span < 6.4 && bend > 4.5 && bend < 6) shape[i] = 'H'
    else if (span > 8.7 && span < 12.2 && bend > 6) shape[i] = 'E'
  }
  const sections = Array(ca.length).fill('')
  for (let i = 0; i < shape.length;) {
    let end = i + 1
    while (shape[end] === shape[i]) end++
    if (shape[i] && end - i >= 2) sections.fill(shape[i], i, end + 3)
    i = end
  }
  return sections
}

export function parseStructure(text, entity) {
  const atoms = new Map(), ranges = new Map()
  const record = {
    id: '', entity,
    atom(chain, key, xyz, alt, occupancy, residue) {
      if (!key || !xyz.every(v => v && Number.isFinite(Number(v)))) throw new Error('Invalid Cα coordinates or residue number.')
      if (!atoms.has(chain)) atoms.set(chain, new Map())
      const residues = atoms.get(chain)
      const score = Number(occupancy || 1) || 0
      const prev = residues.get(key)
      if (!prev || score > prev.score || (score === prev.score && (!alt || (alt === 'A' && prev.alt)))) {
        const trait = traitsByResidue.get(residue?.toUpperCase()) ?? '-'
        residues.set(key, { point: xyz.map(Number), alt, score, trait })
      }
    },
    range(type, chain, a, b) {
      if (!ranges.has(chain)) ranges.set(chain, [])
      ranges.get(chain).push({ type, a, b })
    },
  }
  if (entity || /^\s*(?:data_|_atom_site\.)/mi.test(text)) readCif(text, record)
  else readPdb(text, record)
  const chains = []
  for (const [id, residues] of atoms) {
    if (residues.size < MIN_RESIDUES) continue
    const indices = new Map([...residues.keys()].map((key, i) => [key, i]))
    const ca = Array.from(residues.values(), item => item.point)
    const traits = Array.from(residues.values(), item => item.trait).join('')
    const sections = Array(ca.length).fill('')
    for (const { type, a, b } of ranges.get(id) || []) {
      const start = indices.get(a), end = indices.get(b)
      if (end > start) sections.fill(type, start, end + 1)
    }
    const inferred = !sections.some(Boolean)
    chains.push({ id, ca, traits, sections: inferred ? inferSections(ca) : sections, inferred })
  }
  if (!chains.length) throw new Error('No protein chain with at least three Cα atoms was found.')
  const pdb = /^(?:[a-z0-9]{4}|pdb_[a-z0-9]{8})$/i.test(record.id) ? record.id.toUpperCase() : 'Custom'
  chains.sort((a, b) => b.ca.length - a.ca.length)
  return entity ? { pdb, chains, description: record.description } : { pdb, chains }
}

export function courseFromChain(pdb, chain, start = 1, end = chain.ca.length, name = pdb + ' Sprint') {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > chain.ca.length || end < start) {
    throw new Error('Select a range within the chain.')
  }
  const ca = chain.ca.slice(start - 1, end)
  const sections = chain.sections.slice(start - 1, end)
  const helices = [], sheets = []
  for (let i = 0; i < sections.length;) {
    let next = i + 1
    while (sections[next] === sections[i]) next++
    if (sections[i] === 'H' && next - i >= 3) helices.push([i + 1, next])
    if (sections[i] === 'E' && next - i >= 2) sheets.push([i + 1, next])
    i = next
  }
  const traits = chain.traits?.slice(start - 1, end)
  return checkedCourse({ name, pdb: chain.id ? pdb + ' · ' + chain.id : pdb, ca, traits, helices, sheets })
}
