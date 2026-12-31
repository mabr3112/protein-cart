import { randomUUID } from 'node:crypto'
import { Track, trackLevels, TRACK_BEND, TRACK_WIDTH } from './public/track.js'
import { buffers, cars, DEADLINE_WARNING, DEFAULT_RACE_SPEED, defaultTuning, difficulties, jets, KEY_MASK, MAX_PLAYERS, Race, raceSpeeds,
  rank, releaseControls, setKeys, STEP, waitingForBots } from './public/race.js'
import { courses, cups, customSlot, pointsForPlace, randomCup, RESULTS_SECONDS, teams } from './public/circuits.js'
import { checkedDraw, CUP_SIZE } from './public/random-cup.js'
import { raceAwards } from './public/awards.js'
import { rivals } from './public/rivals.js'
import { checkedCourse } from './public/course.js'
import { DEFAULT_LAPS, MAX_LAPS } from './public/disulfides.js'
import { checkedAppearance, checkedProtein } from './public/protein.js'
import { courseTheme } from './public/themes.js'

export const MAX_LOBBY_PROTEINS = 64
const validIndex = (n, array) => Number.isInteger(n) && n >= 0 && n < array.length
const cleanName = name => typeof name === 'string'
  ? [...name.replace(/[\p{C}]/gu, '').replace(/\s+/gu, ' ').trim()].slice(0, 15).join('')
  : ''
const describe = ({ id, name, car, protein, jet, buffer, bot, rival, difficulty, team }) =>
  ({ id, name, car, protein, jet, buffer, bot, rival, difficulty, team })

// Each connection starts on the title screen. A seat is only occupied after join.
export class Room {
  constructor(url, { development = false, maxRaces = Infinity, times } = {}) {
    this.url = url
    this.development = development
    this.maxRaces = maxRaces
    this.times = times
    this.timesVersion = 0
    this.clients = new Set()
    this.seats = []
    this.nextId = 1
    this.series = 0
    this.nextRival = 0
    this.revision = 0
    this.proteinVersion = 0
    this.proteins = new Map()
    this.queueVersion = 0
    this.reset()
  }

  reset() {
    this.tracks = courses.slice()
    this.course = 0
    this.queue = [courses[0]]
    this.cup = undefined
    this.queueVersion++
    this.messages = []
    this.botLimit = MAX_PLAYERS - 1
    this.teamMode = false
    this.difficulty = 1
    this.trackDifficulty = 0
    this.trackBend = trackLevels[this.trackDifficulty].bend
    this.trackWidth = TRACK_WIDTH.normal
    this.laps = DEFAULT_LAPS
    this.raceSpeed = DEFAULT_RACE_SPEED
    this.tuning = defaultTuning
    this.lobby()
  }

  lobby() {
    this.phase = 'lobby'
    this.paused = false
    this.race = null
    this.leg = 0
    this.points = {}
    this.teamScores = []
    this.standings = []
    this.awards = []
    this.timed = undefined
    this.resetGrid()
  }

  resetGrid(prepared) {
    this.select(this.queue[0], prepared)
    for (const p of this.seats) p.ready = false
  }

  // Keep recipes for the whole library, but build only the active road.
  // A built-in course travels by index. Only an import needs a trace packet.
  select(course, prepared) {
    const builtin = courses.indexOf(course)
    this.course = builtin >= 0 ? builtin : customSlot
    if (this.course === customSlot && this.tracks[customSlot] !== course) {
      this.tracks[customSlot] = course
      this.revision++
    }
    if (course !== this.track?.course || this.track.trackDifficulty !== this.trackDifficulty ||
        this.track.trackWidth !== this.trackWidth || this.track.trackBend !== this.trackBend) {
      this.track = prepared || this.buildTrack(course, this.course)
    } else if (this.track.circuitLaps !== this.laps) this.track.setLaps(this.laps)
  }

  buildTrack(course, index = customSlot) {
    return new Track(index, course, this.trackDifficulty, this.trackWidth, this.trackBend, this.laps)
  }

  edited(prepared, cup) {
    this.resetGrid(prepared)
    const keepCustom = this.cup === 'custom' && this.queue.length === CUP_SIZE
    this.cup = cup ?? cups.find(c => c.tracks.length === this.queue.length &&
      c.tracks.every((track, i) => track === this.queue[i]))?.id ?? (keepCustom ? 'custom' : undefined)
    this.queueVersion++
  }

  start(entries) {
    this.select(this.queue[this.leg])
    this.race = new Race(this.track, entries, Math.random, this.raceSpeed)
    this.race.setTuning(this.tuning)
    this.phase = 'racing'
    this.paused = false
    this.series++
    this.steps = 0
  }

  advance() {
    if (this.leg + 1 < this.queue.length) {
      this.leg++
      // Keep seat and snapshot order stable. Only the starting positions
      // reverse, using this heat's classification including remaining DNFs.
      const grid = [...this.race.racers].sort(rank).reverse()
      this.start(this.race.racers.map(p => ({ ...describe(p), gridSlot: grid.indexOf(p) })))
    } else this.lobby()
    this.announce()
    if (this.race) this.tickClients()
  }

  // Human seats take priority without overwriting the host's CPU choice.
  get bots() {
    return Math.min(this.botLimit, MAX_PLAYERS - this.seats.length)
  }

  // Rotate between events, keeping the opponents fixed across a cup.
  // A human can take any character without drawing its CPU double.
  botGrid() {
    const count = this.bots
    const grid = []
    for (let i = 0; i < rivals.length && grid.length < count; i++) {
      const index = (this.nextRival + i) % rivals.length
      if (!this.seats.some(p => p.rival === index)) grid.push(index)
    }
    return grid
  }

  state() {
    const custom = this.tracks[customSlot]
    return {
      type: 'room', phase: this.phase, paused: this.paused, series: this.series, course: this.course,
      custom: custom && { name: custom.name, pdb: custom.pdb, revision: this.revision },
      bots: this.bots, botGrid: this.phase === 'lobby' ? this.botGrid() : undefined,
      difficulty: this.difficulty, trackDifficulty: this.trackDifficulty, host: this.seats[0]?.id,
      raceSpeed: this.raceSpeed, trackWidth: this.trackWidth, trackBend: this.trackBend, laps: this.laps,
      development: this.development, tuning: this.tuning,
      teamMode: this.teamMode, teamScores: this.teamMode && this.phase === 'results' ? this.teamScores : undefined,
      leg: this.leg, total: this.queue.length, cup: this.cup, next: this.queue[this.leg + 1]?.name,
      remaining: this.phase === 'results' ? Math.max(0, this.resetAt - this.now) : undefined,
      skipped: this.phase === 'results' ? this.race.racers.filter(p => p.skipped).map(p => p.id) : undefined,
      endReason: this.phase === 'results' ? this.endReason : undefined,
      points: this.phase === 'results' ? this.points : undefined,
      standings: this.phase === 'results' ? this.standings : undefined,
      awards: this.phase === 'results' ? this.awards : undefined,
      seats: this.seats.map((p, i) => ({ ...describe(p), ready: p.ready, online: !!p.client,
        team: this.teamMode && this.phase === 'lobby' ? i % teams.length : this.race?.racers.find(r => r.id === p.id)?.team })),
      lineup: this.race?.racers.map(describe),
    }
  }

  // Other lobbies may race here too, so every return to the lobby asks again.
  askTimes() {
    const race = { course: this.track.course, theme: this.track.theme.id, speed: this.raceSpeed, level: this.trackDifficulty }
    if (this.timed && Object.keys(race).every(key => this.timed[key] === race[key])) return
    this.timed = race
    this.times.ask(this.timed)
  }

  // The fastest lap counts on a circuit, so any number of laps will do.
  bestTime(p) {
    return p.finish && Math.round((this.track.closed ? p.bestLap : p.finish) * 1000) / 1000
  }

  recordTimes(racers) {
    const timed = racers.filter(p => !p.bot && p.finish)
    if (this.times && timed.length) this.times.add(this.timed, timed.map(p => ({ name: p.name, time: this.bestTime(p) })))
  }

  setTimes(times) {
    this.bestTimes = times
    this.timesVersion++
    for (const c of this.clients) this.shareTimes(c)
  }

  shareTimes(c) {
    if (!this.bestTimes || c.timesVersion === this.timesVersion || !(c.player || c.watching)) return
    c.send({ type: 'times', times: this.bestTimes })
    c.timesVersion = this.timesVersion
  }

  announce() {
    if (this.times) this.askTimes()
    const state = this.state()
    let playlist
    for (const c of this.clients) {
      if (c.watching && this.phase === 'lobby') this.identify(c, null)
      if (c.player && this.phase === 'lobby') {
        if (c.queueVersion !== this.queueVersion) {
          // Drawn and edited cups have no local catalogue. Send the four previews once
          // to seated players, never on a race tick or to the title screen.
          playlist ??= this.cup === randomCup.id || this.cup === 'custom' ? this.queue : this.queue.map(course => ({
            name: course.name, pdb: course.pdb, theme: courseTheme(course, courses.indexOf(course)).id,
            ...(course.route && { circuit: true }),
          }))
          c.send({ type: 'playlist', tracks: playlist })
          c.queueVersion = this.queueVersion
        }
        if (!c.history) {
          c.send({ type: 'history', messages: this.messages })
          c.history = true
        }
      } else c.history = false
      // Share the selected trace once with each seated racer. The title
      // screen only needs the course title, and race ticks stay small.
      if ((c.player || c.watching) && state.custom && c.revision !== this.revision) {
        c.send({ type: 'course', revision: this.revision, course: this.tracks[customSlot] })
        c.revision = this.revision
      }
      if ((c.player || c.watching) && c.proteinVersion !== this.proteinVersion) {
        for (const [version, { chains }] of this.proteins) {
          if (version > c.proteinVersion) c.send({ type: 'protein', version, chains })
        }
        c.send({ type: 'proteinLibrary', racers: Array.from(this.proteins.values(), entry => entry.model) })
        c.proteinVersion = this.proteinVersion
      }
      this.shareTimes(c)
      c.send(state)
    }
  }

  tickClients() {
    const tick = this.race.snapshot()
    for (const c of this.clients) if (c.player || c.watching) c.send(tick)
  }

  // Only racers from this heat vote. A reserved seat keeps its vote during
  // reconnection, and a driver leaving can complete the remaining vote.
  updateVotes() {
    if (this.race.racers.every(p => p.bot || p.skipped)) this.advance()
    else this.announce()
  }

  leave(p) {
    // Someone who finished need not wait for the others.
    if (this.phase === 'racing') this.recordTimes(this.race.racers.filter(r => r.id === p.id))
    if (this.seats[0] === p) this.paused = false
    if (p.client) p.client.player = null
    this.seats = this.seats.filter(s => s !== p)
    if (this.race) this.race.racers = this.race.racers.filter(r => r.id !== p.id)
    if (!this.seats.length) this.reset()
    else if (this.race && !this.race.racers.some(r => !r.bot)) this.lobby()
    else if (this.phase === 'results') return this.updateVotes()
    this.announce()
    if (this.race && this.phase === 'racing') this.tickClients()
  }

  disconnect(client, now) {
    this.clients.delete(client)
    const p = client.player
    if (!p) return
    p.client = null
    p.expires = now + 8000
    const driver = this.race?.racers.find(r => r.id === p.id)
    if (driver) releaseControls(driver)
    this.announce()
  }

  identify(client, p, watching = false) {
    client.player = p
    client.watching = watching
    client.revision = 0
    client.proteinVersion = 0
    client.history = false
    client.queueVersion = -1
    client.timesVersion = -1
    if (p) p.client = client
    client.send({ type: 'hello', url: this.url, id: p?.id, key: p?.key, watching })
  }

  handle(client, msg, now) {
    if (typeof msg?.type !== 'string') return
    if (msg.type === 'hello' && !this.clients.has(client)) {
      this.clients.add(client)
      const found = this.seats.find(p => !p.client && p.key === msg.key && p.expires > now)
      this.identify(client, found)
      if (found) {
        this.announce()
        if (this.race) this.tickClients()
      } else client.send(this.state())
      return
    }
    if (!this.clients.has(client)) return
    const p = client.player
    if (client.watching) {
      if (msg.type === 'leave') {
        this.identify(client, null)
        client.send(this.state())
      }
      return
    }
    if (!p && msg.type === 'join') {
      if (this.seats.length === MAX_PLAYERS) {
        if (this.phase !== 'racing') return client.send({ type: 'full' })
        // Even a full grid can be watched. No racing seat or input rights.
        this.identify(client, null, true)
        this.announce()
        this.tickClients()
        return
      }
      const id = this.nextId++
      const rival = validIndex(msg.rival, rivals) ? msg.rival : undefined
      const seat = {
        id, key: randomUUID(), name: cleanName(msg.name) || 'Racer ' + id,
        rival, car: 0,
        jet: validIndex(msg.jet, jets) ? msg.jet : 0,
        buffer: validIndex(msg.buffer, buffers) ? msg.buffer : 0, ready: false,
      }
      this.seats.push(seat)
      this.identify(client, seat)
      this.announce()
      if (this.race) this.tickClients()
      return
    }
    if (!p) return
    const host = this.seats[0] === p
    if (msg.type === 'leave') {
      this.leave(p)
      this.identify(client, null)
      return
    }
    if (this.phase === 'racing') {
      if (msg.type === 'pause') {
        if (!host || typeof msg.paused !== 'boolean' || this.paused === msg.paused) return
        this.paused = msg.paused
        if (this.paused) {
          for (const driver of this.race.racers) if (!driver.bot) releaseControls(driver)
        }
        this.announce()
        this.tickClients()
        return
      }
      if (this.paused) {
        if (host && this.development && msg.type === 'tuning' && this.race.setTuning(msg.tuning)) {
          this.tuning = this.race.tuning
          this.announce()
          this.tickClients()
        }
        return
      }
      const driver = this.race.racers.find(r => r.id === p.id)
      if (!driver || this.race.done) return
      if (msg.type === 'cancelDeadline') {
        const left = this.race.endAt - this.race.time
        if (left > 0 && left <= DEADLINE_WARNING) {
          this.race.endAt = Infinity
          this.tickClients()
        }
        return
      }
      if (msg.type === 'skipWait') {
        if (this.race.time < this.race.endAt && waitingForBots(this.race.racers)) {
          this.race.waitSkipped = true
          this.race.endAt = this.race.time
        }
        return
      }
      if (msg.type !== 'input' || !Number.isInteger(msg.keys) || msg.keys < 0 || msg.keys > KEY_MASK || (msg.keys & ~KEY_MASK)) return
      if (!driver.finish) {
        if (msg.cancel === true) releaseControls(driver)
        else setKeys(driver, msg.keys)
        driver.lastInput = now
      }
      return
    }
    if (this.phase === 'results') {
      if (msg.type !== 'again') return
      const driver = this.race.racers.find(r => r.id === p.id)
      if (!driver || driver.skipped) return
      driver.skipped = true
      this.updateVotes()
      return
    }
    switch (msg.type) {
      case 'bell': {
        if (p.nextBell > now) return
        p.nextBell = now + 3000
        const listeners = this.seats.filter(seat => seat !== p && seat.client)
        if (!listeners.length) listeners.push(p)
        for (const seat of listeners) seat.client.send({ type: 'bell', id: p.id, name: p.name })
        return
      }
      case 'chat': {
        if (typeof msg.text !== 'string') return
        const text = [...msg.text.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 240).join('')
        if (!text) return
        // A short burst is fine. Long-running floods never reach other tabs.
        if (p.nextChat > now + 1500) return client.send({ type: 'chatError' })
        p.nextChat = Math.max(now, p.nextChat || 0) + 500
        const message = { id: p.id, name: p.name, car: p.car, text }
        if (p.rival !== undefined) message.rival = p.rival
        this.messages.push(message)
        if (this.messages.length > 50) this.messages.shift()
        for (const seat of this.seats) seat.client?.send({ type: 'chat', message })
        return
      }
      case 'protein': {
        if (p.nextProtein > now + 1000) return client.send({ type: 'proteinError', message: 'Please wait a moment before changing racers.' })
        try {
          const { chains, ...stats } = checkedProtein(msg.chains)
          const appearance = checkedAppearance(msg.appearance, (rivals[p.rival] ?? cars[p.car]).color)
          const id = cleanName(msg.label) || 'Custom'
          let model
          for (const entry of this.proteins.values()) {
            if (entry.model.id === id && JSON.stringify(entry.model.appearance) === JSON.stringify(appearance) &&
                JSON.stringify(entry.chains) === JSON.stringify(chains)) {
              model = entry.model
              break
            }
          }
          if (!model) {
            if (this.proteins.size >= MAX_LOBBY_PROTEINS) throw new Error('Racer library full. The host can remove uploads under Proteins.')
            const version = ++this.proteinVersion
            model = { id, color: appearance.shell, appearance, version, ...stats }
            this.proteins.set(version, { model, chains })
          }
          p.rival = undefined
          p.protein = model
          client.send({ type: 'proteinEquipped' })
          p.nextProtein = Math.max(now, p.nextProtein || 0) + 500
          p.ready = false
        } catch (e) {
          return client.send({ type: 'proteinError', message: e.message })
        }
        break
      }
      case 'removeProtein':
        if (!host || !this.proteins.delete(msg.version)) return
        this.proteinVersion++
        for (const seat of this.seats) {
          if (seat.protein?.version !== msg.version) continue
          seat.protein = undefined
          seat.ready = false
        }
        break
      case 'custom':
        if (msg.version !== undefined) {
          const entry = this.proteins.get(msg.version)
          if (!entry) return
          p.protein = entry.model
          p.rival = undefined
        } else if (validIndex(msg.rival, rivals)) {
          p.rival = msg.rival
          p.protein = undefined
        } else if (validIndex(msg.car, cars)) {
          p.car = msg.car
          p.rival = undefined
          p.protein = undefined
        }
        if (validIndex(msg.jet, jets)) p.jet = msg.jet
        if (validIndex(msg.buffer, buffers)) p.buffer = msg.buffer
        p.name = cleanName(msg.name) || p.name
        p.ready = false
        break
      case 'ready':
        if (host || typeof msg.ready !== 'boolean') return
        p.ready = msg.ready
        break
      case 'kick': {
        const seat = this.seats.find(s => s.id === msg.id)
        if (!host || !seat || seat === p) return
        const guest = seat.client
        this.leave(seat)
        if (guest) {
          this.identify(guest, null)
          guest.send({ type: 'kicked' })
        }
        return
      }
      case 'setup': {
        if (!host) return
        const changeCourse = validIndex(msg.course, this.tracks) && this.course !== msg.course
        const changeLevel = validIndex(msg.trackDifficulty, trackLevels) && this.trackDifficulty !== msg.trackDifficulty
        const changeSpeed = validIndex(msg.raceSpeed, raceSpeeds) && this.raceSpeed !== msg.raceSpeed
        const changeLaps = Number.isInteger(msg.laps) && msg.laps >= 1 && msg.laps <= MAX_LAPS && msg.laps !== this.laps
        const changeWidth = this.development && Number.isInteger(msg.trackWidth) && msg.trackWidth !== this.trackWidth &&
          msg.trackWidth >= TRACK_WIDTH.min && msg.trackWidth <= TRACK_WIDTH.max
        let bend = changeLevel ? trackLevels[msg.trackDifficulty].bend : this.trackBend
        if (this.development && Number.isInteger(msg.trackBend) &&
            msg.trackBend >= TRACK_BEND.min && msg.trackBend <= TRACK_BEND.max) bend = msg.trackBend
        const changeBend = bend !== this.trackBend
        const changeTeams = typeof msg.teamMode === 'boolean' && msg.teamMode !== this.teamMode
        if (changeTeams) this.teamMode = msg.teamMode
        if (changeCourse) this.queue[0] = this.tracks[msg.course]
        if (changeLevel) this.trackDifficulty = msg.trackDifficulty
        this.trackBend = bend
        if (changeSpeed) this.raceSpeed = msg.raceSpeed
        if (changeLaps) this.laps = msg.laps
        if (changeWidth) this.trackWidth = msg.trackWidth
        if (changeCourse) this.edited()
        else if (changeTeams || changeLevel || changeSpeed || changeWidth || changeBend || changeLaps) this.resetGrid()
        if (Number.isInteger(msg.bots) && msg.bots >= 0 && msg.bots < MAX_PLAYERS) this.botLimit = msg.bots
        if (validIndex(msg.difficulty, difficulties)) this.difficulty = msg.difficulty
        break
      }
      case 'cup': {
        if (!host) return
        if (msg.id === randomCup.id || msg.id === 'custom') {
          try {
            if (p.nextImport > now + 1350) throw new Error('Please wait a moment before loading another cup.')
            p.nextImport = Math.max(now, p.nextImport || 0) + 1200
            const custom = msg.id === 'custom'
            if (custom && (!Array.isArray(msg.tracks) || msg.tracks.length !== CUP_SIZE)) {
              throw new Error('Choose four tracks for a custom Grand Prix.')
            }
            const tracks = custom ? msg.tracks.map(checkedCourse) : checkedDraw(msg.tracks)
            // Validate every road before committing, retain only the first.
            const first = this.buildTrack(tracks[0])
            for (const track of tracks.slice(1)) this.buildTrack(track)
            this.queue = tracks
            this.edited(first, msg.id)
          } catch (e) {
            return client.send({ type: 'cupError', message: e.message })
          }
          break
        }
        const cup = cups.find(c => c.id === msg.id)
        if (!cup || this.cup === cup.id) return
        this.queue = cup.tracks.slice()
        this.edited()
        break
      }
      case 'queue': {
        if (!host) return
        const { index, to } = msg
        if (msg.action === 'add' && validIndex(index, this.tracks)) {
          if (this.queue.length >= this.maxRaces) return client.send({ type: 'courseError', message: 'This series is full.' })
          this.queue.push(this.tracks[index])
          client.send({ type: 'added' })
        } else if (msg.action === 'single' && this.queue.length > 1) {
          this.queue.length = 1
        } else if (msg.action === 'move' && validIndex(index, this.queue) && validIndex(to, this.queue)) {
          this.queue.splice(to, 0, ...this.queue.splice(index, 1))
        } else if (msg.action === 'remove' && validIndex(index, this.queue) && this.queue.length > 1) {
          this.queue.splice(index, 1)
        } else return
        this.edited()
        break
      }
      case 'import': {
        if (!host) return
        if (p.nextImport > now + 1350) return client.send({ type: 'courseError', message: 'Please wait a moment before loading another course.' })
        try {
          if (msg.append === true && this.queue.length >= this.maxRaces) throw new Error('This series is full.')
          const course = checkedCourse(msg.course)
          p.nextImport = Math.max(now, p.nextImport || 0) + 450
          const track = this.buildTrack(course)
          if (msg.append === true) {
            this.queue.push(course)
            client.send({ type: 'added' })
            this.edited()
          } else {
            this.queue[0] = course
            this.edited(track)
          }
        } catch (e) {
          return client.send({ type: 'courseError', message: e.message })
        }
        break
      }
      case 'start': {
        if (!host || this.seats.slice(1).some(s => !s.ready || !s.client)) return
        const entries = this.seats.map(describe)
        for (const [i, rival] of this.botGrid().entries()) {
          const { name, jet, buffer } = rivals[rival]
          entries.push({ id: -i - 1, bot: true, rival, name, car: 0, jet, buffer, difficulty: this.difficulty })
          this.nextRival = (rival + 1) % rivals.length
        }
        if (this.teamMode) {
          if (entries.length < teams.length) return
          // Alternate humans first, then CPUs. Keep the starting roster size
          // for scoring so a departure cannot raise a team's average.
          this.teamScores = teams.map(() => ({ size: 0, points: 0 }))
          for (const [i, entry] of entries.entries()) {
            entry.team = i % teams.length
            this.teamScores[entry.team].size++
          }
        }
        this.start(entries)
        break
      }
      default: return
    }
    this.announce()
    if (this.race) this.tickClients()
  }

  // Snapshot the classified field once. A disconnect or a spectator joining
  // during the awards cannot change a finished heat or trigger a second award.
  scoreHeat() {
    const before = new Map(this.standings.map(({ id }, i) => [id, i + 1]))
    const field = [...this.race.racers].sort(rank)
    this.awards = raceAwards(field, this.track.raceLength)
    this.standings = field.map((p, i) => {
      const place = p.finish ? i + 1 : 0
      const earned = pointsForPlace(field.length, place)
      this.points[p.id] = (this.points[p.id] || 0) + earned
      if (this.teamMode) this.teamScores[p.team].points += earned
      return { ...describe(p), place, finish: p.finish, best: this.bestTime(p), earned }
    })
    this.recordTimes(field)
    // Stable sort breaks a points tie by the most recent heat's finish order.
    this.standings.sort((a, b) => this.points[b.id] - this.points[a.id])
    for (const [i, row] of this.standings.entries()) {
      if (before.has(row.id)) row.change = before.get(row.id) - (i + 1)
    }
  }

  step(now) {
    this.now = now
    for (const p of this.seats) if (!p.client && now >= p.expires) this.leave(p)
    if (this.phase === 'results' && now >= this.resetAt) {
      this.advance()
      return
    }
    if (this.phase !== 'racing' || this.paused) return
    for (const p of this.race.racers) {
      if (!p.bot && now - p.lastInput > 750) releaseControls(p)
    }
    const steps = this.race.clock && this.race.time >= 0 ? this.race.clock.advance(STEP) : 1
    for (let i = 0; i < steps && !this.race.done; i++) this.race.step()
    if (++this.steps % 3 === 0 || this.race.done) this.tickClients()
    if (this.race.done) {
      this.phase = 'results'
      this.endReason = this.race.waitSkipped ? 'skipped' : this.race.racers.every(p => p.finish) ? 'finished' : 'timeout'
      this.scoreHeat()
      this.resetAt = now + 1000 * RESULTS_SECONDS
      this.announce()
    }
  }
}

export function simulationLoop(room) {
  const ms = STEP * 1000
  let last = performance.now()
  return setInterval(() => {
    const now = performance.now()
    last = Math.max(last, now - 250)
    while (now - last >= ms) {
      last += ms
      room.step(last)
    }
  }, 1000 / 60)
}
