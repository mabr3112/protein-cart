import { lobby, race } from './score.js'
import { DEFAULT_RACE_MIX, raceScore } from './scores/index.js'
import { fanfare } from './scores/podium.js'
import { MENU_THEME } from './themes.js'

const pitch = note => 440 * 2 ** ((note - 69) / 12)
const tau = 2 * Math.PI

export async function decodeAudio(ctx, path) {
  const response = await fetch(new URL('./assets/' + path, import.meta.url))
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status)
  return ctx.decodeAudioData(await response.arrayBuffer())
}

// Give the race drums a more prominent attack. Numeric kit keys are
// pitched bass samples, which stay at their written level.
const raceDrums = {
  kick: 1.28, snare: 1.34, clap: 1.26, crunch: 1.2, tom: 1.3,
  wood: 1.1, hat: 1.1, shaker: 1.1, wash: 1.06,
}

// Attack in seconds, remaining level before release, then harmonic weights.
// The register and articulation of each part are written into its score.
const voices = {
  reed:   [0.005, 0.53, 1, 0.04, 0.26, 0, 0.09, 0, 0.035],
  brass:  [0.005, 0.75, 1, 0.52, 0.37, 0.23, 0.22, 0.13, 0.15, 0.11, 0.072, 0.055, 0.035],
  pluck:  [0.005, 0.09, 1, 0.42, 0.08, -0.1, -0.07],
  pulse:  [0.005, 0.53, 1, 0.43, -0.16, -0.26, -0.09, 0.08, 0.14, 0.05, -0.07],
  chime:  [0.002, 0.018, 1, 0.21, 0.017, 0.44, 0, 0, 0.15, 0, 0.054],
  bowed:  [0.061, 0.82, 1, 0.69, 0.4, 0.29, 0.15, 0.08, 0.03, 0, 0.036],
  glass:  [0.011, 0.13, 1, 0.028, 0.059, 0, 0, 0.23, 0.018],
  sub:    [0.009, 0.86, 1, 0.27, -0.18, 0.04],
  clav:   [0.002, 0.051, 1, 0.53, -0.29, -0.37, -0.22, 0.11, 0.22, 0.051, -0.06],
  bass:   [0.004, 0.31, 1, 0.77, 0.47, 0.26, -0.05, -0.16, -0.04],
  twang:  [0.003, 0.088, 1, -0.17, 0.54, 0.41, -0.08, 0.18, 0.07, -0.09],
  horn:   [0.025, 0.81, 1, 0.93, 0.55, 0.46, 0.24, 0.073, 0.05],
  saw:    [0.009, 0.68, 1, -0.5, 0.33, -0.25, 0.2, -0.165, 0.14, -0.12, 0.1, -0.09, 0.077],
  drive:  [0.002, 0.67, 1, 0.17, 0.72, 0.06, 0.44, 0.04, 0.25, -0.09, 0.12, -0.01, 0.08],
  mallet: [0.002, 0.024, 1, 0.04, 0, 0.48, 0, 0.015, 0, 0.083],
  flute:  [0.026, 0.69, 1, 0.19, 0.11, 0.046, -0.04, 0.01],
  organ:  [0.012, 0.96, 1, 0.51, 0.81, 0.08, 0, 0.19, 0, 0.11],
  tine:   [0.003, 0.18, 1, 0.23, 0.19, 0, 0.14, 0, -0.036],
  hollow: [0.04, 0.83, 1, 0.015, 0.49, -0.014, 0.054],
  cello:  [0.012, 0.35, 1, 0.79, 0.42, 0.26, 0.17, 0.03, 0.11, 0.16, 0.026, 0.062, 0.029],
  growl:  [0.004, 0.56, 1, -0.38, 0.36, 0.47, 0.087, -0.19, 0.13, 0.075, -0.12, -0.04],
  acid:   [0.003, 0.32, 1, -0.65, 0.52, -0.38, 0.4, -0.32, 0.25, -0.24, 0.19, -0.18, 0.17, -0.15],
  reese:  [0.008, 0.81, 1, -0.56, 0.47, -0.4, 0.29, -0.22, 0.16, -0.19, 0.1, -0.09, 0.08],
  fm:     [0.003, 0.74, 1, 0.12, 0, 0.04],
  siren:  [0.125, 0.71, 1, -0.37, 0.55, -0.06, 0.28, 0, 0.14, 0.08],
  stack:  [0.006, 0.71, 1, 0.68, 0.37, 0.25, 0.28, 0.15, 0.09, 0.11, 0.053, 0.047, 0.05],
}

// Synthesize the short drum hits once. The pitch fall of the kick leaves room
// for the bass to come up on the offbeat.
function drumKit(ctx) {
  function drum(seconds, sample) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let previous = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate
      const noise = Math.random() * 2 - 1
      data[i] = sample(t, noise, (noise - previous) / 2) * Math.min(1, i / 20, (data.length - i) / 90)
      previous = noise
    }
    return buffer
  }
  const kit = {
    kick: drum(0.26, (t, n) => {
      const phase = tau * (49 * t + 2.4 * (1 - Math.exp(-t * 64)))
      const thud = Math.sin(phase) + 0.33 * Math.sin(2 * phase)
      return Math.tanh(1.65 * thud) * Math.exp(-t * 12) + 0.14 * n * Math.exp(-t * 260)
    }),
    snare: drum(0.24, (t, n) =>
      0.63 * Math.sin(tau * (168 * t + 0.83 * (1 - Math.exp(-t * 80)))) * Math.exp(-t * 33) +
      (0.56 + Math.max(0, 0.24 - t * 9) * Math.sin(tau * 89 * t)) * n * Math.exp(-t * 21)),
    hat: drum(0.15, (t, n, high) => high * Math.exp(-t * 45)),
    ride: drum(0.43, (t, n, high) =>
      (0.67 * high + 0.18 * Math.sin(tau * 4490 * t) + 0.12 * Math.sin(tau * 7170 * t)) * Math.exp(-t * 11)),
    metal: drum(0.32, (t, n) =>
      (0.5 * Math.sin(tau * 323 * t) + 0.21 * Math.sin(tau * 786 * t) + 0.18 * Math.sin(tau * 1121 * t)) *
        Math.exp(-t * 15) + 0.38 * n * Math.exp(-t * 65)),
    wash: drum(0.76, (t, n, high) => (high + n * 0.23) * Math.exp(-t * 5.2)),
    tom: drum(0.47, (t, n) => {
      const phase = tau * (91 * t + 1.94 * (1 - Math.exp(-26 * t)))
      return (0.78 * Math.sin(phase) + 0.23 * Math.sin(phase * 1.54)) * Math.exp(-9 * t) + n * 0.18 * Math.exp(-156 * t)
    }),
    wood: drum(0.127, t => (0.72 * Math.sin(tau * 572 * t) + 0.24 * Math.sin(tau * 937 * t)) * Math.exp(-46 * t)),
    shaker: drum(0.12, (t, n, high) => high * Math.sin(32 * t) * Math.exp(-17 * t)),
    clap: drum(0.23, (t, n, high) => (n * 0.52 + high * 0.13) *
      (t < 0.036 ? Math.exp(-176 * (t % 0.012)) : Math.exp(-23 * (t - 0.036)))),
    crunch: drum(0.27, (t, n, high) =>
      Math.tanh(2.6 * Math.sin(tau * 127 * t)) * Math.exp(-31 * t) + (n * 0.59 - high * 0.34) * Math.exp(-14 * t)),
  }
  // An FM attack over a sustained fundamental gives the offbeats their
  // hardbass knock. Cache each pitch on first use across the race mixes.
  kit.knock = root => {
    const frequency = tau * pitch(root)
    return drum(28 / race.bpm, t => {
      const phase = frequency * t + 0.95 * (1 - Math.exp(-110 * t))
      const mod = Math.sin(phase * 2) * (0.45 + 3.8 * Math.exp(-42 * t))
      const tone = Math.sin(phase + mod) + 0.48 * Math.sin(phase) + 0.23 * Math.sin(phase * 2)
      return Math.tanh(tone) * Math.min(1, t * 340, (28 / race.bpm - t) * 55) * Math.exp(-t * 2.4)
    })
  }
  return kit
}

export class Music {
  constructor(ctx, output) {
    this.ctx = ctx
    this.output = output
    this.kit = drumKit(ctx)
    this.waves = {}
  }

  start(scene, elapsed = 0, theme = MENU_THEME, mix = DEFAULT_RACE_MIX) {
    const racing = scene === 'race'
    const song = racing ? raceScore(theme, mix) : scene === 'podium' ? fanfare : lobby
    this.origin = this.ctx.currentTime - elapsed + 0.025
    return this.startCue(song, racing, elapsed)
  }

  startCue(song, racing, elapsed) {
    const ctx = this.ctx
    const now = ctx.currentTime
    // Each cue has its own output. Fade out even notes already scheduled on
    // the old cue, without touching the engine or the countdown.
    if (this.mix) this.mix.gain.setTargetAtTime(0, now, 0.03)
    this.recording?.stop(now + 0.15)
    this.recording = null
    this.mix = ctx.createGain()
    this.mix.connect(this.output)
    this.song = song
    this.mix.gain.value = song.gain ?? 0.71
    const { bpm, steps, beats = 4, echo = [3, racing ? 0.18 : 0.29] } = song
    this.rate = 1
    this.tick = 60 * beats / (bpm * steps)
    this.step = Math.ceil(elapsed / this.tick)
    if (song.file) return this.playRecording(song, this.mix)
    this.lead = ctx.createGain()
    this.lead.connect(this.mix)
    const delay = ctx.createDelay()
    this.echo = delay.delayTime
    delay.delayTime.value = echo[0] * this.tick
    const back = ctx.createGain()
    back.gain.value = echo[1]
    const pan = ctx.createStereoPanner()
    pan.pan.value = 0.52
    this.lead.connect(delay).connect(back).connect(pan).connect(this.mix)
  }

  // Both M87 arrangements are sequenced live. Pivot the tempo at the
  // current fractional beat, keeping the already scheduled notes intact.
  setRate(rate) {
    if (this.rate === rate || !this.song || this.song.file) return
    const now = this.ctx.currentTime
    const beat = (now - this.origin) / this.tick
    this.tick *= this.rate / rate
    this.origin = now - beat * this.tick
    this.rate = rate
    this.echo.setTargetAtTime((this.song.echo?.[0] ?? 3) * this.tick, now, 0.045)
  }

  async playRecording(song, mix) {
    const ctx = this.ctx
    try {
      const buffer = await decodeAudio(ctx, song.file + '.mp3')
      // The driver may have switched mixes or finished while the file loaded.
      if (mix !== this.mix) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(mix)
      const when = Math.max(this.origin, ctx.currentTime)
      source.start(when, (when - this.origin) % buffer.duration)
      this.recording = source
    } catch (error) {
      if (mix !== this.mix) return
      console.warn('Cannot play ' + song.title + ', using ' + song.fallback.title, error)
      this.startCue(song.fallback, true, ctx.currentTime - this.origin)
    }
  }

  note(t, voice, midi, ticks, level, target = this.mix, cents = 0) {
    const osc = this.ctx.createOscillator()
    const envelope = this.ctx.createGain()
    const volume = envelope.gain
    const length = this.tick * ticks
    const timbre = voices[voice]
    const attack = Math.min(timbre?.[0] ?? 0.018, length * 0.45)
    if (timbre) {
      // Create only the waveforms used in this player's races.
      this.waves[voice] ??= this.ctx.createPeriodicWave(new Float32Array(timbre.length - 1),
        Float32Array.of(0, ...timbre.slice(2)))
      osc.setPeriodicWave(this.waves[voice])
    } else osc.type = voice
    osc.frequency.value = pitch(midi) * this.rate
    osc.detune.value = cents
    // A slightly inharmonic metallic attack that closes down to a growl.
    // Open the sidebands again on the tail of longer bass notes.
    if (voice === 'fm') {
      const mod = this.ctx.createOscillator()
      const depth = this.ctx.createGain()
      const hz = pitch(midi) * this.rate
      mod.frequency.value = hz * 3.023
      depth.gain.setValueAtTime(hz * 13, t)
      depth.gain.exponentialRampToValueAtTime(hz * 0.65, t + length * 0.48)
      if (ticks >= 3) depth.gain.exponentialRampToValueAtTime(hz * 8, t + length * 0.94)
      mod.connect(depth).connect(osc.frequency)
      mod.start(t)
      mod.stop(t + length)
    }
    if (voice === 'siren') {
      osc.detune.setValueAtTime(cents + 100, t)
      osc.detune.linearRampToValueAtTime(cents, t + length * 0.67)
      osc.detune.linearRampToValueAtTime(cents - 12, t + length)
    }
    // Let the two oscillators beat against each other. A short bend
    // scoops into the lead, while the bass holds its center pitch.
    if (voice === 'stack' || voice === 'reese') {
      const spread = voice === 'stack' ? 8 : 15
      const twin = this.ctx.createOscillator()
      twin.setPeriodicWave(this.waves[voice])
      twin.frequency.value = osc.frequency.value
      twin.detune.value = cents + spread
      osc.detune.value = cents - spread
      if (voice === 'stack' && ticks >= 2) {
        osc.detune.setValueAtTime(cents - 105, t)
        osc.detune.linearRampToValueAtTime(cents - spread, t + 0.047)
      }
      level *= 0.56
      twin.connect(envelope)
      twin.start(t)
      twin.stop(t + length)
    }
    if (voice === 'brass' && ticks >= 3) {
      osc.detune.setValueAtTime(cents - 34, t)
      osc.detune.linearRampToValueAtTime(cents, t + 0.034)
    }
    if (voice === 'twang' && ticks >= 4) {
      osc.detune.setValueAtTime(cents - 98, t)
      osc.detune.linearRampToValueAtTime(cents + 9, t + 0.074)
      osc.detune.linearRampToValueAtTime(cents, t + 0.135)
    }
    volume.setValueAtTime(0, t)
    volume.linearRampToValueAtTime(level, t + attack)
    const sustain = timbre?.[1] ?? 0.53
    volume.exponentialRampToValueAtTime(level * sustain, t + length * 0.84)
    volume.linearRampToValueAtTime(0, t + length)
    if (voice === 'acid') {
      const filter = this.ctx.createBiquadFilter()
      filter.Q.value = 6
      filter.frequency.setValueAtTime(pitch(midi) * 11, t)
      filter.frequency.exponentialRampToValueAtTime(pitch(midi) * 1.6, t + length * 0.81)
      osc.connect(filter).connect(envelope)
    } else osc.connect(envelope)
    envelope.connect(target)
    osc.start(t)
    osc.stop(t + length)
  }

  chord(t, voice, notes, ticks, level) {
    for (const midi of notes) this.note(t, voice, midi, ticks, level)
  }

  hit(t, name, level, rate = 1) {
    const source = this.ctx.createBufferSource()
    const gain = this.ctx.createGain()
    gain.gain.value = level * (this.song === lobby ? 1 : raceDrums[name] ?? 1)
    if (typeof name === 'number') this.kit[name] ??= this.kit.knock(name)
    source.buffer = this.kit[name]
    source.playbackRate.value = rate * this.rate
    source.connect(gain).connect(this.mix)
    source.start(t)
  }

  waiting(t, bar, n, chord, line) {
    const [root, low, middle, high] = chord
    const sparse = (bar >= 8 && bar < 12) || bar >= 28
    if (n === 0 || (n === 10 && !sparse)) this.hit(t, 'kick', n ? 0.16 : 0.27, 1.09)
    if (n === 8) this.hit(t, 'snare', 0.069, 0.88)
    if (n % 4 === 2 && !sparse) this.hit(t, 'hat', n === 6 ? 0.064 : 0.036, 0.83)
    if (n === 0 || n === 6 || n === 10 || (n === 14 && bar % 2 && !sparse)) {
      this.note(t, 'pluck', root + (n === 6 ? 12 : n === 14 ? 7 : 0), n === 0 ? 6 : 3.5, n === 0 ? 0.25 : 0.15)
    }
    if (n === 1) {
      this.note(t, 'triangle', low, 14, 0.045)
      this.note(t, 'triangle', middle, 13, 0.042, this.mix, -5)
    }
    if (n === 7 || (n === 13 && bar % 2)) this.note(t, 'pluck', (n === 7 ? high : middle) + 12, 2, 0.029, this.lead)
    for (const [at, midi, length] of line) {
      if (n === at) this.note(t, 'reed', midi, length, 0.092, this.lead)
    }
  }

  sprint(t, bar, n, chord, line) {
    const [root, low, middle, high] = chord
    const half = bar >= 32 && bar < 36
    const lift = bar >= 48 || (bar >= 24 && bar < 32)
    const fill = bar % 8 === 7 && n >= 12
    if (n === 0 && bar % 8 === 0) this.hit(t, 'wash', 0.088)
    if (n % 4 === 0 && (!half || n === 0 || n === 12)) this.hit(t, 'kick', 0.45)
    if (lift && (n === 7 || (bar % 2 && n === 15))) this.hit(t, 'kick', 0.19, 1.12)
    if (half ? n === 8 : n === 4 || n === 12) this.hit(t, 'snare', 0.25)
    if (fill && n !== 12) this.hit(t, 'snare', (n - 11) * 0.039, 1.08 + 0.05 * (n - 12))
    if (n % 4 === 2) this.hit(t, 'hat', 0.105, 0.68)
    else if (!half && (n % 2 === 0 || (lift && n % 4 === 3))) this.hit(t, 'hat', 0.045, 1.12)
    if (!fill) {
      if (n % 4 === 2) this.hit(t, root, 0.29)
      if ((n % 4 === 1 && !half) || (half && n % 4 === 0)) this.note(t, 'pulse', root + 12, 0.87, 0.116)
      if (n === 0 || n === 6 || n === 12) {
        this.note(t, 'brass', low, 3.8, 0.07)
        this.note(t, 'pulse', middle, 3.8, 0.06, this.mix, 6)
      }
      if (lift && n % 2 === 1) {
        const arp = [low, middle, high, middle][(n >> 1) % 4]
        this.note(t, 'pluck', arp + 12, 1.25, 0.042)
        if (n === 7 || n === 15) this.note(t, 'growl', root + 11, 0.92, 0.096)
      }
    }
    for (const [at, midi, length] of line) {
      if (at !== n) continue
      this.note(t, half ? 'reed' : 'brass', midi, length, 0.116, this.lead)
      this.note(t, 'pulse', midi - 12, length, 0.089, this.lead, -6)
      if (!half) this.note(t, 'pulse', midi, length, lift ? 0.088 : 0.065, this.lead, 9)
    }
  }

  schedule(now = this.ctx.currentTime) {
    // Skip missed notes instead of playing a backlog after a hidden tab.
    this.step = Math.max(this.step, Math.ceil((now - this.origin) / this.tick))
    while (this.origin + this.step * this.tick < now + 0.24) {
      // Recorded cues only need the synthesized countdown.
      if (this.song.file && this.step >= 0) return
      const t = this.origin + this.step * this.tick
      const step = this.step++
      if (step < 0) {
        if (step % 4 === 0) this.hit(t, 'kick', 0.16)
        if (step >= -8 && step !== -1) this.hit(t, 'snare', 0.17 + step * 0.018, 1.3 + step * 0.06)
        continue
      }
      const { steps, bars } = this.song
      const bar = Math.floor(step / steps) % bars.length
      const [chord, line] = this.song.bars[bar]
      const n = step % steps
      if (this.song === race) this.sprint(t, bar, n, chord, line)
      else if (this.song === lobby) this.waiting(t, bar, n, chord, line)
      else this.song.play(this, t, bar, n, chord, line)
    }
  }
}
