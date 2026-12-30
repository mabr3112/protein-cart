// Plain script so the stills and runs also work when index.html is opened from disk.
const $ = id => document.getElementById(id)
const themes = [
  { id: 'glass-tide', name: 'Glass Tide', accent: '#87f6ee' },
  { id: 'caldera-of-bells', name: 'Lava Caldera', accent: '#ffac74' },
  { id: 'orchid-flood', name: 'Orchid Flood', accent: '#ffadd8' },
]
const grades = [20, 30, 40]
// Vertical drop at the mean residue spacing on the demonstration road.
const drops = [1.77, 2.59, 3.35]
const query = new URLSearchParams(location.search)
let theme = themes.find(t => t.id === query.get('theme')) || themes[0]
let grade = grades.find(n => n === Number(query.get('grade'))) || 40
let kind = query.get('kind') === 'ragged' ? 'ragged' : 'slide'
let view = ['chase', 'detail', 'profile', 'movie'].includes(query.get('view')) ? query.get('view') : 'deck'
const local = location.protocol === 'file:'
for (const { id, name, element, course, index } of raceCards) {
  const card = document.createElement('article')
  const photo = document.createElement('a')
  photo.target = '_blank'
  photo.rel = 'noopener'
  const image = document.createElement('img')
  image.src = photo.href = 'races/' + id + '.jpg'
  image.alt = name + ' · ' + course
  const headline = document.createElement('b')
  headline.textContent = name
  const source = document.createElement('span')
  source.textContent = course
  photo.append(image, headline, source)
  card.append(photo)
  if (!local) {
    const drive = document.createElement('a')
    drive.href = 'drive.html?course=' + index
    drive.textContent = 'Drive ›'
    drive.setAttribute('aria-label', 'Drive ' + course)
    card.append(drive)
  }
  $(element + 'Races').append(card)
}
const clip = $('clip')
$('drive').hidden = local
$('offline').hidden = !local
const photo = (id, variant, camera) => 'shots/' + id + '-' + variant + '-' + camera + '.jpg'

function choice(parent, callback) {
  const button = document.createElement('button')
  button.append(document.createElement('img'), document.createElement('span'))
  button.firstChild.alt = ''
  button.onclick = () => { callback(); show() }
  $(parent).append(button)
  return button
}
const swatches = themes.map(t => {
  const button = choice('themes', () => { theme = t })
  button.lastChild.textContent = t.name
  return button
})
const samples = themes.map((t, i) => choice('samples', () => {
  if (kind === 'slide') { grade = grades[i]; view = 'profile' }
  else { theme = t; view = 'chase' }
  $('review').scrollIntoView({ block: 'nearest' })
}))
for (const button of document.querySelectorAll('button[data-kind],button[data-grade],button[data-view]')) {
  button.onclick = () => {
    const data = button.dataset
    if (data.kind) kind = data.kind
    if (data.grade) grade = Number(data.grade)
    if (data.view) view = data.view
    show()
  }
}

function show() {
  const slide = kind === 'slide'
  const movie = view === 'movie'
  const variant = slide ? grade : kind
  const label = slide ? 'β-slide · ' + grade + '% grade' : 'Ragged helix'
  const details = [label, theme.name]
  const params = new URLSearchParams({ theme: theme.id, kind, grade })
  $('drive').href = 'drive.html?' + params
  $('drive').setAttribute('aria-label', 'Drive ' + details.join(' in '))
  params.set('view', view)
  if (!local) history.replaceState(null, '', '?' + params + location.hash)
  document.title = details.join(' · ') + ' · Protein Cart'
  document.documentElement.style.setProperty('--accent', theme.accent)
  document.querySelector('h1').textContent = theme.name
  $('element').textContent = label
  $('slopes').hidden = !slide
  $('source').textContent = slide ? '1GFL · A · 92–100' : '1Z4R · A · 18–36'
  $('landmark').textContent = slide ? drops[grades.indexOf(grade)] + ' res drop' : '5 turns · 70 panels'
  $('how').textContent = slide
    ? 'Jump for a box over the large gap and a shield over the small one.'
    : 'Jump through the O₂ to avoid losing 20% speed. The two spikes on each turn move one panel per second.'
  $('rules').textContent = slide
    ? 'The sheet is 15% wider. You gain 38% speed with half the steering and drift control. Boosts run at 80% power. Fire normally.'
    : 'Collect five sugars and eight shields from the surface. There are no boost pads or lipids.'
  document.querySelector('[data-view=detail]').textContent = slide ? 'Edge' : 'Crest'
  $('compareTitle').textContent = slide ? 'Compare grades' : 'Compare crests'
  $('sheet').href = slide ? 'grades.jpg' : 'themes.jpg'
  for (const [key, value] of Object.entries({ kind, grade, view })) {
    for (const button of document.querySelectorAll('[data-' + key + ']')) {
      button.setAttribute('aria-pressed', button.dataset[key] === String(value))
    }
  }
  themes.forEach((t, i) => {
    const swatch = swatches[i], example = samples[i]
    swatch.firstChild.src = photo(t.id, variant, 'deck')
    swatch.setAttribute('aria-pressed', theme === t)
    example.firstChild.src = slide ? photo(theme.id, grades[i], 'profile') : photo(t.id, 'ragged', 'chase')
    example.lastChild.textContent = slide ? grades[i] + '% · ' + drops[i] + ' res' : t.name
    example.setAttribute('aria-pressed', slide ? grade === grades[i] : theme === t)
  })
  $('still').hidden = movie
  clip.hidden = !movie
  if (movie) {
    clip.poster = photo(theme.id, variant, 'chase')
    clip.setAttribute('aria-label', 'Guided run · ' + details.join(' · '))
    clip.src = 'shots/' + theme.id + '-' + variant + '.mp4'
    clip.play().catch(() => {}) // Some browsers require a second tap on the video.
  } else {
    clip.pause()
    $('shot').alt = [...details, view].join(' · ')
    $('still').href = $('shot').src = photo(theme.id, variant, view)
  }
}
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === clip) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    theme = themes[(themes.indexOf(theme) + (e.key === 'ArrowRight' ? 1 : 2)) % themes.length]
  } else if (['1', '2', '3'].includes(e.key) && kind === 'slide') grade = grades[Number(e.key) - 1]
  else if (e.key === ' ' && !e.target.closest('button,a')) view = view === 'movie' ? 'deck' : 'movie'
  else return
  e.preventDefault()
  show()
})
show()
