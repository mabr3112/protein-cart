"""Bake the game art from RiffDiff design models and PDB coordinate files."""

import argparse
import csv
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory

from Bio.PDB.MMCIF2Dict import MMCIF2Dict
import numpy as np
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes


TRACK_TRAITS = {
    'PRO': 'P', 'GLY': 'G', 'VAL': 'V', 'LEU': 'L', 'ILE': 'I', 'GLU': 'E', 'GLN': 'Q',
    'ASP': 'D', 'ASN': 'N', 'SER': 'S', 'THR': 'T', 'TYR': 'Y', 'CYS': 'C', 'PHE': 'F', 'TRP': 'W',
    'ARG': 'R', 'LYS': 'K', 'HIS': 'H', 'ALA': 'A', 'MET': 'M',
}


def course(path, name):
    """Retain the C-alpha trace and secondary structure ranges for chain A."""
    d = MMCIF2Dict(path)
    xyz = []
    traits = []
    for chain, atom, idx, x, y, z, residue in zip(*(d['_atom_site.' + field] for field in
            ['auth_asym_id', 'label_atom_id', 'auth_seq_id', 'Cartn_x', 'Cartn_y', 'Cartn_z', 'label_comp_id'])):
        if chain == 'A' and atom == 'CA':
            if int(idx) != len(xyz) + 1:
                raise ValueError(f'Expected continuous numbering in {path} at {idx}')
            xyz.append([float(x), float(y), float(z)])
            traits.append(TRACK_TRAITS.get(residue, '-'))

    def spans(group):
        ranges = zip(*(d[group + '.' + field] for field in
                     ['beg_auth_asym_id', 'beg_auth_seq_id', 'end_auth_seq_id']))
        return [[int(a), int(b)] for chain, a, b in ranges if chain == 'A']

    return dict(name=name, pdb=d['_entry.id'][0], ca=xyz,
                helices=spans('_struct_conf'), sheets=spans('_struct_sheet_range'), traits=''.join(traits))


def surface(xyz, spacing):
    """Smooth an occupancy grid to make a translucent molecular envelope."""
    lower = xyz.min(0) - 6
    grid = np.zeros(np.ceil((xyz.max(0) + 7 - lower) / spacing).astype(int))
    coords = (xyz - lower) / spacing
    cell = np.floor(coords).astype(int)
    # Trilinear splatting keeps the surface smooth even at the low detail level.
    for offset in np.ndindex(2, 2, 2):
        corners = cell + offset
        np.add.at(grid, tuple(corners.T), (1 - abs(coords - corners)).prod(1))
    density = gaussian_filter(grid / spacing**3, 1.48 / spacing)
    points, faces, normals, _ = marching_cubes(density, 0.017, gradient_direction='ascent')
    points = lower + points * spacing
    # Match the outward vertex normals in a right-handed coordinate system.
    a, b, c = points[faces].transpose(1, 0, 2)
    if (np.cross(b - a, c - a) * normals[faces[:, 0]]).sum() < 0:
        faces = faces[:, ::-1]
    if len(points) > 65535:
        raise ValueError('Surface exceeds the 16-bit index range')
    return points, faces, normals


def bake_model(path):
    """Return the packed drawing and the secondary structure counts used in races."""
    import mdtraj as md

    model = md.load(str(path))
    model = model.atom_slice(model.top.select('chainid 0 and protein and not element H'))
    xyz = model.xyz[0] * 10
    indices = model.top.select('name CA')
    if len(indices) != model.n_residues:
        raise ValueError(f'Incomplete cartoon in {path}')
    ss = md.compute_dssp(model, simplified=True)[0]
    sections = bytes('CHE'.index(code) for code in ss)
    counts = dict(residues=len(ss), helix=sections.count(1), sheet=sections.count(2))
    return encode_model(xyz, indices, sections), counts


def encode_model(xyz, indices, sections, details=(), bonds=()):
    """Put the surface, ribbon and any small landmarks in the same kart frame."""
    # Put the two broad axes in the plane facing the player.
    xyz -= xyz.mean(0)
    axes = np.linalg.eigh(xyz.T @ xyz)[1][:, [2, 1, 0]]
    axes[:, 2] *= np.linalg.det(axes)
    xyz = xyz @ axes
    meshes = [surface(xyz, step) for step in (1.55, 3.2)]
    outline = meshes[0][0]
    center = (outline.max(0) + outline.min(0)) / 2
    scale = 2.0 / np.ptp(outline, axis=0).max()
    ca = xyz[indices]

    def quantized(points):
        return np.rint((points - center) * scale * 16000).astype('<i2').tobytes()

    buf = bytearray(struct.pack('<HH', len(ca), len(meshes)))
    buf += quantized(ca)
    buf += sections
    for points, faces, normals in meshes:
        buf += bytes(len(buf) % 2)
        buf += struct.pack('<HH', len(points), len(faces))
        buf += quantized(points)
        buf += np.rint(normals * 127).astype('i1').tobytes()
        buf += bytes(len(buf) % 2)
        buf += faces.astype('<u2').tobytes()
    if details:
        buf += struct.pack('<HH', len(details), len(bonds))
        buf += quantized(xyz[[i for i, _ in details]])
        buf += np.asarray(bonds, dtype='<u2').tobytes()
        buf += bytes(kind for _, kind in details)
    return buf


def lineup(root):
    """Read the six most efficient parent designs from the figure data."""
    with (root / 'rad_names_mapping.csv').open() as f:
        names = {int(row['rad_idx']): row['description'] for row in csv.DictReader(f)}
    fits = []
    for path in (root / 'experiments/rad/figure3_kinetic_data').glob('RAD*_mm_fit.json'):
        number = int(path.name.split('_')[0][3:])
        fit = json.loads(path.read_text())
        fits.append(dict(id=f'RAD{number}', kcat=fit['vmax_fit'], km=fit['km_fit'] * 1000))
    if len(fits) < 6:
        raise ValueError('Missing kinetic fits')
    for stat in sorted(fits, key=lambda x: -x['kcat'] / x['km'])[:6]:
        model = names[int(stat['id'][3:])]
        yield stat, root / 'manuscript/data/design_models' / (model + '.pdb')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ['riffdiff', 'lysozyme', 't4', 'output']:
        parser.add_argument('--' + name, type=Path, required=True)
    parser.add_argument('--overwrite', action='store_true')
    args = parser.parse_args()
    out = args.output
    out.mkdir(exist_ok=True, parents=True)
    previous = set(out.glob('RAD[0-9]*.bin')) | set(out.glob('molecules.js'))
    if previous and not args.overwrite:
        parser.error('Game assets exist. Pass --overwrite to replace them.')
    courses = [course(args.lysozyme, 'Lysozyme Sprint'), course(args.t4, 'T4 Overdrive')]
    if [c['pdb'] for c in courses] != ['1LYZ', '168L']:
        parser.error('Expected 1LYZ and 168L in that order')
    with TemporaryDirectory(dir=out) as tmp:
        roster = []
        for stat, path in lineup(args.riffdiff):
            data, counts = bake_model(path)
            print(stat['id'], len(data), 'bytes')
            (Path(tmp) / (stat['id'] + '.bin')).write_bytes(data)
            roster.append(dict(stat, **counts))
        header = '// Generated by tools/bake.py. Ranges are inclusive, one-based. KM in µM.\n'
        module = header + 'export const roster = ' + json.dumps(roster, indent=2) + '\n'
        module += 'export const courses = ' + json.dumps(courses, separators=(',', ':')) + '\n'
        (Path(tmp) / 'molecules.js').write_text(module)
        for src in Path(tmp).iterdir():
            dst = out / src.name
            src.replace(dst)
            previous.discard(dst)
        for stale in previous:
            stale.unlink()


if __name__ == '__main__':
    main()
