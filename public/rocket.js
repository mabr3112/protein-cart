// One sound per jet, in the same order as race.js.
export const rockets = [
  { name: 'Atlas + Ratchet', file: 'atlas-ratchet' }, // Ion Comet
  { name: 'Quasar', file: 'quasar' },                 // Solar Flare
  { name: 'Twin Coils', file: 'twin-coils' },         // Plasma Twin
  { name: 'Maglev', file: 'maglev' },                 // Vortex Ring
  { name: 'Bit Rocket', file: 'bit-rocket' },         // Pulse Trio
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

export async function loadRocket(ctx, file) {
  const response = await fetch(new URL('./assets/rockets/' + file + '.mp3', import.meta.url))
  if (!response.ok) throw new Error(file + ' returned HTTP ' + response.status)
  return prepareRocket(await ctx.decodeAudioData(await response.arrayBuffer()))
}
