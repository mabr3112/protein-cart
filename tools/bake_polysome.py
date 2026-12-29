"""Make the two 9R9O shells and three bound traces for Polysome Passage."""

import argparse
import gzip
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory

from Bio.PDB.MMCIF2Dict import MMCIF2Dict
import fast_simplification
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes


def model(source):
    """Keep the original register of the message, transfer RNA and nascent peptide."""
    with (gzip.open if source.suffix == '.gz' else open)(source, 'rt') as stream:
        cif = MMCIF2Dict(stream)
    if cif['_entry.id'] != ['9R9O']:
        raise ValueError('Expected PDB 9R9O')
    entity = np.array(cif['_atom_site.label_entity_id'], dtype=int)
    atom = np.array(cif['_atom_site.label_atom_id'])
    xyz = np.column_stack([cif['_atom_site.Cartn_' + key] for key in 'xyz']).astype(float)
    # 25S, 5.8S, 5S and large-subunit proteins. 18S and small-subunit proteins.
    # Ssb1 (entity 3) is a separate chaperone and is omitted from the artwork.
    large = np.isin(entity, [5, 7, 8, *range(9, 49)])
    small = np.isin(entity, [6, *range(49, 80)])
    rrna = np.isin(entity, [5, 6, 7, 8])
    message = xyz[(entity == 1) & (atom == 'P')]
    transfer = xyz[(entity == 2) & (atom == 'P')]
    peptide = xyz[(entity == 4) & (atom == 'CA')]

    # Read left to right with the large subunit above the small one.
    lower, upper = xyz[small].mean(0), xyz[large].mean(0)
    x = message[-1] - message[0]
    x /= np.linalg.norm(x)
    z = np.cross(x, upper - lower)
    z /= np.linalg.norm(z)
    rotation = np.column_stack([x, np.cross(z, x), z])

    def orient(points):
        return (points - (lower + upper) / 2) @ rotation

    traces = {name: orient(points).round(2).tolist() for name, points in
              [('message', message), ('transfer', transfer), ('peptide', peptide)]}
    return (orient(xyz[large]), rrna[large]), (orient(xyz[small]), rrna[small]), traces


def shell(out, xyz, rrna, triangles, *, sigma=2.9, level=0.145):
    """Return the rRNA fraction of the surface density at each simplified vertex."""
    origin = np.floor(xyz.min(0)) - 20
    grid = np.rint((xyz - origin) / 2).astype(int)
    density = np.zeros(grid.max(0) + 11, np.float32)
    np.add.at(density, tuple(grid.T), 1)
    density = gaussian_filter(density, sigma)
    vertices, faces, *_ = marching_cubes(density, level, allow_degenerate=False)
    vertices, faces = fast_simplification.simplify(vertices, faces.astype(np.int32), target_count=triangles)
    points = np.rint(100 * (2 * vertices + origin))
    if not np.isfinite(points).all() or np.abs(points).max() >= 32768:
        raise ValueError('Surface outside the fixed-point range')
    out.write(struct.pack('<HH', len(points), len(faces)))
    out.write(points.astype('<i2').tobytes())
    out.write(faces.astype('<u2').tobytes())
    # Sample both fields with the same blur and in the original grid coordinates.
    rna_density = np.zeros_like(density)
    np.add.at(rna_density, tuple(grid[rrna].T), 1)
    part = map_coordinates(gaussian_filter(rna_density, sigma), vertices.T, order=1)
    total = map_coordinates(density, vertices.T, order=1)
    return np.rint(255 * part / total).clip(0, 255).astype(int).tolist()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='9R9O.cif or 9R9O.cif.gz')
    parser.add_argument('--output', required=True, type=Path, help='Game assets directory')
    parser.add_argument('--overwrite', action='store_true', help='Replace the generated model')
    args = parser.parse_args()
    target = args.output / 'ribosome.bin'
    if target.exists() and not args.overwrite:
        parser.error(f'{target} exists. Use --overwrite to replace it.')
    large, small, traces = model(args.source)
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as tmp:
        stage = Path(tmp) / target.name
        with stage.open('wb') as out:
            traces['rrna'] = [shell(out, *large, 3100), shell(out, *small, 2100)]
            out.write(json.dumps(traces, separators=(',', ':')).encode('ascii'))
        stage.replace(target)


if __name__ == '__main__':
    main()
