import { Music } from './music.js'
import { loadRocket, rockets } from './rocket.js'
import { DEFAULT_RACE_MIX } from './scores/index.js'

const fx = {
  oxygen: [680, 1010], sugar: [880, 1318, 1568], atp: [350, 520, 700, 1040],
  lipidPickup: [375, 750], drop: [254, 145], slickHit: [587, 880],
  pad: [540, 810], fire: [420, 210, 105], hit: [118, 81, 60], lipid: [255, 199, 157, 121],
  fall: [412, 277, 207, 135, 80], return: [370, 740], finish: [524, 660, 784, 1048, 784, 1048],
  select: [690, 810], click: [553], go: [932], count: [466],
  bump: [94, 58], jump: [137, 183, 274], proline: [81, 49], drift: [291, 436, 582],
  box: [575, 862, 1150], shield: [699, 1048, 1398], block: [1250, 840, 1250],
  heme: [312, 624, 936], sulfur: [514, 277, 153, 94], burst: [283, 566, 849],
  mega: [204, 132, 84], charged: [785, 1570], megaWarn: [760, 1160, 760],
  tele: [1440, 960, 640], teleLock: [1060, 530], plunge: [1680, 560, 140],
  blast: [114, 68, 46], teleBlast: [158, 94, 47], dodge: [530, 1060, 1590],
  insulin: [1350, 674, 337], drain: [510, 371, 244, 133], iptg: [460, 690, 920, 1380],
  super: [220, 330, 440, 660], noTarget: [172, 132], gravity: [523, 293, 152, 86],
}
export const channels = {
  music: 'Music', boost: 'Rocket boost', engine: 'Engines', pickups: 'Power-ups',
  action: 'Shots & impacts', interface: 'Menus & signals',
}
export const DEFAULT_VOLUME = 80
const busGain = (name, value) => (name === 'boost' ? 0.5 : 1) * value / 100
const pickups = new Set(['oxygen', 'sugar', 'atp', 'pad', 'lipid', 'lipidPickup', 'box', 'shield', 'heme', 'iptg', 'super'])
const signals = new Set(['select', 'click', 'go', 'count', 'finish'])

export class Sound {
  constructor(enabled) {
    this.enabled = enabled
    this.nextPing = 0
    this.nextAlarm = 0
    this.levels = Object.fromEntries(Object.keys(channels).map(name => [name, DEFAULT_VOLUME]))
    this.buses = {}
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
    this.effects = ctx.createBiquadFilter()
    this.effects.frequency.value = 2800
    this.effects.Q.value = 0.2
    this.effects.connect(this.master)
    for (const [name, volume] of Object.entries(this.levels)) {
      const bus = this.buses[name] = ctx.createGain()
      bus.gain.value = busGain(name, volume)
      bus.connect(['music', 'engine', 'boost'].includes(name) ? this.master : this.effects)
    }
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const raw = this.noise.getChannelData(0)
    for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1
    // Decode once in the lobby. The render loop never waits for audio.
    this.rockets = []
    for (const [jet, { file }] of rockets.entries()) {
      loadRocket(ctx, file).then(clip => { this.rockets[jet] = clip })
        .catch(error => console.warn('Cannot load rocket ' + file, error))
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
    if (scene !== 'race') this.engine(0, 0)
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

  play(event) {
    if (!this.ctx || !this.enabled || this.pausedAt !== null || !fx[event]) return
    const t = this.ctx.currentTime
    const bus = event === 'burst' || event === 'drift' ? this.buses.boost :
      pickups.has(event) ? this.buses.pickups : signals.has(event) ? this.buses.interface : this.buses.action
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

  // Schedule just one short pip. Once the driver jumps or the shot passes
  // there is no queued alarm to play out.
  incoming(seconds, mega = false) {
    const ctx = this.ctx
    if (!this.enabled || !ctx || !this.levels.action || ctx.state !== 'running') return
    const t = ctx.currentTime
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
    ping.connect(level).connect(this.buses.action)
    ping.start(t)
    ping.stop(t + 0.08)
  }

  sequence() {
    const ctx = this.ctx
    if (!this.enabled || this.pausedAt !== null || !this.levels.music || ctx.state !== 'running' || document.hidden) return
    this.music.schedule()
  }
}
