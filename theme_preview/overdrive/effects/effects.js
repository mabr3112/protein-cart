// This gallery also opens directly from disk. No server, Web Audio permissions
// or network access are needed to play or compare the WAV files.
const $ = id => document.getElementById(id)
const audio = $('clip'), bed = $('bed')
const icon = (id, style = '') => '<svg aria-hidden="true" class="' + style + '"><use href="#' + id + '"/></svg>'
const families = [
  ['0', 'Original', 'First version', '#b3c9dc'],
  ['A', 'Foundry', 'Steel impacts', '#ffca76'],
  ['B', 'Gravity', 'Wide sweeps', '#c3a9ff'],
  ['C', 'Pulse', 'Short attacks', '#74ebda'],
]
const art = ['blast', 'alarm', 'hit', 'box', 'oxygen', 'mega', 'tele']
const gamePicks = ['1B', '2A', '3A', '4C', '5B', '6A', '7B']
const raceOrder = [3, 4, 2, 5, 1, 0, 6]
const clips = [], rows = []
const picksKey = 'protein-cart-race-effects-v1'
let picks = new Set()
try {
  const saved = JSON.parse(localStorage.getItem(picksKey))
  if (Array.isArray(saved)) picks = new Set(saved)
} catch { /* Favorites stay available in memory if storage is disabled. */ }

function miniature(wave) {
  let path = ''
  for (let i = 0; i < wave.length; i += 10) {
    const h = Math.max(1, Math.max(...wave.slice(i, i + 10)) * .135)
    path += 'M' + (i * .3 + 1) + ' ' + (15 - h) + 'v' + (h * 2)
  }
  return '<svg class="micro" viewBox="0 0 90 30" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '"/></svg>'
}
function favorite(take) {
  const star = document.createElement('button')
  star.className = 'favorite'
  star.setAttribute('aria-label', 'Save ' + take.name)
  star.setAttribute('aria-pressed', picks.has(take.file))
  star.innerHTML = icon('star')
  star.onclick = () => {
    if (picks.has(take.file)) picks.delete(take.file)
    else picks.add(take.file)
    try { localStorage.setItem(picksKey, JSON.stringify([...picks])) } catch { /* Local only. */ }
    updatePicks()
    if ($('favorites').open) listPicks()
  }
  return star
}
function updatePicks() {
  let count = 0
  for (const take of clips) {
    if (!take.star) continue
    const saved = picks.has(take.file)
    take.star.setAttribute('aria-pressed', saved)
    if (saved) count++
  }
  $('total').textContent = count
  $('review').classList.toggle('has-picks', count > 0)
}
for (const [i, cue] of cues.entries()) {
  const row = document.createElement('div')
  row.className = 'line group'
  row.setAttribute('role', 'group')
  row.setAttribute('aria-label', cue.label)
  rows.push(cue.sounds.map((clip, v) => {
    const [letter, , , color] = families[v]
    const button = document.createElement('button')
    const cell = v ? document.createElement('div') : button
    const take = { ...clip, button, cell, color, i, v, code: (i + 1) + letter }
    take.inGame = gamePicks[i] === take.code
    cell.style.setProperty('--accent', color)
    if (v) {
      cell.className = 'sample'
      cell.dataset.letter = letter
      button.className = 'audition'
      cell.classList.toggle('in-game', take.inGame)
      button.innerHTML = icon('play', 'sign') + '<span>' + clip.name + '</span>' + miniature(clip.wave)
      take.star = favorite(take)
      cell.append(button, take.star)
    } else {
      button.className = 'source'
      button.innerHTML = icon('ic-' + art[i], 'art') + '<span>' + cue.name + '</span>' + icon('play', 'sign')
    }
    button.title = v ? take.code + (take.inGame ? ' · In game' : '') + ' · ' + clip.note : 'Hear the original ' + cue.label.toLowerCase()
    button.setAttribute('aria-label', cue.label + ', ' + (v ? letter + ', ' : '') + clip.name + (take.inGame ? ', in game' : ''))
    button.onclick = () => toggle(take)
    row.append(cell)
    clips.push(take)
    return take
  }))
  $('bank').append(row)
}
for (let v = 1; v < families.length; v++) {
  const [letter, name, note, color] = families[v]
  const link = document.createElement('button')
  link.className = 'family'
  link.style.setProperty('--accent', color)
  link.innerHTML = '<b>' + letter + ' · ' + name + '</b><span>' + note + '</span>' + icon('play')
  link.title = 'Play all seven ' + name + ' cues in race order'
  link.setAttribute('aria-label', link.title)
  link.onclick = () => sequence(raceOrder.map(i => rows[i][v]), link, name)
  $('families').append(link)
}
updatePicks()

// One player keeps rapid A/B comparisons from overlapping or finishing out of order.
let current, list = [], step = 0, title = '', control = null, timer = 0, animation = 0
const address = (take, type) => 'sounds/' + take.file + '.' + type
function choose(take) {
  current?.cell.classList.remove('current')
  current?.button.removeAttribute('aria-current')
  current = take
  current.cell.classList.add('current')
  current.button.setAttribute('aria-current', 'true')
  $('deck').style.setProperty('--accent', take.color)
  const cue = cues[take.i]
  $('cue').textContent = take.v ? take.code + ' · ' + cue.label : '0 · Original'
  $('name').textContent = take.v ? take.name : cue.name
  $('note').textContent = take.note
  for (const format of ['wav','mp3']) {
    $(format).href = address(take, format)
    $(format).title = 'Open ' + take.name + ' as ' + format.toUpperCase()
    if (location.protocol !== 'file:') $(format).download = take.file + '.' + format
  }
  audio.src = address(take, 'wav')
  draw(0)
}
function sign(button, active) {
  button.querySelector('use').setAttribute('href', active ? '#stop' : '#play')
}
function refresh() {
  const active = !audio.paused && !audio.ended
  sign($('listen'), active)
  $('listen').setAttribute('aria-label', active ? 'Stop playback' : 'Play selected effect')
  for (const take of clips) take.button.querySelector('.sign use').setAttribute('href', active && take === current ? '#stop' : '#play')
  for (const id of ['all', 'gameSet']) {
    const active = control === $(id)
    sign($(id), active)
    $(id).querySelector('span').textContent = active ? 'Stop' : id === 'all' ? 'Play all 21' : 'In game · 7'
  }
  $('compare').setAttribute('aria-pressed', control === $('compare'))
  for (const button of document.querySelectorAll('button.family')) sign(button, control === button)
  cancelAnimationFrame(animation)
  tick()
}
function draw(fraction) {
  const canvas = $('wave')
  const c = canvas.getContext('2d')
  const w = canvas.width, h = canvas.height, mid = h / 2
  c.clearRect(0, 0, w, h)
  const peaks = current.wave
  const dx = w / peaks.length
  for (let i = 0; i < peaks.length; i++) {
    const dy = Math.max(1, peaks[i] * .64)
    c.fillStyle = i < peaks.length * fraction ? '#fff7da' : current.color
    c.fillRect(i * dx, mid - dy, dx * .65, dy * 2)
  }
  if (fraction > 0 && fraction < 1) {
    c.fillStyle = '#fff'
    c.fillRect(Math.floor(w * fraction), 0, 3, h)
  }
  $('seek').value = Math.round(fraction * 1000)
  $('time').textContent = ((fraction ? fraction : 1) * current.seconds).toFixed(2) + ' s'
}
function tick() {
  draw(audio.duration ? audio.currentTime / audio.duration : 0)
  if (!audio.paused && !audio.ended) animation = requestAnimationFrame(tick)
}
$('seek').oninput = () => {
  if (!audio.duration) return
  const fraction = $('seek').valueAsNumber / 1000
  audio.currentTime = fraction * audio.duration
  draw(fraction)
}
function halt() {
  clearTimeout(timer)
  control = null
  list = []
  audio.pause()
  if (audio.readyState) audio.currentTime = 0
  refresh()
  $('status').textContent = 'Star favorites to save them in My picks.'
}
function play(take) {
  choose(take)
  $('status').textContent = (list.length ? title + ' · ' + (step + 1) + ' / ' + list.length + ' · ' : '') +
    cues[take.i].label + ' · ' + take.name
  audio.play().catch(error => {
    if (error.name === 'AbortError' || current !== take) return
    halt()
    $('status').textContent = 'Could not play ' + take.name + '. Keep the sounds folder next to this page.'
  })
  refresh()
}
function toggle(take) {
  const stop = take === current && !audio.paused
  halt()
  if (!stop) play(take)
}
function sequence(takes, button, label) {
  const stop = control === button
  halt()
  if (stop || !takes.length) return
  setLoop(false)
  list = takes
  control = button
  title = label
  step = 0
  play(list[0])
}
audio.onended = () => {
  if (step + 1 < list.length) {
    // When listening by column, let the warning run straight into the blast.
    const gap = current.i === 1 && list[step + 1].i === 0 ? 0 : 260
    timer = setTimeout(() => play(list[++step]), gap)
  } else {
    control = null
    list = []
  }
  refresh()
}
$('listen').onclick = () => toggle(current)
$('gameSet').onclick = () => sequence(raceOrder.map(i => rows[i].find(t => t.inGame)), $('gameSet'), 'In game')
$('all').onclick = () => sequence(clips.filter(t => t.v), $('all'), 'All effects')
$('compare').onclick = () => sequence(rows[current.i].slice(1), $('compare'), 'Compare')
function setLoop(on) {
  audio.loop = on
  $('loop').setAttribute('aria-pressed', on)
}
$('loop').onclick = () => {
  if (control) halt()
  setLoop(!audio.loop)
  if (audio.loop && audio.paused) play(current)
}
function volume() {
  audio.volume = $('volume').valueAsNumber / 100
  bed.volume = audio.volume * .3
}
$('volume').oninput = volume
function muteBed() {
  bed.pause()
  $('backing').setAttribute('aria-pressed', 'false')
}
$('backing').onclick = () => {
  if (!bed.paused) return muteBed()
  $('backing').setAttribute('aria-pressed', 'true')
  bed.play().catch(() => {
    muteBed()
    $('status').textContent = 'Race music needs the music folder from the theme gallery.'
  })
}

function chosen() { return clips.filter(t => t.v && picks.has(t.file)) }
function listPicks() {
  const saved = chosen()
  $('picks').replaceChildren()
  $('playPicks').disabled = $('copy').disabled = !saved.length
  $('summary').hidden = !saved.length
  $('copyMessage').textContent = ''
  if (!saved.length) $('picks').textContent = 'Star a sound in the gallery to add it here.'
  for (const take of saved) {
    const row = document.createElement('div')
    row.className = 'pick'
    row.style.setProperty('--accent', take.color)
    const preview = document.createElement('button')
    preview.innerHTML = icon('play', 'sign') + take.code + ' · ' + take.name
    preview.onclick = () => { $('favorites').close(); toggle(take) }
    row.append(preview, favorite(take))
    $('picks').append(row)
  }
  $('summary').value = saved.map(t => t.code + ' · ' + cues[t.i].label + ' — ' + t.name).join('\n')
}
$('review').onclick = () => {
  halt()
  listPicks()
  $('favorites').showModal()
}
$('dismiss').onclick = () => $('favorites').close()
$('playPicks').onclick = () => {
  $('favorites').close()
  sequence(chosen(), $('playPicks'), 'My picks')
}
$('copy').onclick = async () => {
  const summary = $('summary')
  try {
    await navigator.clipboard.writeText(summary.value)
    $('copyMessage').textContent = 'Picks copied.'
  } catch {
    summary.focus()
    summary.select()
    $('copyMessage').textContent = document.execCommand('copy') ? 'Picks copied.' : 'Press Ctrl+C or ⌘C to copy.'
  }
}
document.addEventListener('keydown', e => {
  if ($('favorites').open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') { halt(); muteBed(); return }
  if (e.target.matches('input')) return
  let { i, v } = current
  if (/^[abc]$/i.test(e.key)) v = 'ABC'.indexOf(e.key.toUpperCase()) + 1
  else if (e.key === '0') v = 0
  else if (/^[1-7]$/.test(e.key)) i = Number(e.key) - 1
  else if (e.key === 'ArrowUp') i = (i + rows.length - 1) % rows.length
  else if (e.key === 'ArrowDown') i = (i + 1) % rows.length
  else if (e.key === 'ArrowLeft') v = (v + 3) % 4
  else if (e.key === 'ArrowRight') v = (v + 1) % 4
  else if (e.key.toLowerCase() === 's') { current.star?.click(); return }
  else return
  e.preventDefault()
  halt()
  play(rows[i][v])
})
window.addEventListener('pagehide', () => { halt(); muteBed() })
choose(rows[0].find(t => t.inGame))
volume()
