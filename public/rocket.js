// Same order as the jets in race.js. Frequencies are in Hz. Keep the low
// pressure wave centered and spread only the upper burner tones in stereo.
const burners = [
  { bass: 52, ring: 1080, glass: 0.14, rasp: 0.36, split: 1.51 }, // Ion Comet
  { bass: 43, ring:  330, glass: 0.09, rasp: 0.63, split: 1.98 }, // Solar Flare
  { bass: 62, ring:  810, glass: 0.17, rasp: 0.29, split: 1.018 }, // Plasma Twin
  { bass: 47, ring:  520, glass: 0.12, rasp: 0.48, split: 1.42 }, // Vortex Ring
  { bass: 58, ring:  690, glass: 0.11, rasp: 0.52, split: 1.67 }, // Pulse Trio
]
const tau = 2 * Math.PI
const { sin, exp, tanh } = Math

// Bake the ignition and the looping burn together once per equipped jet.
// The drop at ignition runs against the rising pitch of the turbine.
export function rocketBuffer(ctx, jet) {
  const { bass, ring, glass, rasp, split } = burners[jet]
  const rate = ctx.sampleRate
  const head = Math.round(0.48 * rate), fade = Math.round(0.08 * rate)
  const length = head + Math.round(1.5 * rate)
  const buffer = ctx.createBuffer(2, length, rate)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  const step = tau / rate
  const slow = 1 - exp(-step * 46), fast = 1 - exp(-step * 670)
  let flutter = 0, grit = 0, phase = 0, whine = 0
  for (let i = 0; i < length; i++) {
    const t = i / rate
    const attack = exp(-t * 13)
    const rotor = sin(tau * 4 * t)
    // Turbulence modulates the oscillators. No broadband noise in the mix.
    flutter += (Math.random() * 2 - 1 - flutter) * slow
    grit += (Math.random() * 2 - 1 - grit) * fast
    const spool = 1 + 0.36 * attack - 0.75 * exp(-t * 36)
    const sweep = jet === 3 ? 0.21 * rotor : 0.02 * sin(tau * 7 * t)
    phase += step * bass * (spool + 0.68 * flutter + sweep * 0.45)
    whine += step * ring * (spool + sweep + 0.26 * flutter)

    const pressure = sin(phase) + 0.49 * sin(phase * 2 + 0.37) + 0.26 * sin(phase * 3)
    const rip = sin(phase * 3.91 + 2.8 * sin(phase * 0.76) + 5 * grit)
    const flame = tanh(pressure + rasp * (rip + 1.9 * grit + 3 * flutter))
    const twin = jet === 2 ? 0.29 * sin(phase * 1.07) : 0
    const pulse = jet === 4 ? 0.76 + 0.27 * sin(tau * 12 * t) + 0.13 * rotor : 1
    const body = pulse * (0.62 * flame + 0.23 * pressure + twin)
    const thump = sin(tau * (bass * t + 3.9 * (1 - exp(-t * 54)))) * exp(-t * 10)
    const core = body * (1 - 0.6 * attack) + 1.23 * thump
    const shine = glass * (0.72 + 1.8 * attack) * pulse
    const a = sin(whine + 0.63 * sin(phase * 2.1) + 2 * grit)
    const b = sin(whine * split + 0.54 * sin(phase * 1.7) - 2 * grit)
    const level = Math.min(1, t * 600)
    left[i] = level * tanh(core + shine * (a + 0.42 * b))
    right[i] = level * tanh(core + shine * (b + 0.42 * a))
  }

  // Blend into the samples immediately preceding the loop start, so the
  // first pass is continuous and long boosts never retrigger the thump.
  for (const channel of [left, right]) {
    for (let i = 0; i < fade; i++) {
      const end = length - fade + i
      channel[end] += (channel[head - fade + i] - channel[end]) * (i + 1) / fade
    }
  }
  return { buffer, loopStart: head / rate }
}
