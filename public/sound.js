import { decodeAudio, Music } from './music.js'
import { prepareRocket, rockets } from './rocket.js'
import { TELE_DIVE, TELE_HOVER } from './items.js'
import { DEFAULT_RACE_MIX } from './scores/index.js'

// The selected gallery takes and theme-specific impacts.
export const raceEffects = {
  blast: '01b-implosion', megaWarn: '02a-bulkhead', hit: '03a-hull-strike',
  box: '04c-flux-key', fire: '05b-ion-lance', mega: '06a-mass-driver', tele: '07b-event-horizon',
  swat: 'orchid-swat', incinerate: 'caldera-incineration',
  eruption: 'caldera-collapse', capture: 'm87-infall',
  carrier: 'vesper-carrier', bomb: 'vesper-impact',
  lipidPop: 'lipid-pop',
}

// Only the largest blast carries the last rockfall into the ash cloud.
export const eruptionMix = {
  3: { gain: 0.54, duration: 4.5, fade: 1.2 },
  4: { gain: 0.69, duration: 4.9, fade: 1.2 },
  5: { gain: 1.10, duration: 6.3, fade: 0.34 },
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

const fx = {
  oxygen: [680, 1010], sugar: [880, 1318, 1568], atp: [350, 520, 700, 1040],
  lipidPickup: [375, 750], drop: [254, 145], slickHit: [587, 880],
  pad: [540, 810], fire: [420, 210, 105], hit: [118, 81, 60], lipid: [255, 199, 157, 121],
  fall: [412, 277, 207, 135, 80], return: [370, 740], finish: [524, 660, 784, 1048, 784, 1048],
  select: [690, 810], click: [553], go: [932], count: [466],
  bump: [94, 58], jump: [137, 183, 274], proline: [81, 49], drift: [291, 436, 582],
  ramp: [185, 370, 740], slam: [139, 72, 43], wall: [93, 53], slamHit: [106, 74, 46],
  box: [575, 862, 1150], shield: [699, 1048, 1398], block: [1250, 840, 1250],
  sulfur: [514, 277, 153, 94], burst: [283, 566, 849],
  mega: [204, 132, 84], megaWarn: [760, 1160, 760],
  tele: [1440, 960, 640], teleLock: [1060, 530], plunge: [1680, 560, 140],
  blast: [114, 68, 46], teleBlast: [158, 94, 47], dodge: [530, 1060, 1590],
  insulin: [1350, 674, 337], drain: [510, 371, 244, 133],
  noTarget: [172, 132], noSite: [164, 120], gravity: [523, 293, 152, 86],
  c14: [228, 456, 912], mutation: [932, 466, 932], glycine: [455, 910, 1365],
  testosterone: [102, 204, 408], armorBlock: [1080, 660], ramHit: [147, 84, 48], lipidBreak: [168, 367],
}
export const channels = {
  music: 'Music', boost: 'Rocket boost', engine: 'Engines', pickups: 'Power-ups',
  action: 'Shots & impacts', interface: 'Menus & signals',
}
export const DEFAULT_VOLUME = 80
const busGain = (name, value) => (name === 'boost' ? 0.35 : 1) * value / 100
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
    this.timeScale = 1
    this.cents = 0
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
      decodeAudio(ctx, 'rockets/' + file + '.mp3').then(buffer => { this.rockets[jet] = prepareRocket(buffer) })
        .catch(error => console.warn('Cannot load rocket ' + file, error))
    }
    for (const [event, file] of Object.entries(raceEffects)) {
      decodeAudio(ctx, 'effects/' + file + '.mp3').then(buffer => { this.samples[event] = buffer })
        .catch(error => console.warn('Cannot load race effect ' + file, error))
    }
    this.motors = new Map()
    for (const motor of new Set(rockets.map(r => r.motor))) {
      decodeAudio(ctx, 'engines/' + motor.file + '.wav').then(buffer => this.motors.set(motor, buffer))
        .catch(error => console.warn('Cannot load engine ' + motor.file, error))
    }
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

  // Preserve the pitch curves of the motor, jet and effects by applying
  // time dilation separately from their individual playback rates.
  setTimeScale(rate, elapsed) {
    if (rate === this.timeScale) return
    this.timeScale = rate
    this.launch = (this.pausedAt ?? performance.now() / 1000) - elapsed / rate
    this.cents = 1200 * Math.log2(rate)
    this.music?.setRate(rate)
    for (const voice of [this.motor, this.burn, ...this.playing]) {
      if (voice) voice.source.detune.value = this.cents
    }
  }

  // A new mix and a late audio unlock both join the current race clock.
  startMusic(elapsed = this.scene === 'lobby' ? 0 : ((this.pausedAt ?? performance.now() / 1000) - this.launch) * this.timeScale) {
    if (!this.music) return
    this.music.start(this.scene, elapsed, this.theme, this.raceMix)
    if (this.timeScale !== 1) this.music.setRate(this.timeScale)
    this.sequence()
  }

  // Keep the loop running through boosts and crossfade when spectating a different motor.
  rev(speed, power, motor, t) {
    const buffer = speed > 0 && this.enabled && this.motors.get(motor)
    if (this.motor && this.motor.source.buffer !== buffer) {
      this.motor.level.gain.setTargetAtTime(0, t, 0.02)
      this.motor.source.stop(t + 0.12)
      this.motor = null
    }
    if (!buffer) return
    const throttle = Math.min(1, speed / 120 + 0.04 * power)
    const rate = motor.min + (motor.max - motor.min) * throttle
    if (!this.motor) {
      const source = this.ctx.createBufferSource()
      const level = this.ctx.createGain()
      source.buffer = buffer
      source.loop = true
      source.detune.value = this.cents
      source.playbackRate.value = rate
      level.gain.value = 0
      source.connect(level).connect(this.buses.engine)
      source.start(t)
      this.motor = { source, level }
    }
    this.motor.source.playbackRate.setTargetAtTime(rate, t, 0.077)
    this.motor.level.gain.setTargetAtTime(0.55 * (0.34 + 0.66 * throttle ** 0.72), t, 0.029)
  }

  engine(speed, power, jet) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.rev(speed, power, rockets[jet]?.motor, t)
    // A spectator can switch directly between two boosting karts.
    if (this.burn && (!power || jet !== this.burn.jet)) {
      const { source, level } = this.burn
      // Crossfade into this jet's recorded shutdown only on throttle release.
      if (jet === this.burn.jet) {
        const tail = this.ctx.createBufferSource()
        const fade = this.ctx.createGain()
        tail.buffer = source.buffer
        tail.detune.value = this.cents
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
    source.detune.value = this.cents
    source.loop = true
    source.playbackRate.value = rate
    level.gain.value = volume
    source.connect(level).connect(this.buses.boost)
    source.start(t)
    this.burn = { source, level, power, jet }
  }

  mode(scene, elapsed = 0, theme, rate = 1) {
    if (this.scene === scene && this.theme === theme) return
    this.scene = scene
    this.theme = theme
    this.setTimeScale(rate, elapsed)
    this.launch = (this.pausedAt ?? performance.now() / 1000) - elapsed / rate
    this.startMusic(elapsed)
    if (scene !== 'race') {
      this.engine(0, 0)
      this.stopEffects()
    }
  }

  sample(event, from = 0, until, fade = 0.01, gain) {
    const ctx = this.ctx
    const t = ctx.currentTime
    const source = ctx.createBufferSource()
    source.buffer = this.samples[event]
    source.detune.value = this.cents
    const level = ctx.createGain()
    // Both dodge cues must cut through the music and a running boost.
    const volume = gain ?? (event === 'megaWarn' || event === 'tele' ? 1.55 : 1.15)
    level.gain.setValueAtTime(from ? 0 : volume, t)
    if (from) level.gain.linearRampToValueAtTime(volume, t + 0.004)
    if (until) {
      level.gain.setValueAtTime(volume, t + (until - from - fade) / this.timeScale)
      level.gain.linearRampToValueAtTime(0, t + (until - from) / this.timeScale)
    }
    source.connect(level).connect(event === 'box' ? this.buses.pickups : this.buses.action)
    const voice = { source, level }
    this.playing.add(voice)
    source.onended = () => {
      this.playing.delete(voice)
      if (this.alarm === voice) this.alarm = null
      if (this.eruption === voice) this.eruption = null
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

  // The carrier recording already has a pitch drop. Keep its engines
  // nearly centered for a head-on run. Escorts bank across the full field.
  flyby({ large, side, raid }) {
    if (!this.ctx || !this.enabled || this.pausedAt !== null) return
    const jet = this.rockets[2]
    if (large ? !this.samples.carrier : !jet) return
    const ctx = this.ctx, t = ctx.currentTime
    const duration = large ? this.samples.carrier.duration : 1.24
    const source = ctx.createBufferSource(), level = ctx.createGain(), pan = ctx.createStereoPanner()
    if (large) {
      source.buffer = this.samples.carrier
      level.gain.value = 1.55
    } else {
      Object.assign(source, jet, { loop: true })
      source.playbackRate.setValueAtTime(1.63, t)
      source.playbackRate.exponentialRampToValueAtTime(0.83, t + duration * 0.72)
      level.gain.setValueAtTime(0, t)
      level.gain.linearRampToValueAtTime(0.93, t + duration * 0.42)
      level.gain.exponentialRampToValueAtTime(0.001, t + duration)
    }
    const spread = side * (raid ? 0.22 : 0.94)
    pan.pan.setValueAtTime(-spread, t)
    pan.pan.linearRampToValueAtTime(spread, t + (large ? 4.9 : 0.99))
    source.connect(pan).connect(level).connect(this.buses.action)
    const voice = { source, level }
    this.playing.add(voice)
    source.onended = () => this.playing.delete(voice)
    source.start(t, large ? 0 : jet.loopStart)
    source.stop(t + duration)
  }

  tone(time, duration, freq, level, bus, wave = 'square') {
    const ctx = this.ctx
    duration /= this.timeScale
    const gain = ctx.createGain()
    let node
    if (freq) {
      node = ctx.createOscillator()
      node.type = wave
      node.frequency.value = freq * this.timeScale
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

  rumble(strength) {
    if (!this.ctx || !this.enabled || this.pausedAt !== null) return
    if (strength) {
      const mix = eruptionMix[strength]
      if (!mix || !this.samples.eruption) return
      // A level 5 eruption can overtake a smaller one mid-collapse.
      if (this.eruption) this.silence(this.eruption)
      this.eruption = this.sample('eruption', 0, mix.duration, mix.fade, mix.gain)
      return
    }

    // Nearby comet impacts have a separate, short, bright onset.
    const ctx = this.ctx, t = ctx.currentTime
    const duration = 0.68
    const source = ctx.createBufferSource(), level = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    source.buffer = this.noise
    source.loop = true
    source.playbackRate.value = 1.1
    filter.frequency.setValueAtTime(1400, t)
    filter.frequency.exponentialRampToValueAtTime(82, t + duration * 0.57)
    filter.Q.value = 3
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(0.75, t + 0.012)
    level.gain.exponentialRampToValueAtTime(0.001, t + duration)
    source.connect(filter).connect(level).connect(this.buses.action)
    const voice = { source, level }
    this.playing.add(voice)
    source.onended = () => this.playing.delete(voice)
    source.start(t)
    source.stop(t + duration)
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
    if (event === 'bell') {
      const t = this.ctx.currentTime
      for (const delay of [0, 0.21]) {
        this.tone(t + delay, 1.15, 1030, 0.42, this.tones.interface, 'sine')
        this.tone(t + delay, 0.65, 1553, 0.17, this.tones.interface, 'sine')
        this.tone(t + delay, 0.38, 2438, 0.13, this.tones.interface, 'sine')
      }
      return
    }
    if (event === 'iceBreak' || event === 'iceHit') {
      this.tone(this.ctx.currentTime, 0.44, 0, 0.5, this.buses.action)
      if (event === 'iceBreak') this.shatter()
      return
    }
    if (event === 'shatter') return this.shatter()
    if (event === 'wallBreak') {
      // Reuse the mega impact at a lower pitch, with the same fallback while it loads.
      if (!this.samples.blast) return this.play('blast')
      const voice = this.sample('blast')
      voice.source.playbackRate.value = 0.82
      return voice
    }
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
    if (['hit', 'ramHit', 'fire', 'bump', 'proline', 'slam', 'slamHit', 'wall'].includes(event)) this.tone(t, 0.37, 0, 0.33, bus)
    const step = event === 'finish' ? 0.115 : event === 'fall' ? 0.098 : 0.055
    const volume = event === 'click' ? 0.065 : event === 'megaWarn' ? 0.22 : event === 'count' || event === 'go' ? 0.2 : 0.14
    fx[event].forEach((freq, i) => this.tone(t + i * step / this.timeScale, step * 3.2, freq, volume, bus))
  }

  // Follow the target's ETA without restarting the 1.35 s alarm every tick.
  // A late acquisition enters the faster part. Jumping clears it immediately.
  incoming(seconds, mega = false) {
    if (!seconds && !this.alarm) return
    const ctx = this.ctx
    if (!this.enabled || !ctx || this.pausedAt !== null || ctx.state !== 'running') return
    const t = ctx.currentTime
    if (this.alarm) {
      if (seconds && mega && this.levels.action && this.nextAlarm > t && Math.abs(t + seconds / this.timeScale - this.nextAlarm) < 0.12) return
      this.silence(this.alarm)
    }
    if (!seconds || !this.levels.action) return
    if (mega && this.samples.megaWarn) {
      const duration = this.samples.megaWarn.duration
      const remaining = Math.min(duration, Math.max(0.07, seconds))
      this.alarm = this.sample('megaWarn', duration - remaining)
      this.nextAlarm = t + remaining / this.timeScale
      return
    }
    // Regular oxygen keeps its original single, rising pips.
    const timer = mega ? 'nextAlarm' : 'nextPing'
    if (t < this[timer]) return
    this[timer] = t + (0.085 + seconds * (mega ? 0.15 : 0.22)) / this.timeScale
    const ping = ctx.createOscillator()
    ping.detune.value = this.cents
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
