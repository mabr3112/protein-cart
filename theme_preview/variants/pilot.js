import { AIR_TIME, KEY, lateral } from '../../public/race.js'
import { branchLane } from '../../public/orchid.js'
import { lavaLane } from '../../public/caldera.js'
import { iceLane } from '../../public/ice.js'
import { polysomeAhead } from '../../public/polysome.js'

// The demonstration uses the normal steering and jump buttons.
export function demoKeys(race, p, preview = race.track.preview) {
  const { track, time } = race
  const { crest, cuts } = preview
  const look = 12 + p.v * 0.14
  const bend = track.turn(p.d, p.d + look, p.x)
  const turn = crest ? crest.phase(p.d) / 14 : 0
  let lane = turn > 0.84 && turn < 3.14 ? -9 : turn >= 3.14 && turn < 4.1 ? -2 : 0
  // Hold the right shoulder past both centre walls in the ice trial.
  if (track.theme.ice && crest && turn < 2) lane = crest.radius
  if (!track.preview) lane = track.section(p.d + look).offset
  if (track.polysome) lane += polysomeAhead(race, p, lane, p.v * Math.cos(p.yaw))?.shift ?? 0
  else if (crest) lane += crest.spikeAhead(p.d, lane, look * 2.4, time, p.v * Math.cos(p.yaw)) ?? 0
  lane = branchLane(race, p, lane, 1.5) ?? lane
  lane = lavaLane(race, p, lane) ?? lane
  lane = iceLane(race, p, lane, 4) ?? lane
  const error = Math.atan2(lateral(track, p.d, p.x, lane), look) + bend * 0.5 - p.yaw - p.turn * 0.05
  let keys = KEY.GAS
  if (Math.abs(error) > 0.008) keys |= error > 0 ? KEY.RIGHT : KEY.LEFT
  // A wide dodge between two trees can cross a chipped edge. Jump it
  // if the kart's projected line goes through the missing pavement.
  const forward = p.v * Math.cos(p.yaw)
  const reach = forward * AIR_TIME * 0.49
  if (!p.recovery && forward > 0 && cuts?.some(c => {
    if (c.hole) return c.d > p.d && c.d - p.d <= reach
    // A kart steering back in can still clip the near lip. Project the
    // crossing time at each broken edge vertex, including the next step.
    for (let d = Math.max(c.start, p.d); d < c.end && d <= p.d + reach; d += track.step) {
      if (preview.missing(d, p.x + p.vx * (d - p.d) / forward)) return true
    }
    return false
  })) keys |= KEY.JUMP
  return keys
}
