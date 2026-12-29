"""Bake bovine mitochondrial ATP synthase and the three nucleotide sites from 6ZPO."""

import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from Bio.PDB.MMCIF2Dict import MMCIF2Dict
import numpy as np

from bake_polysome import shell


def bake(source, out):
    """Put the c-ring at the origin and point +Y into the matrix."""
    data = MMCIF2Dict(str(source))
    if data['_entry.id'] != ['6ZPO']:
        raise ValueError('Expected PDB 6ZPO')
    chain = np.array(data['_atom_site.auth_asym_id'])
    protein = np.array(data['_atom_site.group_PDB']) == 'ATOM'
    adp = np.array(data['_atom_site.label_comp_id']) == 'ADP'
    xyz = np.column_stack([data['_atom_site.Cartn_' + key] for key in 'xyz']).astype(float)

    def atoms(ids):
        return xyz[protein & np.isin(chain, list(ids))]

    # Rotate about the line between the membrane rotor and the F1 head.
    # Start at the E pocket, then follow the synthesis direction around +Y.
    origin = atoms('KLMNOPQR').mean(0)
    sites = np.array([xyz[adp & (chain == key)].mean(0) for key in 'EFD'])
    y = atoms('ABCDEF').mean(0) - origin
    y /= np.linalg.norm(y)
    x = np.cross(y, sites[0] - origin)
    x /= np.linalg.norm(x)
    rotation = np.column_stack([x, y, np.cross(x, y)])

    # The alpha and beta lobes, peripheral stalk and membrane stator are
    # fixed. Gamma/delta/epsilon and the eight c subunits turn together.
    # Omit the bound inhibitor IF1 (J) from the working enzyme.
    parts = [('ABC', 2800), ('DEF', 2800), ('Sbdh', 1250), ('8aefgjk', 1020),
             ('G', 670), ('HI', 420), ('KMOQ', 480), ('LNPR', 480)]
    for ids, triangles in parts:
        shell(out, (atoms(ids) - origin) @ rotation, triangles, sigma=1.36, level=0.185)
    pockets = ((sites - origin) @ rotation).round(2)
    if not np.isfinite(pockets).all():
        raise ValueError('Missing catalytic site')
    out.write(json.dumps(pockets.tolist(), separators=(',', ':')).encode('ascii'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='6ZPO.cif')
    parser.add_argument('--output', required=True, type=Path, help='Game assets directory')
    parser.add_argument('--overwrite', action='store_true', help='Replace the generated model')
    args = parser.parse_args()
    target = args.output / 'synthase.bin'
    if target.exists() and not args.overwrite:
        parser.error(f'{target} exists. Use --overwrite to replace it.')
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as tmp:
        stage = Path(tmp) / target.name
        with stage.open('wb') as stream:
            bake(args.source, stream)
        stage.replace(target)


if __name__ == '__main__':
    main()
