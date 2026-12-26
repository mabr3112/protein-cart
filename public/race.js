import { racerModel } from './rivals.js'
export { cars, colors } from './rivals.js'
import { clamp, EDGE_LIMIT, EXIT_APPROACH, LIPID_RADIUS, smooth, wrap } from './track.js'
import { AUTO_TIME, BOX_RESPAWN, BOX_START, GRAVITY_FACTOR, GRAVITY_TIME, MEGA_COST, MEGA_HITBOX,
  MEGA_STUN, MEGA_TIME, rollReward, SHOT_SPEEDS, TELE_DIVE, TELE_HOVER, TELE_STUN, TELE_WINDOW } from './items.js'

export const STEP = 1 / 60
export const COUNTDOWN = 3
export const FLYOVER = 5.5
export const FINISH_FLIGHT = 1.65
// After crossing, keep the line speed and accelerate along the last tangent.
// The HUD and the renderer share this motion without extending race distance.
export function finishSpeed(p, age) {
  return Math.max(45, p.v) + 110 * Math.max(0, age)
}

export const KEY = { GAS: 1, BRAKE: 2, LEFT: 4, RIGHT: 8, BOOST: 16, JUMP: 32, FIRE: 64, DRIFT: 128, DROP: 256 }
export const KEY_MASK = Object.values(KEY).reduce((a, b) => a | b)
export const MAX_AMMO = 7
export const MAX_LIPIDS = 3
const SLICK_LIFE = 10
const DROP_INTERVAL = 0.8
export const MAX_PLAYERS = 8
export const KART_SCALE = 0.578 * 0.85
const HULL_WIDTH = 3.55 * KART_SCALE
// The recovery margin is a property of the road, independent of hull size.
const EDGE_SUPPORT = 1.2
const EDGE_GRACE = 0.32
const RETURN_GRACE = 0.12
export const SHOT_SPEED = SHOT_SPEEDS.oxygen
// Each buffer takes the same time to refill on a given protein.
export const BOOST_UNIT = 10 / STEP
export const refillSeconds = car => 4 * BOOST_UNIT * STEP / car.regen
export const DRAFT_DELAY = 3
export const DRAFT_TAIL = 1.5
export const DRIFT_LENGTH = 22
export const LONG_DRIFT = DRIFT_LENGTH * 4
export const DRIFT_TIME = 0.64
const DRIFT_THRUST = 14
export const driftStage = distance => distance >= LONG_DRIFT ? 2 : distance >= DRIFT_LENGTH ? 1 : 0
// One metre around a helix for every two metres down its axis at full lock.
export const HELIX_YAW = Math.atan(0.5)
const PICKUP_BOOST = 20
// For a symmetric ballistic arc, gravity = 8 × height / airtime².
export const JUMP_HEIGHT = 3.9
const GRAVITY = 1.5 * (8 * 3.25 / 0.8 ** 2)
export const AIR_TIME = Math.sqrt(8 * JUMP_HEIGHT / GRAVITY)
const TAKEOFF_SPEED = GRAVITY * AIR_TIME / 2
const JUMP_BUFFER = 0.15
// Even at 1.4 g the peak (2.79 m) clears a Hard proline with good timing.
const gravity = p => GRAVITY * (p.gravity > 0 ? GRAVITY_FACTOR : 1)
export const jumpTime = p => 2 * TAKEOFF_SPEED / gravity(p)
const HOP_TIME = 0.42
const pickupHeight = { pad: 0.48, lipid: 0.48, oxygen: 2.45, sugar: 3.15, atp: 3.35, lipidPickup: 2.2, box: 2.45 }

// Aim halfway through "2". Both edges still earn a quarter of the
// maximum bonus. Keep the neutral and late thresholds at 0.75 and 0.5 s.
export function launchPower(remaining) {
  if (remaining > 2) return -1
  if (remaining >= 1) return 1 - 1.5 * Math.abs(remaining - 1.5)
  if (remaining >= 0.75) return remaining - 0.75
  return Math.max(-1, (remaining - 0.75) * 4)
}

// On the symmetric timing ramp, both 1.4 and 1.6 seconds score 85%.
// Use the original first tap, including both boundary ticks at 60 Hz.
export const perfectLaunch = power => power >= 0.85 - 1e-8

function driftBoost(p, stage) {
  p.mini = DRIFT_TIME
  p.miniStage = stage
}

function altitude(p) {
  return Math.max(0, p.jump * ((p.landingSpeed ?? TAKEOFF_SPEED) - gravity(p) * p.jump / 2))
}

export function jumpHeight(p) {
  if (p.stun) {
    // Keep the entire loss of control airborne, even for an impact
    // partway through a jump. The last instant is exactly road level.
    const remaining = p.stun / p.stunDuration
    return remaining * (p.stunLift + 4 * 7.4 * (1 - remaining))
  }
  const hop = p.hop / HOP_TIME
  return altitude(p) + 1.25 * 4 * hop * (1 - hop)
}

// Keep height and velocity continuous if a pulse starts or ends in midair.
// The remaining flight time also drives the landing input window.
function setGravity(p, seconds) {
  if (p.jump && !!p.gravity !== !!seconds) {
    const height = altitude(p)
    const velocity = gravity(p) * p.jump - p.landingSpeed
    p.gravity = seconds
    p.landingSpeed = Math.sqrt(velocity ** 2 + 2 * gravity(p) * height)
    p.recovery = p.jump = (velocity + p.landingSpeed) / gravity(p)
  } else p.gravity = seconds
}
export const jets = [
  { name: 'Ion Comet', color: '#34e6ff', speed: 1, handling: 1, acceleration: 1 },
  { name: 'Solar Flare', color: '#ff8b38', speed: 1.06, handling: 0.85, acceleration: 1 },
  { name: 'Plasma Twin', color: '#fa65ff', speed: 0.94, handling: 1.17, acceleration: 1 },
  { name: 'Vortex Ring', color: '#45ffbc', speed: 0.97, handling: 1.08, acceleration: 1.06 },
  { name: 'Pulse Trio', color: '#ffda49', speed: 1.03, handling: 0.93, acceleration: 1 },
]
export const buffers = [
  { name: 'Phosphate', molecule: 'PO4', color: '#38deff', strength: 24, duration: 1, bars: 4,
    ph: '5.8–8.0', note: 'Phosphate ions pick up or release protons to keep pH near neutral.',
    tip: 'A balanced burst for overtaking on the way out of a bend.' },
  { name: 'HEPES', molecule: 'EPE', color: '#ff8431', strength: 34, duration: 0.85, bars: 3,
    ph: '6.8–8.2', note: 'HEPES buffers near neutral pH. The two blue atoms in its ring are nitrogen.',
    tip: 'The strongest kick. Save a cell for a close pass or a shove.' },
  { name: 'MOPS', molecule: 'MPO', color: '#74ff6b', strength: 16, duration: 1.1, bars: 5,
    ph: '6.5–7.9', note: 'MOPS has one more carbon than MES and keeps pH steady closer to neutral.',
    tip: 'Five gentle boosts let you keep your line through turns.' },
  { name: 'TRIS', molecule: 'TRS', color: '#f16aff', strength: 19, duration: 1.35, bars: 4,
    ph: '7.0–9.0', note: 'Tris buffers mildly alkaline solutions. Its pH drops as it warms.',
    tip: 'Four long, steady boosts help you build speed after a hit.' },
  { name: 'MES', molecule: 'MES', color: '#ff5386', strength: 21, duration: 0.85, bars: 5,
    ph: '5.5–6.7', note: 'MES buffers mildly acidic solutions. Its ring contains one oxygen and one nitrogen.',
    tip: 'Five quick bursts. Tap between bends to avoid overshooting.' },
  { name: 'Citrate', molecule: 'CIT', color: '#ffdf49', strength: 22, duration: 1.45, bars: 3,
    ph: '3.0–6.2', note: 'Citric acid and citrate resist pH changes across a wide acidic range.',
    tip: 'The longest burn. Line up a straight before spending a cell.' },
]
export const difficulties = [
  { name: 'Easy', speed: 0.82 },
  { name: 'Medium', speed: 0.89 },
  { name: 'Hard', speed: 1.02 },
]
export const raceSpeeds = [
  { name: 'Slow', factor: 0.7 },
  { name: 'Medium', factor: 1 },
  { name: 'Fast', factor: 1.3 },
]
export const DEFAULT_RACE_SPEED = 1
export const defaultTuning = Object.freeze({ inertia: 100, speed: 100, handling: 100 })
export const TUNING_LIMITS = Object.freeze({ min: 25, max: 200 })

export function validTuning(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === 3 && Object.keys(defaultTuning).every(key =>
      Number.isInteger(value[key]) && value[key] >= TUNING_LIMITS.min && value[key] <= TUNING_LIMITS.max)
}

export function newDriver(entry, x, d, speedFactor = 1) {
  return {
    jet: 0, buffer: 0, difficulty: 1, ...entry, speedFactor, tuning: defaultTuning, d, x, v: 0, vx: 0, keys: 0, fire: false,
    yaw: 0, turn: 0, pace: 1, drift: 0, driftSide: 0, mini: 0, miniStage: 0, hop: 0,
    ammo: 0, incoming: 0, charge: BOOST_UNIT, kick: 0, pad: 0, boosting: 0, boostTap: false, cooldown: 0,
    lipids: 0, dropTap: false, nextDrop: 0,
    inventory: [], fireHold: 0, megaIncoming: 0, stun: 0, stunDuration: 0, stunLift: 0,
    iptg: 0, auto: 0, boostPressed: false,
    barrier: 0, blocks: 0, weak: false, sulfur: 0,
    followId: null, followTime: 0, draftSource: null, draft: 0,
    startPower: null, startTime: 0, hit: 0, slip: 0, edge: 0, fall: 0, shield: 0, finish: 0,
    jump: 0, jumpTap: false, recovery: 0, gravity: 0, landingSpeed: TAKEOFF_SPEED, shove: 0,
  }
}

export function turbo(p) {
  return p.auto > 0 || p.boosting > 0 || p.kick > 0 || p.pad > 0 || p.mini > 0 || (p.startTime > 0 && p.startPower > 0)
}

// One intensity drives the sound and exhaust. Overlapping boosts share
// the same motor, with the strongest taking precedence.
const strongestBuffer = Math.max(...buffers.map(buffer => buffer.strength))
export function boostLevel(p, time) {
  if (p.finish) return time === undefined ? 0 : smooth(0.85 * FINISH_FLIGHT, 0.25, time - p.finish)
  if (p.auto) return 1
  return Math.max(p.startTime > 0 ? p.startPower : 0, p.boosting ? buffers[p.buffer].strength / strongestBuffer : 0,
    p.kick ? 0.9 : 0, p.pad ? 0.7 : 0, p.mini ? (p.miniStage === 2 ? 1 : 0.5) : 0)
}

function speedScale(p) {
  return p.speedFactor * p.pace * (p.bot ? difficulties[p.difficulty].speed : 1)
}

export function topSpeed(p) {
  return racerModel(p).top * jets[p.jet].speed * speedScale(p) * (p.draft ? 1.1 : 1)
}

// Latch even a short tap between ticks, but ignore held-key network repeats.
export function setKeys(p, keys) {
  if ((p.keys & KEY.FIRE) && !(keys & KEY.FIRE) && !p.fall && !p.stun) p.fire = true
  if ((keys & KEY.BOOST) && !(p.keys & KEY.BOOST) && !p.fall) p.boostTap = true
  if ((keys & KEY.JUMP) && !(p.keys & KEY.JUMP) && !p.fall && !p.stun &&
      Math.max(p.jump, p.hop) <= JUMP_BUFFER + 1e-8) p.jumpTap = true
  if ((keys & KEY.DROP) && !(p.keys & KEY.DROP) && !p.fall) p.dropTap = true
  p.keys = keys
}

// Losing focus or a connection must not count as a deliberate drift release.
export function releaseControls(p) {
  p.keys = p.drift = p.driftSide = p.fireHold = 0
  p.boostTap = p.jumpTap = p.dropTap = p.fire = false
}

export function lateral(track, d, from, to) {
  const seg = track.section(d)
  return seg.tube === 1 ? wrap(to - from, seg.radius) : to - from
}

function clearDraft(p) {
  p.followId = p.draftSource = null
  p.followTime = p.draft = 0
}

// Use distance along the road so nearby parts of a folded protein can't
// tow each other. Keep the same target even if a third kart cuts in.
function updateDraft(p, racers, track) {
  if (p.finish || p.fall || p.stun) return clearDraft(p)
  let leader = null
  const minSpeed = 8 * p.speedFactor
  if (p.v >= minSpeed) {
    for (const q of racers) {
      const gap = q.d - p.d
      if (gap <= 0 || gap > 36 || q.v < minSpeed || q.finish || q.fall || q.stun) continue
      if (Math.abs(lateral(track, p.d, p.x, q.x)) > 3) continue
      if (q.id === p.followId) {
        leader = q
        break
      }
      if (!leader || q.d < leader.d) leader = q
    }
  }
  if (!leader || p.followId !== leader.id) {
    p.followTime = 0
    p.followId = leader ? leader.id : null
  }
  if (leader) {
    p.followTime += STEP
    if (p.followTime >= DRAFT_DELAY - 1e-8 || (p.draft && leader.id === p.draftSource)) {
      p.followTime = DRAFT_DELAY
      p.draftSource = leader.id
      p.draft = DRAFT_TAIL
      return
    }
  }
  p.draft = p.draft > STEP + 1e-8 ? p.draft - STEP : 0
  if (!p.draft) p.draftSource = null
}

// Keep lateral coordinates on the road as it unrolls. Shots travel on the
// same surface as drivers, including across a tunnel seam or exit.
function onSurface(x, seg) {
  return seg.tube === 1 ? wrap(x, seg.radius) : x
}

// Carry the guided lanes onto the ribbon without pulling the far side
// back over the curb. A widening exit should never push a kart outwards.
function exitScale(track, from, to, seg) {
  if (!seg.helix || to <= seg.helix.end) return 1
  return Math.min(1, track.sample(to, 'exitSpan') / track.sample(from, 'exitSpan'))
}

// Blend into the limit as the ribbon curls up. At full lock on a cylinder
// at least 89% of the kart's speed still carries it down the course.
function yawLimit(seg) {
  return HELIX_YAW + (1.22 - HELIX_YAW) * Math.max(0, 1 - 2 * seg.tube)
}

// The wall absorbs sideways motion, but shouldn't automatically point the
// kart down the next bend. Limit the impact angle so it's easy to steer off.
function guardContact(p, track, from = p.d, previousX = p.x) {
  const guard = track.sample(p.d, 'guard')
  if (!guard) return
  // A kart that missed the exit approaches the new rail from outside.
  // It can still recover on its own during the usual edge grace period.
  const start = track.section(p.d).exitGuard
  if (start && (p.d < start ||
      Math.abs(previousX - track.sample(from, 'offset')) > track.sample(from, 'span') + EDGE_SUPPORT)) return
  const offset = track.sample(p.d, 'offset')
  const limit = track.sample(p.d, 'span') - HULL_WIDTH / 2 + (EDGE_LIMIT + HULL_WIDTH / 2) * (1 - guard) ** 2
  if (Math.abs(p.x - offset) <= limit) return
  const side = Math.sign(p.x - offset)
  p.x = offset + side * limit
  if (side * p.vx > 0) p.vx = 0
  if (side * p.shove > 0) p.shove = 0
  if (side * p.yaw > 0.28) p.yaw = side * 0.28
}

// Item shields are independent of the short recovery immunity (shield).
// Jumping a slick must never turn a three-hit shield into a weaker one.
function grantShield(p, weak) {
  if (weak && p.barrier && !p.weak) return false
  p.barrier = weak ? 5 : 10
  p.weak = weak
  p.blocks = weak ? 1 : 3
  return true
}

const tankCapacity = p => buffers[p.buffer].bars * BOOST_UNIT

// Instant rewards never take a slot or displace a carried item.
export function giveItem(p, kind) {
  if (kind === 'shield') grantShield(p, false)
  else if (kind === 'tank') p.charge += tankCapacity(p)
  else if (kind === 'heme') p.ammo += 3
  else if (kind === 'iptg') p.iptg = 20
  else if (kind === 'super') {
    p.auto = AUTO_TIME
    p.slip = p.hit = 0
  } else if (kind === 'sugar') {
    if (p.charge < tankCapacity(p)) p.charge = Math.min(tankCapacity(p), p.charge + BOOST_UNIT)
  } else {
    if (p.inventory.length === 2) p.inventory.shift()
    p.inventory.push({ kind, uses: kind === 'triple' ? 3 : 1 })
  }
}

function tickEffects(p, dt) {
  p.sulfur = p.sulfur > dt + 1e-8 ? p.sulfur - dt : 0
  if (p.gravity) setGravity(p, p.gravity > dt + 1e-8 ? p.gravity - dt : 0)
  p.iptg = p.iptg > dt + 1e-8 ? p.iptg - dt : 0
  p.auto = p.auto > dt + 1e-8 ? p.auto - dt : 0
  p.barrier = Math.max(0, p.barrier - dt)
  if (p.barrier < 1e-8) {
    p.barrier = p.blocks = 0
    p.weak = false
  }
}

// Follow the centreline even as a tube opens out. Bleed off extra speed
// just before handing the wheel back so a bend is safe on the last tick.
function autopilot(p, track, dt) {
  const speed = topSpeed(p) + 47 * p.speedFactor * Math.min(1, p.auto * 1.8)
  p.v += clamp(speed - p.v, -100 * dt * p.speedFactor, 150 * dt * p.speedFactor)
  const offset = track.sample(p.d, 'offset')
  const dx = lateral(track, p.d, offset, p.x)
  const d = p.d + dt * p.v
  p.x = track.sample(d, 'offset') + dx * Math.exp(-dt * 8) * exitScale(track, p.d, d, track.section(p.d))
  p.d = d
  p.turn = p.yaw = p.shove = p.vx = p.edge = p.slip = p.drift = p.driftSide = 0
  return track.section(p.d)
}

// Same motion for the authoritative world and short client prediction.
export function moveKart(p, track, dt) {
  const car = racerModel(p), jet = jets[p.jet]
  const buffer = buffers[p.buffer]
  const seg = track.section(p.d)
  const steer = Number(!!(p.keys & KEY.RIGHT)) - Number(!!(p.keys & KEY.LEFT))
  const gas = p.keys & KEY.GAS
  const brake = p.keys & KEY.BRAKE
  const automatic = p.auto > 1e-8
  const free = p.iptg > 1e-8
  tickEffects(p, dt)
  p.boostPressed = false
  if (p.stun > 0) {
    const remaining = dt - p.stun
    p.stun = remaining < -1e-8 ? -remaining : 0
    p.boostTap = p.jumpTap = false
    if (p.stun) return seg
    // Give held throttle traction on touchdown, including the fraction
    // of this simulation step that lies after the end of the tumble.
    if (gas && !brake) p.v = 18 * p.speedFactor
    if (remaining <= 0) return seg
    dt = remaining
  }
  p.fireHold = p.ammo >= MEGA_COST && (p.keys & KEY.FIRE) ? Math.min(MEGA_TIME, p.fireHold + dt) : 0

  p.kick = Math.max(0, p.kick - dt)
  p.pad = Math.max(0, p.pad - dt)
  p.hit = Math.max(0, p.hit - dt)
  p.slip = Math.max(0, p.slip - dt)
  p.cooldown = Math.max(0, p.cooldown - dt)
  // A fresh press in the last 150 ms waits for contact. Use only the
  // fraction of this tick after touchdown for the next launch.
  const groundedTime = Math.max(0, dt - Math.max(p.jump, p.hop))
  p.jump = p.jump > dt + 1e-8 ? p.jump - dt : 0
  p.hop = p.hop > dt + 1e-8 ? p.hop - dt : 0
  if (p.jumpTap && !p.jump && !p.hop) {
    p.landingSpeed = TAKEOFF_SPEED
    p.jump = jumpTime(p) - groundedTime
    p.jumpTap = false
  }
  p.recovery = Math.max(p.jump, p.hop)
  p.shield = Math.max(0, p.shield - dt)
  p.mini = Math.max(0, p.mini - dt)
  if (!p.mini) p.miniStage = 0
  p.boosting = Math.max(0, p.boosting - dt)
  if (p.boostTap && !brake && (free || p.charge >= BOOST_UNIT)) {
    p.boostPressed = true
    if (!free) p.charge -= BOOST_UNIT
    p.boosting = free ? Math.max(p.boosting, Math.min(buffer.duration, p.iptg)) : p.boosting + buffer.duration
  }
  if (free && !brake && (p.keys & KEY.BOOST)) p.boosting = Math.max(p.boosting, Math.min(0.1, p.iptg))
  p.boostTap = false
  const capacity = buffer.bars * BOOST_UNIT
  if (p.charge < capacity) {
    const charge = p.charge + dt / STEP * (buffer.bars / 4) * car.regen
    // Fractional sheet shares can leave a completed cell a few ulps short.
    const cell = Math.round(charge / BOOST_UNIT) * BOOST_UNIT
    p.charge = Math.min(capacity, Math.abs(charge - cell) < 1e-8 ? cell : charge)
  }
  if (automatic) return autopilot(p, track, dt)

  const canDrift = p.v >= 19 * p.speedFactor && !brake && !p.jump && !p.hop && !p.hit && !p.slip
  let wheel = steer
  if (canDrift && (p.keys & KEY.DRIFT) && (p.driftSide || steer)) {
    // Commit to the first direction until release. Countersteering opens
    // the arc, neutral sustains it and steering into it tightens the line.
    p.driftSide ||= steer
    wheel = p.driftSide * (!steer ? 0.31 : steer === p.driftSide ? 1.38 : 0.035)
    p.drift = Math.min(LONG_DRIFT, p.drift + p.v * dt)
  } else {
    if (canDrift && p.drift >= DRIFT_LENGTH) driftBoost(p, driftStage(p.drift))
    p.drift = p.driftSide = 0
  }
  const drift = p.mini ? DRIFT_THRUST * (p.miniStage === 2 ? 1.3 : 1) : 0
  const boostScale = speedScale(p)
  const pickup = p.pad ? PICKUP_BOOST * p.speedFactor : p.kick ? PICKUP_BOOST * boostScale : 0
  const boost = pickup + ((p.boosting ? buffer.strength : 0) + drift) * boostScale
  // The grid bonus is independent of buffer charge and normal boost taps.
  const launch = p.startTime > 0 ? p.startPower : 0
  if (p.startTime > 0) {
    p.startTime = Math.max(0, p.startTime - dt)
    if (!p.startTime) p.startPower = null
  }
  const cruise = topSpeed(p)
  const max = (cruise + boost + Math.max(0, launch) * PICKUP_BOOST * boostScale) * (p.hit > 0 ? 0.51 + car.protection : 1)
  // Change forward speed without speeding up the simulation clock, steering,
  // drift response, jump, shot flight or timed effects.
  const accelerationStep = dt * p.speedFactor
  if (brake) p.v = Math.max(0, p.v - accelerationStep * 45)
  else if (p.v > max) p.v = Math.max(max, p.v - accelerationStep * (p.hit > 0 ? 68 : 24))
  else if (gas || boost || launch > 0) {
    const thrust = car.launch * jet.acceleration * (1 + 0.8 * launch) * (p.draft ? 1.3 : 1)
    p.v = Math.min(max, p.v + accelerationStep * (thrust + (boost ? 32 : 0)))
  }
  else p.v = Math.max(0, p.v - accelerationStep * 13)

  // Keep the usual steering as boost starts. Above 110% of cruise, feed
  // half the extra speed into the turn rate and cap even stacked boosts.
  const surge = clamp((p.v / cruise - 1.1) / 2, 0, 0.25)
  // Apply the global cut equally to normal and drift steering. The live
  // settings tune wheel authority and the time it takes to respond separately.
  const inertia = 1.3 * p.tuning.inertia / 100
  const rate = 1.312 * 0.9 * (p.driftSide ? 0.95 : 0.64) * (p.tuning.handling / 100) *
    jet.handling * car.handling * (1 + surge) *
    Math.min(1, p.v / (12 * p.speedFactor)) * (p.slip ? 0.33 : p.jump ? 0.72 : 1)
  // Reversing the wheel takes the same time at any speed. Letting go
  // unwinds it faster without correcting the kart's heading.
  const previous = p.turn
  const easingOff = wheel * previous >= 0 && Math.abs(wheel) < Math.abs(previous)
  const response = (easingOff ? 30 : 17) / inertia
  p.turn += (wheel - previous) * (1 - Math.exp(-response * dt))
  // Integrate the eased wheel exactly, including partial prediction steps.
  const change = (wheel * dt + (previous - p.turn) / response) * rate
  const limit = yawLimit(seg)
  const startYaw = clamp(p.yaw, -limit, limit)
  const forward = p.v * Math.cos(clamp(startYaw + change / 2, -limit, limit))
  const nextD = p.d + forward * dt
  const next = track.section(nextD)
  const nextLimit = yawLimit(next)
  const relative = change - track.turn(p.d, nextD, p.x)
  p.yaw = clamp(startYaw + relative, -nextLimit, nextLimit)
  const target = p.v * Math.sin((startYaw + p.yaw) / 2)
  const grip = (p.slip ? 1.25 : p.driftSide ? 7.5 : p.jump ? 9 : 32) / inertia
  const travel = dt * Math.max(1, p.v / (car.top * jet.speed * p.speedFactor))
  p.vx += (target - p.vx) * (1 - Math.exp(-grip * travel))
  const from = p.d, previousX = p.x
  p.x += (p.vx + p.shove) * dt
  p.shove *= Math.max(0, 1 - 5.6 * dt)
  const scale = exitScale(track, p.d, nextD, seg)
  p.d = nextD
  p.x = onSurface(p.x, seg) * scale
  p.vx *= scale
  guardContact(p, track, from, previousX)
  return next
}

// Only the server can start a fall. Rounding and sub-frame integration
// otherwise let a browser signal a reset just as a driver recovers.
export function drive(p, track, dt) {
  const next = moveKart(p, track, dt)
  // Skim the curb while a wing is still over the road. A brief overshoot
  // gives the pilot time to countersteer without changing their heading.
  if (next.tube === 1 || p.jump || p.auto || p.stun) {
    p.edge = 0
    return
  }
  const side = p.x - track.sample(p.d, 'offset')
  const beyond = Math.abs(side) - track.sample(p.d, 'span')
  p.edge = beyond > EDGE_SUPPORT ? p.edge + dt : 0
  // Allow the slower wheel to finish a recovery only once the kart is
  // actually travelling back toward the road. Keep the same hard limit.
  const returning = side * (p.vx + p.shove) < 0
  if (beyond > EDGE_LIMIT || p.edge >= EDGE_GRACE + (returning ? RETURN_GRACE : 0)) {
    fall(p)
  }
}

function fall(p) {
  clearDraft(p)
  p.edge = 0
  p.fireHold = 0
  p.fall = 1.15
  p.kick = p.pad = p.slip = p.hit = p.v = p.shove = 0
  p.boosting = p.mini = p.miniStage = p.drift = p.driftSide = p.hop = p.jump = p.recovery = 0
  p.jumpTap = false
}

function botInput(p, race) {
  const { track, time, racers } = race
  const index = Math.abs(p.id)
  const seg = track.section(p.d)
  const look = 10 + p.v * 0.21
  const ahead = track.section(p.d + look)
  let goal = ahead.offset + Math.sin(time * 0.89 + 3.2 * index) * Math.min(3.2, ahead.width * 0.47)
  let best = -Infinity
  const forward = p.v * Math.cos(p.yaw)
  const air = jumpTime(p)
  let slick = Infinity, barrier = Infinity, sulfur
  for (let i = track.nextItem(p.d); i < track.items.length; i++) {
    const o = track.items[i]
    const gap = o.d - p.d
    if (gap < 1) continue
    if (gap > Math.max(70, (air + 0.25) * forward)) break
    if (o.kind === 'proline') {
      barrier = gap
      break
    }
    if (gap > 70) continue
    if (o.kind === 'sulfur') {
      sulfur ??= o
      continue
    }
    if (o.kind === 'lipid') {
      if (Math.abs(lateral(track, p.d, p.x, o.x)) < o.halfWidth + 1.35) slick = Math.min(slick, gap)
      continue
    }
    if (race.hidden.has(o.id)) continue
    // Each CPU follows its own racing line, leaving pickups to contest.
    if ((o.id * 31 + index * 19) % 13 < 5) continue
    const diff = lateral(track, p.d, p.x, o.x)
    const value = ({ oxygen: 2, sugar: 3, lipidPickup: 2, pad: 6, atp: 7, box: 10 })[o.kind] - Math.abs(diff) * 0.4 - gap * 0.035
    if (value > best && Math.abs(diff) < gap * 0.24 + 2.3 && (seg.tube === 1 || Math.abs(o.x) < ahead.width - 1)) {
      best = value
      goal = o.x
    }
  }
  for (const o of race.slicks) {
    const gap = o.d - p.d
    if (o.owner !== p.id && gap > 0 && gap < slick && Math.abs(lateral(track, o.d, p.x, o.x)) < LIPID_RADIUS + 1.35) slick = gap
  }
  // Save the jump for a full-width wall if a nearby slick would leave
  // too little time to land, recover and jump again.
  const evade = p.megaIncoming && p.megaIncoming < air / 2 + 0.05 && (index + Math.floor(time)) % 4 <= p.difficulty
  const reach = (air / 2 + 0.03) * forward
  p.jumpTap = !p.recovery && (evade || barrier < reach || (slick < reach && barrier === Infinity))
  if (sulfur && !p.barrier && sulfur.d - p.d < 14 + forward * 0.58 &&
      Math.abs(lateral(track, sulfur.d, goal, sulfur.x)) < sulfur.halfWidth + 1) {
    const side = sulfur.arc ? lateral(track, sulfur.d, sulfur.x, p.x) : ahead.offset - sulfur.x
    goal = sulfur.x + (side < 0 ? -1 : 1) * (sulfur.halfWidth + 1.4)
  }
  if (seg.tube < 1 && Math.abs(p.x - seg.offset) > seg.width - 1.8) goal = ahead.offset
  if (track.trackDifficulty && seg.helix && seg.helix.end - p.d < EXIT_APPROACH) goal = ahead.offset
  const dx = lateral(track, p.d, p.x, goal)
  const bend = track.turn(p.d, p.d + look, p.x)
  const aim = Math.atan2(dx, look) + bend * 0.44 - p.yaw - p.turn * 0.068
  p.keys = KEY.GAS
  if (Math.abs(aim) > 0.042) p.keys |= aim > 0 ? KEY.RIGHT : KEY.LEFT
  if (Math.abs(aim) > 0.27 && Math.abs(bend) > 0.28) p.keys |= KEY.DRIFT
  p.boostTap = (p.iptg || p.charge >= BOOST_UNIT) && !p.boosting && Math.max(p.kick, p.pad) < 0.2 && !p.hit &&
    p.v > 36 * p.speedFactor && seg.curve < 0.016 && Math.abs(p.x) < 4.5
  const target = racers.some(q => q.d > p.d && q.d - p.d < 83 && !q.finish &&
    Math.abs(lateral(track, p.d, p.x, q.x)) < 4)
  if (p.ammo >= MEGA_COST && (p.fireHold || target)) {
    if (p.fireHold < MEGA_TIME - 1e-8 || racers.some(q => !q.finish && q.d > p.d && q.d - p.d < 15)) p.keys |= KEY.FIRE
    else p.fire = true
  } else p.fire = p.ammo > 0 && !p.cooldown && target
  const item = p.inventory[0]?.kind
  if (!item || item === 'single' || item === 'triple') {
    p.dropTap = !!(item || p.lipids) && time >= p.nextDrop && (p.inventory.length > 1 ||
      racers.some(q => !q.finish && !q.fall && p.d - q.d > 7 && p.d - q.d < 68 &&
        Math.abs(lateral(track, p.d, p.x, q.x)) < LIPID_RADIUS))
  } else if (item === 'insulin') p.dropTap = target
  else if (item === 'tele') p.dropTap = racers.some(q => !q.finish && q.d > p.d)
  else p.dropTap = item === 'gravity' && racers.some(q => q !== p && !q.finish && !q.gravity)
}

const round = value => Math.round(value * 100) / 100

export class Race {
  constructor(track, entries, random = Math.random, raceSpeed = DEFAULT_RACE_SPEED) {
    this.track = track
    this.random = random
    this.tuning = defaultTuning
    this.baseSpeedFactor = this.speedFactor = raceSpeeds[raceSpeed].factor
    this.racers = entries.map((entry, i) => {
      // The right lane starts half a row behind the left lane.
      const { gridSlot = i, ...driver } = entry
      return newDriver(driver, gridSlot % 2 ? 2.6 : -2.6, -gridSlot * 3.25, this.speedFactor)
    })
    this.hidden = new Map()
    this.shots = []
    this.slicks = []
    this.contacts = new Set()
    this.events = []
    this.time = -COUNTDOWN - FLYOVER
    this.finishUntil = -Infinity
    this.nextPace = 5
    this.endAt = Math.max(240, track.length / (30 * this.speedFactor) + 30)
    this.shotId = 0
  }

  // Preserve the fraction of top speed and the direction of travel across
  // a live edit. Always start from the lobby preset, even after many edits.
  setTuning(tuning) {
    if (!validTuning(tuning)) return false
    const factor = this.baseSpeedFactor * (tuning.speed / 100)
    const ratio = factor / this.speedFactor
    this.tuning = Object.freeze({ ...tuning })
    for (const p of this.racers) {
      p.tuning = this.tuning
      p.speedFactor = factor
      p.v *= ratio
      p.vx *= ratio
    }
    if (factor !== this.speedFactor && !this.racers.some(p => p.finish)) {
      const last = Math.max(0, Math.min(...this.racers.map(p => p.d)))
      this.endAt = Math.max(240, Math.max(0, this.time) + (this.track.length - last) / (30 * factor) + 30)
    }
    this.speedFactor = factor
    return true
  }

  // Drop on the surface behind the tail. A barrel can open into a much
  // narrower ribbon in those few metres, so keep the same lane fraction.
  dropLipid(p, boxed = false) {
    if ((!boxed && !p.lipids) || this.time < p.nextDrop || p.fall || p.finish) return false
    const track = this.track, d = p.d - 3.8
    const span = track.sample(d, 'span')
    const lane = (p.x - track.sample(p.d, 'offset')) / track.sample(p.d, 'span')
    const x = track.section(d).tube === 1 ? onSurface(lane * span, track.section(d)) :
      track.sample(d, 'offset') + clamp(lane * span, LIPID_RADIUS - span, span - LIPID_RADIUS)
    this.slicks.push({ kind: 'lipid', d, x, owner: p.id, until: this.time + SLICK_LIFE })
    if (!boxed) p.lipids--
    p.nextDrop = this.time + DROP_INTERVAL
    this.events.push(['drop', p.id])
    return true
  }

  useItem(p) {
    if (p.fall || p.stun || p.finish) return
    const item = p.inventory[0]
    if (!item) return this.dropLipid(p)
    switch (item.kind) {
      case 'single':
      case 'triple':
        if (!this.dropLipid(p, true)) return
        break
      case 'gravity':
        for (const q of this.racers) if (q !== p && !q.finish) setGravity(q, GRAVITY_TIME)
        break
      case 'tele':
        if (!this.racers.some(q => !q.finish && q.d > p.d)) {
          this.events.push(['noTarget', p.id])
          return
        }
        this.launchShot(p, 'tele')
        break
      case 'insulin':
        this.launchShot(p, 'insulin')
        break
    }
    if (item.kind !== 'single' && item.kind !== 'triple') this.events.push(['use', p.id, item.kind])
    if (!--item.uses) p.inventory.shift()
  }

  slip(p) {
    p.v *= 0.9
    p.slip = 1.4
    p.vx += p.x > 0 ? -12 : 12
  }

  collect(p, from, wasJumping = false) {
    const height = jumpHeight(p)
    if (!p.shield && !p.auto && height <= 0.48) {
      for (let i = this.slicks.length - 1; i >= 0; i--) {
        const o = this.slicks[i]
        if (o.owner === p.id || o.d <= from || o.d > p.d || Math.abs(lateral(this.track, o.d, p.x, o.x)) > LIPID_RADIUS) continue
        this.slicks.splice(i, 1)
        this.slip(p)
        this.events.push(['lipid', p.id], ['slickHit', o.owner])
      }
    }
    for (let i = this.track.nextItem(from); i < this.track.items.length; i++) {
      const item = this.track.items[i]
      if (item.d > p.d) break
      if (this.hidden.has(item.id)) continue
      // A proline spans the entire ribbon, including the curb and tube seam.
      if (item.kind !== 'proline' && Math.abs(lateral(this.track, item.d, p.x, item.x)) > (item.halfWidth ?? 2.05)) continue
      if (item.kind === 'shield') {
        // The whole jumping lane belongs to the badge, from takeoff
        // through the landing tick. A proline bounce isn't a jump.
        if ((p.jump || wasJumping) && grantShield(p, true)) this.events.push(['shield', p.id])
        continue
      }
      if (item.kind === 'sulfur') {
        if (this.block(p, true) || p.shield || p.auto) continue
        // The column extends well above even the apex of a jump.
        this.slip(p)
        p.sulfur = 5
        this.events.push(['sulfur', p.id, item.id])
        continue
      }
      // A pad at the same Cα rewards jumping the barrier on the gold line.
      if (item.hurdle) {
        if (height <= this.track.level.proline) continue
      } else if (item.kind !== 'proline' && height > (pickupHeight[item.kind] ?? 1.9)) continue
      switch (item.kind) {
        case 'box': {
          if (this.time + 1e-8 < BOX_START || p.lastBox === item.ca) continue
          p.lastBox = item.ca
          const kind = rollReward(this.racers, p, this.random, p.charge >= tankCapacity(p))
          giveItem(p, kind)
          this.hidden.set(item.id, this.time + BOX_RESPAWN)
          this.events.push(['box', p.id, kind])
          continue
        }
        case 'oxygen':
          if (p.ammo >= MAX_AMMO) continue
          p.ammo++
          break
        case 'lipidPickup':
          if (p.lipids === MAX_LIPIDS) continue
          p.lipids++
          break
        case 'sugar':
          if (p.charge >= tankCapacity(p)) continue
          giveItem(p, 'sugar')
          break
        case 'atp':
          p.kick = 1.65
          p.v = Math.max(p.v, topSpeed(p) + 15 * speedScale(p))
          break
        case 'pad': {
          // A fixed kick, independent of jet speed and starting velocity.
          // Overlapping pads renew the window without stacking impulses.
          if (!p.pad && !p.kick) p.v += 10 * p.speedFactor
          p.pad = 0.85
          break
        }
        case 'proline':
          if (p.shield || p.auto || height > this.track.level.proline) continue
          p.v *= 0.34 + racerModel(p).protection
          p.kick = p.pad = p.drift = p.driftSide = p.mini = p.miniStage = p.jump = 0
          p.jumpTap = false
          p.hop = p.recovery = HOP_TIME
          break
        case 'lipid':
          if (p.jump || wasJumping || p.shield || p.auto) continue
          this.slip(p)
          break
      }
      if (item.kind === 'oxygen' || item.kind === 'atp' || item.kind === 'sugar' || item.kind === 'lipidPickup') this.hidden.set(item.id, this.time + 2.8)
      this.events.push([item.kind, p.id, item.id])
    }
  }

  shoot(p) {
    if (!p.ammo || p.cooldown > 0) return
    const mega = p.fireHold >= MEGA_TIME - 1e-8 && p.ammo >= MEGA_COST
    p.ammo -= mega ? MEGA_COST : 1
    p.cooldown = 0.36
    this.launchShot(p, mega ? 'mega' : 'oxygen')
    this.events.push([mega ? 'mega' : 'fire', p.id])
  }

  launchShot(p, kind) {
    this.shots.push({ id: ++this.shotId, kind, owner: p.id, d: p.d, x: p.x, warned: kind === 'mega' ? new Set() : null,
      life: kind === 'mega' ? 4 : kind === 'insulin' ? 2.2 : 1.65 })
  }

  block(p, shatter = false) {
    if (!p.barrier) return false
    p.blocks = shatter ? 0 : p.blocks - 1
    if (!p.blocks) {
      p.barrier = 0
      p.weak = false
    }
    this.events.push([p.blocks ? 'block' : 'shatter', p.id, p.blocks])
    return true
  }

  blast(p, s) {
    // A telepathic dive bypasses the bubble. A mega shot can also catch
    // its shooter in the blast, even if the primary target blocks it.
    if (s.kind === 'mega' && this.block(p)) return
    clearDraft(p)
    p.stunLift = jumpHeight(p)
    p.stunDuration = p.stun = s.kind === 'mega' ? MEGA_STUN : TELE_STUN
    p.v = p.yaw = p.turn = p.shove = p.vx = p.hit = p.slip = p.edge = 0
    p.boosting = p.kick = p.pad = p.mini = p.miniStage = p.auto = p.jump = p.hop = 0
    p.drift = p.driftSide = p.fireHold = p.startTime = p.recovery = p.cooldown = 0
    p.startPower = null
    p.fire = p.jumpTap = p.dropTap = p.boostTap = false
    this.events.push([s.kind === 'mega' ? 'blast' : 'teleBlast', p.id, s.owner, round(p.d), round(p.x)])
  }

  impact(p, s) {
    if (s.kind === 'mega') {
      this.blast(p, s)
      const owner = this.racers.find(q => q.id === s.owner)
      if (owner && !owner.finish && !owner.fall &&
          Math.hypot(p.d - owner.d, lateral(this.track, p.d, p.x, owner.x)) < 12) this.blast(owner, s)
    } else if (!this.block(p)) {
      if (s.kind === 'insulin') {
        p.charge = 0
        this.events.push(['drain', p.id, s.owner])
      } else {
        p.hit = 1.65
        p.v *= 0.52 + racerModel(p).protection
        p.kick = p.pad = 0
        p.shield = 1.9
        this.events.push(['hit', p.id, s.owner])
      }
    }
  }

  // Fly above the field and acquire the current leader only on arrival.
  // Once locked, follow that kart for the full hover, even mid-jump.
  telepathic(s) {
    let target = this.racers.find(q => q.id === s.target && !q.finish)
    if (!target) {
      if (s.target !== undefined) return false
      for (const q of this.racers) {
        if (!q.finish && (!target || q.d > target.d)) target = q
      }
      if (!target || target.id === s.owner) return false
      s.d = Math.min(target.d, s.d + STEP * SHOT_SPEEDS.tele)
      const center = this.track.sample(s.d, 'offset')
      s.x = center + lateral(this.track, s.d, center, target.x) * clamp(1 - (target.d - s.d) / 90, 0, 1)
      if (s.d === target.d) {
        s.target = target.id
        s.lock = 0
        this.events.push(['teleLock', target.id, s.owner])
      }
      return true
    }
    // Count ticks so exactly six fresh, successful presses qualify at 60 Hz.
    const age = s.lock * STEP
    if (!s.dodged && age >= TELE_HOVER && age < TELE_HOVER + TELE_WINDOW && target.boostPressed) {
      s.dodged = true
      this.events.push(['dodge', target.id, s.owner])
    }
    if (!s.dodged) {
      s.d = target.d
      s.x = target.x
    }
    s.lock++
    if (s.lock * STEP === TELE_HOVER) this.events.push(['plunge', target.id, s.owner])
    if (s.lock * STEP < TELE_HOVER + TELE_DIVE) return true
    if (!s.dodged) this.blast(target, s)
    else this.events.push(['miss', target.id, s.owner, round(s.d), round(s.x)])
    return false
  }

  warnMega(s, p) {
    // Even a point-blank hit can begin and end between two snapshots.
    // Emit one alarm on acquisition, then let ETA drive the faster beeps.
    if (s.warned.has(p.id)) return
    s.warned.add(p.id)
    this.events.push(['megaWarn', p.id, s.owner])
  }

  projectiles() {
    for (const p of this.racers) p.incoming = p.megaIncoming = 0
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      if (s.kind === 'tele') {
        if (!this.telepathic(s)) this.shots.splice(i, 1)
        continue
      }
      const mega = s.kind === 'mega'
      const speed = SHOT_SPEEDS[s.kind]
      const turn = mega ? 45 : s.kind === 'insulin' ? 18 : 6.75
      const acquire = s.kind === 'oxygen' ? 4.5 : 5.5
      const reach = mega ? MEGA_HITBOX.reach : 1.5 * KART_SCALE
      const tail = mega ? MEGA_HITBOX.tail : 1.2
      const width = mega ? MEGA_HITBOX.width : 2.35 * KART_SCALE
      s.life -= STEP
      const old = s.d
      s.d += STEP * speed
      const seg = this.track.section(s.d)
      const from = this.track.section(old)
      s.x = onSurface(s.x, from) * exitScale(this.track, old, s.d, from)
      let nearest = Infinity, aim = 0, target
      for (const p of this.racers) {
        if (p.id === s.owner || p.finish || p.fall || p.shield || p.stun || p.d < old - tail) continue
        const dx = lateral(this.track, s.d, s.x, p.x)
        const gap = p.d - s.d
        if (jumpHeight(p) > (mega ? MEGA_HITBOX.height : 1.95)) continue
        if (gap <= reach && Math.abs(dx) < width) {
          if (mega) this.warnMega(s, p)
          this.impact(p, s)
          p.incoming = p.megaIncoming = s.life = 0
          break
        }
        if (gap < nearest && (mega || Math.abs(dx) < acquire)) {
          nearest = gap
          aim = dx
          target = p
        }
      }
      if (target && (!target.jump || mega) && s.life > 0) {
        const closing = speed - target.v * Math.cos(target.yaw)
        const eta = (nearest - reach) / closing
        const key = mega ? 'megaIncoming' : 'incoming'
        if (closing > 0 && eta > 0 && eta <= Math.min(s.life, mega ? 1.35 : 0.82) &&
            s.d + speed * eta < this.track.length && Math.abs(aim) < width + turn * eta) {
          if (mega) this.warnMega(s, target)
          if (!target[key] || eta < target[key]) target[key] = eta
        }
      }
      s.x += clamp(aim, -STEP * turn, STEP * turn)
      if (seg.tube === 1) s.x = wrap(s.x, seg.radius)
      if (s.life <= 0 || s.d > this.track.length) this.shots.splice(i, 1)
    }
  }

  bump() {
    // Apply one impulse per contact. Staying alongside another driver does
    // not retrigger the impact until the two hulls have separated.
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      for (let j = 0; j < i; j++) {
        const b = this.racers[j]
        const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id)
        const dz = Math.abs(b.d - a.d)
        const d = (a.d + b.d) / 2
        const dx = lateral(this.track, d, a.x, b.x)
        if (a.finish || a.fall || a.stun || b.finish || b.fall || b.stun || dz > 3.5 * KART_SCALE || Math.abs(dx) > 4.2 * KART_SCALE ||
            Math.abs(jumpHeight(a) - jumpHeight(b)) > 2.1 * KART_SCALE) {
          this.contacts.delete(key)
          continue
        }
        const length = 2.8 * KART_SCALE
        if (dz >= length) continue
        const overlap = HULL_WIDTH * Math.sqrt(1 - (dz / length) ** 2) - Math.abs(dx)
        if (overlap <= 0) continue
        const sign = dx < 0 || (!dx && a.id < b.id) ? -1 : 1
        // Split the correction and impulse by inverse mass. Equal weights
        // keep the original contact, even for two very large proteins.
        const massA = racerModel(a).mass, massB = racerModel(b).mass
        const shareA = 2 * massB / (massA + massB), shareB = 2 * massA / (massA + massB)
        const push = sign * Math.min(0.36, overlap / 2)
        const seg = this.track.section(d)
        a.x = onSurface(a.x - push * shareA, seg)
        b.x = onSurface(b.x + push * shareB, seg)
        if (!this.contacts.has(key)) {
          this.contacts.add(key)
          const turboA = turbo(a), turboB = turbo(b)
          const shove = (turboA && turboB ? 7 : 4.2) + Math.min(4, Math.abs(a.vx - b.vx) * 0.15 + Math.abs(a.v - b.v) * 0.08)
          const samePower = turboA === turboB
          a.shove = clamp(a.shove - sign * shareA * (samePower ? shove : turboA ? 2 : 18), -21, 21)
          b.shove = clamp(b.shove + sign * shareB * (samePower ? shove : turboB ? 2 : 18), -21, 21)
          if (turboA !== turboB) {
            const [striker, victim] = turboA ? [a, b] : [b, a]
            this.events.push(['bump', victim.id, striker.id])
          }
        }
        guardContact(a, this.track)
        guardContact(b, this.track)
      }
    }
  }

  step() {
    if (this.time < 0) {
      // Score the first press at the host's current tick. Consume every
      // countdown tap here so holding or mashing never spends a cell at GO.
      const remaining = Math.round(-this.time / STEP) * STEP
      for (const p of this.racers) {
        if (remaining <= COUNTDOWN && p.boostTap) p.startPower ??= launchPower(remaining)
        p.boostTap = p.dropTap = p.fire = false
        if (remaining > COUNTDOWN) p.jumpTap = false
      }
      this.time += STEP
      if (this.time >= -1e-8) {
        this.time = 0
        for (const p of this.racers) {
          if (p.startPower === null) continue
          p.startTime = 1
          if (perfectLaunch(p.startPower)) {
            driftBoost(p, 2)
            this.events.push(['burst', p.id])
          }
        }
      }
      return
    }
    // When a last-second finisher is still in view, keep the presentation
    // clock running without awarding finishes beyond the race cutoff.
    if (this.time >= this.endAt) {
      this.time += STEP
      return
    }
    this.time += STEP
    if (this.time + 1e-8 >= this.nextPace) {
      this.nextPace += 5
      const active = this.racers.filter(p => !p.finish)
      const lead = Math.max(...active.map(p => p.d)), last = Math.min(...active.map(p => p.d))
      // Avoid applying the full bonus to a photo finish or a starting grid.
      for (const p of active) p.pace = 1 + 0.1 * (lead - p.d) / Math.max(18, lead - last)
    }
    for (const [id, until] of this.hidden) if (until <= this.time + 1e-8) this.hidden.delete(id)
    while (this.slicks.length && this.slicks[0].until <= this.time) this.slicks.shift()
    // Measure all gaps before any driver advances this tick.
    for (const p of this.racers) updateDraft(p, this.racers, this.track)
    // Resolve items before anyone moves. A gravity pulse must affect
    // every opponent on the same tick, regardless of starting order.
    for (const p of this.racers) {
      if (p.finish || p.fall || p.stun) continue
      if (p.bot && Math.round(this.time / STEP) % 3 === 0) botInput(p, this)
      if (p.dropTap) this.useItem(p)
      p.dropTap = false
    }
    for (const p of this.racers) {
      if (p.finish) continue
      p.boostPressed = false
      if (p.fall > 0) {
        tickEffects(p, STEP)
        p.fall = Math.max(0, p.fall - STEP)
        if (!p.fall) {
          p.d = Math.max(0, p.d - 32)
          p.x = this.track.section(p.d).offset
          p.vx = p.turn = p.yaw = 0
          p.v = p.stun ? 0 : 18 * p.speedFactor
          p.shield = 1.6
          this.events.push(['return', p.id])
        }
        continue
      }
      if (p.stun) {
        p.fire = p.dropTap = false
        if (p.stun >= STEP) {
          moveKart(p, this.track, STEP)
          continue
        }
      }
      if (p.fire) {
        this.shoot(p)
        p.fireHold = 0
      }
      p.fire = false
      if (p.auto && !p.recovery) {
        const { items } = this.track
        const reach = p.d + (jumpTime(p) / 2 + 0.01) * p.v
        for (let i = this.track.nextItem(p.d); i < items.length && items[i].d <= reach; i++) {
          if (items[i].kind === 'proline') p.jumpTap = true
        }
      }
      const from = p.d
      const mini = p.mini
      const jumping = p.jump > 0, requested = p.jumpTap
      drive(p, this.track, STEP)
      if (requested && !p.jumpTap && p.jump) this.events.push(['jump', p.id])
      if (p.mini > mini) this.events.push([p.miniStage === 2 ? 'burst' : 'drift', p.id])
      if (p.fall) this.events.push(['fall', p.id])
      else {
        this.collect(p, from, jumping)
        if (p.d >= this.track.length) {
          clearDraft(p)
          p.finish = this.time - (p.d - this.track.length) / Math.max(1, p.v)
          this.finishUntil = this.time + FINISH_FLIGHT
          p.d = this.track.length
          p.vx = p.turn = p.drift = p.driftSide = p.mini = p.shove = 0
          this.events.push(['finish', p.id])
          this.endAt = Math.min(this.endAt, this.time + Math.max(35, this.track.length / (180 * this.speedFactor)))
        }
      }
    }
    this.bump()
    this.projectiles()
  }

  get done() {
    return this.time >= this.finishUntil && (this.time >= this.endAt || this.racers.every(p => p.finish))
  }

  snapshot() {
    return {
      type: 'tick', time: round(this.time), endAt: Math.ceil(this.endAt), speedFactor: this.speedFactor, tuning: this.tuning,
      racers: this.racers.map(p => [p.id, round(p.d), round(p.x), round(p.v), round(p.vx),
        p.ammo, p.charge, round(p.kick), round(p.boosting), round(p.hit), round(p.slip),
        round(p.fall), Math.round(p.finish * 1000), round(p.shield), p.keys,
        Math.round(p.jump * 1000) / 1000, round(p.recovery), round(p.shove), round(p.yaw), round(p.turn),
        round(p.drift) * p.driftSide, round(p.mini), Math.round(p.pace * 1000) / 1000, round(p.hop),
        round(p.pad), round(p.incoming), p.lipids, p.startPower, round(p.startTime),
        p.inventory.map(o => [o.kind, o.uses]), round(p.fireHold), round(p.megaIncoming), Math.round(p.stun * 1000) / 1000,
        round(p.iptg), round(p.auto), round(p.barrier), p.blocks, p.weak, p.miniStage, round(p.sulfur),
        round(p.gravity), round(p.landingSpeed), p.jumpTap, round(p.followTime), round(p.draft),
        ...(p.stun ? [round(p.stunDuration), round(p.stunLift)] : [])]),
      shots: this.shots.map(s => [s.id, round(s.d), round(s.x), s.kind, s.target, s.lock, s.dodged]),
      slicks: this.slicks.map(s => [round(s.d), round(s.x)]),
      hidden: [...this.hidden.keys()], events: this.events.splice(0),
    }
  }
}

export function unpack(row, speedFactor = 1, tuning = defaultTuning) {
  const [id, d, x, v, vx, ammo, charge, kick, boosting, hit, slip, fall, ms, shield, keys,
    jump, recovery, shove, yaw, turn, drift, mini, pace, hop, pad, incoming, lipids, startPower, startTime,
    inventory, fireHold, megaIncoming, stun, iptg, auto, barrier, blocks, weak, miniStage, sulfur,
    gravity, landingSpeed, jumpTap, followTime, draft, stunDuration = 0, stunLift = 0] = row
  return { id, speedFactor, tuning, d, x, v, vx, ammo, charge, kick, boosting, hit, slip, fall, jump, recovery, shove, yaw, turn,
    drift: Math.abs(drift), driftSide: Math.sign(drift), mini, pace, hop, pad, incoming,
    finish: ms / 1000, shield, keys, cooldown: 0, lipids, startPower, startTime,
    inventory: inventory.map(([kind, uses]) => ({ kind, uses })), fireHold, megaIncoming,
    stun, stunDuration, stunLift, iptg, auto, barrier, blocks, weak, miniStage, sulfur, gravity, landingSpeed, jumpTap,
    followTime, draft }
}

export function rank(a, b) {
  if (a.finish && b.finish) return a.finish - b.finish
  if (a.finish || b.finish) return a.finish ? -1 : 1
  return b.d - a.d
}
