// Each row contains a chord followed by one pitch per attack. The last
// time closes the last note. The player supplies the articulation.
export function riff(times, rows) {
  return rows.map(([chord, ...keys]) => {
    if (keys.length !== times.length - 1) throw new Error('Riff needs one pitch per attack')
    return [chord, keys.map((key, i) => [times[i], key, times[i + 1] - times[i]])]
  })
}

// Four-on-the-floor foundation. Individual scores place their own bass,
// percussion, breaks and turnarounds in the spaces between these hits.
export function four(m, t, n, rate = 1) {
  if (n % 4 === 0) m.hit(t, 'kick', 0.45, rate)
  if (n % 8 === 4) {
    m.hit(t, 'snare', 0.214, rate * 0.96)
    m.hit(t + 0.013, 'clap', 0.106, rate * 1.16)
  }
  if (n % 4 === 2) m.hit(t, 'hat', 0.112, 0.68 * rate)
}
