import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseStructure, courseFromChain } from '../public/structure.js'
import { checkedCourse } from '../public/course.js'
import { Track } from '../public/track.js'
import { customSlot } from '../public/circuits.js'
import { themes } from '../public/themes.js'
import { courses } from '../public/assets/molecules.js'

const lyz = courses[0]
const importedTrack = (course, element) => new Track(customSlot, {
  ...course, theme: themes.find(theme => theme.element === element && !theme.station).id,
})
const atom = (n, xyz, chain = 'A', alt = ' ', occupancy = 1, code = ' ') =>
  'ATOM  ' + String(n + 50).padStart(5) + '  CA ' + alt + 'LYS ' + chain + String(n).padStart(4) + code +
  '   ' + xyz.map(x => x.toFixed(3).padStart(8)).join('') + occupancy.toFixed(2).padStart(6) +
  '  7.00           C  '

test('PDB import translates residue numbering, insertion codes and alternate positions in the first model', () => {
  const text = [
    'HEADER    HYDROLASE                               01-FEB-75   1LYZ',
    'HELIX    1   A ARG A    5  HIS A   15  1                                  11',
    'SHEET    1  S1 2 LYS A   1  PHE A   3  0',
    'MODEL        1',
    ...lyz.ca.slice(0, 3).map((v, i) => atom(i + 1, v, 'B')),
    atom(1, lyz.ca[0]), atom(2, [-1, -2, -3], 'A', 'A', 0.25), atom(2, lyz.ca[1], 'A', 'B', 0.75),
    atom(2, lyz.ca[2], 'A', ' ', 1, 'A'), atom(3, lyz.ca[3]),
    atom(5, lyz.ca[4]), atom(8, lyz.ca[5]), atom(10, lyz.ca[6]), atom(15, lyz.ca[7]),
    'HETATM 3217 CA    CA A  16      13.747  18.245  22.765  1.00 26.00          CA',
    'ENDMDL', 'MODEL        2', atom(16, lyz.ca[8]),
  ].join('\r\n')
  const { pdb, chains } = parseStructure(text)
  assert.equal(pdb, '1LYZ')
  assert.deepEqual(chains.map(c => c.id), ['A', 'B'])
  const course = courseFromChain(pdb, chains[0])
  assert.deepEqual(course.ca, lyz.ca.slice(0, 8))
  assert.deepEqual(course.helices, [[5, 8]])
  assert.deepEqual(course.sheets, [[1, 4]])
  const slice = courseFromChain(pdb, chains[0], 3, 7)
  assert.deepEqual(slice.sheets, [[1, 2]])
  assert.deepEqual(slice.helices, [[3, 5]])
  assert.deepEqual(importedTrack(slice, 'slide').pads.map(p => p.ca), [3, 4, 5])
  const { raggedHelices: [ragged], pads } = importedTrack(slice, 'ragged')
  assert.deepEqual([ragged.first, ragged.last], [3, 5])
  assert.equal(pads.length, 0)
})

test('Unannotated PDBs use the cartoon estimate, including blank chain IDs', () => {
  const { pdb, chains } = parseStructure(lyz.ca.map((v, i) => atom(i + 1, v, ' ')).join('\n'))
  const course = courseFromChain(pdb, chains[0])
  assert.equal(chains[0].inferred, true)
  assert.ok(course.helices.length && course.sheets.length)
  const track = importedTrack(course, 'slide')
  assert.ok(track.pads.length > 10)
  assert.equal(track.residue(track.length), 129)
})

test('mmCIF accepts reordered columns, quoted values, a scalar annotation and a multi-model table', () => {
  const text = `data_AB42
_struct.title
;A label containing a comment
# with quotes and spaces
;
_struct_conf.conf_type_id HELX_P
_struct_conf.beg_auth_asym_id AA
_struct_conf.beg_auth_seq_id 6
_struct_conf.end_auth_asym_id AA
_struct_conf.end_auth_seq_id 13
loop_
_struct_sheet_range.beg_auth_asym_id
_struct_sheet_range.end_auth_asym_id
_struct_sheet_range.beg_auth_seq_id
_struct_sheet_range.end_auth_seq_id
AA AA 1 4
#
loop_
_atom_site.label_atom_id
_atom_site.Cartn_z
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.auth_asym_id
_atom_site.auth_seq_id
_atom_site.pdbx_PDB_model_num
_atom_site.label_alt_id
_atom_site.type_symbol
_atom_site.label_comp_id
` + lyz.ca.map(([x, y, z], i) => "'CA' " + [z, x, y, 'AA', i + 1, 1, '.', 'C', 'LYS'].join(' ')).join('\n') +
  '\nCA 3 4 5 AA 130 2 . C LYS\nCA 4 6 8 AA 131 1 . CA CA\n'
  const { pdb, chains } = parseStructure(text)
  assert.equal(pdb, 'AB42')
  const course = courseFromChain(pdb, chains[0])
  assert.deepEqual(course.ca, lyz.ca)
  assert.deepEqual(course.helices, [[6, 13]])
  assert.deepEqual(course.sheets, [[1, 4]])
  assert.deepEqual(importedTrack(course, 'slide').pads.map(p => p.ca), [6, 7, 8, 9, 10, 11, 12, 13])
  const { raggedHelices: [ragged], pads } = importedTrack(course, 'ragged')
  assert.deepEqual([ragged.first, ragged.last], [6, 13])
  assert.equal(pads.length, 0)
})

test('Malformed and oversized paths are rejected, and only the course fields are retained', () => {
  assert.throws(() => parseStructure('REMARK   Nothing here'), /No protein chain/)
  assert.throws(() => parseStructure('ATOM      1  CA  LYS A   1      12.002  broken'), /Invalid/)
  const ca = Array.from({ length: 70000 }, (_, i) => [i + .123, 12345.678, 12345.678])
  assert.throws(() => checkedCourse({ ca, helices: [], sheets: [], traits: 'A'.repeat(ca.length),
    name: 'Too large', pdb: 'TEST' }), /2 MiB/)
  for (const bad of [null, {}, { ca: [[0, 0, 0], [1, 0, 1], [1, 0, 1]] }, { ca: [[0, 0, 0], [NaN, 1, 1], [2, 1, 2]] },
    { ca: [[0, 0, 0], [8000, 0, 1], [0, 2, 1]] }, { sheets: [[10, 11]] }, { helices: [[1, 200]] },
    { helices: [[4, 9], [6, 11]] }, { helices: [['1', 4]] }]) {
    assert.throws(() => checkedCourse(bad === null || !Object.keys(bad).length ? bad : { ...lyz, ...bad }))
  }
  assert.deepEqual(checkedCourse({ ...lyz, secret: 'private' }), lyz)
})

test('Both file formats default to the full resolved sequence and retain explicit trims', () => {
  const n = 1600
  const rows = Array.from({ length: n }, (_, i) => [i + 1, i % 2 ? 'MET' : 'TYR', [i * 3.8, 0, 0]])
  const pdb = rows.map(([i, name, xyz]) => atom(i, xyz).replace('LYS', name)).join('\n')
  const cif = ['data_test', 'loop_', '_atom_site.label_atom_id', '_atom_site.label_comp_id',
    '_atom_site.label_seq_id', '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
    ...rows.map(([i, name, xyz]) => ['CA', name, i, ...xyz].join(' '))].join('\n')
  for (const text of [pdb, cif]) {
    const { chains: [chain] } = parseStructure(text)
    const course = courseFromChain('Test', chain)
    assert.equal(course.ca.length, n)
    assert.equal(course.traits, 'YM'.repeat(n / 2))
    const trim = courseFromChain('Test', chain, 1024, 1028)
    assert.equal(trim.traits, 'MYMYM')
    assert.deepEqual(trim.ca, course.ca.slice(1023, 1028))
    const track = new Track(customSlot, { ...course, theme: 'polymerase-drift' })
    assert.equal(track.items.filter(o => o.ca === n && o.base === 'G').length, 3)
  }
})

test('Modified residues use only the deposited parent at the exact chain, position and insertion code', () => {
  const pdb = ['MODRES TEST MSE A    1B MET',
    atom(1, lyz.ca[0]).replace('LYS', 'MSE'),
    atom(1, lyz.ca[1], 'A', ' ', 1, 'B').replace('LYS', 'MSE'),
    atom(2, lyz.ca[2])].join('\n')
  const cif = fields => ['data_test', 'loop_', '_atom_site.label_atom_id', '_atom_site.label_comp_id',
    '_atom_site.label_asym_id', '_atom_site.label_seq_id', '_atom_site.auth_asym_id',
    '_atom_site.auth_seq_id', '_atom_site.pdbx_PDB_ins_code',
    '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
    'CA MSE L 9 A 1 ? 0 0 0', 'CA MSE L 10 A 1 B 3.8 0 0', 'CA LYS L 11 A 2 ? 7.6 0 0',
    '_pdbx_struct_mod_residue.label_comp_id MSE', ...fields.map(field => '_pdbx_struct_mod_residue.' + field),
    '_pdbx_struct_mod_residue.parent_comp_id MET'].join('\n')
  const author = cif(['auth_asym_id A', 'auth_seq_id 1', 'PDB_ins_code B'])
  const labels = cif(['label_asym_id L', 'label_seq_id 10'])
  for (const text of [pdb, author, labels]) assert.equal(parseStructure(text).chains[0].traits, '-MK')
})

test('The winning Cα preserves road and pickup traits through both importers, slicing and validation', () => {
  const input = [
    atom(1, lyz.ca[0]).replace('LYS', 'PRO'),
    atom(2, lyz.ca[1], 'A', 'A', 0.3).replace('LYS', 'PRO'),
    atom(2, lyz.ca[1], 'A', 'B', 0.7).replace('LYS', 'GLY'),
    atom(3, lyz.ca[2]).replace('LYS', 'VAL'),
    atom(4, lyz.ca[3]).replace('LYS', 'PRO'),
  ].join('\n')
  const { chains } = parseStructure(input)
  assert.equal(chains[0].traits, 'PGVP')
  const slice = courseFromChain('Test', chains[0], 2, 4)
  assert.equal(slice.traits, 'GVP')
  const cif = ['data_1abc', 'loop_', '_atom_site.label_atom_id', '_atom_site.auth_comp_id',
    '_atom_site.label_seq_id', '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
    'CA GLY 1 0 0 0', 'CA VAL 2 3.8 0 0', 'CA PRO 3 7.6 0 0'].join('\n')
  assert.equal(parseStructure(cif).chains[0].traits, slice.traits)
  for (const traits of ['GG', 'GGPK', 'XWG', 'GP\n', null, ['G', 'P', '-']]) {
    assert.throws(() => checkedCourse({ ...slice, traits }), /residue markers/)
  }
  const { traits, ...old } = slice
  assert.deepEqual(checkedCourse(old), old)
})

test('PDB and mmCIF agree on side-chain pickups in both track variants', () => {
  const names = 'PRO GLY VAL LEU ILE GLU GLN ASP ASN SER THR TYR ALA ARG CYS HIS LYS MET PHE TRP UNK'.split(' ')
  const pdb = names.map((name, i) => atom(i + 1, lyz.ca[i]).replace('LYS', name)).join('\n')
  const cif = ['data_test', 'loop_', '_atom_site.label_atom_id', '_atom_site.label_comp_id',
    '_atom_site.label_seq_id', '_atom_site.Cartn_x', '_atom_site.Cartn_y', '_atom_site.Cartn_z',
    ...names.map((name, i) => ['CA', name, i + 1, ...lyz.ca[i]].join(' '))].join('\n')
  const recipes = [pdb, cif].map(text => {
    const { chains } = parseStructure(text)
    const course = courseFromChain('Test', chains[0])
    assert.equal(course.traits, 'PGVLIEQDNSTYARCHKMFW-')
    return course
  })
  const [a, b] = recipes.map(course => importedTrack(course, 'slide'))
  assert.deepEqual(a.items, b.items)
  const sites = kind => a.items.filter(o => o.kind === kind).map(o => o.ca)
  assert.deepEqual(sites('lipid'), [3, 4])
  assert.deepEqual(sites('lipidPickup'), [5])
  assert.deepEqual(sites('oxygen'), [6, 6, 6, 8, 8])
  assert.deepEqual(sites('sugar'), [11, 11])
  assert.deepEqual(sites('sulfur'), [15])
  const [c, d] = recipes.map(course => importedTrack(course, 'ragged'))
  assert.deepEqual(c.items, d.items)
  assert.deepEqual(c.raggedHelices[0].goods.map(item => [item.ca, item.kind]), [
    [4, 'shield'], ...[7, 9, 10, 11, 12].flatMap(ca => [[ca, 'sugar'], [ca, 'sugar']]),
  ])
  assert.deepEqual(c.items.filter(item => item.kind === 'lipid').map(item => item.ca), [3])
})
