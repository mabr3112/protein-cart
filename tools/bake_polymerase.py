"""Build the stylized 6TNY complex and four nucleobases used by Polymerase Drift."""

import argparse
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory

from Bio.PDB import PDBParser
import fast_simplification
import numpy as np
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

from bake_chemistry import component, orient


# Watson-Crick edge, from major to minor groove. The third pair of atoms
# defines the lower corners of A:T but does not get a hydrogen bond.
EDGE = {
    'A': ('N6', 'N1', 'C2'), 'T': ('O4', 'N3', 'O2'),
    'G': ('O6', 'N1', 'N2'), 'C': ('N4', 'N3', 'O2'),
}
LIMITS = dict(A=3100, B=1300, C=540, D=380, E=1050, F=1050, G=1050)


def base_model(path):
    """Retain the base heavy atoms and their bonds from the CCD deoxynucleotide."""
    model = component(path)
    indices = [i for i, (name, *_) in enumerate(model['atoms']) if re.fullmatch('[CNO][1-9]', name)]
    atoms = [model['atoms'][i] for i in indices]
    xyz = orient(np.array([a[1:] for a in atoms])).round(3)
    bonds = [[indices.index(i), indices.index(j), order] for i, j, order in model['bonds']
             if i in indices and j in indices]
    return dict(atoms=[[a[0], *pt] for a, pt in zip(atoms, xyz)], bonds=bonds)


def exit_frame(pairs):
    """Fit the last turn at the PCNA exit. Both strands share a rise and an axis."""
    i = np.arange(-11, 1)
    xy = np.array([[res["C1'"].coord for res in pair] for pair in pairs[-12:]])
    theta = 2 * np.pi * i / 10.5
    basis = np.column_stack([np.ones(len(i)), i, np.cos(theta), np.sin(theta)])
    fit = np.linalg.lstsq(basis, xy.reshape(-1, 6), rcond=None)[0].reshape(4, 2, 3)
    axis = fit[1].mean(0)
    axis /= np.linalg.norm(axis)
    lateral = xy[-1, 0].astype(float) - xy[-1, 1]
    lateral -= np.dot(lateral, axis) * axis
    lateral /= np.linalg.norm(lateral)
    up = np.cross(axis, lateral)
    # C1' positions are offset together towards the minor groove.
    origin = xy[-1].mean(0) - 2.4 * up
    rotation = np.column_stack([lateral, up, axis])
    assert np.isclose(np.linalg.det(rotation), 1)
    return lambda pts: (np.asarray(pts) - origin) @ rotation


def surface(out, chain, transform):
    """Write a low-poly density envelope in hundredths of an angstrom."""
    xyz = transform([a.coord for r in chain if r.id[0] == ' ' for a in r if a.element != 'H'])
    origin = np.floor(xyz.min(0)) - 9
    grid = xyz - origin
    density = np.zeros(np.ceil(grid.max(0)).astype(int) + 10, np.float32)
    lower = np.floor(grid).astype(int)
    # Trilinear splat onto a 1 Å grid before smoothing.
    for offset in np.ndindex(2, 2, 2):
        corners = lower + offset
        np.add.at(density, tuple(corners.T), (1 - abs(grid - corners)).prod(1))
    vertices, faces, *_ = marching_cubes(gaussian_filter(density, 2), 0.023, allow_degenerate=False)
    vertices, faces = fast_simplification.simplify(
        vertices, faces.astype(np.int32), target_count=LIMITS[chain.id])
    points = np.rint(100 * (vertices + origin))
    assert np.isfinite(points).all() and np.abs(points).max() < 32768
    out.write(struct.pack('<HH', len(points), len(faces)))
    out.write(points.astype('<i2').tobytes())
    out.write(faces.astype('<u2').tobytes())


def bake(source, target):
    model = PDBParser(QUIET=True).get_structure('6tny', source / '6tny.pdb')[0]
    template, primer = list(model['T']), list(model['P'])[::-1]
    pairs = list(zip(template[4:], primer, strict=True))
    assert len(pairs) == 23
    transform = exit_frame(pairs)

    def nucleotide(r):
        # The primer's terminal dideoxycytidine (DOC) still has a cytosine base.
        letter = 'T' if r.resname == 'TTP' else r.resname[-1]
        anchors = ('PA' if r.resname == 'TTP' else 'P', "C4'", "C1'", *EDGE[letter])
        return [letter, *transform([r[key].coord for key in anchors]).round(2).tolist()]

    bound = [[nucleotide(t), nucleotide(p)] for t, p in pairs]
    assert all(t[0] + p[0] in ('AT', 'TA', 'CG', 'GC') for t, p in bound)
    # The incoming dTTP is separate from the primer, even though it pairs with T:0.
    triphosphate = model['A']['H_TTP', 1203, ' ']
    dna = dict(bound=bound, tail=[nucleotide(r) for r in template[:4]], incoming=nucleotide(triphosphate),
               phosphates=transform([triphosphate[k].coord for k in ('PB', 'PG')]).round(2).tolist())
    with (target / 'polymerase.bin').open('wb') as out:
        for key in LIMITS:
            surface(out, model[key], transform)
        out.write(json.dumps(dna, separators=(',', ':')).encode('ascii'))

    lines = ['// Generated from the wwPDB CCD by tools/bake_polymerase.py. Implicit H.',
             '// Each atom has its CCD name and x, y, z. Bonds store indices and order.',
             'export const bases = {']
    for key in EDGE:
        base = base_model(source / f'D{key}.cif')
        lines.append('  ' + key + ': ' + json.dumps(base, separators=(',', ':')) + ',')
    (target / 'bases.js').write_text('\n'.join(lines + ['}', '']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='Folder with 6tny.pdb and DA, DT, DG, DC .cif')
    parser.add_argument('--output', required=True, type=Path, help='Game assets directory')
    parser.add_argument('--overwrite', action='store_true', help='Replace the two generated model files')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    names = ('polymerase.bin', 'bases.js')
    if not args.overwrite and any((args.output / name).exists() for name in names):
        parser.error('An output exists. Use --overwrite to replace both models.')
    with TemporaryDirectory(dir=args.output) as tmp:
        bake(args.source, Path(tmp))
        for name in names:
            (Path(tmp) / name).replace(args.output / name)


if __name__ == '__main__':
    main()
