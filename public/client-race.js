import { boostLevel, BOOST_UNIT, buffers, canDropLipid, canSlam, carriedLipids, COUNTDOWN, DEADLINE_WARNING, DRAFT_DELAY, DRAFT_TAIL, driftStage, FINISH_FLIGHT, finishSpeed, FLYOVER,
  flyoverStartTime, jumpTime, lateral, launchPower, LONG_DRIFT, MAX_AMMO, moveKart, perfectLaunch, raceStartTime, rank, setKeys,
  SLAM_GAUGE_TIME, SLAM_WINDOW, slamProgress, STEP, unpack, waitingForBots } from './race.js'
import { ATP_TIME, AUTO_TIME, GLYCINE_TIME, GRAVITY_FACTOR, GRAVITY_TIME, IPTG_TIME, rewards,
  SHIELD_BOOST_TIME, shieldDuration, SHOT_SPEEDS, SULFUR_TIME, TESTOSTERONE_TIME } from './items.js'
import { teams } from './circuits.js'
import { racerModel } from './rivals.js'
import { branchLane } from './orchid.js'
import { lavaLane } from './caldera.js'
import { escapeLane } from './m87.js'
import { iceLane } from './ice.js'
import { polysomeAhead, proteinInSight } from './polysome.js'
import { advanceShell, bombLane, laserLane } from './vesper.js'
import { clamp, smooth } from './track.js'
import { describeProtein } from './protein-info.js'
import { bases, BASE_INTRO, BASE_TIME, tickBases } from './polymerase.js'
import { baseBadge } from './base-badge.js'
import { moleculeIcon } from './chemistry.js'

export function formatTime(t, precision = 2) {
  const scale = 10 ** precision
  const ticks = Math.round(Math.max(0, t) * scale)
  const min = Math.floor(ticks / (scale * 60))
  const seconds = ((ticks % (scale * 60)) / scale).toFixed(precision)
  return min + ':' + seconds.padStart(3 + precision, '0')
}

// Reconcile at 20 Hz and predict the intervening frames with local input.
export class ClientRace {
  constructor(track, lineup, id) {
    this.track = track
    this.lineup = lineup
    this.id = id
    this.focus = lineup.some(p => p.id === id) ? id : null
    this.racers = []
    this.hidden = new Set()
    this.shots = []
    this.slicks = []
    this.walls = []
    this.branches = []
    this.time = raceStartTime(track)
    this.timeScale = 1
    this.timeOffset = 0
    this.endAt = Infinity
    this.pausedAt = null
    this.pausedMs = 0
  }

  get paused() {
    return this.pausedAt !== null
  }

  setPaused(paused, now) {
    if (paused === this.paused) return
    if (paused) this.pausedAt = now
    else {
      this.pausedMs += now - this.pausedAt
      this.pausedAt = null
    }
  }

  // Particles and scenery use a smooth clock independent of network ticks.
  displayTime(now) {
    return ((this.pausedAt ?? now) - this.pausedMs) * this.timeScale + this.timeOffset
  }

  receive(tick, now) {
    this.received = now
    this.time = tick.time
    const rate = tick.timeScale ?? 1
    if (this.timeScale !== rate) {
      // Move the origin with the rate so particles don't jump in age.
      this.timeOffset += ((this.pausedAt ?? now) - this.pausedMs) * (this.timeScale - rate)
      this.timeScale = rate
    }
    if (tick.caldera) this.caldera = {
      eruption: tick.caldera.eruption,
      lava: tick.caldera.lava.map(([ca, hit]) => ({ ...this.track.lavaSites.get(ca), hit })),
    }
    this.endAt = tick.endAt ?? Infinity
    this.hidden = new Set(tick.hidden)
    if (this.track.ice) this.brokenIce = new Set(tick.brokenIce)
    this.station = tick.station
    this.shots = tick.shots.map(([id, d, x, kind, target, lock, dodged, gun, slope]) =>
      ({ id, d, x, kind, target, age: lock == null ? null : lock * STEP, dodged, gun, slope }))
    this.slicks = tick.slicks.map(([d, x]) => ({ kind: 'lipid', d, x }))
    this.walls = tick.walls.map(([d, until, kind]) => ({ d, until, kind }))
    this.branches = tick.branches?.map(([d, x, born, start, ...victims]) =>
      ({ d, x, born, swat: start === undefined ? null : { start, victims } })) ?? []
    this.racers = tick.racers.map(row => {
      const current = unpack(row, tick.speedFactor, tick.tuning, tick.cruiseScale)
      const last = this.racers.find(p => p.id === current.id)
      const error = last ? last.d - current.d : 0
      const dx = last ? lateral(this.track, current.d, current.x, last.x) : 0
      // Start a fall where the kart actually cleared the curb. A delayed
      // packet can otherwise show the old on-road pose dropping through it.
      const continuous = !this.paused && last && !current.finish && !current.fall && !current.captured && !last.captured &&
        Math.abs(error) < 10 && Math.abs(dx) < 6
      if (continuous) {
        current.d += error
        current.x += dx
      }
      return Object.assign({}, this.lineup.find(e => e.id === current.id), current,
        { error: continuous ? error : 0, dx: continuous ? dx : 0 })
    })
    const target = this.racers.find(p => p.id === this.focus)
    // See the whole departure before following the next driver, including
    // when the spectator joined while this racer was still on the road.
    if (!target || (target.finish && this.time - target.finish >= FINISH_FLIGHT &&
        this.racers.some(p => !p.finish))) this.watchNext()
  }

  get watching() {
    const self = this.racers.find(p => p.id === this.id)
    return self ? !!self.finish : !this.lineup.some(e => e.id === this.id)
  }

  watchNext(direction = 1) {
    const active = this.racers.filter(p => !p.finish)
    // A spectator can join in the brief gap between the last crossing and
    // the standings. Earlier finishers have already flown out of view.
    if (!active.length) {
      this.focus = [...this.racers].sort(rank).at(-1)?.id
      return
    }
    const i = active.findIndex(p => p.id === this.focus)
    this.focus = i < 0 ? active.sort(rank)[0].id : active[(i + direction + active.length) % active.length].id
  }

  animate(now, dt, keys) {
    if (this.paused) return this.racers.find(p => p.id === this.focus)
    // Limit extrapolation during a stall or when returning from another tab.
    const delta = Math.min(0.1, dt, Math.max(0, 0.18 - (now - this.received) / 1000)) * this.timeScale
    if (this.time > 0) {
      const decay = 1 - Math.exp(-delta * 13)
      for (const p of this.racers) {
        if (p.finish) continue
        p.d -= p.error * decay
        p.x -= p.dx * decay
        p.dx *= 1 - decay
        p.error *= 1 - decay
        if (p.fall > 0) {
          if (p.bases) tickBases(p, delta)
          p.fall = Math.max(0.001, p.fall - delta)
          continue
        }
        if (p.id === this.id) setKeys(p, keys)
        for (let left = delta; left > 0; left -= STEP) moveKart(p, this.track, Math.min(STEP, left))
        p.d = Math.min(p.d, this.track.raceLength)
      }
      for (const shot of this.shots) {
        if (shot.gun !== undefined) advanceShell(shot, delta)
        else if (shot.age === null) shot.d += delta * SHOT_SPEEDS[shot.kind]
        else {
          shot.age += delta
          const target = this.racers.find(p => p.id === shot.target)
          if (target && !shot.dodged) {
            shot.d = target.d
            shot.x = target.x
          }
        }
      }
    }
    this.time += delta
    return this.racers.find(p => p.id === this.focus)
  }
}

const $ = id => document.getElementById(id)
function update(id, text) {
  const el = $(id)
  const value = String(text)
  if (el.textContent !== value) el.textContent = value
}

// One physical lap. The progress bar shows the full race distance.
class CourseMap {
  constructor(track) {
    this.track = track
    this.ctx = $('map').getContext('2d')
    const canvas = this.base = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 300
    const ctx = canvas.getContext('2d')
    const coords = track.frames.map(({ pos: p }) => [p.x * 0.85 - p.z * 0.53, -0.91 * p.y + p.z * 0.35 + p.x * 0.22])
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const [x, y] of coords) {
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
    const w = maxX - minX, h = maxY - minY
    const scale = Math.min(312 / w, 250 / h)
    const left = 180 - scale * (minX + w / 2)
    const top = 150 - scale * (minY + h / 2)
    this.points = coords.map(([x, y]) => [x * scale + left, y * scale + top])
    ctx.lineJoin = ctx.lineCap = 'round'
    for (const outline of [true, false]) {
      for (let i = 0; i < this.points.length - 1; i += 4) {
        const f = track.frames[i]
        ctx.strokeStyle = outline ? '#10215a' : f.bridge ? '#77ffae' :
          f.tube > 0.6 ? f.inside ? '#fe8da9' : '#ff5759' : f.arrow ? '#ffd139' : '#86e5e0'
        ctx.lineWidth = (outline ? 12 : 6) + f.tube * 6
        ctx.beginPath()
        ctx.moveTo(...this.points[i])
        ctx.lineTo(...this.points[Math.min(i + 4, this.points.length - 1)])
        ctx.stroke()
      }
    }
    if (track.closed) {
      const [x, y] = this.points[0]
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#06132a' : '#ffffff'
        ctx.fillRect(x - 9 + (i % 3) * 6, y - 6 + Math.floor(i / 3) * 6, 6, 6)
      }
    }
  }

  draw(racers, focus) {
    const ctx = this.ctx
    ctx.clearRect(0, 0, 360, 300)
    ctx.drawImage(this.base, 0, 0)
    for (const p of [...racers.filter(p => p !== focus), focus]) {
      const i = clamp(Math.round(this.track.local(p.d) / this.track.step), 0, this.points.length - 1)
      ctx.beginPath()
      ctx.arc(...this.points[i], p === focus ? 14 : 9, 0, Math.PI * 2)
      ctx.fillStyle = racerModel(p).color
      ctx.fill()
      ctx.lineWidth = p === focus ? 6 : 4
      ctx.strokeStyle = p === focus ? 'white' : '#0b1643'
      ctx.stroke()
    }
  }
}

const feedback = {
  oxygen: '+1 O₂', sugar: '+1 Boost', atp: 'ATP surge', pad: 'Cα turbo', portal: 'Spectrum boost!',
  lipidPickup: '+1 Lipid', drop: 'Lipid dropped', slickHit: 'Lipid hit!',
  lipid: 'Lipid slip!', hit: 'O₂ hit!', return: 'Back on track', fire: 'O₂ away', bump: 'Bumped!',
  drift: 'Drift boost!', proline: 'Proline bump!', shield: 'Shield · 1 hit', block: 'Blocked!',
  shatter: 'Shield shattered!', ramHit: 'Rammed!', armorBlock: 'Armor blocked it!', lipidBreak: 'Slick cleared!',
  drain: 'Tank drained!', noTarget: 'No target ahead', dodge: 'Dodged!',
  mutation: 'C14 · Proline ahead', noSite: 'No room for a wall',
  burst: 'Stage II burst!', sulfur: 'Sulfur burst!',
  crest: 'Crest · −20%', spike: 'Spike hit!',
  ribosome: 'Ribosome hit!', lysozyme: 'Lysozyme hit!',
  iceBreak: 'Ice shattered!', laser: 'Laser hit!',
  slam: 'Slam boost!', wall: 'Slam wall!', slamHit: 'Slam hit!', wallBreak: 'Wall smashed!',
}
const soundCues = { base: 'select', laser: 'hit', portal: 'pad', lysozyme: 'hit', ribosome: 'wall' }
const attackFeedback = {
  hit: 'Direct hit!', blast: 'Direct hit!', teleBlast: 'Direct hit!',
  bump: 'Boost bump!', slamHit: 'Slam hit!', ramHit: 'Ram hit!',
}

const itemHints = {
  single: 'Drop slick', triple: 'Drop slick', mega: 'Homing shot', insulin: 'Steal fuel + 1 bar', tele: 'Target first place',
  glycine: 'Personal rails · ' + GLYCINE_TIME + 's',
  testosterone: 'Ram rivals · ' + TESTOSTERONE_TIME + 's',
  gravity: 'Rivals · ' + GRAVITY_FACTOR + ' g · ' + GRAVITY_TIME + 's', c14: 'Place proline wall',
}
const itemFeedback = {
  mega: 'Mega shot!', glycine: 'Guardrails up!', testosterone: 'Armor up! +20% speed',
  insulin: 'Insulin away', tele: 'Telepathic shot!', gravity: 'Centrifuge fired!', c14: 'Proline mutation!',
}
const icon = kind => '#ic-' + (kind === 'single' || kind === 'triple' ? 'lipid-pickup' : kind)
const instant = { sugar: '+1 boost added', tank: '+100% added', shield: 'Active · 3 hits',
  heme: 'O₂ refilled', iptg: 'Free boost · 20s', super: 'Autopilot · ' + AUTO_TIME + 's' }
const kinds = Object.keys(rewards)

function showEffect(id, seconds, label, duration) {
  const el = $(id)
  el.hidden = !seconds
  if (!seconds) return
  if (duration) el.style.setProperty('--remaining', Math.min(1, seconds / duration))
  const text = label + Math.ceil(seconds) + 's'
  if (el.lastElementChild.textContent !== text) el.lastElementChild.textContent = text
}

function prepareBaseGuide() {
  if ($('baseGuide').childElementCount) return
  for (const [letter, { name, color, effect }] of Object.entries(bases)) {
    const row = document.createElement('div')
    row.style.color = color
    const title = document.createElement('b'), detail = document.createElement('span')
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    moleculeIcon(icon, letter)
    title.textContent = letter + ' · ' + name
    detail.textContent = effect
    row.append(icon, title, detail)
    $('baseGuide').append(row)
    const timer = document.createElement('span')
    timer.id = 'timer' + letter
    timer.hidden = true
    timer.style.color = color
    timer.append(baseBadge(letter), document.createElement('b'))
    $('baseTimers').append(timer)
  }
}

export class Hud {
  constructor(race, sound) {
    this.race = race
    this.sound = sound
    this.map = new CourseMap(race.track)
    this.lastDraw = -1
    this.stamp = 0
    this.notice = ''
    this.lastPad = -2
    this.chain = 0
    this.markers = new Map()
    $('baseIntro').hidden = $('baseTimers').hidden = true
    if (race.track.theme.polymerase) prepareBaseGuide()
    update('flyTitle', race.track.course.name)
    this.routeLabel = race.track.course.pdb + ' · ' + race.track.residues.length + ' Cα' +
      (race.track.closed ? ' · ' + race.track.lapLabel : '')
    if (race.track.structure) {
      const size = race.track.structure.reduce((sum, chain) => sum + chain.ca.length, 0)
      this.structureLabel = race.track.course.pdb.split(' ')[0] + ' · Full structure · ' + size + ' Cα'
    }
    update('flyFold', this.structureLabel || this.routeLabel)
    $('lap').hidden = !race.track.closed
    update('flyTheme', race.track.theme.name)
    describeProtein($('flyProtein'), race.track.course)
    $('raceDeadline').hidden = $('skipWait').hidden = true
    $('waitProtein').hidden = true
    $('countdown').textContent = ''
    $('itemRoll').hidden = true
    $('slamGauge').style.setProperty('--window', SLAM_WINDOW / SLAM_GAUGE_TIME * 100 + '%')
    this.jumpButton = document.querySelector('#touch [data-key="32"]')
    $('race').classList.remove('heavy')
    $('chargeBar').classList.remove('active')
    $('race').classList.toggle('watching', race.watching)
    $('lane').replaceChildren()
    for (let lap = 1; lap < race.track.laps; lap++) {
      const split = document.createElement('b')
      split.style.left = lap / race.track.laps * 100 + '%'
      $('lane').append(split)
    }
    for (const entry of race.lineup) {
      const dot = document.createElement('i')
      dot.style.backgroundColor = teams[entry.team]?.color ?? racerModel(entry).color
      if (entry.id === race.id) dot.className = 'self'
      $('lane').append(dot)
      this.markers.set(entry.id, dot)
    }
    $('ammo').replaceChildren(...Array.from({ length: MAX_AMMO }, () => document.createElement('span')))
    this.cells = []
  }

  // The host has already paid out the reward. The short reel only shows it.
  roll(kind) {
    const box = $('itemRoll')
    const winner = rewards[kind]
    const icons = []
    for (let i = 9; i >= 0; i--) {
      const card = kinds[(kinds.indexOf(kind) + i * 4) % kinds.length]
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const use = document.createElementNS(svg.namespaceURI, 'use')
      use.setAttribute('href', icon(card))
      svg.append(use)
      icons.push(svg)
    }
    box.hidden = true
    $('itemReel').replaceChildren(...icons)
    box.style.setProperty('--item', winner.color)
    update('rollName', winner.name)
    update('rollDetail', instant[kind] || (kind === 'triple' ? '3 drops' : itemHints[kind]))
    this.rolledFor = this.race.focus
    this.rollUntil = this.race.time + 3.45
    void box.offsetWidth
    box.hidden = false
  }

  events(events) {
    // The server sends an ETA every 50 ms. Trigger audio when it arrives
    // so a slow WebGL frame cannot swallow most of the warning.
    const { caldera, time, track } = this.race
    if (this.race.station) {
      const after = this.lastStationTime ?? time - 0.05
      const focus = this.race.racers.find(p => p.id === this.race.focus)
      for (const pass of this.race.station.passes) {
        const onset = (pass.over ?? pass.cross) - (pass.large ? 2.45 : 0.38)
        if (focus && onset > after && onset <= time && Math.abs(track.gap(focus.d, pass.d)) < (pass.large ? 440 : 275)) {
          this.sound.flyby(pass)
        }
      }
      for (const b of this.race.station.bombs) {
        if (focus && b.hit > after && b.hit <= time && Math.abs(track.gap(focus.d, b.d)) < 220) this.sound.play('bomb')
      }
      if (focus && this.race.station.volleys.some(o => o.fire > after && o.fire <= time &&
          Math.abs(track.gap(focus.d, track.station.cannons[o.gun].d)) < 175)) this.sound.play('mega')
      this.lastStationTime = time
    }
    if (caldera) {
      // Use successive network timestamps. Repeated pause snapshots must
      // not restart a sound, and late joiners skip past impacts.
      const after = this.lastCalderaTime ?? time - 0.05
      const { eruption, lava } = caldera
      if (eruption?.level >= 3 && eruption.start > after && eruption.start <= time) this.sound.rumble(eruption.level)
      const focus = this.race.racers.find(p => p.id === this.race.focus)
      if (focus && lava.some(b => b.hit > after && b.hit <= time && Math.abs(track.gap(focus.d, b.d)) < 140)) {
        this.sound.rumble(0)
      }
      this.lastCalderaTime = time
    }
    const me = this.race.racers.find(p => p.id === this.race.id)
    // At point blank the alarm and impact can arrive in the same snapshot.
    const armor = me?.testosterone || 0
    const instant = !armor && events.some(([kind, id]) => kind === 'megaWarn' && id === me?.id)
    const mega = me?.megaIncoming > armor ? me.megaIncoming : instant ? 0.07 : 0
    const incoming = me?.incoming > armor && this.race.time > 0 && !document.hidden ? me.incoming : 0
    this.sound.incoming(mega || incoming, !!mega)
    let heardBlast = false
    for (const [kind, id, owner, gain] of events) {
      if (kind === 'megaWarn') continue
      if (kind === 'lipidPop') {
        if (this.race.focus != null && (id === this.race.focus || owner === this.race.focus)) {
          this.notice = owner === this.race.focus ? 'Lipid blocked O₂!' : 'Lipid popped!'
          this.stamp = this.race.time + 0.64
          this.sound.play(kind)
        }
        continue
      }
      if (kind === 'teleLock' || kind === 'plunge' || kind === 'miss') {
        if (id === this.race.focus || owner === this.race.id) this.sound.play(kind)
        continue
      }
      if (id !== owner && owner === this.race.id && (attackFeedback[kind] || kind === 'drain')) {
        this.notice = kind === 'drain' ? 'Insulin +' + gain + (gain === 1 ? ' bar' : ' bars') : attackFeedback[kind]
        this.stamp = this.race.time + 0.8
        if (kind !== 'blast' && kind !== 'teleBlast') {
          this.sound.play('select')
          continue
        }
      } else if (id === this.race.focus) {
        if (kind === 'lap') {
          this.notice = owner === this.race.track.laps ? 'Final lap!' : 'Lap ' + owner
          this.stamp = this.race.time + 1.6
          this.sound.play('select')
          continue
        }
        if (kind === 'box') {
          this.roll(owner)
          this.sound.play('box')
          continue
        }
        this.notice = feedback[kind] || ''
        if (kind === 'base') this.notice = bases[gain].name + ' ×' +
          (this.race.racers.find(p => p.id === id)?.bases?.[gain]?.length ?? 1)
        if (kind === 'sugar' && gain === 'lysozyme') this.notice = 'Lysozyme · +1 sugar'
        if (kind === 'burst' && owner === 'mega') this.notice = 'Mega jump boost!'
        if (kind === 'shield' && owner) this.notice = 'Shield boost +10%'
        if (kind === 'use') this.notice = itemFeedback[owner]
        if (kind === 'pad') {
          this.chain = this.race.time - this.lastPad < 0.64 ? this.chain + 1 : 1
          this.lastPad = this.race.time
          if (this.chain > 1) this.notice = 'Turbo ×' + this.chain
        }
        this.stamp = this.race.time + 0.64
      } else continue
      // One close explosion can hit both the shooter and the target.
      if (kind === 'blast' && heardBlast) continue
      if (kind === 'blast') heardBlast = true
      this.sound.play(kind === 'use' ? owner : soundCues[kind] ?? kind)
    }
  }

  inventory(p) {
    const [active, next] = p.inventory
    const button = $('dropLipid')
    const signature = (active?.kind || '') + (active?.uses || '') + '/' + (next?.kind || '')
    if (this.rack !== signature) {
      this.rack = signature
      $('itemRack').hidden = !active
      $('resources').classList.toggle('queued', !!active)
      button.classList.toggle('boxed', !!active)
      button.querySelector('use').setAttribute('href', icon(active?.kind || 'single'))
      if (active) {
        const { name, color } = rewards[active.kind]
        $('activeItem').style.setProperty('--item', color)
        $('activeItem').dataset.count = active.kind === 'triple' ? active.uses : ''
        $('activeItem').querySelector('use').setAttribute('href', icon(active.kind))
        $('activeItem').setAttribute('aria-label', name + (active.kind === 'triple' ? ', ' + active.uses + ' left' : ''))
        button.style.setProperty('--item', color)
        button.setAttribute('aria-label', 'Use ' + name)
      } else button.setAttribute('aria-label', 'Drop lipid')
      const spare = $('nextItem')
      spare.hidden = !next
      if (next) {
        spare.setAttribute('aria-label', 'Next item, ' + rewards[next.kind].name)
        spare.dataset.count = next.kind === 'triple' ? next.uses : ''
        spare.style.setProperty('--item', rewards[next.kind].color)
        spare.querySelector('use').setAttribute('href', icon(next.kind))
      }
    }
    update('dropCount', active ? (active.kind === 'triple' ? active.uses : '') : p.lipids)
    button.disabled = !active && !p.lipids
    showEffect('shieldTime', p.barrier, '×' + p.blocks + ' · ', shieldDuration(p.weak))
    const wind = $('wind')
    wind.hidden = !p.draft && !(p.followTime > 0.15)
    if (!wind.hidden) {
      wind.classList.toggle('active', !!p.draft)
      update('windLabel', p.draft ? 'Windschatten +10%' : 'Windschatten')
      wind.style.setProperty('--remaining', p.draft ? p.draft / DRAFT_TAIL : p.followTime / DRAFT_DELAY)
    }
    $('timers').hidden = !!p.finish
    if (this.race.track.theme.polymerase) {
      $('baseTimers').hidden = !p.bases
      if (p.bases) for (const letter in bases) {
        const times = p.bases[letter]
        showEffect('timer' + letter, times?.[0], '×' + times?.length + ' · ', BASE_TIME)
      }
    }
    showEffect('iptgTime', p.iptg, 'IPTG ', IPTG_TIME)
    showEffect('autoTime', p.auto, 'Auto ', AUTO_TIME)
    showEffect('glycineTime', p.glycine, 'Glycine ', GLYCINE_TIME)
    showEffect('testosteroneTime', p.testosterone, 'Armor ', TESTOSTERONE_TIME)
    showEffect('atpTime', p.kick, 'ATP ', ATP_TIME)
    showEffect('shieldBoostTime', p.shieldBoost, '+10% · ', SHIELD_BOOST_TIME)
    showEffect('sulfurTime', p.sulfur, 'Sulfur ', SULFUR_TIME)
    // Keep the lens local. Spectators can follow a target without
    // receiving that kart's gravity cue, including after finishing.
    const heavy = p.id === this.race.id && !p.finish && p.gravity > 0
    $('race').classList.toggle('heavy', heavy)
    showEffect('gravityTime', heavy ? p.gravity : 0, GRAVITY_FACTOR + ' g · ', GRAVITY_TIME)
  }

  launchHint(p, time) {
    let text = '', state = ''
    if (!this.race.lesson && !$('startHelper').checked) {
      $('launchHint').hidden = true
      $('launchHint').dataset.state = this.lastLaunch = ''
      return
    }
    if (p.startPower !== null) {
      state = p.startPower > 0 ? 'ready' : 'miss'
      if (p.startPower > 0) {
        const label = time < 0 ? 'Launch' : 'Rocket start!'
        text = perfectLaunch(p.startPower) ? 'Perfect! · Stage II' : label + ' +' + Math.round(80 * p.startPower) + '%'
      }
      else text = p.startPower < 0 ? 'Slow start' : 'Normal start'
    } else if (time < 0 && !this.race.watching) {
      const power = launchPower(-time)
      if (time < -2) {
        state = 'wait'
        text = 'Boost halfway through 2'
      } else if (power > 0) {
        state = time <= -1 ? 'now' : 'late'
        text = state === 'now' ? 'Aim for center' : 'Boost fading'
        $('launchNeedle').style.left = clamp((time + 2) * 100, 0, 100) + '%'
      }
    }
    if (this.lastLaunch === text) return
    this.lastLaunch = text
    $('launchHint').hidden = !text
    $('launchHint').dataset.state = state
    update('launchText', text)
  }

  slamHint(p) {
    const hint = $('slamHint')
    const active = !!p.ramp && !p.slamHeight && !p.finish
    const ready = active && canSlam(p)
    if (active !== this.showSlam) {
      this.showSlam = active
      hint.hidden = !active
      this.jumpButton.textContent = active ? 'Slam' : 'Jump'
      this.jumpButton.setAttribute('aria-label', this.jumpButton.textContent)
    }
    this.jumpButton.classList.toggle('slamReady', ready)
    if (!active) return
    const progress = slamProgress(p)
    hint.classList.toggle('ready', ready)
    hint.classList.toggle('miss', !ready && progress > 0.5)
    $('slamNeedle').style.left = clamp(progress, 0, 1) * 100 + '%'
    update('slamText', ready ? 'Slam now!' : p.slamIn > 0 ? 'Slam in ' + (p.slamIn - SLAM_WINDOW / 2).toFixed(2) + 's' : 'Missed')
  }

  draw(p, now) {
    const { racers, id, time, track, endAt } = this.race
    const me = racers.find(r => r.id === id)
    const flying = time < -COUNTDOWN
    if (this.flying === undefined) this.sound.mode('race', time, track.theme.id, this.race.timeScale)
    const intro = track.theme.polymerase && time < flyoverStartTime(track)
    if (this.flying !== flying || this.intro !== intro) {
      this.flying = flying
      this.intro = intro
      $('race').classList.toggle('inFlight', flying)
      $('baseIntro').hidden = !intro
      $('flyover').hidden = !flying || !!intro
    }
    if (intro) {
      $('baseIntro').style.setProperty('--remaining', (flyoverStartTime(track) - time) / BASE_INTRO)
      return
    }
    if (flying) {
      const full = this.structureLabel && time < -COUNTDOWN - FLYOVER
      update('flyFold', full ? this.structureLabel : this.routeLabel)
      $('flyover').style.opacity = smooth(0, 0.28, time - flyoverStartTime(track)) * smooth(-0.8, -1.65, time + COUNTDOWN)
      return
    }
    // A spectator can first see the new heat well after its countdown.
    if (time < 1 || this.lastLaunch !== '') this.launchHint(p, time)
    const countdown = time < 0 ? Math.ceil(-time) : time < 0.8 ? 'GO!' : ''
    if (this.lastCount !== countdown) {
      $('race').classList.toggle('grid', time < 0 && racers.length > 1)
      update('countdown', countdown)
      $('countdown').classList.remove('pop')
      if (countdown) {
        void $('countdown').offsetWidth
        $('countdown').classList.add('pop')
        this.sound.play(time < 0 ? 'count' : 'go')
      }
      this.lastCount = countdown
    }
    update('time', formatTime(p.finish || time))
    this.slamHint(p)
    if (now - this.lastDraw < 33 && this.lastDraw >= 0) return
    this.lastDraw = now
    update('place', [...racers].sort(rank).indexOf(p) + 1)
    update('field', '/ ' + racers.length)
    if (track.closed) update('lap', 'Lap ' + track.lap(p.d) + ' / ' + track.laps)
    let tail, nearest = Infinity
    for (const other of racers) {
      const gap = track.gap(other.d, p.d)
      if (!other.finish && !other.fall && gap > 0.5 && gap < nearest) {
        tail = other
        nearest = gap
      }
    }
    $('pursuit').hidden = !tail
    if (tail) {
      update('rearName', tail.name)
      const gap = track.residueDistance(p.d - nearest, p.d)
      update('gap', (gap < 0.05 ? '<0.1' : gap.toFixed(1)) + ' res')
      $('rearDot').style.background = teams[tail.team]?.color ?? racerModel(tail).color
    }
    const speed = p.finish ? finishSpeed(p, time - p.finish) : p.v * Math.cos(p.yaw)
    update('speed', track.residuesPerSecond(speed, p.d).toFixed(1))
    update('ammoCount', p.ammo)
    update('lipidCount', carriedLipids(p))
    if (p.id !== this.rolledFor || time >= this.rollUntil) $('itemRoll').hidden = true
    this.inventory(p)
    $('lipidStock').classList.toggle('ready', canDropLipid(p))
    for (let i = 0; i < MAX_AMMO; i++) $('ammo').children[i].classList.toggle('on', i < p.ammo)
    const units = p.charge / BOOST_UNIT
    const bars = buffers[p.buffer].bars
    if (this.cells.length !== bars) {
      this.cells = Array.from({ length: bars }, () => document.createElement('i'))
      $('chargeBar').replaceChildren(...this.cells)
    }
    update('boostCount', Math.floor(units))
    $('chargeBar').parentElement.classList.toggle('over', units > bars)
    for (const [i, cell] of this.cells.entries()) {
      const fill = clamp(units - i, 0, 1)
      cell.classList.toggle('ready', fill === 1)
      cell.style.setProperty('--fill', Math.floor(fill * 100) + '%')
      cell.style.setProperty('--extra', Math.floor(clamp(units - bars - i, 0, 1) * 100) + '%')
    }
    const seg = track.section(p.d)
    const sliding = !!seg.slide
    $('chargeBar').classList.toggle('active', !!p.boosting || !!p.auto)
    $('drift').hidden = !p.drift
    if (p.drift) {
      const stage = driftStage(p.drift)
      $('drift').classList.toggle('charged', stage > 0)
      $('drift').classList.toggle('burst', stage === 2)
      $('drift').style.setProperty('--charge', Math.floor(100 * p.drift / LONG_DRIFT) + '%')
      update('drift', stage === 2 ? 'II · Release for burst' : stage ? 'I · Release to boost' : 'Drifting')
    }
    $('progress').classList.toggle('onGrid', p.d < 16)
    const section = p.finish ? 'Finish' : sliding ? 'β-Slide' : seg.ragged ? 'Ragged helix' : seg.bridge ? 'Bridge' : seg.tube > 0.5
      ? seg.inside ? 'α-Helix · Inside' : 'α-Helix · Outside' : seg.arrow > 0.5 ? 'β-Sheet' : 'Loop'
    if (section !== this.section) {
      this.section = section
      update('structure', section)
      const label = $('structure')
      label.dataset.type = seg.bridge ? 'bridge' : seg.tube > 0.5 ? 'helix' : sliding || seg.arrow > 0.5 ? 'sheet' : 'loop'
      label.classList.remove('arrive')
      if (time > 0) {
        void label.offsetWidth
        label.classList.add('arrive')
      }
    }
    const residue = p.finish ? track.residues.length : track.residue(Math.max(0, p.d))
    update('residue', 'Cα ' + residue + ' / ' + track.residues.length)
    const exit = !p.fall && track.exitGuide(p.d, p.x)
    const sign = $('helixExit')
    sign.hidden = !exit
    if (exit) {
      sign.classList.toggle('unsafe', !!exit.unsafe)
      if (sign.dataset.direction !== exit.direction) {
        sign.dataset.direction = exit.direction
        sign.title = 'Helix exit ' + exit.direction
      }
      update('exitDistance', exit.distance >= 0.05 ? exit.distance.toFixed(1) + ' res' : 'now')
    }
    const until = endAt - time
    const unfinished = racers.some(r => !r.finish)
    if (!$('raceDeadline').hidden && endAt === Infinity) {
      this.notice = 'Deadline canceled'
      this.stamp = time + 2
    }
    $('raceDeadline').hidden = !unfinished || until > DEADLINE_WARNING || until <= 0
    if (!$('raceDeadline').hidden) {
      update('deadlineSeconds', Math.ceil(until) + 's')
      $('cancelDeadline').hidden = !me
    }
    $('skipWait').hidden = !this.race.watching || !me?.finish || until <= 0 || !waitingForBots(racers)
    // Time the jump by speed down the road, even on a steep diagonal.
    let warning = exit?.unsafe ? 'Steer ' + exit.direction + '!' : ''
    let rampAhead = false
    // At 1.6 g the lower arc only clears a Hard wall near its peak.
    const jumpLead = jumpTime(p) * (p.gravity ? 0.6 : 0.75)
    if (!p.jump && !p.finish) {
      let range = Math.min(track.raceLength - p.d, Math.max(28, speed * 1.12))
      const vulnerable = !p.shield && !p.auto
      const smashRange = speed * Math.max(p.slamBoost, p.testosterone)
      if (vulnerable) for (const wall of this.race.walls) {
        const gap = track.gap(p.d, wall.d)
        if (gap > smashRange && gap <= range && gap < speed * (wall.until - time)) {
          warning = gap <= speed * jumpLead ? 'Wall · Jump!' : wall.kind === 'c14' ? feedback.mutation : 'Slam wall ahead'
          range = gap
        }
      }
      for (const rock of track.itemsBetween(p.d, p.d + range)) {
        if (rock.overGap) {
          warning = rock.d - p.d <= speed * jumpTime(p) * 0.65 ? 'Gap · Jump!' : 'Gap ahead'
          break
        }
        if (rock.kind === 'ramp') rampAhead = true
        if (rock.kind === 'proline' && vulnerable && rock.d - p.d > smashRange) {
          // A jump at the first prompt still clears even the tallest wall.
          warning = rock.d - p.d <= speed * jumpLead ? 'Proline · Jump!' : 'Proline ahead'
          break
        }
      }
    }
    const spike = !track.polysome && seg.ragged?.spikeAhead(track.local(p.d), p.x, Math.max(20, speed * 0.72), time, speed)
    if (spike && !exit?.unsafe) warning = spike < 0 ? 'Spikes · Left!' : 'Spikes · Right!'
    const obstacle = track.polysome && !warning && polysomeAhead(this.race, p, p.x, speed)
    if (obstacle) warning = obstacle.kind + (obstacle.shift < 0 ? ' · Left!' : ' · Right!')
    if (track.polysome && (!warning || obstacle?.kind === 'Lysozyme') && proteinInSight(this.race, p)) warning = 'Lysozyme · Fire!'
    const dodge = warning ? undefined : branchLane(this.race, p, p.x, 2.45)
    if (dodge !== undefined) warning = dodge < p.x ? 'Branch · Left!' : 'Branch · Right!'
    const lane = !warning && !p.jump ? lavaLane(this.race, p, p.x) : undefined
    if (lane !== undefined) warning = lane < p.x ? 'Lava · Left!' : 'Lava · Right!'
    const ice = iceLane(this.race, p, p.x, 2.2)
    if (ice !== undefined && !warning.startsWith('Gap')) warning = ice < p.x ? 'Ice · Left!' : 'Ice · Right!'
    const laser = !warning ? laserLane(this.race, p, p.x) : undefined
    if (laser !== undefined) warning = laser < p.x ? 'Laser · Left!' : 'Laser · Right!'
    const bomb = bombLane(this.race, p, p.x)
    if (bomb !== undefined) warning = bomb < p.x ? 'Bombs · Left!' : 'Bombs · Right!'
    const escape = track.wells && !warning ? escapeLane(track, p, p.x) : undefined
    if (escape !== undefined) warning = escape < p.x ? 'Gravity · Left!' : 'Gravity · Right!'
    const mega = p.megaIncoming > p.testosterone
    if (mega && !p.jump) warning = p.megaIncoming <= jumpLead ? 'Mega · Jump!' : 'Mega shot!'
    $('notice').classList.toggle('danger', !!(mega || p.stun || spike || dodge !== undefined || lane !== undefined ||
      ice !== undefined || laser !== undefined || bomb !== undefined || escape !== undefined || obstacle || p.lavaFall || p.iceFall))
    // Keep urgent warnings above hits, and optional ramps below them.
    let message = ''
    if (p.iceFall) message = p.iceFall === 1 ? 'Ice wall · Boost through!' : 'Iceberg · Go around!'
    else if (p.lavaFall) message = 'Lava!'
    else if (p.fall) message = p.branchFall ? 'Branch swat!' : seg.deck ? 'Dropped through!' : 'Off track!'
    else if (p.finish) message = 'Finished  ' + formatTime(p.finish)
    else if (p.stun) message = p.captured ? 'Event horizon!' : 'Tumbling!'
    else if (warning) message = warning
    else if (p.hit) message = feedback[p.hitKind]
    else if (p.slip) message = p.sulfur > 3.6 ? 'Sulfur burst!' : 'Lipid slip!'
    else if (this.notice && this.stamp > time) message = this.notice
    else if (rampAhead) message = 'β ramp ahead'
    else if (track.wells && Math.abs(this.race.timeScale - 1) >= 0.005) message = 'M87 · Time ×' + this.race.timeScale.toFixed(2)
    else if (p.boosting) message = sliding ? 'Slide boost!' : 'Boost!'
    else if (seg.pinch > 0.35) message = 'Glycine'
    update('notice', message)
    const flyingAway = p.finish && time - p.finish < FINISH_FLIGHT
    $('watch').hidden = !this.race.watching || !!flyingAway
    if (me?.finish && time - me.finish >= FINISH_FLIGHT && !this.finished) {
      this.finished = true
      describeProtein($('waitProtein'), track.course)
    }
    $('race').classList.toggle('watching', this.race.watching)
    if (!$('watch').hidden) {
      update('watchState', me ? 'Finished' : id ? 'Spectating · Seat reserved' : 'Spectating · Grid full')
      update('watchName', p.name)
    }
    for (const [key, dot] of this.markers) {
      const driver = racers.find(r => r.id === key)
      dot.hidden = !driver
      if (driver) dot.style.left = clamp(driver.d / track.raceLength, 0, 1) * 100 + '%'
    }
    this.map.draw(racers, p)
    const power = boostLevel(p, time, sliding)
    this.sound.engine(p.finish ? speed * power : p.v, power, p.jet)
  }
}
