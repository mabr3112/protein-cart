// Compact coordinate fixtures for importer, worker and multiplayer tests.
// The second ring has two crossings to the first, at opposite sides.
export function ring(n) {
  const radius = 3.8 / (2 * Math.sin(Math.PI / n))
  return Array.from({ length: n }, (_, i) => {
    const t = 2 * Math.PI * i / n
    return [Math.cos(t) * radius, Math.sin(t) * radius, 0].map(x => +x.toFixed(3))
  })
}

export function circuitCif(id, n = 32, paired = false) {
  const ca = ring(n)
  const bonds = paired ? [[1, n + 1], [1 + n / 2, n + 1 + n / 2]] : [[1, n]]
  if (paired) ca.push(...ca.map(([x, y]) => [x, y, 5]))
  const cys = new Set(bonds.flat())
  const column = (group, fields) => ['loop_', ...fields.map(field => '_' + group + '.' + field)]
  return ['data_' + id, '_entity.id 1', '_entity.pdbx_description Ring-' + id,
    ...column('struct_conn', ['conn_type_id', 'ptnr1_label_asym_id', 'ptnr1_label_seq_id',
      'ptnr2_label_asym_id', 'ptnr2_label_seq_id']),
    ...bonds.map(([a, b]) => 'disulf L ' + a + ' L ' + b),
    ...column('atom_site', ['label_atom_id', 'label_entity_id', 'label_asym_id', 'label_seq_id',
      'label_comp_id', 'auth_asym_id', 'auth_seq_id', 'pdbx_PDB_ins_code', 'Cartn_x', 'Cartn_y', 'Cartn_z']),
    ...ca.map((xyz, i) => ['CA', 1, 'L', i + 1, cys.has(i + 1) ? 'CYS' : 'ALA', 'A', i + 20,
      i ? '?' : 'B', ...xyz].join(' '))].join('\n')
}
