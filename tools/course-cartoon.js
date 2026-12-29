// Keep the full cartoon separate from the playable path. Break ribbons
// at missing residues and between chains, in the original coordinate frame.
export function cartoon(chains) {
  const paths = []
  for (const { ca, sections } of chains) {
    for (const [i, point] of ca.entries()) {
      if (!i || Math.hypot(...point.map((v, j) => v - ca[i - 1][j])) > 7) paths.push({ ca: [], ss: '' })
      paths.at(-1).ca.push(point)
      paths.at(-1).ss += sections[i] || '-'
    }
  }
  return paths
}
