// Only the ID travels with a course. All art and lighting come from this
// local catalogue, which is also safe to import on the Node server.
export const MENU_THEME = 'moonlit-valley'
export const CUSTOM_THEME = 'winter-observatory'

export const themes = [
  {
    id: MENU_THEME, name: 'Moonlit Valley', element: 'ragged', sky: './assets/dusk.webp',
    focus: 0.76, seed: 0, snow: false, fog: 0x415689, farFog: 0x344c79,
    spill: [4.1, 0.56, 0.06], wick: '#ffe396', halo: '#ffae48', enamel: '#ffc466',
  },
  {
    id: CUSTOM_THEME, name: 'Winter Observatory', element: 'ragged', sky: './assets/aurora.webp',
    focus: 0.28, portraitFocus: 0.18, seed: 1, snow: true, fog: 0x2d5374, farFog: 0x25516d,
    spill: [0.32, 1.35, 1.3], wick: '#a4ffef', halo: '#6fffe0', enamel: '#81fff6',
  },
  {
    id: 'glass-tide', name: 'Glass Tide', element: 'ragged', sky: './assets/glass-tide.webp',
    ice: true,
    focus: 0.70, portraitFocus: 0.67, seed: 101, fog: 0x355b7c, farFog: 0x285173,
    spill: [3.2, 0.72, 0.22], wick: '#ffe5b6', halo: '#ffb578', enamel: '#97e7ed',
  },
  {
    id: 'vesper-station', name: 'Vesper Station', element: 'slide', sky: './assets/vesper-station.webp',
    station: true,
    focus: 0.27, portraitFocus: 0.22, seed: 102, fog: 0x40537c, farFog: 0x353e69,
    spill: [3.6, 0.86, 0.14], wick: '#ffecb6', halo: '#ffbb6c', enamel: '#eab772',
  },
  {
    id: 'mitochondrion', name: 'Mitochondrion', element: 'ragged', sky: './assets/mitochondrion.webp',
    focus: 0.61, portraitFocus: 0.69, seed: 103, fog: 0x542e65, farFog: 0x482457,
    spill: [2.1, 0.43, 0.59], wick: '#ffe6ad', halo: '#ff9399', enamel: '#ffb28e',
    atpRain: true,
  },
  {
    id: 'crown-of-storms', name: 'Crown of Storms', element: 'ragged', sky: './assets/crown-of-storms.webp',
    focus: 0.36, portraitFocus: 0.26, seed: 104, fog: 0x484e73, farFog: 0x4c4568,
    spill: [0.5, 1.12, 1.4], wick: '#c5f8ff', halo: '#8bdbe9', enamel: '#98e3eb',
  },
  {
    id: 'midnight-transit', name: 'Midnight Transit', element: 'slide', sky: './assets/midnight-transit.webp',
    focus: 0.51, portraitFocus: 0.7, seed: 105, fog: 0x464a72, farFog: 0x46375f,
    spill: [3.3, 0.80, 0.18], wick: '#fff0bf', halo: '#f7bc75', enamel: '#f0c485',
  },
  {
    id: 'caldera-of-bells', name: 'Lava Caldera', element: 'ragged', sky: './assets/caldera-of-bells.webp',
    focus: 0.25, portraitFocus: 0.18, seed: 106, fog: 0x504765, farFog: 0x56384a,
    caldera: true,
    spill: [0.38, 1.22, 1.32], wick: '#bcf6ff', halo: '#76d9ed', enamel: '#84e2ed',
  },
  {
    id: 'orchid-flood', name: 'Orchid Flood', element: 'slide', sky: './assets/orchid-flood.webp',
    focus: 0.69, portraitFocus: 0.76, seed: 107, fog: 0x31586b, farFog: 0x235761,
    spill: [3.8, 0.68, 0.12], wick: '#ffe7a9', halo: '#ffb969', enamel: '#ecbd78',
    branches: true,
  },
  {
    id: 'crista-cathedral', name: 'Crista Cathedral', element: 'slide', sky: './assets/crista-cathedral.webp',
    focus: 0.29, portraitFocus: 0.18, seed: 108, fog: 0x36566c, farFog: 0x245360,
    spill: [0.35, 1.24, 1.2], wick: '#b5ffed', halo: '#77dfcb', enamel: '#88e8db',
  },
  {
    id: 'nuclear-tides', name: 'Nuclear Tides', element: 'ragged', sky: './assets/nuclear-tides.webp',
    focus: 0.70, portraitFocus: 0.78, seed: 109, fog: 0x454d76, farFog: 0x383a6b,
    spill: [2.8, 0.95, 0.26], wick: '#ffecca', halo: '#ebc283', enamel: '#ebb67b',
  },
  {
    id: 'golgi-narrows', name: 'Golgi Narrows', element: 'slide', sky: './assets/golgi-narrows.webp',
    focus: 0.72, portraitFocus: 0.29, seed: 110, fog: 0x365d65, farFog: 0x235451,
    spill: [3.1, 0.86, 0.24], wick: '#ffe4b2', halo: '#fdb385', enamel: '#eab681',
  },
  {
    id: 'last-spectrum', name: 'Last Spectrum', element: 'slide', sky: './assets/last-spectrum.webp',
    spectrum: { speed: 1.07, width: 1.1, drift: 1.5, boxes: 1.3 },
    focus: 0.74, portraitFocus: 0.76, seed: 111, fog: 0x3c4269, farFog: 0x1d1b3d,
    spill: [3.3, 0.72, 0.16], wick: '#ffeab4', halo: '#ffb363', enamel: '#efbc72',
  },
  {
    id: 'polymerase-drift', name: 'Polymerase Drift', element: 'slide', sky: './assets/polymerase-drift.webp',
    polymerase: true,
    focus: 0.69, portraitFocus: 0.73, seed: 112, fog: 0x304f70, farFog: 0x174762,
    spill: [3.4, 0.82, 0.23], wick: '#ffe6b5', halo: '#ffb672', enamel: '#70dfc6',
  },
  {
    id: 'polysome-passage', name: 'Polysome Passage', element: 'ragged', polysome: true, sky: './assets/polysome-passage.webp',
    focus: 0.63, portraitFocus: 0.71, seed: 113, fog: 0x25565b, farFog: 0x174c46,
    spill: [2.2, 1.52, 0.49], wick: '#fff6b8', halo: '#c3ffc0', enamel: '#77e1b5',
  },
  {
    id: 'shadow-of-m87', name: 'Shadow of M87', element: 'slide', sky: './assets/shadow-of-m87.webp',
    focus: 0.42, portraitFocus: 0.73, portraitHeight: 0.37, seed: 114, fog: 0x000000, farFog: 0x000000,
    m87: true, tidalClock: false,
    spill: [8.6, 1.42, 0.26], wick: '#fff2bf', halo: '#ff903b', enamel: '#ffa34d',
  },
]

export function getTheme(id) {
  const theme = themes.find(t => t.id === id)
  if (!theme) throw new Error('This game does not have the selected theme.')
  return theme
}

export function courseTheme(course, index) {
  const fallback = index === 0 ? MENU_THEME : CUSTOM_THEME
  return getTheme(course.theme === undefined ? fallback : course.theme)
}
