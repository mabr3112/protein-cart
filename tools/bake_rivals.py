"""Bake the selectable protein racers from public RCSB coordinate files."""

import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from Bio.PDB.MMCIF2Dict import MMCIF2Dict
import numpy as np

from bake import encode_model


# Author chain ids. Use one insulin molecule and the entire hemoglobin tetramer.
ROSTER = {
    '1GFL': {'A': 230},
    '2HHB': {'A': 141, 'B': 146, 'C': 141, 'D': 146},
    '4INS': {'A': 21, 'B': 30},
    '1UBQ': {'A': 76},
    '1CLL': {'A': 144},
    '2VB1': {'A': 129},
    '1MBN': {'A': 153},
    '1EZG': {'A': 82},
    '2POL': {'A': 366, 'B': 366},
    '1J4N': {'A': 249},
    '1HK0': {'X': 173},
    '1AVD': {'A': 123},
    '1TBG': {'A': 340, 'E': 68},
    '1FHA': {'A': 172},
    '1U19': {'A': 348},
    '1SMD': {'A': 495},
}


def rows(data, group, fields):
    return zip(*(data[group + '.' + field] for field in fields.split()), strict=True)


def landmark_bonds(data, keys):
    """Draw the deposited links, including the GFP ring and insulin bridges."""
    if not keys:
        return []
    indices = {(c, n, atom): i for i, (c, n, _, atom) in enumerate(keys)}
    bonds = set()

    def connect(a, b):
        if a in indices and b in indices:
            bonds.add(tuple(sorted((indices[a], indices[b]))))

    # Each heme has its own copy of the same chemical component. Distances
    # alone would add a spurious C3D–CBD bond in the early 1MBN model.
    templates = {}
    for resn, a, b in rows(data, '_chem_comp_bond', 'comp_id atom_id_1 atom_id_2'):
        templates.setdefault(resn, []).append((a, b))
    for chain, n, resn in {(c, n, r) for c, n, r, _ in keys}:
        for a, b in templates.get(resn, ()):
            connect((chain, n, a), (chain, n, b))
        # Standard peptide links between the three highlighted GFP residues.
        connect((chain, n, 'C'), (chain, n + 1, 'N'))

    fields = ('conn_type_id ptnr1_auth_asym_id ptnr1_auth_seq_id ptnr1_label_atom_id '
              'ptnr2_auth_asym_id ptnr2_auth_seq_id ptnr2_label_atom_id')
    for kind, a, i, atom, b, j, other in rows(data, '_struct_conn', fields):
        if kind in ('disulf', 'covale'):
            connect((a, int(i), atom), (b, int(j), other))
    return sorted(bonds)


def drawing(data, pdb, chains):
    """Select one copy of each heavy atom and retain independent chain paths."""
    if data['_entry.id'][0] != pdb:
        raise ValueError('Unexpected PDB entry in ' + pdb + '.cif')
    atoms = {}
    fields = ('auth_asym_id auth_seq_id label_comp_id label_atom_id group_PDB '
              'type_symbol occupancy Cartn_x Cartn_y Cartn_z')
    for chain, resi, resn, atom, group, element, occ, x, y, z in rows(data, '_atom_site', fields):
        if chain not in chains or element == 'H':
            continue
        if group != 'ATOM' and resn not in ('HEM', 'CA', 'RET', 'BTN'):
            continue
        key = (chain, int(resi), resn, atom)
        if key not in atoms or float(occ) > atoms[key][0]:
            atoms[key] = (float(occ), element, (float(x), float(y), float(z)))
    xyz = np.array([a[2] for a in atoms.values()])
    spans = {}
    for family, kind in [('_struct_conf', 1), ('_struct_sheet_range', 2)]:
        if family + '.id' not in data:
            continue
        for chain, a, b in rows(data, family, 'beg_auth_asym_id beg_auth_seq_id end_auth_seq_id'):
            for r in range(int(a), int(b) + 1):
                spans[chain, r] = kind
    indices, sections = [], bytearray()
    for chain, expected in chains.items():
        trace = [(i, num) for i, (c, num, resn, atom) in enumerate(atoms)
                 if c == chain and atom == 'CA' and resn != 'CA']
        if len(trace) != expected:
            raise ValueError(f'{pdb} chain {chain} has {len(trace)} Cα atoms, expected {expected}')
        for j, (index, num) in enumerate(trace):
            # Bit 7 starts a new ribbon. Never draw a bond across chain ends.
            if j and np.linalg.norm(xyz[index] - xyz[trace[j - 1][0]]) > 4.2:
                raise ValueError(f'Gap in {pdb} chain {chain} at {num}')
            sections.append(spans.get((chain, num), 0) | (128 if j == 0 and indices else 0))
            indices.append(index)

    # Draw recognizable features at their measured positions. The small
    # colored sticks supplement the cartoon, with the same scale as the shell.
    details, keys = [], []
    for i, (key, (_, element, _)) in enumerate(atoms.items()):
        chain, n, resn, atom = key
        if resn in ('HEM', 'CA', 'RET', 'BTN'):
            kind = {'C': 0, 'N': 1, 'O': 2, 'FE': 3, 'CA': 4, 'S': 6}[element]
        elif pdb == '1GFL' and 65 <= n <= 67:
            kind = 5
        elif pdb in ('4INS', '1EZG') and resn == 'CYS' and atom in ('CA', 'CB', 'SG'):
            kind = 6
        else:
            continue
        details.append((i, kind))
        keys.append(key)
    bonds = landmark_bonds(data, keys)
    return encode_model(xyz, indices, sections, details, bonds)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='Directory with the sixteen .cif files')
    parser.add_argument('--output', required=True, type=Path, help='Directory for the rival meshes')
    parser.add_argument('--overwrite', action='store_true')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    previous = set(args.output.glob('[0-9][A-Z0-9][A-Z0-9][A-Z0-9].bin'))
    if previous and not args.overwrite:
        parser.error('Rival files exist. Pass --overwrite to replace them.')
    with TemporaryDirectory(dir=args.output) as tmp:
        for pdb, chains in ROSTER.items():
            data = MMCIF2Dict(args.source / (pdb + '.cif'))
            model = drawing(data, pdb, chains)
            (Path(tmp) / (pdb + '.bin')).write_bytes(model)
            print(pdb, sum(chains.values()), 'residues,', len(model), 'bytes')
        for src in Path(tmp).iterdir():
            dst = args.output / src.name
            src.replace(dst)
            previous.discard(dst)
        for stale in previous:
            stale.unlink()


if __name__ == '__main__':
    main()
