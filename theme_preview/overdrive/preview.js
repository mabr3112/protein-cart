// Plain scripts and relative URLs let the entire gallery run from a local folder.
const $ = id => document.getElementById(id)
const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>'
const number = i => String(i).padStart(2, '0')
const layoutList = [
  ['0', 'Original', 'The original layout, with boost low on the right.'],
  ['A', 'Side tank', 'A vertical tank halfway up the left edge fills from the bottom.'],
  ['B', 'Wide bar', 'A wider boost bar sits directly below the speed readout.'],
  ['C', 'Compact', 'Speed, oxygen and boost share one central strip.'],
  ['D', 'Dial', 'Boost fills clockwise around the speedometer.'],
  ['E', 'Wings', 'Oxygen on the left and boost on the right flank the kart.'],
]
const layouts = Object.fromEntries(layoutList.map(([id, name, note]) => [id, { name, note }]))
const views = { helix: 'Moonlit Valley · Helix', sheet: 'Glass Tide · Drift', phone: 'Moonlit Valley · Phone', run: 'Lysozyme · TRIS boost and overtake' }
// Chrome treats neighboring file URLs as different origins and ignores download.
if (location.protocol === 'file:') {
  for (const id of ['wav', 'mp3', 'jpg']) {
    const link = $(id)
    link.removeAttribute('download')
    link.target = '_blank'
    link.rel = 'noopener'
    link.title = 'Open ' + id.toUpperCase() + ' in a new tab'
    link.setAttribute('aria-label', link.title)
  }
  for (const glyph of document.querySelectorAll('use[href="#i-save"]')) glyph.setAttribute('href', '#i-open')
}
let view = 'helix', layout = 'C', previous = 'C'
const picksKey = 'protein-cart-overdrive-picks-v1'
let saved = new Set()
try {
  const local = JSON.parse(localStorage.getItem(picksKey))
  if (Array.isArray(local)) saved = new Set(local.filter(key => Object.hasOwn(layouts, key) ||
    sounds.some((_, i) => number(i) === key)))
} catch { /* A local file can still keep picks for the duration of this visit. */ }

function diagram(id) {
  const bar = (x, y, w, h, color = '#ffcb79') =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1" fill="' + color + '"/>'
  const oxygen = '#fd7976', speed = '#fbf1d7'
  const gauges = {
    0: bar(13, 26, 15, 3, oxygen) + bar(42, 26, 15, 3) + bar(62, 24, 6, 5, speed),
    A: bar(4, 9, 4, 15) + bar(5, 26, 14, 3, oxygen) + bar(62, 24, 6, 5, speed),
    B: bar(5, 26, 14, 3, oxygen) + bar(43, 25, 25, 4) + bar(61, 19, 7, 4, speed),
    C: bar(16, 26, 15, 3, oxygen) + bar(32, 24, 8, 6, speed) + bar(41, 26, 15, 3),
    D: bar(5, 26, 14, 3, oxygen) + '<path d="M56 28a7 7 0 1 1 10 0" fill="none" stroke="#ffcb79" stroke-width="2.7"/>' + bar(59, 21, 4, 3, speed),
    E: '<path d="m13 14 2 10" stroke="#fd7976" stroke-width="3.5"/><path d="m59 14-2 10" stroke="#ffcb79" stroke-width="3.5"/>' + bar(32, 26, 8, 4, speed),
  }
  return '<svg viewBox="0 0 72 34" aria-hidden="true"><rect x="1" y="1" width="70" height="32" fill="#071328" stroke="#64829e" stroke-width="1.5" rx="3"/>' +
    bar(26, 4, 20, 3, '#7795ad') + bar(5, 4, 4, 3, '#7795ad') +
    '<path d="m32 20 4-5 4 5-4-1z" fill="#85efe0"/>' + gauges[id] + '</svg>'
}

for (const [id, title] of layoutList) {
  const button = document.createElement('button')
  button.dataset.layout = id
  button.title = layouts[id].note
  button.innerHTML = diagram(id) + '<span>' + (id === '0' ? '' : '<b>' + id + '</b> ') + title + '</span>'
  button.onclick = () => showLayout(id)
  $('layouts').append(button)
}
for (const btn of document.querySelectorAll('[data-view]')) {
  btn.onclick = () => {
    view = btn.dataset.view
    showLayout(layout)
    if (view === 'run' && !playing) play(selected)
  }
}

// All six captures share the same simulation ticks. Keep the audible clip
// as the clock even if a different HUD is chosen partway through the pass.
const video = () => $('large').open ? $('bigDrive') : $('drive')
function syncMovie() {
  const clip = video()
  if (view !== 'run' || !playing || audio.paused || audio.ended || clip.ended || !clip.readyState) return
  // The audio device can take a moment to start. Wait for its clock.
  if (audio.currentTime < .016) return
  if (!clip.seeking && (clip.paused || Math.abs(clip.currentTime - audio.currentTime) > .055)) {
    clip.currentTime = audio.currentTime
  }
  if (clip.paused) clip.play().catch(error => {
    if (error.name !== 'AbortError') $('status').textContent = 'This browser could not play the MP4. The still views and sounds are available.'
  })
}

function showMedia() {
  const run = view === 'run'
  $('scene').hidden = $('bigImage').hidden = run
  $('rerun').hidden = !run
  const type = run ? 'MP4' : 'JPG'
  $('jpg').title = location.protocol === 'file:' ? 'Open ' + type + ' in a new tab' : 'Download ' + type
  $('jpg').setAttribute('aria-label', $('jpg').title)
  for (const clip of [$('drive'), $('bigDrive')]) {
    clip.hidden = !run || clip !== video()
    if (clip.hidden) clip.pause()
    else {
      clip.setAttribute('aria-label', layouts[layout].name + ' HUD · ' + views.run)
      const source = 'hud/' + layout + '-run.mp4'
      if (clip.getAttribute('src') !== source) clip.src = source
      else if (clip.ended && playing) clip.currentTime = audio.currentTime
      $('jpg').href = source
      syncMovie()
    }
  }
}

function showLayout(id) {
  if (id !== '0') previous = id
  layout = id
  const name = layouts[id].name
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === view)
  for (const b of $('layouts').children) b.setAttribute('aria-pressed', b.dataset.layout === id)
  $('frame').classList.toggle('phone', view === 'phone')
  $('large').classList.toggle('portrait', view === 'phone')
  if (view !== 'run') $('scene').src = $('bigImage').src = $('jpg').href = 'hud/' + id + '-' + view + '.jpg'
  showMedia()
  $('scene').alt = $('bigImage').alt = name + ' HUD · ' + views[view]
  $('bigTitle').textContent = (id !== '0' ? id + ' · ' : '') + name
  $('flip').querySelector('span').textContent = id === '0' ? 'Layout ' + previous : 'Original'
  $('flip').setAttribute('aria-label', id === '0' ? 'Return to layout ' + previous : 'Compare with original HUD')
  $('layoutInfo').textContent = layouts[id].note
  syncFavorites()
}

function stepLayout(delta) {
  const i = layoutList.findIndex(([id]) => id === layout)
  showLayout(layoutList[(i + delta + layoutList.length) % layoutList.length][0])
}

$('prev').onclick = () => stepLayout(-1)
$('next').onclick = () => stepLayout(1)
$('flip').onclick = () => showLayout(layout === '0' ? previous : '0')
$('expand').onclick = $('frame').onclick = () => { $('large').showModal(); showMedia() }
$('large').onclose = showMedia
$('rerun').onclick = () => play(selected)
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close()
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
}

const audio = $('audio'), music = $('bed')
audio.onplaying = audio.ontimeupdate = syncMovie
$('bigDrive').onloadedmetadata = $('drive').onloadedmetadata = syncMovie
const ctx = $('trace').getContext('2d')
let selected = 1, active = 1, playing = false, repeat = false, list = null, turn = 0, raf = 0
const ids = sounds.map((_, i) => i).slice(1)
const pads = []
for (const i of ids) {
  const { wave, name } = sounds[i]
  const bar = wave.filter((_, n) => n % 3 === 0).map((v, n) =>
    'M' + (n * 3 + 1) + ' ' + (50 - v / 2) + 'v' + Math.max(v, 7)).join('')
  const pad = document.createElement('div')
  pad.className = 'pad'
  pad.innerHTML = '<button class="fire" aria-label="Play ' + number(i) + ' ' + name + '"><b>' + number(i) +
    '</b><strong>' + name + '</strong><svg viewBox="0 0 129 100" preserveAspectRatio="none" aria-hidden="true"><path d="' + bar +
    '"/></svg></button><button class="favorite" aria-label="Save sound ' + number(i) + '">' + icon('star') + '</button>'
  pad.firstElementChild.onclick = () => play(i)
  pad.lastElementChild.onclick = () => save(number(i))
  $('pads').append(pad)
  pads[i] = pad
}

function trace() {
  const data = sounds[active].wave
  const fraction = playing && audio.duration ? Math.min(1, audio.currentTime / audio.duration) : 0
  if (view === 'run' && playing && video().paused && !video().ended) syncMovie()
  if (active) pads[active].style.setProperty('--progress', 100 * fraction + '%')
  ctx.clearRect(0, 0, 920, 116)
  data.forEach((v, i) => {
    ctx.fillStyle = i < fraction * data.length ? '#ffda88' : '#74dcd2'
    const h = Math.max(4, v * 1.05)
    ctx.fillRect(Math.floor(i * 920 / data.length), (116 - h) / 2, 4.8, h)
  })
  $('cursor').style.display = playing ? 'block' : 'none'
  $('cursor').style.left = 100 * fraction + '%'
  cancelAnimationFrame(raf)
  if (playing) raf = requestAnimationFrame(trace)
}

function deck() {
  const { file, note, name } = sounds[active]
  $('name').innerHTML = '<span>' + (active ? number(active) : 'Original') + '</span>' + name
  $('flavor').textContent = note
  $('wav').href = 'sounds/' + file + '.wav'
  $('mp3').href = 'sounds/' + file + '.mp3'
  $('play').innerHTML = icon(playing ? 'stop' : 'play')
  $('play').setAttribute('aria-label', playing ? 'Stop playback' : 'Play ' + name)
  $('stock').setAttribute('aria-pressed', active === 0 && playing)
  $('all').setAttribute('aria-pressed', !!list)
  $('all').innerHTML = list ? icon('stop') + 'Stop' : icon('fast') + 'Play all 16'
  $('repeat').setAttribute('aria-pressed', repeat)
  $('playPicks').innerHTML = list ? icon('stop') + 'Stop' : icon('play') + 'Play picks'
  for (const i of ids) {
    pads[i].setAttribute('aria-current', i === selected)
    pads[i].classList.toggle('playing', active === i && playing)
    pads[i].firstElementChild.setAttribute('aria-label', (active === i && playing ? 'Replay ' : 'Play ') + number(i) + ' ' + sounds[i].name)
  }
  trace()
}

function stop() {
  turn++
  list = null
  playing = false
  audio.pause()
  video().pause()
  audio.currentTime = 0
  active = selected
  deck()
}

function play(i, queue = null) {
  const n = ++turn
  audio.pause()
  if (view === 'run') {
    video().pause()
    video().currentTime = 0
  }
  if (i) selected = i
  active = i
  list = queue
  if (queue) repeat = false
  playing = true
  const path = 'sounds/' + sounds[i].file + '.wav'
  if (audio.getAttribute('src') !== path) audio.src = path
  audio.currentTime = 0
  deck()
  audio.play().catch(() => {
    if (turn !== n) return
    stop()
    $('status').textContent = 'The player could not open ' + path + '. Check that the sounds folder is present.'
  })
}
function sequence(order) {
  if (list) stop()
  else if (order.length) play(order[0], order.slice(1))
}
audio.onended = () => {
  if (!audio.ended) return
  if (list?.length) play(list[0], list.slice(1))
  else if (repeat) play(active)
  else stop()
}

function volume() {
  audio.volume = $('volume').querySelector('input').value / 100
  music.volume = audio.volume * .38
}
$('volume').querySelector('input').oninput = volume
$('play').onclick = () => playing ? stop() : play(selected)
$('all').onclick = () => sequence(ids)
$('stock').onclick = () => playing && active === 0 ? stop() : play(0)
$('repeat').onclick = () => { repeat = !repeat; list = null; deck() }
$('music').onclick = () => {
  if (!music.paused) music.pause()
  else music.play().catch(() => { $('status').textContent = 'Race music needs the MP3 in the neighboring music folder.' })
}
music.onpause = music.onplay = () => $('music').setAttribute('aria-pressed', !music.paused)

function syncFavorites() {
  $('total').textContent = saved.size
  $('total').classList.toggle('empty', !saved.size)
  for (const i of ids) pads[i].lastElementChild.setAttribute('aria-pressed', saved.has(number(i)))
  for (const btn of $('layouts').children) btn.classList.toggle('saved', saved.has(btn.dataset.layout))
  for (const btn of [$('saveHud'), $('bigStar')]) {
    btn.setAttribute('aria-pressed', saved.has(layout))
    btn.setAttribute('aria-label', (saved.has(layout) ? 'Remove' : 'Save') + ' HUD ' + layouts[layout].name)
  }
  $('saveHud').querySelector('span').textContent = saved.has(layout) ? 'Saved HUD' : 'Save HUD'
}

function save(key) {
  if (saved.has(key)) saved.delete(key)
  else saved.add(key)
  try { localStorage.setItem(picksKey, JSON.stringify([...saved])) } catch {}
  syncFavorites()
  if ($('shortlist').open) review()
}

const soundPicks = () => ids.filter(i => saved.has(number(i)))
function review() {
  const engines = soundPicks()
  const gauges = layoutList.filter(([id]) => saved.has(id))
  const lines = []
  if (engines.length) lines.push('Boost sounds ' + engines.map(number).join(', '))
  if (gauges.length) lines.push('HUD ' + gauges.map(([id, name]) => id === '0' ? 'Original' : id + ' (' + name + ')').join(', '))
  $('summary').value = lines.join('\n')
  $('summary').hidden = !saved.size
  $('copy').disabled = !saved.size
  $('playPicks').disabled = !engines.length && !list
  $('pickMessage').textContent = saved.size ? 'Play a favorite or open a HUD for a closer look.' : 'Use the stars beside a sound or layout to save your favorites here.'
  $('chosen').replaceChildren()
  function pick(key, title, action, symbol) {
    const row = document.createElement('div')
    row.className = 'pick'
    row.innerHTML = '<button>' + icon(symbol) + title + '</button><button aria-label="Remove ' + title + '">' + icon('x') + '</button>'
    row.firstElementChild.onclick = action
    row.lastElementChild.onclick = () => save(key)
    $('chosen').append(row)
  }
  for (const i of engines) pick(number(i), number(i) + ' · ' + sounds[i].name, () => play(i), 'play')
  for (const [id,name] of gauges) pick(id, 'HUD ' + id + ' · ' + name, () => {
    $('shortlist').close()
    showLayout(id)
    $('expand').click()
  }, 'expand')
}

$('review').onclick = () => { review(); $('shortlist').showModal() }
$('saveHud').onclick = $('bigStar').onclick = () => save(layout)
$('playPicks').onclick = () => sequence(soundPicks())
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('summary').value)
    $('pickMessage').textContent = 'Picks copied.'
  } catch {
    $('summary').focus()
    $('summary').select()
    $('pickMessage').textContent = 'Your picks are selected. Use your device’s Copy command.'
  }
}

document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'Escape' && !$('large').open && !$('shortlist').open) {
    stop()
    music.pause()
    return
  }
  if ($('shortlist').open || (e.target.matches('input') && e.key.startsWith('Arrow'))) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') stepLayout(e.key === 'ArrowRight' ? 1 : -1)
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') play(1 + (selected - 1 + (e.key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length)
  else if (/^[0a-e]$/i.test(e.key)) showLayout(e.key.toUpperCase())
  else if (e.code === 'KeyF') $('large').open ? $('large').close() : $('expand').click()
  else if (e.code === 'KeyO') $('stock').click()
  else if (e.key === 'Shift') play(selected)
  else return
  e.preventDefault()
})
window.addEventListener('pagehide', () => { stop(); music.pause() })
volume()
showLayout(layout)
deck()
