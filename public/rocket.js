// Steady loops and their auditioned playback rates at idle and full throttle.
const bigBlock = { name: 'Big Block', file: '01-big-block', min: 0.57, max: 1.52 }
const singularity = { name: 'Singularity', file: '02-singularity', min: 0.74, max: 1.58 }
const earthmover = { name: 'Earthmover', file: '04-earthmover', min: 0.69, max: 1.36 }

// Boost and motor pairings in the same order as race.js.
export const rockets = [
  { name: 'Atlas + Ratchet', file: 'atlas-ratchet', motor: bigBlock }, // Ion Comet
  { name: 'Quasar', file: 'quasar', motor: bigBlock },                 // Solar Flare
  { name: 'Twin Coils', file: 'twin-coils', motor: singularity },      // Plasma Twin
  { name: 'Maglev', file: 'maglev', motor: earthmover },               // Vortex Ring
  { name: 'Bit Rocket', file: 'bit-rocket', motor: singularity },      // Pulse Trio
  { name: 'Backfire', file: 'backfire', motor: earthmover },           // Ironclad
]

// Keep the attack and shutdown outside the loop. Crossfade the last 90 ms
// of sustained thrust into the samples immediately before the loop starts.
export function prepareRocket(buffer) {
  const rate = buffer.sampleRate
  const start = Math.round(0.52 * rate)
  const end = Math.round(1.26 * rate)
  const fade = Math.round(0.09 * rate)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < fade; i++) {
      const angle = Math.PI / 2 * (i + 1) / fade
      data[end - fade + i] = data[end - fade + i] * Math.cos(angle) + data[start - fade + i] * Math.sin(angle)
    }
  }
  return { buffer, loopStart: start / rate, loopEnd: end / rate }
}
