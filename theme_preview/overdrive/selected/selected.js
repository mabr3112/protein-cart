const $ = id => document.getElementById(id)
const audio = $('booster'), film = $('film'), stage = $('stage')
const jets = [
  ['Ion Comet', 'Atlas + Ratchet', 'atlas-ratchet', '#34e6ff'],
  ['Solar Flare', 'Quasar', '10-quasar', '#ff9954'],
  ['Plasma Twin', 'Twin Coils', '07-twin-coils', '#fa8fff'],
  ['Vortex Ring', 'Maglev', '08-maglev', '#62ffbd'],
  ['Pulse Trio', 'Bit Rocket', '11-bit-rocket', '#ffda49'],
]
let size = '150', view = 'reel', selected = 0, all = false
const buttons = jets.map(([jet, name, , color], i) => {
  const button = document.createElement('button')
  button.style.setProperty('--accent', color)
  button.innerHTML = '<svg aria-hidden="true"><use href="#jet-' + i + '"/></svg>' +
    '<span><small>' + jet + '</small><strong>' + name + '</strong></span>' +
    '<svg class="symbol" aria-hidden="true"><use href="#play"/></svg>'
  button.onclick = () => !audio.paused && i === selected ? stop() : hear(i)
  $('jets').append(button)
  return button
})
function indicator(button, playing, label) {
  button.querySelector('svg:last-of-type use').setAttribute('href', playing ? '#stop' : '#play')
  if (label) button.querySelector('span').textContent = playing ? 'Stop' : label
}
function refresh() {
  buttons.forEach((b, i) => {
    b.setAttribute('aria-pressed', i === selected)
    indicator(b, !audio.paused && i === selected)
  })
  $('open').href = '../sounds/' + jets[selected][2] + '.wav'
  indicator($('all'), all, 'Play all five')
  indicator($('run'), !film.hidden, 'Play overtake')
}
function stop() {
  film.pause()
  audio.pause()
  film.hidden = true
  $('scene').hidden = false
  all = false
  refresh()
}
function choose(next, percent) {
  stop()
  view = next
  size = percent
  for (const b of document.querySelectorAll('[data-size]')) b.setAttribute('aria-pressed', b.dataset.size === size)
  for (const b of document.querySelectorAll('button[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === view)
  stage.dataset.view = view
  $('scene').src = view === 'dashboard' ? 'dashboard.jpg' : view + '-' + size + '.jpg'
  $('scene').alt = view === 'dashboard' ? 'Dashboard with two lipid drops remaining and insulin queued' :
    'Lysozyme Sprint with the ' + size + '% reel in ' + (view === 'reel' ? 'desktop' : view) + ' view'
  $('status').textContent = view === 'dashboard' ? 'Two lipid drops remain. Insulin is queued next.' :
    'Lysozyme Sprint · ' + size + '% reel · Choose either size in Settings or the Esc menu.'
}
function play(el) {
  el.play().catch(error => {
    if (error.name === 'AbortError') return
    stop()
    $('status').textContent = 'Playback failed. Keep the gallery and its media in the same folder.'
  })
}
function hear(i, run = false, sequence = false) {
  if (run) choose('reel', size)
  else stop()
  selected = i
  all = sequence
  audio.src = '../sounds/' + jets[i][2] + '.wav'
  $('status').textContent = jets[i][0] + ' · ' + jets[i][1] + (run ? ' · Lysozyme Sprint · ' + size + '% reel' : '')
  if (run) {
    film.src = 'reel-' + size + '.mp4'
    film.hidden = false
    $('scene').hidden = true
    play(film)
  }
  play(audio)
  refresh()
}
for (const b of document.querySelectorAll('button[data-view]')) b.onclick = () => choose(b.dataset.view, size)
function resize(percent) {
  const running = !film.hidden
  choose(view === 'dashboard' ? 'reel' : view, percent)
  if (running) hear(selected, true)
}
for (const b of document.querySelectorAll('[data-size]')) b.onclick = () => resize(b.dataset.size)
$('run').onclick = () => film.hidden ? hear(selected, true) : stop()
$('all').onclick = () => all ? stop() : hear(0, false, true)
audio.onended = () => {
  if (all && selected < jets.length - 1) hear(selected + 1, false, true)
  else {
    all = false
    refresh()
  }
}
film.onended = stop
$('level').oninput = () => { audio.volume = $('level').valueAsNumber / 100 }
$('level').oninput()
$('enlarge').onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen()
  if (stage.requestFullscreen) {
    try { await stage.requestFullscreen(); return } catch { /* Local embeds can restrict fullscreen. */ }
  }
  stage.classList.toggle('large')
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    stop()
    stage.classList.remove('large')
  }
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') resize(e.key === 'ArrowLeft' ? '150' : '200')
  if (/^[1-5]$/.test(e.key)) hear(Number(e.key) - 1)
  if (e.key === 'Shift') hear(selected, true)
  if (e.key.toLowerCase() === 'f') $('enlarge').click()
})
window.addEventListener('pagehide', stop)
refresh()
