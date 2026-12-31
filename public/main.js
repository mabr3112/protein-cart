import * as T from 'three'
import { courseOptions, courses, cupInfo, customSlot, randomCup, teams } from './circuits.js'
import { CupPicker, composition } from './cup-picker.js'
import { describeRoute } from './disulfides.js'
import { describeProtein } from './protein-info.js'
import { Track, trackLevels, clamp } from './track.js'
import { Overview } from './overview.js'
import { CourseImporter } from './import-course.js'
import { RacerImporter } from './import-racer.js'
import { racerModel, rivals } from './rivals.js'
import { courseTheme } from './themes.js'
import { checkedCourse } from './course.js'
import { Menu } from './scenery.js'
import { World } from './world.js'
import { ClientRace, Hud } from './client-race.js'
import { PracticeRace, Tutorial } from './tutorial.js'
import { hideLesson, showHint, showLesson } from './lesson.js'
import { buffers, cars, jets, KEY, KEY_MASK, MAX_PLAYERS, raceSpeedFactor, raceSpeeds, releaseControls } from './race.js'
import { listTimes, Results } from './standings.js'
import { Lobby, showEquipment } from './lobby.js'
import { RivalView } from './rival-view.js'
import { Sound } from './sound.js'
import { Settings } from './settings.js'
import { compounds, moleculeIcon } from './chemistry.js'

const solo = document.documentElement.dataset.mode === 'solo'
const $ = id => document.getElementById(id)
for (const [kind, code] of Object.entries(compounds)) moleculeIcon($('ic-' + kind), code)
const on = (id, fn) => { $(id).onclick = fn }
const visible = (id, show) => { $(id).hidden = !show }
const labels = ['title', 'lobby', 'race', 'results']
const storage = {
  read(key, tab = false) {
    try { return (tab ? sessionStorage : localStorage).getItem('pc-' + key) } catch { return null }
  },
  write(key, value, tab = false) {
    try { (tab ? sessionStorage : localStorage).setItem('pc-' + key, value) } catch { /* private window */ }
  },
}
const sound = new Sound(storage.read('sound') !== 'off')
const settings = new Settings(storage, sound, send)
$('course').replaceChildren(...courseOptions())
const importer = new CourseImporter(useCourse)
const lobby = new Lobby(send)
const picker = new CupPicker((type, data) => {
  if (!online) return picker.shared('Reconnecting. Try again in a moment.')
  send(type, data)
}, (slot, track) => {
  importer.open(false, track, room.host === id, false, slot)
  modal('importCourse')
})
const results = new Results(sound)
let fold, custom
const menu = new Menu()
const rivalView = new RivalView(menu, graphicsError)
const shapes = new Map()
let uploads = []
const racer = new RacerImporter(menu, data => {
  if (!online) return racer.shared('Reconnecting. Try again in a moment.')
  send('protein', data)
}, solo)
let renderer, socket, room, id, race, hud, world, frozenFrame, tutorial
let localOnly = false, published = false, observer = false
let lobbyCode = storage.read('code', true) || '', openLobby = false, codeShown = false, copyTimer
let kicking, kickTimer
let bestTimes
let page = 'title', online = false, picked = { car: 0, jet: 0, buffer: 0 }
let token = storage.read('key', true), lastSeries = -1, toastTimer
let anchor, keys = 0, last = 0, scale = 1, slow = 0, frames = 0
function toast(text, delay = 2600) {
  $('toast').textContent = text
  visible('toast', true)
  clearTimeout(toastTimer)
  if (delay) toastTimer = setTimeout(() => visible('toast', false), delay)
}

function startGraphics() {
  try {
    renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' })
  } catch {
    toast('WebGL 2 is unavailable. Enable graphics acceleration or try another browser.', 0)
    return false
  }
  $('view').addEventListener('webglcontextlost', () => toast('Graphics interrupted. Restoring…', 0))
  $('view').addEventListener('webglcontextrestored', () => location.reload())
  addEventListener('resize', resize)
  resize()
  requestAnimationFrame(render)
  return true
}

function resize() {
  frozenFrame = null
  // Cap fill rate on high-DPI screens. The DOM HUD stays at native resolution.
  const cap = Math.sqrt(2300000 / (innerWidth * innerHeight))
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, cap) * scale)
  renderer.setSize(innerWidth, innerHeight, false)
  $('view').style.width = innerWidth + 'px'
  $('view').style.height = innerHeight + 'px'
  locatePreview()
}

function locatePreview() {
  if (page === 'lobby') {
    const rect = $(racer.active ? 'racerShape' : rivalView.active ? 'rivalShape' : 'turntable').getBoundingClientRect()
    const x = rect.left + rect.width * 0.5
    // The preview faces the camera. Leave room for the outside jet near
    // the edge of a wide screen, where perspective stretches its fins.
    const stretch = Math.hypot(1, (x - innerWidth / 2) / innerHeight)
    const width = rect.width * (racer.active ? 0.78 : 0.89) / stretch
    anchor = { x: x / innerWidth, y: (rect.top + rect.height * 0.5) / innerHeight,
      width: Math.min(width, rect.height * (menu.fitting ? 1.45 : 1.28)) / innerWidth }
  } else {
    const rect = $('hero').getBoundingClientRect()
    // On phones the lobby list can shrink the space between the logo and
    // Play. Fit the kart and leave room for its vertical motion.
    const width = Math.min(rect.width, 1.5 * Math.max(0, rect.height - 0.035 * innerHeight))
    anchor = { x: (rect.left + rect.width / 2) / innerWidth, y: (rect.top + rect.height / 2) / innerHeight,
      width: width / innerWidth }
  }
}

function render(now) {
  requestAnimationFrame(render)
  const dt = last ? Math.min((now - last) / 1000, 0.2) : 1 / 60
  last = now
  if (page === 'race' && race?.racers.length) {
    // Keep the final frame on screen until a new snapshot or resize.
    if (race.paused && frozenFrame === race.racers) return
    const wasPaused = race.paused
    const focus = race.animate(now, dt, keys)
    if (!focus) return
    const time = race.displayTime(now)
    if (tutorial) {
      if (tutorial.events.length) raceEvents(tutorial.events.splice(0), time)
      if (!tutorial.paused) showHint(tutorial, settings)
      else if (!wasPaused) {
        const previous = tutorial
        pauseForLesson()
        // Freeze the HUD on this tick unless the next lesson changed tracks.
        if (tutorial !== previous) return
      }
    }
    world.render(renderer, time / 1000, race.paused ? 0 : dt * (race.timeScale ?? 1), race, focus)
    hud.draw(focus, time)
    frozenFrame = race.paused && world.models.size ? race.racers : null
  } else if (page === 'lobby' || page === 'title') {
    menu.render(renderer, now / 1000, page === 'lobby', anchor)
    if (page === 'lobby' && fold) {
      const large = $('dialog').open && !$('overview').hidden
      if (large || solo) fold.draw(large ? $('route') : $('fold'), now / 1000, large)
      importer.preview?.draw($('customFold'), now / 1000)
      if ($('dialog').open && !$('cupPicker').hidden) picker.draw(now / 1000)
    }
  }
  if (page === 'results') results.draw(renderer, now)
  if (document.hidden || page === 'results') return
  // Adapt after sustained slow frames, never in response to a single loading spike.
  slow += dt
  if (++frames === 90) {
    const newScale = slow > 2.45 ? Math.max(0.6, scale - 0.15) : slow < 1.65 ? Math.min(1, scale + 0.05) : scale
    if (newScale !== scale) {
      scale = newScale
      resize()
    }
    frames = slow = 0
  }
}

function navigate(next) {
  if (page === next) return
  if (page === 'results') results.clear()
  if (next === 'race' && page === 'lobby') send('input', { keys })
  else release()
  $('dialog').close()
  page = next
  if (next !== 'race') sound.setPaused(false)
  frozenFrame = null
  for (const screen of labels) visible(screen, page === screen)
  visible('tools', page === 'title' || page === 'lobby')
  // Friends may still ask for the code during a race.
  if (page === 'race') $('menuHint').after($('codeRow'))
  else $('lobbyList').before($('codeRow'))
  if (page === 'title' || page === 'lobby') {
    sound.mode('lobby')
    world?.clear()
    lastSeries = -1
    race = hud = null
    if (page === 'title') {
      menu.spin = 0
      menu.show(0, 0).catch(graphicsError)
    }
    locatePreview()
  }
}

function raceEvents(events, time) {
  hud.events(events)
  world.sparks.emit(events, time / 1000)
  world.combat.emit(events, time / 1000)
  world.ice?.emit(events, race.time)
  world.polysome?.emit(events, race.time)
}

function loadPractice(next) {
  tutorial = race = next
  world?.dispose()
  world = new World(race.track)
  hud = new Hud(race, sound)
  $('race').classList.toggle('practice', race instanceof Tutorial)
  $('heat').textContent = ''
  visible('pauseNotice', false)
  navigate('race')
  world.lineup(race.lineup, race.id, $('tags')).catch(graphicsError)
}

function showPause(paused) {
  sound.setPaused(paused)
  $('race').classList.toggle('paused', paused)
  $('touch').inert = paused
  $('watch').disabled = $('cancelDeadline').disabled = $('skipWait').disabled = paused
}

function pauseTutorial(paused) {
  if (paused) tutorial.paused = true
  else tutorial.resume()
  showPause(paused)
  frozenFrame = null
}

function pauseForLesson(next = tutorial.nextRace) {
  release()
  if (next) loadPractice(next)
  pauseTutorial(true)
  showLesson(tutorial, settings)
}

function leaveTutorial() {
  hideLesson()
  showPause(false)
  $('race').classList.remove('practice')
  navigate('title')
  tutorial = null
  $('tutorial').focus({ preventScroll: true })
}

function graphicsError(err) {
  console.error(err)
  toast('Could not load kart graphics. Reload to reconnect.', 0)
}

const idleStatus = () => solo ? 'Solo' : localOnly ? 'Local only' : published ? 'Online' : 'LAN online'

function setStatus(message) {
  $('connection').textContent = message
  $('status').classList.toggle('online', online)
  allowEntry(online)
}

function send(type, extra) {
  if (solo) return socket?.postMessage({ type, ...extra })
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...extra }))
}

function backToCup() {
  importer.clear()
  picker.update(room, room.host === id, lobby.tracks)
  modal('cupPicker')
}

function useCourse(course, append, slot) {
  if (!online) return importer.shared('Reconnecting. Try again in a moment.')
  if (slot !== undefined) {
    picker.custom = true
    picker.replaceRace(slot, course, 'Protein changed')
    return backToCup()
  }
  // Reopening an unchanged course should leave the custom slot and ready
  // racers alone. Compare complete recipes since names need not be unique.
  const recipe = JSON.stringify(course)
  const same = (data, i) => recipe === JSON.stringify(checkedCourse({ ...data, theme: courseTheme(data, i).id }))
  if (same(fold.track.course, fold.track.index)) {
    if (append) send('queue', { action: 'add', index: room.course })
    else importer.shared()
    return
  }
  const index = courses.findIndex(same)
  if (index >= 0 && append) {
    send('queue', { action: 'add', index })
  } else if (index >= 0) {
    send('setup', { course: index })
    importer.shared()
  } else send('import', { course, append })
}

function replaceCourse(msg) {
  $('course').querySelector('option[value="' + customSlot + '"]')?.remove()
  custom = msg
  if (custom) {
    $('course').add(new Option(custom.course.name + ' · ' + custom.course.pdb, customSlot))
  }
}

function connect() {
  if (solo) {
    visible('invite', false)
    visible('chatPanel', false)
    $('myTracks').after($('ringBell'))
    socket = new Worker('./solo-worker.js', { type: 'module' })
    socket.onmessage = ({ data }) => receive(data)
    socket.onerror = () => {
      online = false
      setStatus('Solo unavailable')
      toast('Could not start the solo race. Reload to try again.', 0)
    }
    send('hello')
    return
  }
  $('inviteQR').src = './invite.svg'
  socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/race')
  socket.onopen = () => send('hello', { key: token })
  socket.onclose = () => {
    online = false
    importer.shared('Connection lost. Try again after reconnecting.')
    picker.shared('Connection lost. Try again after reconnecting.')
    racer.shared('Connection lost. Try again after reconnecting.')
    if (!tutorial) release()
    setStatus('Reconnecting')
    if (page !== 'title' && !tutorial) toast('Connection lost. Rejoining…', 0)
    setTimeout(connect, 950)
  }
  socket.onmessage = ({ data }) => {
    // On a tab reload the first reply confirms that the room has handled
    // our seat key. It is now safe to wait for a busy graphics driver.
    if (!renderer && !startGame()) {
      socket.onmessage = socket.onclose = null
      socket.close()
      return
    }
    receive(JSON.parse(data))
  }
}

function allowEntry(allowed) {
  for (const btn of ['join', 'enter', 'createPrivate', 'createPublic']) $(btn).disabled = !allowed
  // Don't start practice while a request for a lobby seat is in flight.
  $('tutorial').disabled = online && !allowed
}

// A published server asks for a lobby before it shares a room.
function entrance({ message, lobbies }) {
  if (page !== 'title' && !tutorial) {
    visible('toast', false)
    message ??= 'Your seat is no longer available. Join again.'
  }
  online = published = true
  localOnly = observer = false
  id = undefined
  token = ''
  storage.write('key', token, true)
  if (!tutorial) navigate('title')
  visible('codeForm', true)
  visible('createPrivate', true)
  $('joinLabel').textContent = 'Play'
  visible('codeRow', false)
  listLobbies(lobbies)
  if (!tutorial) locatePreview()
  setStatus(idleStatus())
  if (!message) return
  toast(message, 5000)
  if ($('code').value) $('code').select()
}

// The code stays covered, so sharing the screen does not invite everyone.
// The race menu covers the toast, so the button answers too.
function copied(text) {
  $('copyLabel').textContent = text
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => { $('copyLabel').textContent = 'Copy' }, 2600)
}

function showCode(shown) {
  codeShown = shown
  $('showCode').textContent = shown ? lobbyCode : '••••••'
  $('showCode').title = shown ? 'Hide code' : 'Show code'
  $('showCode').setAttribute('aria-label', shown ? 'Hide code ' + lobbyCode : 'Show code')
}

function listLobbies(lobbies) {
  visible('publicLobbies', lobbies.length)
  // Rows stay in place, so an update never takes away the focus or a click.
  const old = new Map(Array.from($('publicList').children, row => [row.dataset.code, row]))
  for (const { code, host, racers, racing } of lobbies) {
    let row = old.get(code)
    if (!row) {
      row = element('button', '')
      row.dataset.code = code
      row.append(element('strong', ''), element('span', ''), element('b', ''))
      row.onclick = () => enterLobby('enter', { code })
      $('publicList').append(row)
    }
    old.delete(code)
    const [name, count, action] = row.children
    name.textContent = host + '’s lobby'
    count.textContent = racers + ' / ' + MAX_PLAYERS
    action.textContent = racing ? 'Watch' : racers < MAX_PLAYERS ? 'Join' : 'Full'
    row.disabled = !racing && racers === MAX_PLAYERS
  }
  for (const row of old.values()) row.remove()
}

function linkedCode() {
  const code = location.hash.slice(1)
  if (!code || solo) return
  $('code').value = code
  if (page !== 'title') toast('Leave this lobby to use the new link.')
}

function receive(msg) {
  if (msg.type === 'entrance') {
    entrance(msg)
  } else if (msg.type === 'lobbies') {
    listLobbies(msg.lobbies)
  } else if (msg.type === 'kicked') {
    toast('The host removed you from the lobby.', 5000)
  } else if (msg.type === 'lobby') {
    if (page === 'lobby' && msg.code !== lobbyCode) toast('This lobby has a new code. The old link no longer works.', 5000)
    $('url').textContent = msg.url
    openLobby = msg.open
    lobbyCode = $('lobbyCode').textContent = msg.code
    $('lobbyTitle').textContent = openLobby ? 'Public lobby' : 'Private lobby'
    visible('codeRow', !openLobby)
    showCode(codeShown && page !== 'title')
    // Only a private lobby needs its code again.
    $('code').value = openLobby ? '' : lobbyCode
    storage.write('code', $('code').value, true)
    // A used link must not replace the code of a later lobby.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    visible('lobbyCode', true)
    $('inviteQR').src = 'data:image/svg+xml,' + encodeURIComponent(msg.qr)
  } else if (msg.type === 'hello') {
    shapes.clear()
    uploads = []
    racer.last = null
    bestTimes = undefined
    online = true
    visible('toast', false)
    id = msg.id
    observer = msg.watching
    token = msg.key || ''
    storage.write('key', token, true)
    $('url').textContent = msg.url
    localOnly = !solo && new URL(msg.url).hostname === '127.0.0.1'
    // Only a PUBLIC_URL host invites over HTTPS.
    published = !solo && new URL(msg.url).protocol === 'https:'
    // The host may have restarted the server without PUBLIC_URL.
    if (!published) for (const part of ['codeForm', 'createPrivate', 'publicLobbies', 'codeRow']) visible(part, false)
    setStatus(idleStatus())
  } else if (msg.type === 'protein') {
    shapes.set(msg.version, msg.chains)
  } else if (msg.type === 'proteinLibrary') {
    uploads = msg.racers.map(model => ({ ...model, chains: shapes.get(model.version) }))
    const versions = new Set(uploads.map(r => r.version))
    for (const version of shapes.keys()) if (!versions.has(version)) shapes.delete(version)
    if (!versions.has(racer.last?.version)) racer.last = null
  } else if (msg.type === 'proteinError' || msg.type === 'proteinEquipped') {
    racer.shared(msg.message)
  } else if (msg.type === 'course') {
    replaceCourse(msg)
    importer.shared()
  } else if (msg.type === 'courseError') {
    importer.shared(msg.message)
  } else if (msg.type === 'cupError') {
    picker.shared(msg.message)
  } else if (msg.type === 'added') {
    importer.shared()
  } else if (msg.type === 'playlist') {
    lobby.tracks = msg.tracks
    picker.shared()
  } else if (msg.type === 'times') {
    bestTimes = msg.times
    showTimes()
  } else if (msg.type === 'history') {
    lobby.history(msg.messages)
  } else if (msg.type === 'chat') {
    lobby.message(msg.message)
  } else if (msg.type === 'bell') {
    toast((msg.id === id ? 'You' : msg.name) + ' rang the lobby bell')
    if (!$('muteBell').checked) sound.play('bell')
  } else if (msg.type === 'chatError') {
    toast('Sending too quickly. Try again in a moment.')
  } else if (msg.type === 'room') {
    room = msg
    // The host sends each shape just once, before the state that uses it.
    for (const { protein } of [...room.seats, ...(room.lineup || []), ...(room.standings || [])]) {
      if (!protein) continue
      protein.chains = shapes.get(protein.version)
    }
    updateRoom()
  } else if (msg.type === 'tick' && race && !tutorial) {
    const now = performance.now()
    race.receive(msg, now)
    if (msg.timeScale !== undefined) sound.setTimeScale(msg.timeScale, msg.time)
    raceEvents(msg.events, race.displayTime(now))
    if (room.phase === 'results') updateRoom()
  } else if (msg.type === 'full') {
    toast('All ' + MAX_PLAYERS + ' seats are full.')
    allowEntry(true)
  }
}

function showTimes() {
  if (!room) return
  const setup = raceSpeeds[room.raceSpeed].name + ' speed · ' + trackLevels[room.trackDifficulty].name + ' track'
  const closed = fold?.track.closed, title = closed ? 'Best laps' : 'Best times'
  listTimes('courseTimes', title + ' · ' + setup, bestTimes)
  listTimes('flyTimes', title, bestTimes?.slice(0, 3))
  if (room.phase === 'results') results.showTimes(room, bestTimes, closed)
}

function enterLobby(type, extra) {
  allowEntry(false)
  const rival = storage.read('rival')
  send(type, { name: storage.read('name'),
    rival: rival ? Number(rival) : undefined,
    jet: Number(storage.read('jet')), buffer: Number(storage.read('buffer')), ...extra })
}

function element(tag, text, cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  return el
}

function updateRoom() {
  const self = room.seats.find(p => p.id === id)
  if (custom && ((!self && !observer) || room.custom?.revision !== custom.revision)) replaceCourse(null)
  const course = courses[room.course] || custom?.course || room.custom
  const host = !!self && id === room.host
  const seatCount = room.seats.length + ' / ' + MAX_PLAYERS
  settings.update(room, self?.id)
  if (!self && !observer) {
    racer.last = picked.protein = null
    if (!tutorial) navigate('title')
    $('courseName').textContent = course.name
    const label = room.course === customSlot ? 'Custom' : 'Course ' + String(room.course + 1).padStart(2, '0')
    $('pdb').textContent = label + ' · ' + course.pdb
    setStatus(room.seats.length ? seatCount + ' racers' : idleStatus())
    $('joinLabel').textContent = room.phase === 'racing' ? 'Watch' : room.seats.length ? 'Join' : 'Play'
    return
  }

  // Hold just the current preview and one WebGL world, even in a long series.
  if (fold?.track.course !== course || fold.track.trackDifficulty !== room.trackDifficulty ||
      fold.track.trackWidth !== room.trackWidth || fold.track.trackBend !== room.trackBend) {
    fold = new Overview(new Track(room.course, course, room.trackDifficulty, room.trackWidth, room.trackBend, room.laps))
    const mix = composition(course)
    $('residueMix').replaceChildren(mix, mix.title)
    describeProtein($('proteinFact'), course)
  } else if (fold.track.circuitLaps !== room.laps) fold.track.setLaps(room.laps)
  showTimes()
  if (room.phase !== 'lobby' && room.series !== lastSeries) {
    lastSeries = room.series
    if (world?.track !== fold.track) {
      world?.dispose()
      world = new World(fold.track)
    }
    race = new ClientRace(world.track, room.lineup, id)
    hud = new Hud(race, sound)
    const team = teams[self?.team]
    const leg = room.total > 1 ? 'Race ' + (room.leg + 1) + ' / ' + room.total : ''
    $('heat').textContent = [team?.name, leg].filter(Boolean).join(' · ')
    $('heat').style.color = team?.color ?? ''
    const cup = cupInfo(room.cup)
    $('flyHeat').textContent = [cup?.name, $('heat').textContent || 'Single race'].filter(Boolean).join(' · ')
    if (room.phase === 'racing') world.lineup(room.lineup, id, $('tags')).catch(graphicsError)
  }
  if (room.phase === 'racing') {
    const joining = page !== 'race'
    navigate('race')
    if (room.paused && !race.paused) release()
    race.setPaused(room.paused, performance.now())
    showPause(room.paused)
    visible('pauseNotice', room.paused && !host)
    if (joining && host && room.paused) modal('gameMenu')
    if ($('dialog').open && !$('gameMenu').hidden) describeMenu()
    return
  }
  if (room.phase === 'results') {
    navigate('results')
    results.show(room, world, id, graphicsError)
    return
  }
  navigate('lobby')
  if ($('dialog').open && !$('importCourse').hidden) importer.lobby(fold.track, host)
  if ($('dialog').open && !$('cupPicker').hidden) picker.update(room, host, lobby.tracks)
  if (document.activeElement !== $('name')) $('name').value = self.name
  picked = { car: self.car, jet: self.jet, buffer: self.buffer }
  for (const key of ['jet', 'buffer']) storage.write(key, String(picked[key]))
  picked.rival = self.rival
  storage.write('rival', self.rival ?? '')
  if (self.protein) {
    picked.protein = racer.last = self.protein
  }
  showKart()
  $('seatCount').textContent = solo ? '' : seatCount
  // Keep the editable row first and reuse the others to preserve focus and scroll.
  const seats = $('seats')
  let next = 1
  for (const player of room.seats) {
    let row = player === self ? $('ownSeat') : seats.children[next++]
    if (!row) {
      row = element('div', '', 'seat')
      row.setAttribute('role', 'listitem')
      row.append(element('i', ''), element('strong', ''), element('span', ''), element('small', ''), element('button', '', 'kick'))
      seats.append(row)
    }
    if (player !== self) {
      row.querySelector('strong').textContent = player.name
      offerKick(row.querySelector('button'), player, host)
    }
    const model = racerModel(player)
    row.querySelector('i').style.color = model.color
    const lead = player.id === room.host
    const status = !player.online ? 'Offline' : solo ? 'Solo' : lead ? 'Host' : player.ready ? 'Ready' : 'Choosing'
    row.title = player.name + ' · ' + (model.name ?? model.id) + ' · ' + status
    const team = teams[player.team]
    row.querySelector('span').textContent = team ? team.name : model.name ?? model.id
    row.querySelector('span').style.color = team?.color ?? ''
    const badge = row.querySelector('small')
    badge.textContent = status
    badge.className = !player.online ? '' : lead ? 'host' : player.ready ? 'here' : ''
  }
  while (seats.childElementCount > next) seats.lastElementChild.remove()
  const distance = fold.track.raceResidues + ' residues'
  $('bridgeKey').hidden = !course.route
  $('routeTip').textContent = course.route
    ? 'Drag to rotate. Cross the checkered S–S bridge to complete each lap.'
    : 'Drag to rotate. Race from N to C along the ribbon.'
  $('foldPdb').textContent = course.pdb + ' · ' + distance
  $('foldName').textContent = $('courseTitle').textContent = course.name
  const stats = course.route ? course.ca.length + ' per lap · ' + fold.track.lapLabel : fold.track.pads.length + ' pads'
  $('foldInfo').textContent = stats
  $('routeInfo').textContent = course.pdb + ' · ' + distance + ' · ' + stats + ' · ' + fold.track.theme.name
  if (course.route) $('routeInfo').textContent += ' · ' + describeRoute(course.route)
  $('course').value = room.course
  visible('loadPdb', host)
  visible('randomRace', host && room.total === 1)
  $('course').disabled = $('bots').disabled = !host
  const free = MAX_PLAYERS - room.seats.length
  $('bots').replaceChildren(...Array.from({ length: free + 1 }, (_, i) => new Option(String(i), i)))
  $('bots').value = room.bots
  rivalView.update(room.botGrid, uploads, host, picked)
  lobby.update(room, host)
  const waiting = host && room.seats.slice(1).some(p => !p.online || !p.ready)
  $('teamMode').disabled = !host
  $('teamMode').setAttribute('aria-checked', room.teamMode)
  const needsOpponent = room.teamMode && room.seats.length + room.bots < teams.length
  $('start').disabled = waiting || needsOpponent
  const action = room.cup === randomCup.id ? 'Start Random Cup' : room.cup ? 'Start Grand Prix'
    : room.total > 1 ? 'Start series' : 'Start race'
  $('start').firstElementChild.textContent = needsOpponent ? 'Add a CPU or racer' : host ? waiting ? 'Waiting for racers' : action
    : self.ready ? 'Unready' : 'Ready'
}

// The first click asks, so a slip cannot remove anyone.
function offerKick(button, { id, name }, host) {
  button.hidden = !host
  button.textContent = kicking === id ? 'Remove?' : '✕'
  button.setAttribute('aria-label', (kicking === id ? 'Really remove ' : 'Remove ') + name)
  button.title = 'Remove ' + name
  // Holding Enter or clicking twice in a row is still a single slip.
  button.onkeydown = e => { if (e.repeat) e.preventDefault() }
  button.onclick = e => {
    if (e.detail > 1) return
    clearTimeout(kickTimer)
    if (kicking === id) {
      kicking = undefined
      send('kick', { id })
      return
    }
    kicking = id
    kickTimer = setTimeout(() => {
      kicking = undefined
      if (page === 'lobby') updateRoom()
    }, 3000)
    updateRoom()
  }
}

function showKart() {
  const speed = raceSpeedFactor(fold.track, room.raceSpeed) * (room.tuning.speed / 100)
  const cruise = raceSpeeds[room.raceSpeed].cruise
  showEquipment(picked, fold.track, speed, cruise)
  racer.updateSpeed(fold.track, speed, cruise)
  if (!rivalView.active && !racer.active) menu.show(picked.car, picked.jet, picked.buffer, picked.rival, picked.protein).catch(graphicsError)
}

// The arrows change just the fold. The roster can also equip a complete setup.
function chooseRacer(index, kit = false) {
  const count = cars.length + rivals.length + uploads.length
  const slot = (index + count) % count
  const rival = slot - cars.length
  const protein = uploads[rival - rivals.length]
  if (protein) return send('custom', { version: protein.version })
  const changes = rival < 0 ? { car: slot } : { rival }
  if (kit) Object.assign(changes, { jet: rivals[rival].jet, buffer: rivals[rival].buffer })
  picked = { car: 0, jet: picked.jet, buffer: picked.buffer, ...changes }
  showKart()
  send('custom', changes)
}

function customize(key, index, list) {
  const value = (index + list.length) % list.length
  picked = { ...picked, [key]: value }
  showKart()
  send('custom', { [key]: value })
}

function setupLobby() {
  on('join', () => enterLobby($('codeForm').hidden ? 'join' : 'play'))
  on('createPrivate', () => enterLobby('create'))
  on('createPublic', () => enterLobby('create', { open: true }))
  $('codeForm').onsubmit = e => {
    e.preventDefault()
    // A pasted invite link works too.
    enterLobby('enter', { code: $('code').value.split('#').pop() })
  }
  $('code').value = lobbyCode
  linkedCode()
  addEventListener('hashchange', linkedCode)
  const current = () => picked.protein
    ? cars.length + rivals.length + uploads.findIndex(r => r.version === picked.protein.version)
    : picked.rival === undefined ? picked.car : cars.length + picked.rival
  on('prevCar', () => chooseRacer(current() - 1))
  on('nextCar', () => chooseRacer(current() + 1))
  on('prevJet', () => customize('jet', picked.jet - 1, jets))
  for (const id of ['nextJet', 'chooseJet']) on(id, () => customize('jet', picked.jet + 1, jets))
  on('prevBuffer', () => customize('buffer', picked.buffer - 1, buffers))
  for (const id of ['nextBuffer', 'chooseBuffer', 'flask']) {
    on(id, () => customize('buffer', picked.buffer + 1, buffers))
  }
  for (const surface of [$('turntable'), $('rivalShape'), $('racerShape')]) {
    let drag = null
    surface.onpointerdown = e => {
      if (!e.isPrimary) return
      drag = e
      surface.setPointerCapture(e.pointerId)
    }
    surface.onpointermove = e => {
      if (drag?.pointerId !== e.pointerId) return
      const dx = e.clientX - drag.clientX
      if (racer.active) racer.drag(dx, e.clientY - drag.clientY)
      else menu.spin += dx * 0.017
      drag = e
    }
    surface.onlostpointercapture = () => { drag = null }
  }
  on('uploadRacer', () => {
    modal('importRacer')
    racer.open(picked)
    locatePreview()
  })
  const previewSize = new ResizeObserver(locatePreview)
  for (const id of ['racerShape', 'turntable', 'rivalShape', 'hero']) previewSize.observe($(id))
  $('dialog').addEventListener('scroll', () => { if (racer.active) locatePreview() })
  for (const id of ['inspectRivals', 'chooseProtein']) on(id, () => {
    modal('rivalView')
    rivalView.open(picked.protein ? current() - cars.length : picked.rival)
    locatePreview()
  })
  on('removeProtein', () => {
    const model = uploads[rivalView.index - rivals.length]
    if (model && confirm('Remove “' + model.id + '” for everyone in this lobby? Drivers using it will switch to RAD35.')) {
      send('removeProtein', { version: model.version })
    }
  })
  on('useRival', () => {
    chooseRacer(cars.length + rivalView.index, true)
    $('dialog').close()
  })
  $('dialog').addEventListener('close', () => {
    if (!rivalView.active && !racer.active) return
    if (rivalView.active) rivalView.close()
    if (racer.active) racer.close()
    if (page === 'lobby') showKart()
    locatePreview()
  })
  $('course').onchange = () => send('setup', { course: Number($('course').value) })
  for (const mode of ['grandPrix', 'randomCup']) on(mode, () => {
    picker.open(room, room.host === id, lobby.tracks, mode === 'randomCup')
    modal('cupPicker')
  })
  for (const button of ['myTracks', 'loadPdb', 'addRace', 'editTheme']) on(button, () => {
    importer.open(button !== 'loadPdb', fold.track, room.host === id, button === 'addRace')
    modal('importCourse')
  })
  on('backToCup', backToCup)
  on('randomRace', () => {
    importer.open(false, fold.track, room.host === id)
    modal('importCourse')
    importer.random()
  })
  $('bots').onchange = () => send('setup', { bots: Number($('bots').value) })
  $('name').onchange = () => {
    const name = $('name').value.trim()
    storage.write('name', name)
    send('custom', { name })
  }
  on('teamMode', () => send('setup', { teamMode: !room.teamMode }))
  on('start', () => {
    if (id === room.host) send('start')
    else send('ready', { ready: !room.seats.find(p => p.id === id)?.ready })
  })
  for (const el of ['quitResults', 'quitRace', 'leave']) on(el, () => tutorial ? leaveTutorial() : send('leave'))
  on('again', () => send('again'))
  on('cancelDeadline', () => send('cancelDeadline'))
  on('skipWait', () => send('skipWait'))
  on('watch', () => race?.watchNext())
}

function describeMenu() {
  const racing = page === 'race'
  const host = racing && !tutorial && id === room.host
  const audio = $('controlOptions').hidden
  if (tutorial) {
    $('menuTitle').textContent = 'Tutorial paused'
    $('menuHint').textContent = 'Close the menu to resume.'
  } else if (racing) {
    $('menuTitle').textContent = room.paused ? 'Race paused' : 'Race menu'
    $('menuHint').textContent = host ? (solo ? 'Close the menu to resume.' : 'Close the menu to resume for everyone.') :
      room.paused ? 'Waiting for the host to resume.' : 'The race continues while your menu is open.'
  } else {
    $('menuTitle').textContent = audio ? 'Sound' : 'Settings'
    $('menuHint').textContent = !audio && page === 'lobby' && room.development && id === room.host ?
      'Track settings apply to everyone in this room.' : 'Saved in this browser.'
  }
  $('resume').textContent = !racing ? 'Done' : host || tutorial ? 'Resume' : 'Close menu'
  $('quitRace').textContent = tutorial ? 'Exit tutorial' : 'Leave race'
  visible('lobbyGuide', !racing && !audio)
  visible('quitRace', racing)
}

function modal(view, section) {
  if (view === 'guide') {
    const track = tutorial?.track ?? fold?.track ?? new Track()
    for (const note of $('guide').querySelectorAll('[data-distance]')) {
      const distance = Number(track.residuesPerSecond(Number(note.dataset.distance)).toFixed(2))
      note.textContent = '≈' + distance + (distance === 1 ? ' residue' : ' residues')
    }
    $('guideTrack').textContent = track.course.name
  }
  release()
  if (view === 'gameMenu') {
    visible('soundOptions', section !== 'controls')
    visible('controlOptions', section !== 'sound')
    if (tutorial) pauseTutorial(true)
    else if (page === 'race' && id === room.host) send('pause', { paused: true })
    // A rejoining host can see the paused menu before the first audio frame.
    settings.describeMix(sound.raceMix, race?.track.theme.id)
    describeMenu()
  }
  for (const name of ['guide', 'share', 'gameMenu', 'overview', 'importCourse', 'importRacer', 'cupPicker', 'rivalView']) visible(name, name === view)
  if (!$('dialog').open) $('dialog').showModal()
  $('dialog').scrollTop = 0
  if (view === 'gameMenu') $('gameMenu').querySelector('.options').scrollTop = 0
}

function audioUI() {
  $('audio').querySelector('use').setAttribute('href', sound.enabled ? '#ic-volume' : '#ic-mute')
  $('toggleSound').textContent = sound.enabled ? 'Mute sound' : 'Sound on'
}

function setupTools() {
  audioUI()
  on('tutorial', () => pauseForLesson(new Tutorial()))
  on('lessonReplay', () => pauseForLesson(new PracticeRace()))
  on('lessonOK', () => {
    if (!tutorial.lesson) return leaveTutorial()
    hideLesson()
    if (tutorial.retry) {
      hud.notice = ''
      hud.rollUntil = 0
    }
    pauseTutorial(false)
  })
  on('lessonExit', leaveTutorial)
  on('lessonSkip', () => {
    tutorial.skip()
    pauseForLesson()
  })
  $('lesson').oncancel = leaveTutorial
  on('help', () => modal('guide'))
  on('invite', () => {
    $('share').querySelector('p').textContent = localOnly
      ? 'This server is local only. Open the link in another tab to join on this computer.'
      : openLobby ? 'Anyone can join this lobby from the title screen. Scan or open the link to come straight here.'
        : published ? 'Scan or open the link from anywhere, or type the code on the title screen. Anyone who has it can join.'
          : 'Connect to the same network, then scan or open the link.'
    modal('share')
  })
  for (const btn of ['peek', 'inspect']) on(btn, () => modal('overview'))
  $('route').onpointerdown = e => e.target.setPointerCapture(e.pointerId)
  $('route').onpointermove = e => {
    if (!e.target.hasPointerCapture(e.pointerId)) return
    fold.yaw += e.movementX * 0.012
    fold.pitch = clamp(fold.pitch + e.movementY * 0.012, -1.5, 1.5)
  }
  on('raceMenu', () => modal('gameMenu'))
  $('dialog').addEventListener('close', () => {
    if (page === 'race' && !$('gameMenu').hidden && !$('dialog').open) {
      if (tutorial) pauseTutorial(false)
      else if (id === room.host) send('pause', { paused: false })
    }
  })
  for (const btn of ['close', 'gotIt', 'resume']) on(btn, () => $('dialog').close())
  $('dialog').addEventListener('click', e => {
    if (e.target !== $('dialog')) return
    const b = $('dialog').getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) $('dialog').close()
  })
  on('showCode', () => showCode(!codeShown))
  on('copyCode', async () => {
    try {
      await navigator.clipboard.writeText(lobbyCode)
      copied('Copied')
      toast('Lobby code copied.')
    } catch {
      copied('Not copied')
      toast('Could not copy the code. Click the dots to show it.')
    }
  })
  on('copy', async () => {
    const url = $('url').textContent
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('url'))
      const sel = getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
      if (!document.execCommand('copy')) return
    }
    $('copy').querySelector('use').setAttribute('href', '#ic-check')
    setTimeout(() => $('copy').querySelector('use').setAttribute('href', '#ic-copy'), 1600)
  })
  const toggle = () => {
    sound.set(!sound.enabled)
    storage.write('sound', sound.enabled ? 'on' : 'off')
    audioUI()
  }
  on('gear', () => modal('gameMenu', 'controls'))
  on('audio', () => modal('gameMenu', 'sound'))
  on('lobbyGuide', () => {
    settings.refresh()
    modal('guide')
  })
  on('toggleSound', toggle)
  visible('screen', document.fullscreenEnabled)
  on('screen', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { toast('Fullscreen unavailable') }
  })
  document.onfullscreenchange = () => {
    $('screen').querySelector('use').setAttribute('href', document.fullscreenElement ? '#ic-collapse' : '#ic-expand')
  }
  document.addEventListener('pointerdown', () => sound.unlock(), { passive: true })
  document.addEventListener('click', e => {
    if (e.target.closest('button:not([data-key])')) sound.play('click')
  })
}

const held = new Map()
function input(source, value) {
  if (page === 'race' && race.paused) return
  if (value) held.set(source, value)
  else held.delete(source)
  keys = 0
  for (const mask of held.values()) {
    // When keys overlap, steer with the most recent press. Releasing it
    // restores the other direction if the player is still holding it.
    if (mask & (KEY.LEFT | KEY.RIGHT)) keys &= ~(KEY.LEFT | KEY.RIGHT)
    keys |= mask & KEY_MASK
  }
  if (tutorial) tutorial.input(keys)
  else if (page === 'race' && !race?.watching) send('input', { keys })
}
function release() {
  held.clear()
  keys = 0
  for (const button of document.querySelectorAll('#touch button')) button.classList.remove('held')
  if (tutorial) return releaseControls(tutorial.driver)
  if (page === 'race' && race && !race.watching) {
    const driver = race.racers.find(p => p.id === id)
    if (driver) releaseControls(driver)
    send('input', { keys, cancel: true })
  }
}

function setupControls() {
  document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0)
  addEventListener('keydown', e => {
    if ($('lesson').open) {
      if (e.repeat) e.preventDefault()
      return
    }
    if ($('dialog').open && settings.capture(e)) return
    if (e.code === 'Escape' && e.repeat) e.preventDefault()
    const { mapping } = settings
    const racing = page === 'race' && !$('dialog').open
    const drivingAlt = racing && (e.code === 'AltLeft' || e.code === 'AltRight' ||
      held.has('AltLeft') || held.has('AltRight'))
    if (e.metaKey || (e.ctrlKey && !(drivingAlt && e.getModifierState('AltGraph'))) ||
        (e.altKey && !drivingAlt)) return
    // Consume mapped combinations such as Alt + ← before browser history.
    if (racing && (e.code === 'Space' || mapping[e.code])) e.preventDefault()
    if (e.repeat) return
    sound.unlock()
    if (e.target.matches('input,select') && !$('dialog').open) {
      if (!['chatText', 'code'].includes(e.target.id) && (e.key === 'Enter' || e.key === 'Escape')) e.target.blur()
      return
    }
    if ($('dialog').open) return
    if (mapping[e.code] === 'mute') return $('toggleSound').click()
    if (mapping[e.code] === 'fullscreen') return $('screen').click()
    if (e.code === 'Escape' && page === 'race') {
      e.preventDefault()
      modal('gameMenu')
    }
    if (e.code === 'Enter' && !e.target.matches('button')) {
      if (page === 'title') $(!$('codeForm').hidden && $('code').value ? 'enter' : 'join').click()
      if (page === 'lobby') $('start').click()
      if (page === 'results') $('again').click()
      if (page !== 'race') return
    }
    if (page === 'lobby') {
      if (mapping[e.code] === KEY.GAS) input(e.code, KEY.GAS)
      if (mapping[e.code] === KEY.LEFT) $('prevCar').click()
      if (mapping[e.code] === KEY.RIGHT) $('nextCar').click()
    }
    if (page === 'race' && !race.paused && mapping[e.code]) {
      e.preventDefault()
      if (race.watching) {
        const key = mapping[e.code]
        if (key === KEY.LEFT) race.watchNext(-1)
        if (key === KEY.RIGHT || key === KEY.JUMP) race.watchNext()
        return
      }
      input(e.code, mapping[e.code])
    }
  })
  addEventListener('keyup', e => {
    if (held.has(e.code)) {
      if (page === 'race') e.preventDefault()
      input(e.code, 0)
    }
  })
  for (const btn of document.querySelectorAll('#touch button')) {
    btn.onpointerdown = e => {
      btn.setPointerCapture(e.pointerId)
      btn.classList.add('held')
      input(e.pointerId, Number(btn.dataset.key))
      e.preventDefault()
    }
    btn.onlostpointercapture = e => {
      btn.classList.remove('held')
      input(e.pointerId, 0)
    }
  }
  function loseFocus() {
    if (tutorial && !tutorial.paused) modal('gameMenu')
    else release()
  }
  addEventListener('blur', loseFocus)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loseFocus()
      if (!race?.paused) sound.engine(0, 0)
    }
  })
  setInterval(() => { if (page === 'race' && keys && !tutorial && !race?.watching) send('input', { keys }) }, 180)
}

function startGame() {
  if (!startGraphics()) return false
  setupLobby()
  setupTools()
  setupControls()
  menu.show(0, 0).catch(graphicsError)
  return true
}

// Reclaim an existing LAN seat before WebGL startup can eat the eight
// second reconnect window. The solo worker and fresh tabs start as usual.
if ((!solo && token) || startGame()) connect()
