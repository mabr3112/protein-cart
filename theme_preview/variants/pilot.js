import { AIR_TIME, KEY, lateral } from '../../public/race.js'

// The demonstration uses the normal steering and jump buttons.
export function demoKeys({ track, time }, p, preview = track.preview) {
  const { crest, cuts } = preview
  const look = 12 + p.v * 0.14
  const bend = track.turn(p.d, p.d + look, p.x)
  const turn = crest ? crest.phase(p.d) / 14 : 0
  let lane = turn > 0.84 && turn < 3.14 ? -9 : turn >= 3.14 && turn < 4.1 ? -2 : 0
  if (!track.preview) lane = track.section(p.d + look).offset
  if (crest) lane += crest.spikeAhead(p.d, lane, look * 2.4, time, p.v * Math.cos(p.yaw)) ?? 0
  const error = Math.atan2(lateral(track, p.d, p.x, lane), look) + bend * 0.5 - p.yaw - p.turn * 0.05
  let keys = KEY.GAS
  if (Math.abs(error) > 0.008) keys |= error > 0 ? KEY.RIGHT : KEY.LEFT
  if (!p.recovery && cuts?.some(c => c.hole && c.d > p.d && c.d - p.d <= p.v * AIR_TIME * 0.49)) {
    keys |= KEY.JUMP
  }
  return keys
}
