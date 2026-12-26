import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { checkedDraw, eligible, entryId, libraryDraw, libraryRedraw } from '../public/random-cup.js'
import { rng } from '../public/random.js'
import { drawRcsbCup } from '../public/rcsb.js'
import { parseStructure } from '../public/structure.js'

function recipe(n, alpha, beta) {
  return { ca: Array(n), helices: alpha ? [[1, alpha]] : [], sheets: beta ? [[alpha + 1, alpha + beta]] : [] }
}

test('The split counts structured residues, excludes loops and includes both limits', () => {
  assert.ok(eligible(recipe(150, 30, 70)))
  assert.ok(eligible(recipe(500, 70, 30)))
  assert.ok(eligible(recipe(300, 21, 21)))
  for (const args of [[149, 30, 70], [501, 70, 30], [250, 29, 68], [250, 68, 29],
    [300, 0, 0], [300, 0, 100], [300, 100, 0]]) assert.ok(!eligible(recipe(...args)))
})

test('Offline draws shuffle the proteins and themes independently without modifying the library', () => {
  const original = courses.map(c => c.theme)
  const draws = Array.from({ length: 10 }, (_, seed) => checkedDraw(libraryDraw(courses, rng(seed))))
  assert.deepEqual(courses.map(c => c.theme), original)
  assert.ok(draws.every(tracks => tracks.length === 4 && tracks.every(eligible)))
  assert.ok(new Set(draws.flat().map(c => c.pdb)).size > 4)
  assert.ok(new Set(draws.flat().map(c => c.theme)).size > 4)
  for (const wrong of [{ pdb: 'Custom' }, { pdb: draws[0][1].pdb }, { theme: draws[0][1].theme },
    { theme: 'missing' }, { sheets: [] }, { traits: undefined }]) {
    const tracks = structuredClone(draws[0])
    Object.assign(tracks[0], wrong)
    assert.throws(() => checkedDraw(tracks))
  }
  assert.throws(() => checkedDraw(draws[0].slice(0, 3)))
})

test('A single library redraw keeps the theme and excludes every current PDB entry', () => {
  const tracks = libraryDraw(courses, rng(18))
  const original = structuredClone(tracks)
  for (const [i, course] of tracks.entries()) {
    const replacement = libraryRedraw(courses, tracks, i, rng(i))
    assert.equal(replacement.theme, course.theme)
    assert.ok(!tracks.map(entryId).includes(entryId(replacement)))
    const next = tracks.slice()
    next[i] = replacement
    assert.equal(checkedDraw(next).length, 4)
  }
  assert.deepEqual(tracks, original)
  assert.throws(() => libraryRedraw(tracks, tracks, 0), /No other matching/)
})

test('Filtering an mmCIF for a search hit skips other entities and keeps its annotation', () => {
  const cif = `data_1XYZ
loop_
_entity.id
_entity.pdbx_description
1 'Unrelated protein'
2 'Search hit'
loop_
_atom_site.label_atom_id
_atom_site.label_entity_id
_atom_site.label_asym_id
_atom_site.label_seq_id
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
CA 1 A 1 1 0 0
CA 1 A 2 2 0 0
CA 1 A 3 3 0 0
CA 2 B 1 1 0 0
CA 2 B 2 2 0 0
CA 2 B 3 3 0 0
#
_struct_conf.conf_type_id HELX_P
_struct_conf.beg_label_asym_id B
_struct_conf.end_label_asym_id B
_struct_conf.beg_label_seq_id 1
_struct_conf.end_label_seq_id 3`
  assert.equal(parseStructure(cif).chains.length, 2)
  const match = parseStructure(cif, '2')
  assert.equal(match.description, 'Search hit')
  assert.deepEqual(match.chains.map(c => c.id), ['B'])
  assert.deepEqual(match.chains[0].sections, ['H', 'H', 'H'])
  assert.throws(() => parseStructure(cif, '3'))
})

test('Opening a drawn ID manually excludes a ligand sharing the chain and the CA atom name', () => {
  // Like 1LXY, with the entity table after the atom sites to exercise both orders.
  const atoms = `loop_
_atom_site.group_PDB
_atom_site.label_atom_id
_atom_site.label_entity_id
_atom_site.auth_asym_id
_atom_site.auth_seq_id
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
ATOM CA 1 A 1 1 0 0
HETATM CA 1 A 2 2 0 0
ATOM CA 1 A 3 3 0 0
HETATM CA 2 A 500 45 12 9`
  const entities = `loop_
_entity.id
_entity.type
1 polymer
2 non-polymer`
  for (const body of [[atoms, entities], [entities, atoms]]) {
    const text = ['data_1LXY', ...body].join('\n')
    const direct = parseStructure(text).chains
    assert.equal(direct[0].ca.length, 3)
    assert.deepEqual(direct, parseStructure(text, '1').chains)
  }
})

test('RCSB failures stop at the retry limit without substituting a library draw', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  let downloads = 0
  globalThis.fetch = async url => {
    const { hostname, searchParams } = new URL(url)
    if (hostname === 'files.rcsb.org') {
      downloads++
      return new Response('unavailable', { status: 404 })
    }
    const { request_options: options } = JSON.parse(searchParams.get('json'))
    if (options.return_counts) return Response.json({ total_count: 60000 })
    const { start, rows } = options.paginate
    assert.ok(start >= 0 && start + rows <= 60000)
    if (start < 15000) return new Response('unavailable', { status: 503 })
    return Response.json({ result_set: Array.from({ length: rows }, (_, i) =>
      ({ identifier: 'PDB_' + String(start + i).padStart(8, '0') + '_1' })) })
  }
  await assert.rejects(drawRcsbCup(msg => assert.equal(msg.course, undefined)), /matching chains/)
  assert.equal(downloads, 32)
  globalThis.fetch = async () => { throw new TypeError('offline') }
  await assert.rejects(drawRcsbCup(() => {}), /search RCSB/)
})
