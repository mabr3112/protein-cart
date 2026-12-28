// Twelve bars accompany the first twenty seconds on the podium. The snare
// rolls through the arrivals. The first full brass chord lands with the crown.
const dm = [38, 53, 57, 62], a = [33, 52, 55, 61], bb = [34, 53, 57, 62]
const g = [31, 50, 55, 59], f = [41, 53, 57, 60], d = [38, 54, 57, 62]
export const fanfare = {
  title: 'The Laurel', style: 'Brass & marching drums', bpm: 144, steps: 16,
  echo: [3, 0.13], gain: 0.65,
  bars: [
    [dm, [[4, 57, 2], [7, 62, 3], [12, 57, 2]]],
    [a, [[0, 64, 5], [6, 67, 1], [8, 69, 3], [12, 73, 3]]],
    [dm, [[0, 74, 7], [8, 69, 2], [11, 72, 2], [14, 69, 2]]],
    [bb, [[0, 65, 5], [6, 62, 2], [9, 69, 7]]],
    [g, [[0, 67, 4], [4, 71, 3], [8, 74, 5], [14, 71, 1]]],
    [a, [[0, 73, 7], [8, 69, 2], [11, 64, 2], [14, 67, 1]]],
    [dm, [[0, 65, 3], [4, 62, 2], [7, 57, 5], [12, 62, 4]]],
    [f, [[0, 60, 5], [6, 65, 2], [8, 69, 4], [12, 72, 3]]],
    [bb, [[0, 74, 5], [6, 69, 2], [9, 77, 7]]],
    [a, [[0, 76, 6], [7, 73, 1], [8, 69, 3], [12, 73, 3]]],
    [d, [[0, 74, 9], [10, 69, 2], [12, 78, 4]]],
    [d, [[0, 74, 12]]],
  ],
  play(m, t, bar, n, [root, low, mid, high], line) {
    const accent = bar === 2 || bar === 8 || bar >= 10
    if (n === 0) {
      m.hit(t, 'kick', 0.4)
      m.hit(t, 'tom', 0.21, 0.87)
      if (accent) m.hit(t, 'wash', 0.18, 0.86)
      m.chord(t, 'bowed', [low, mid, high], 15, 0.067)
      m.note(t, 'sub', root, 13, 0.139)
      if (accent) m.chord(t, 'brass', [low, high], 6, 0.085)
    }
    if (bar < 11) {
      if (n === 6 || n === 12) m.hit(t, 'tom', 0.145, n === 6 ? 1.24 : 0.96)
      if (n === 8) m.hit(t, 'snare', 0.18)
      if ((bar === 1 || bar === 9) && n > 9) m.hit(t, 'snare', 0.065 + 0.021 * (n - 9), 0.93 + 0.02 * n)
      if (!(n % 2)) m.note(t, 'cello', [root, root + 12, low, mid, root, low, mid, high][n / 2], 1.68, 0.103)
    }
    for (const [at, pitch, length] of line) {
      if (at !== n) continue
      m.note(t, 'horn', pitch - 12, length, 0.125, m.lead)
      m.note(t, bar < 2 ? 'reed' : 'brass', pitch, length, 0.15, m.lead, -4)
      if (accent) m.note(t, 'glass', pitch + 12, length + 1, 0.082)
    }
  },
}
