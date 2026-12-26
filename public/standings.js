import { cupInfo, FINAL_SECONDS } from './circuits.js'
import { describeProtein } from './protein-info.js'
import { formatTime } from './client-race.js'
import { racerModel } from './rivals.js'
import { Podium } from './podium.js'

const $ = id => document.getElementById(id)
const ordinal = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th']

function label(tag, value, cls) {
  const node = document.createElement(tag)
  node.textContent = value
  if (cls) node.className = cls
  return node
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
  dot.style.color = car.color
  const model = !p.bot && car.name ? car.name : car.id
  name.title = p.name + ' · ' + model
  name.append(dot, label('span', p.name), label('small', model))
  const time = p.finish ? formatTime(p.finish, 3) : 'DNF'
  const heat = label('div', '', 'heat-place')
  if (multi && p.place) heat.append(label('b', ordinal[p.place - 1]))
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
    $('podiumView').onclick = () => focusPodium(!$('results').classList.contains('cinema'))
  }

  show(room, world, id, onError) {
    const host = id === room.host
    $('again').disabled = !host
    $('again').textContent = host ? room.next ? 'Next race' : 'Back to lobby' : room.next ? 'Next race soon' : 'Waiting for host'
    if (this.series === room.series) return
    this.series = room.series
    this.deadline = performance.now() + room.remaining
    this.next = room.next
    this.seconds = undefined
    const { course, theme } = world.track
    const multi = room.total > 1
    const cup = cupInfo(room.cup)
    const final = multi && !room.next
    const winners = final ? room.standings.filter(r => room.points[r.id] > 0).slice(0, 3) : []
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
    $('resultCourse').textContent = course.name + ' · ' + (multi ? theme.name : course.pdb)
    describeProtein($('resultProtein'), course)
    const columns = multi ? ['Pos', 'Driver', 'This race', 'Earned', 'Total', 'Gap'] : ['Pos', 'Driver', 'Time']
    $('resultColumns').replaceChildren(...columns.map(text => {
      const col = label('span', text)
      col.setAttribute('role', 'columnheader')
      return col
    }))
    $('standings').replaceChildren(...room.standings.map((row, i) => rowFor(row, i, room, id)))
    $('classification').scrollTop = 0
    const tied = room.standings.some((r, i, all) => i > 0 && room.points[r.id] && room.points[r.id] === room.points[all[i - 1].id])
    $('tiebreak').hidden = !multi || !tied
    $('podium').hidden = !awards
    $('nextRace').hidden = !multi
    if (awards) {
      const elapsed = FINAL_SECONDS - room.remaining / 1000
      this.sound.mode('podium', elapsed)
      $('awardTitle').textContent = (cup?.name || 'Series') + ' champion'
      $('champion').textContent = winners[0].name
      this.podium = new Podium(world, winners, $('podium'), $('medallists'), elapsed, $('awardTitle').textContent)
      this.podium.load().catch(onError)
    } else this.sound.mode('lobby')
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
    this.series = undefined
    this.podium?.dispose()
    this.podium = null
    focusPodium(false)
  }
}
