import { cupInfo, RESULTS_SECONDS, teams } from './circuits.js'
import { describeProtein } from './protein-info.js'
import { formatTime } from './client-race.js'
import { racerModel } from './rivals.js'
import { Podium } from './podium.js'

const $ = id => document.getElementById(id)
const ordinal = place => ['1st', '2nd', '3rd'][place - 1] ?? place + 'th'

function label(tag, value, cls) {
  const node = document.createElement(tag)
  node.textContent = value
  if (cls) node.className = cls
  return node
}

// Keep the description outside the scrolling standings, including on the podium.
function rivalName(driver, car) {
  const button = label('button', '')
  const tip = $('rivalFact')
  button.append(driver)
  button.style.setProperty('--racer', car.color)
  button.setAttribute('aria-description', car.note)
  const show = () => {
    tip.style.setProperty('--racer', car.color)
    tip.replaceChildren(label('strong', car.name + ' · ' + car.id), car.note)
    tip.hidden = false
    const rect = button.getBoundingClientRect()
    const above = rect.top - tip.offsetHeight - 8
    tip.style.top = (above >= 8 ? above : rect.bottom + 8) + 'px'
    tip.style.left = Math.min(rect.left, innerWidth - tip.offsetWidth - 10) + 'px'
  }
  // Touch browsers can synthesize a mouseleave immediately after a tap.
  button.onpointerenter = e => { if (e.pointerType === 'mouse') show() }
  button.onpointerleave = e => { if (e.pointerType === 'mouse') tip.hidden = true }
  button.onfocus = button.onclick = show
  button.onblur = () => { tip.hidden = true }
  button.onkeydown = e => { if (e.key === 'Escape') tip.hidden = true }
  return button
}

function rowFor(p, index, room, localId) {
  const multi = room.total > 1
  const total = room.points[p.id]
  const row = label('div', '', p.id === localId ? 'result mine' : 'result')
  row.setAttribute('role', 'row')
  if (!total) row.classList.add('unplaced')
  const pos = label('b', total ? index + 1 : '–', 'standing')
  if (multi && p.change && total) {
    const move = label('span', (p.change > 0 ? '↑' : '↓') + Math.abs(p.change), p.change > 0 ? 'up' : 'down')
    move.title = 'Overall positions ' + (p.change > 0 ? 'gained' : 'lost')
    pos.append(move)
  }
  const car = racerModel(p)
  const name = label('div', '', 'result-name')
  const dot = label('i', '')
  const team = teams[p.team]
  dot.style.color = team?.color ?? car.color
  const model = !p.bot && car.name ? car.name : car.id
  const driver = label('span', team ? team.name + ' · ' + p.name : p.name)
  if (!p.bot) name.title = p.name + ' · ' + model
  name.append(dot, p.bot ? rivalName(driver, car) : driver, label('small', model))
  const time = p.finish ? formatTime(p.finish, 3) : 'DNF'
  const heat = label('div', '', 'heat-place')
  if (multi && p.place) heat.append(label('b', ordinal(p.place)))
  heat.append(label('span', time))
  row.append(pos, name, heat)
  if (multi) {
    const gap = room.points[room.standings[0].id] - total
    row.append(label('span', '+' + p.earned, 'earned'), label('strong', total, 'total'),
      label('span', !index || !total && !gap ? '–' : gap ? '−' + gap : 'Tied', 'gap'))
  }
  for (const cell of row.children) cell.setAttribute('role', 'cell')
  return row
}

// Fills a list with the best times and marks those from the given results.
// Without a list, the server keeps no times.
export function listTimes(id, title, times, results = []) {
  const list = $(id).querySelector('ol')
  $(id).hidden = !times
  if (!times) return false
  $(id).querySelector('h3').textContent = title
  list.replaceChildren(...times.map(({ name, time, date }) => {
    const row = label('li', '')
    const fresh = results.some(r => !r.bot && r.name === name && r.best === time)
    if (fresh) row.className = 'fresh'
    row.append(label('span', name), label('small', fresh ? 'New' : date), label('b', formatTime(time, 3)))
    return row
  }))
  if (!times.length) list.append(label('li', 'No time yet'))
  return list.firstElementChild.className === 'fresh'
}

function focusPodium(focus) {
  $('results').classList.toggle('cinema', focus)
  $('podiumView').setAttribute('aria-pressed', focus)
  $('podiumView').textContent = focus ? 'Show standings' : 'View podium'
}

// Each heat has one immutable classification from the host, including the
// last heat's places. Late joins, ticks and host changes only affect controls.
export class Results {
  constructor(sound) {
    this.sound = sound
    const tip = label('div', '')
    tip.id = 'rivalFact'
    tip.setAttribute('role', 'tooltip')
    tip.hidden = true
    $('results').append(tip)
    $('results').addEventListener('scroll', () => { tip.hidden = true }, true)
    window.addEventListener('resize', () => { tip.hidden = true })
    $('podiumView').onclick = () => focusPodium(!$('results').classList.contains('cinema'))
  }

  show(room, world, id, onError) {
    const drivers = room.lineup.filter(p => !p.bot)
    const voted = room.skipped.includes(id)
    const votes = drivers.length > 1 ? ' · ' + room.skipped.length + '/' + drivers.length : ''
    $('again').hidden = !drivers.some(p => p.id === id)
    $('again').disabled = voted
    $('again').textContent = (voted ? 'Voted' : 'Skip wait') + votes
    this.deadline = performance.now() + room.remaining
    if (this.series === room.series) return
    this.series = room.series
    this.next = room.next
    this.seconds = undefined
    const { course, theme } = world.track
    const multi = room.total > 1
    const cup = cupInfo(room.cup)
    const final = multi && !room.next
    const scores = room.teamScores
    const margin = scores && scores[0].points * scores[1].size - scores[1].points * scores[0].size
    const leading = margin ? teams[margin > 0 ? 0 : 1] : null
    $('teamScores').hidden = !scores
    if (scores) {
      $('teamScores').replaceChildren(...scores.map(({ points, size }, i) => {
        const card = label('div', '')
        card.style.color = teams[i].color
        card.append(label('strong', teams[i].name + ' · ' + Number((points / size).toFixed(2))),
          label('small', points + ' pts / ' + size + (size === 1 ? ' racer' : ' racers')))
        return card
      }))
    }
    const winners = final ? room.standings.filter(r => room.points[r.id] > 0 &&
      (!leading || teams[r.team] === leading)).slice(0, 3) : []
    const awards = winners.length > 0
    // A reconnect in an intermission has no previous WebGL frame to show.
    // Keep the current sky behind the scoreboard for every player.
    $('results').style.setProperty('--sky', 'url(' + theme.sky + ')')
    $('results').style.setProperty('--focus', theme.focus * 100 + '%')
    $('results').classList.toggle('multi', multi)
    $('results').classList.toggle('finale', awards)
    $('cupStamp').hidden = !multi
    $('cupStamp').querySelector('use').setAttribute('href', cup ? '#mark-' + cup.badge : '#ic-cup')
    $('cupStamp').querySelector('span').textContent = (cup?.name || 'Series') + ' · Race ' + (room.leg + 1) + ' / ' + room.total
    const scored = room.standings.some(r => room.points[r.id] > 0)
    $('finishTitle').textContent = !scored ? 'No finishers' : final ? 'Final standings' : multi ? 'Overall standings' : 'Finish!'
    if (scores && scored) $('finishTitle').textContent = leading
      ? 'Team ' + leading.name + (room.next ? ' leads' : ' wins!') : 'Teams tied'
    $('resultCourse').textContent = course.name + ' · ' + (multi ? theme.name : course.pdb)
    const reason = { skipped: 'All players finished · CPU wait skipped', timeout: 'Time up · Five minutes since the first finish' }
    $('endReason').textContent = reason[room.endReason] ?? ''
    $('endReason').hidden = !$('endReason').textContent
    describeProtein($('resultProtein'), course)
    const columns = multi ? ['Pos', 'Driver', 'This race', 'Earned', 'Total', 'Gap'] : ['Pos', 'Driver', 'Time']
    $('resultColumns').replaceChildren(...columns.map(text => {
      const col = label('span', text)
      col.setAttribute('role', 'columnheader')
      return col
    }))
    $('standings').replaceChildren(...room.standings.map((row, i) => rowFor(row, i, room, id)))
    $('raceAwards').replaceChildren(...room.awards.map(award => {
      const racer = room.standings.find(p => p.id === award.id)
      const card = label('div', '', 'panel')
      card.style.setProperty('--racer', racerModel(racer).color)
      const icon = $('cupStamp').querySelector('svg').cloneNode(true)
      icon.querySelector('use').setAttribute('href', '#ic-' + award.icon)
      card.append(icon, label('strong', racer.name))
      const title = label('b', award.title)
      if (award.icon === 'tele') {
        const line = label('span', '', 'victim')
        line.append(title, ' - ' + award.detail)
        card.append(line)
      } else card.append(title, label('span', award.detail))
      return card
    }))
    $('classification').scrollTop = 0
    $('raceAwards').scrollTop = 0
    document.querySelector('.results-board').scrollTop = 0
    const tied = room.standings.some((r, i, all) => i > 0 && room.points[r.id] && room.points[r.id] === room.points[all[i - 1].id])
    $('tiebreak').hidden = !multi || !tied
    $('podium').hidden = !awards
    if (awards) {
      const elapsed = RESULTS_SECONDS - room.remaining / 1000
      this.sound.mode('podium', elapsed)
      $('awardTitle').textContent = scores ? (leading ? 'Team ' + leading.name : 'Tied teams') + ' · Top driver'
        : (cup?.name || 'Series') + ' champion'
      $('champion').textContent = winners[0].name
      this.podium = new Podium(world, winners, $('podium'), $('medallists'), elapsed, $('awardTitle').textContent)
      this.podium.load().catch(onError)
    } else this.sound.mode('lobby')
  }

  // The list follows shortly after the results. A series has no room for more
  // than a new record.
  showTimes(room, times, closed) {
    const box = $('resultTimes')
    const record = listTimes('resultTimes', closed ? 'Best laps' : 'Best times', times, room.standings)
    if (record) box.querySelector('h3').textContent = closed ? 'New best lap!' : 'New best time!'
    else if (room.total > 1 || !times?.length) box.hidden = true
    box.classList.toggle('record', record)
  }

  draw(renderer, now) {
    const seconds = Math.max(0, Math.ceil((this.deadline - now) / 1000))
    if (seconds !== this.seconds) {
      this.seconds = seconds
      $('nextRace').textContent = (this.next ? 'Up next · ' + this.next : 'Back to lobby') + ' · ' + seconds + ' s'
    }
    this.podium?.draw(renderer, now / 1000)
  }

  clear() {
    $('rivalFact').hidden = true
    this.series = undefined
    this.podium?.dispose()
    this.podium = null
    focusPodium(false)
  }
}
