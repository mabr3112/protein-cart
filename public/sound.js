import { Music } from './music.js'
import { prepareRocket, rockets } from './rocket.js'
import { TELE_DIVE, TELE_HOVER } from './items.js'
import { DEFAULT_RACE_MIX } from './scores/index.js'

// These are the selected takes from the offline Race effects gallery.
export const raceEffects = {
  blast: '01b-implosion', megaWarn: '02a-bulkhead', hit: '03a-hull-strike',
  box: '04c-flux-key', fire: '05b-ion-lance', mega: '06a-mass-driver', tele: '07b-event-horizon',
}

// The audition compresses travel to 170 ms. Play each phase on its actual
// race event, so the launch can travel any distance and a dodge skips impact.
const lock = 0.17
const dive = lock + TELE_HOVER
// The bass transient starts 30 ms before the end of the recorded dive.
const impact = dive + TELE_DIVE - 0.03
const teleParts = {
  tele: [0, 0.53, 0.28], // Let the launch ring out while the shot travels.
  teleLock: [lock, dive],
  plunge: [dive, impact],
  teleBlast: [impact],
}

async function decode(ctx, path) {
  const response = await fetch(new URL('./assets/' + path + '.mp3', import.meta.url))
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

const fx = {
  oxygen: [680, 1010], sugar: [880, 1318, 1568], atp: [350, 520, 700, 1040],
  lipidPickup: [375, 750], drop: [254, 145], slickHit: [587, 880],
  pad: [540, 810], fire: [420, 210, 105], hit: [118, 81, 60], lipid: [255, 199, 157, 121],
  fall: [412, 277, 207, 135, 80], return: [370, 740], finish: [524, 660, 784, 1048, 784, 1048],
  select: [690, 810], click: [553], go: [932], count: [466],
  bump: [94, 58], jump: [137, 183, 274], proline: [81, 49], drift: [291, 436, 582],
  box: [575, 862, 1150], shield: [699, 1048, 1398], block: [1250, 840, 1250],
  sulfur: [514, 277, 153, 94], burst: [283, 566, 849],
  mega: [204, 132, 84], charged: [785, 1570], megaWarn: [760, 1160, 760],
  tele: [1440, 960, 640], teleLock: [1060, 530], plunge: [1680, 560, 140],
  blast: [114, 68, 46], teleBlast: [158, 94, 47], dodge: [530, 1060, 1590],
  insulin: [1350, 674, 337], drain: [510, 371, 244, 133],
  noTarget: [172, 132], gravity: [523, 293, 152, 86],
}
export const channels = {
  music: 'Music', boost: 'Rocket boost', engine: 'Engines', pickups: 'Power-ups',
  action: 'Shots & impacts', interface: 'Menus & signals',
}
export const DEFAULT_VOLUME = 80
const busGain = (name, value) => (name === 'boost' ? 0.5 : 1) * value / 100
const pickups = new Set(['oxygen', 'sugar', 'atp', 'pad', 'lipid', 'lipidPickup', 'box', 'shield'])
const signals = new Set(['select', 'click', 'go', 'count', 'finish'])

export class Sound {
  constructor(enabled) {
    this.enabled = enabled
    this.nextPing = 0
    this.nextAlarm = 0
    this.levels = Object.fromEntries(Object.keys(channels).map(name => [name, DEFAULT_VOLUME]))
    this.buses = {}
    this.tones = {}
    this.samples = {}
    this.playing = new Set()
    this.scene = 'lobby'
    this.launch = 0
    this.pausedAt = null
    this.raceMix = DEFAULT_RACE_MIX
  }

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (this.ctx) {
      if (this.pausedAt === null && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
      return
    }
    const ctx = this.ctx = new AudioContext()
    if (this.pausedAt !== null) ctx.suspend().catch(() => {})
    this.master = ctx.createGain()
    this.master.gain.value = 0.34
    this.master.connect(ctx.destination)
    for (const [name, volume] of Object.entries(this.levels)) {
      const bus = this.buses[name] = ctx.createGain()
      bus.gain.value = busGain(name, volume)
      bus.connect(this.master)
      // Only soften synthesized tones. The stereo effects are already mixed.
      if (['pickups', 'action', 'interface'].includes(name)) {
        const filter = this.tones[name] = ctx.createBiquadFilter()
        filter.frequency.value = 2800
        filter.Q.value = 0.2
        filter.connect(bus)
      }
    }
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const raw = this.noise.getChannelData(0)
    for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1
    // Decode once in the lobby. The render loop never waits for audio.
    this.rockets = []
    for (const [jet, { file }] of rockets.entries()) {
      decode(ctx, 'rockets/' + file).then(buffer => { this.rockets[jet] = prepareRocket(buffer) })
        .catch(error => console.warn('Cannot load rocket ' + file, error))
    }
    for (const [event, file] of Object.entries(raceEffects)) {
      decode(ctx, 'effects/' + file).then(buffer => { this.samples[event] = buffer })
        .catch(error => console.warn('Cannot load race effect ' + file, error))
    }
    this.turbine = ctx.createOscillator()
    this.turbine.type = 'triangle'
    this.hum = ctx.createGain()
    this.hum.gain.value = 0
    this.turbine.connect(this.hum).connect(this.buses.engine)
    this.turbine.start()
    this.music = new Music(ctx, this.buses.music)
    this.startMusic()
    setInterval(() => this.sequence(), 64)
  }

  set(on) {
    this.enabled = on
    if (on) this.unlock()
    else this.stopEffects()
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.34 : 0, this.ctx.currentTime, 0.02)
  }

  setLevel(name, volume) {
    if (!Number.isFinite(volume) || volume < 0 || volume > 100) return
    this.levels[name] = volume
    if (this.ctx) this.buses[name].gain.setTargetAtTime(busGain(name, volume), this.ctx.currentTime, 0.02)
  }

  setRaceMix(mix) {
    if (mix === this.raceMix) return
    if (mix !== 'original' && mix !== 'overdrive') throw new Error('Unknown race mix: ' + mix)
    this.raceMix = mix
    if (this.scene === 'race') this.startMusic()
  }

  // Freeze scheduled notes and the engine together. Keep the score position
  // for players who change arrangements or enable audio during the pause.
  setPaused(paused) {
    if (paused === (this.pausedAt !== null)) return
    const now = performance.now() / 1000
    if (paused) {
      this.pausedAt = now
      this.ctx?.suspend().catch(() => {})
    } else {
      this.launch += now - this.pausedAt
      this.pausedAt = null
      this.ctx?.resume().then(() => this.sequence()).catch(() => {})
    }
  }

  // A new mix and a late audio unlock both join the current race clock.
  startMusic(elapsed = this.scene === 'lobby' ? 0 : (this.pausedAt ?? performance.now() / 1000) - this.launch) {
    if (!this.music) return
    this.music.start(this.scene, elapsed, this.theme, this.raceMix)
    this.sequence()
  }

  engine(speed, power, jet) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.hum.gain.setTargetAtTime(speed > 0 ? 0.056 + speed * 0.0004 : 0, t, 0.09)
    this.turbine.frequency.setTargetAtTime(55 + speed * 1.8 + power * 28, t, 0.065)
    // A spectator can switch directly between two boosting karts.
    if (this.burn && (!power || jet !== this.burn.jet)) {
      const { source, level } = this.burn
      // Crossfade into this jet's recorded shutdown only on throttle release.
      if (jet === this.burn.jet) {
        const tail = this.ctx.createBufferSource()
        const fade = this.ctx.createGain()
        tail.buffer = source.buffer
        tail.playbackRate.value = source.playbackRate.value
        fade.gain.value = 0
        fade.gain.setTargetAtTime(level.gain.value, t, 0.014)
        tail.connect(fade).connect(this.buses.boost)
        tail.start(t, source.loopEnd)
      }
      level.gain.setTargetAtTime(0, t, 0.014)
      source.stop(t + 0.09)
      this.burn = null
    }
    if (!power || power === this.burn?.power || !this.rockets[jet]) return
    // Match the previous oscillator level while retaining sample headroom.
    const volume = 3.1 * (0.28 + 0.58 * power)
    const rate = 0.87 + 0.18 * power
    if (this.burn) {
      // Overlapping pads, drift and manual boost share one burner.
      const { source, level } = this.burn
      level.gain.setTargetAtTime(volume, t, 0.05)
      source.playbackRate.setTargetAtTime(rate, t, 0.06)
      this.burn.power = power
      return
    }
    const source = this.ctx.createBufferSource()
    const level = this.ctx.createGain()
    const { buffer, loopStart, loopEnd } = this.rockets[jet]
    source.buffer = buffer
    source.loopStart = loopStart
    source.loopEnd = loopEnd
    source.loop = true
    source.playbackRate.value = rate
    level.gain.value = volume
    source.connect(level).connect(this.buses.boost)
    source.start(t)
    this.burn = { source, level, power, jet }
  }

  mode(scene, elapsed = 0, theme) {
    if (this.scene === scene && this.theme === theme) return
    this.scene = scene
    this.theme = theme
    this.launch = (this.pausedAt ?? performance.now() / 1000) - elapsed
    this.startMusic(elapsed)
    if (scene !== 'race') {
      this.engine(0, 0)
      this.stopEffects()
    }
  }

  sample(event, from = 0, until, fade = 0.01) {
    const ctx = this.ctx
    const t = ctx.currentTime
    const source = ctx.createBufferSource()
    source.buffer = this.samples[event]
    const level = ctx.createGain()
    // Both dodge cues must cut through the music and a running boost.
    const volume = event === 'megaWarn' || event === 'tele' ? 1.55 : 1.15
    level.gain.setValueAtTime(from ? 0 : volume, t)
    if (from) level.gain.linearRampToValueAtTime(volume, t + 0.004)
    if (until) {
      level.gain.setValueAtTime(volume, t + until - from - fade)
      level.gain.linearRampToValueAtTime(0, t + until - from)
    }
    source.connect(level).connect(event === 'box' ? this.buses.pickups : this.buses.action)
    const voice = { source, level }
    this.playing.add(voice)
    source.onended = () => {
      this.playing.delete(voice)
      if (this.alarm === voice) this.alarm = null
    }
    source.start(t, from, (until ?? source.buffer.duration) - from)
    return voice
  }

  silence(voice) {
    const t = this.ctx.currentTime
    voice.level.gain.cancelScheduledValues(t)
    voice.level.gain.setTargetAtTime(0, t, 0.004)
    voice.source.stop(t + 0.02)
    if (this.alarm === voice) this.alarm = null
  }

  stopEffects() {
    for (const voice of this.playing) this.silence(voice)
    this.nextAlarm = this.nextPing = 0
  }

  tone(time, duration, freq, level, bus) {
    const ctx = this.ctx
    const gain = ctx.createGain()
    let node
    if (freq) {
      node = ctx.createOscillator()
      node.type = 'square'
      node.frequency.value = freq
    } else {
      node = ctx.createBufferSource()
      node.buffer = this.noise
    }
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(level, time + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    node.connect(gain).connect(bus)
    node.start(time)
    node.stop(time + duration + 0.01)
  }

  shatter() {
    // A pressure drop underneath the crack, then staggered glass fragments.
    const ctx = this.ctx, t = ctx.currentTime, bus = this.buses.action
    this.tone(t, 0.19, 0, 0.55, bus)
    for (const [delay, hz, end, seconds, level] of [
      [0, 204, 42, 0.36, 0.83], [0, 945, 660, 0.21, 0.24],
      [0.009, 2370, 1980, 0.27, 0.14], [0.026, 3690, 2930, 0.31, 0.09],
      [0.043, 1710, 1280, 0.34, 0.17], [0.082, 3210, 2500, 0.33, 0.1],
      [0.119, 1370, 980, 0.45, 0.12], [0.176, 4260, 3170, 0.38, 0.06],
    ]) {
      const start = t + delay
      const tone = ctx.createOscillator(), amp = ctx.createGain()
      tone.frequency.setValueAtTime(hz, start)
      tone.frequency.exponentialRampToValueAtTime(end, start + seconds * 0.48)
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(level, start + 0.002)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
      tone.connect(amp).connect(bus)
      tone.start(start)
      tone.stop(start + seconds)
    }
  }

  play(event) {
    if (!this.ctx || !this.enabled || this.pausedAt !== null) return
    if (event === 'shatter') return this.shatter()
    if (teleParts[event] && this.samples.tele) return this.sample('tele', ...teleParts[event])
    if (this.samples[event]) return this.sample(event)
    // Keep the original cues available while loading or if decoding fails.
    if (!fx[event]) return
    const t = this.ctx.currentTime
    const bus = event === 'burst' || event === 'drift' ? this.buses.boost :
      pickups.has(event) ? this.tones.pickups : signals.has(event) ? this.tones.interface : this.tones.action
    if (event === 'blast' || event === 'teleBlast' || event === 'mega') {
      const mega = event === 'mega'
      const duration = mega ? 0.5 : 0.94
      this.tone(t, duration, 0, mega ? 0.49 : 0.72, bus)
      const bass = this.ctx.createOscillator()
      const amp = this.ctx.createGain()
      bass.frequency.setValueAtTime(event === 'teleBlast' ? 260 : mega ? 145 : 175, t)
      if (mega) bass.frequency.exponentialRampToValueAtTime(61, t + 0.065)
      bass.frequency.exponentialRampToValueAtTime(38, t + duration * 0.66)
      amp.gain.setValueAtTime(mega ? 0.87 : 0.84, t)
      if (mega) amp.gain.exponentialRampToValueAtTime(0.32, t + 0.083)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      bass.connect(amp).connect(bus)
      bass.start(t)
      bass.stop(t + duration)
    }
    if (['hit', 'fire', 'bump', 'proline'].includes(event)) this.tone(t, 0.37, 0, 0.33, bus)
    const step = event === 'finish' ? 0.115 : event === 'fall' ? 0.098 : 0.055
    const volume = event === 'click' ? 0.065 : event === 'megaWarn' ? 0.22 : event === 'count' || event === 'go' ? 0.2 : 0.14
    fx[event].forEach((freq, i) => this.tone(t + i * step, step * 3.2, freq, volume, bus))
  }

  // Follow the target's ETA without restarting the 1.35 s alarm every tick.
  // A late acquisition enters the faster part. Jumping clears it immediately.
  incoming(seconds, mega = false) {
    if (!seconds && !this.alarm) return
    const ctx = this.ctx
    if (!this.enabled || !ctx || this.pausedAt !== null || ctx.state !== 'running') return
    const t = ctx.currentTime
    if (this.alarm) {
      if (seconds && mega && this.levels.action && this.nextAlarm > t && Math.abs(t + seconds - this.nextAlarm) < 0.12) return
      this.silence(this.alarm)
    }
    if (!seconds || !this.levels.action) return
    if (mega && this.samples.megaWarn) {
      const duration = this.samples.megaWarn.duration
      const remaining = Math.min(duration, Math.max(0.07, seconds))
      this.alarm = this.sample('megaWarn', duration - remaining)
      this.nextAlarm = t + remaining
      return
    }
    // Regular oxygen keeps its original single, rising pips.
    const timer = mega ? 'nextAlarm' : 'nextPing'
    if (t < this[timer]) return
    this[timer] = t + 0.085 + seconds * (mega ? 0.15 : 0.22)
    const ping = ctx.createOscillator()
    const level = ctx.createGain()
    ping.type = mega ? 'sawtooth' : 'triangle'
    if (mega) {
      ping.frequency.setValueAtTime(750 - seconds * 240, t)
      ping.frequency.exponentialRampToValueAtTime(1670 - seconds * 390, t + 0.06)
    } else ping.frequency.value = 1630 - seconds * 610
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(mega ? 0.24 : 0.16, t + 0.006)
    level.gain.setValueAtTime(mega ? 0.24 : 0.16, t + 0.03)
    level.gain.exponentialRampToValueAtTime(0.0001, t + 0.078)
    ping.connect(level).connect(this.tones.action)
    ping.start(t)
    ping.stop(t + 0.08)
  }

  sequence() {
    const ctx = this.ctx
    if (!this.enabled || this.pausedAt !== null || !this.levels.music || ctx.state !== 'running' || document.hidden) return
    this.music.schedule()
  }
}
