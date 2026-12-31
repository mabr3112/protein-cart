import { racerModel } from './rivals.js'
import { branchLane, OrchidBranches, swat } from './orchid.js'
import { Caldera, inLava, lavaLane } from './caldera.js'
import { attract, capturedBy, escapeLane, releaseLane, TidalClock } from './m87.js'
import { autoIceOffset, iceContact, iceLane } from './ice.js'
import { BASE_INTRO, baseAcceleration, baseDrift, baseRegen, baseSpeed, collectBase, hitLoss, tickBases } from './polymerase.js'
import { consumeProtein, polysomeAhead, proteinContact, proteinInSight, ribosomeContact } from './polysome.js'
import { advanceShell, bombContact, bombLane, CANNON_SCALE, CANNON_SPEED, laserContact, laserLane, shellHeight, Station } from './vesper.js'
export { cars, colors } from './rivals.js'
import { clamp, EDGE_LIMIT, EXIT_APPROACH, LIPID_RADIUS, RAMP_RISE, smooth, sulfurGap, wrap } from './track.js'
import { ATP_TIME, AUTO_TIME, BOX_RESPAWN, BOX_START, ENERGY_RESPAWN, GLYCINE_TIME, GRAVITY_FACTOR, GRAVITY_TIME,
  IPTG_TIME, MAX_AMMO, MEGA_HITBOX, MEGA_STUN, rollReward, SHIELD_BOOST_TIME, shieldDuration, SHOT_SPEEDS, SULFUR_TIME,
  TELE_DIVE, TELE_HOVER, TELE_STUN, TELE_WINDOW, TESTOSTERONE_TIME } from './items.js'

export const STEP = 1 / 60
export const FALL_TIME = 1.15
export const COUNTDOWN = 3
export const FLYOVER = 5.5
export const STRUCTURE_TIME = 3.6
export const flyoverStartTime = track => -COUNTDOWN - FLYOVER - (track.structure ? STRUCTURE_TIME : 0)
export const raceStartTime = track => flyoverStartTime(track) - (track.theme.polymerase ? BASE_INTRO : 0)
export const FINISH_FLIGHT = 1.65
export const FINISH_WAIT = 300
export const DEADLINE_WARNING = 30
export const waitingForBots = racers => racers.every(p => p.bot || p.finish) && racers.some(p => !p.finish)

// After crossing, keep the line speed and accelerate along the last tangent.
// The HUD and the renderer share this motion without extending race distance.
export function finishSpeed(p, age) {
  return Math.max(45, p.v) + 110 * Math.max(0, age)
}

export const KEY = { GAS: 1, BRAKE: 2, LEFT: 4, RIGHT: 8, BOOST: 16, JUMP: 32, FIRE: 64, DRIFT: 128, DROP: 256 }
export const KEY_MASK = Object.values(KEY).reduce((a, b) => a | b)
export { MAX_AMMO }
export const MAX_LIPIDS = 3
const SLICK_LIFE = 10
export const MAX_PLAYERS = 12
const GRID_SPACING = 3.25
// Leave one extra row of road behind the last kart on open tracks.
export const gridStartIndex = track => track.closed ? 0 : -Math.ceil((MAX_PLAYERS + 1) * GRID_SPACING / track.step)
export const KART_SCALE = 0.578 * 0.85
// The rendered lipid row and the collision test use the same local spacing.
export const LIPID_TRAIL = 4.8
export const LIPID_SPACING = 1.4
const HULL_WIDTH = 3.55 * KART_SCALE
// Extra clearance between racers only. Rails and shots use the visible hull.
const CONTACT_SIZE = 1.5
// The recovery margin is a property of the road, independent of hull size.
const EDGE_SUPPORT = 1.2
const EDGE_GRACE = 0.32
const RETURN_GRACE = 0.12
const RAIL_SPEED = 0.9
export const SLIDE_SPEED = 1.38
export const SLIDE_BOOST = 0.8
export const SHOT_SPEED = SHOT_SPEEDS.oxygen
// Each buffer takes the same time to refill on a given protein.
export const BOOST_UNIT = 10 / STEP
export const refillSeconds = car => 4 * BOOST_UNIT * STEP / car.regen
export const DRAFT_DELAY = 1
export const DRAFT_TAIL = 1.5
export const DRIFT_LENGTH = 22
export const LONG_DRIFT = DRIFT_LENGTH * 4
export const DRIFT_TIME = 0.64
const DRIFT_THRUST = 14
export const driftStage = distance => distance >= LONG_DRIFT ? 2 : distance >= DRIFT_LENGTH ? 1 : 0
// One metre around a helix for every two metres down its axis at full lock.
export const HELIX_YAW = Math.atan(0.5)
const PICKUP_BOOST = 20
const SHIELD_SPEED = 1.1
const ARMOR_SPEED = 1.2
const ARMOR_ACCELERATION = 1.5
// For a symmetric ballistic arc, gravity = 8 × height / airtime².
export const JUMP_HEIGHT = 3.9
const GRAVITY = 1.5 * (8 * 3.25 / 0.8 ** 2)
export const AIR_TIME = Math.sqrt(8 * JUMP_HEIGHT / GRAVITY)
const TAKEOFF_SPEED = GRAVITY * AIR_TIME / 2
const JUMP_BUFFER = 0.15
const RAMP_SPEED = 32
const SLAM_TIME = 0.15
const SLAM_THRUST = 8
const SLAM_BOOST_TIME = 1
const SLAM_WALL_OFFSET = 10
export const SLAM_RADIUS = 12
export const SLAM_WINDOW = 0.28
export const SLAM_GAUGE_TIME = 2 * RAMP_SPEED / GRAVITY
export const WALL_LIFE = 30
export function wallHeight(track, wall, time) {
  const left = wall.until - time
  return left > 0 ? track.level.proline * smooth(0, 0.24, WALL_LIFE - left) : 0
}
// Height scales with takeoff speed squared. Only jumps launched under
// Centrifuge get the 20% height bonus, clearing a Hard wall at 1.6 g.
const takeoffSpeed = p => p.gravity > 0 ? TAKEOFF_SPEED * Math.sqrt(1.2) : TAKEOFF_SPEED
const gravity = p => GRAVITY * (p.gravity > 0 ? GRAVITY_FACTOR : 1)
export const jumpTime = p => 2 * takeoffSpeed(p) / gravity(p)
const HOP_TIME = 0.42
const pickupHeight = { pad: 0.48, lipid: 0.48, oxygen: 2.45, sugar: 3.15, atp: 3.35, lipidPickup: 2.2, box: 2.45, base: 2.6 }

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

function altitude(p, remaining = p.jump) {
  return Math.max(0, remaining * ((p.landingSpeed ?? takeoffSpeed(p)) - gravity(p) * remaining / 2))
}

// The kart's pitch follows its arc. The slam controls use seconds to
// the apex, with the same needle speed and green window on every ramp.
export const jumpProgress = p => 1 - gravity(p) * p.jump / (2 * p.landingSpeed)
export const slamProgress = p => 0.5 - p.slamIn / SLAM_GAUGE_TIME
export const canSlam = p => !!p.ramp && !p.slamHeight && Math.abs(p.slamIn) <= SLAM_WINDOW / 2 + 1e-8
const slamProtected = p => !!(p.slamHeight || p.slamBoost)

function launchRamp(p, ca) {
  p.ramp = ca
  p.slamIn = RAMP_SPEED / gravity(p)
  p.landingSpeed = Math.sqrt(RAMP_SPEED ** 2 + 2 * gravity(p) * RAMP_RISE)
  p.jump = p.recovery = (RAMP_SPEED + p.landingSpeed) / gravity(p)
  p.drift = p.driftSide = 0
  p.v += 14 * impulseScale(p)
  p.pad = Math.max(p.pad, 1.35)
}

function dive(p) {
  // Change only vertical velocity. Keep the current height and land in nine ticks.
  p.slamHeight = altitude(p)
  p.landingSpeed = p.slamHeight / SLAM_TIME + gravity(p) * SLAM_TIME / 2
  p.jump = p.recovery = SLAM_TIME
}

function clearRamp(p) {
  p.ramp = p.slamIn = p.slamHeight = 0
}

function finishRamp(p, road) {
  if (!p.ramp || p.jump) return
  if (p.slamHeight && !road.slide) {
    p.slamBoost = SLAM_BOOST_TIME
    p.v += SLAM_THRUST * driveFactor(p)
  }
  clearRamp(p)
}

export function jumpHeight(p) {
  if (p.captured) return p.stunLift * smooth(0.5, 1, p.stun / p.stunDuration)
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
    const previousGravity = gravity(p)
    const velocity = previousGravity * p.jump - p.landingSpeed
    p.gravity = seconds
    // Follow the new apex until the window opens. Never shorten, rewind
    // or reopen the green segment once the driver can act on it.
    if (p.slamIn > SLAM_WINDOW / 2) {
      p.slamIn = Math.max(SLAM_WINDOW / 2, p.slamIn * previousGravity / gravity(p))
    }
    p.landingSpeed = Math.sqrt(velocity ** 2 + 2 * gravity(p) * height)
    p.recovery = p.jump = (velocity + p.landingSpeed) / gravity(p)
  } else p.gravity = seconds
}
export const jets = [
  { name: 'Ion Comet', color: '#34e6ff', speed: 1, handling: 1, acceleration: 1, mass: 0 },
  { name: 'Solar Flare', color: '#ff8b38', speed: 1.06, handling: 0.85, acceleration: 1, mass: 0 },
  { name: 'Plasma Twin', color: '#fa65ff', speed: 1.01, handling: 1.17, acceleration: 1, mass: -0.40 },
  { name: 'Vortex Ring', color: '#45ffbc', speed: 0.99, handling: 1.08, acceleration: 1.06, mass: 0.1 },
  { name: 'Pulse Trio', color: '#ffda49', speed: 1.03, handling: 0.93, acceleration: 1, mass: 0 },
  { name: 'Ironclad', color: '#ff5364', speed: 1.10, handling: 0.78, acceleration: 0.90, mass: 0.30 },
]

// Each extra 0.10 Race-Dalton preserves one percentage point of speed
// on impact, the same ratio as the mass contributed by the protein.
export const racerMass = p => racerModel(p).mass + jets[p.jet].mass
const protection = p => racerModel(p).protection + jets[p.jet].mass / 10
export const hitRetention = p => 1 - (0.48 - protection(p)) * hitLoss(p)
export const wallRetention = p => 1 - (0.66 - protection(p)) * hitLoss(p)
// 'hit' is the O₂ impact cue. Its timer drives feedback only after the
// initial speed loss. Rams, slams and track hazards still limit recovery.
const impaired = p => p.hit > 0 && p.hitKind !== 'hit'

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
  { name: 'Easy', speed: 0.9 },
  { name: 'Medium', speed: 0.95 },
  { name: 'Hard', speed: 1 },
]
export const raceSpeeds = [
  { name: 'Relaxed', factor: 0.7, cruise: 1.1 },
  { name: 'Medium', factor: 0.85, cruise: 1.1 },
  { name: 'Fast', factor: 1.05, cruise: 1 },
]
export const DEFAULT_RACE_SPEED = 1
// Rooms supply a preset. Scripted previews without a lobby run at base speed.
export const raceSpeedFactor = (track, level) => (level === undefined ? 1 : raceSpeeds[level].factor) * (track.theme.spectrum?.speed ?? 1)
export const defaultTuning = Object.freeze({ inertia: 100, speed: 100, handling: 100 })
export const TUNING_LIMITS = Object.freeze({ min: 25, max: 200 })

export function validTuning(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === 3 && Object.keys(defaultTuning).every(key =>
      Number.isInteger(value[key]) && value[key] >= TUNING_LIMITS.min && value[key] <= TUNING_LIMITS.max)
}

export function newDriver(entry, x, d, speedFactor = 1) {
  return {
    jet: 0, buffer: 0, difficulty: 1, cruiseScale: 1, ...entry, speedFactor, tuning: defaultTuning, d, x, v: 0, vx: 0, keys: 0, fire: false,
    yaw: 0, turn: 0, drift: 0, driftSide: 0, mini: 0, miniStage: 0, hop: 0,
    ammo: 0, incoming: 0, charge: BOOST_UNIT, kick: 0, pad: 0, boosting: 0, boostTap: false, cooldown: 0,
    lipids: 0, dropTaps: 0, retryMutation: 0,
    inventory: [], megaIncoming: 0, stun: 0, stunDuration: 0, stunLift: 0,
    iptg: 0, auto: 0, glycine: 0, testosterone: 0, boostPressed: false,
    barrier: 0, blocks: 0, weak: false, shieldBoost: 0, sulfur: 0,
    followId: null, followTime: 0, draftSource: null, draft: 0,
    startPower: null, startTime: 0, hit: 0, slip: 0, edge: 0, fall: 0, shield: 0, finish: 0,
    laps: 0, lapStart: 0, bestLap: 0,
    branchFall: 0, branchStart: 0, branchHeight: 0, lavaFall: 0, iceFall: 0, captured: 0,
    jump: 0, jumpTap: false, recovery: 0, gravity: 0, landingSpeed: TAKEOFF_SPEED, shove: 0,
    ramp: 0, slamIn: 0, slamHeight: 0, slamBoost: 0, hitKind: '',
    stats: { falls: 0, sugars: 0, hits: 0, targets: new Set(), stolen: 0, slicks: 0, slams: 0, pads: 0, jumps: 0,
      boosts: 0, driftResidues: 0, walls: 0, slips: 0, backfires: 0, rams: 0, lastTeleHit: null,
      draftResidues: 0, airResidues: 0, shieldSaves: 0, wallsBroken: 0, boxes: 0 },
  }
}

export function turbo(p) {
  return p.auto > 0 || p.boosting > 0 || p.kick > 0 || p.pad > 0 || p.slamBoost > 0 || p.mini > 0 || (p.startTime > 0 && p.startPower > 0)
}

export const bufferStrength = p => buffers[p.buffer].strength * racerModel(p).boostStrength

// One intensity drives the sound and exhaust. Overlapping boosts share
// the same motor, with the strongest taking precedence.
const strongestBuffer = Math.max(...buffers.map(buffer => buffer.strength))
export function boostLevel(p, time, sliding) {
  if (p.finish) return time === undefined ? 0 : smooth(0.85 * FINISH_FLIGHT, 0.25, time - p.finish)
  if (p.auto || p.slamBoost) return 1
  const power = Math.max(p.startTime > 0 ? p.startPower : 0, p.boosting ? Math.min(1, bufferStrength(p) / strongestBuffer) : 0,
    p.kick ? 0.9 : 0, p.pad ? 0.7 : 0, p.mini ? (p.miniStage === 2 ? 1 : 0.5) : 0, p.shieldBoost ? 0.5 : 0)
  return sliding ? power * SLIDE_BOOST : power
}

// Armor scales speed and forward thrust separately. Braking and coasting
// keep their usual rates, even with both kinds of speed bonus active.
const impulseScale = p => p.speedFactor * (p.testosterone ? ARMOR_SPEED : 1) * baseSpeed(p)
const driveFactor = p => impulseScale(p) * (p.shieldBoost ? SHIELD_SPEED : 1)
const thrustScale = p => (p.testosterone ? ARMOR_ACCELERATION : 1) * baseAcceleration(p)

// The same medium boost powers Cα pads and spectrum gates. Overlapping
// pickups renew the window without stacking the initial impulse.
function turboPickup(p) {
  if (!p.pad && !p.kick) p.v += 10 * impulseScale(p)
  p.pad = 0.85
}

function speedScale(p) {
  return driveFactor(p) * (p.bot ? difficulties[p.difficulty].speed : 1)
}

// All fixed boost ceilings use the original pace. Only cruising and
// drifting benefit from the faster Relaxed and Medium presets.
function basePace(p) {
  return racerModel(p).top * jets[p.jet].speed * speedScale(p) * (p.draft ? 1.1 : 1)
}

export function topSpeed(p) {
  return basePace(p) * p.cruiseScale
}

// Rails cap the same maximum the kart could reach on the open road.
function drivingSpeeds(p, track, sliding) {
  const base = basePace(p) * (sliding ? SLIDE_SPEED : 1)
  const cruise = base * p.cruiseScale
  const power = sliding ? SLIDE_BOOST : 1
  const scale = speedScale(p)
  const driftPower = p.mini ? baseDrift(p) : 1
  const drift = p.mini ? DRIFT_THRUST * driftPower * (track.theme.spectrum?.drift ?? 1) * (p.miniStage === 2 ? 1.3 : 1) : 0
  const pickup = p.pad ? PICKUP_BOOST * driveFactor(p) : p.kick ? PICKUP_BOOST * scale : 0
  const slam = p.slamBoost ? SLAM_THRUST * driveFactor(p) : 0
  const launch = p.startTime > 0 ? p.startPower : 0
  const fixed = pickup + slam + (p.boosting ? bufferStrength(p) * scale * power : 0)
  const start = Math.max(0, launch) * PICKUP_BOOST * scale
  // Subtract the gain once, even when several boosts overlap. A drift
  // on its own keeps 95% of its old bonus on top of the faster cruise.
  const burst = drift * scale * power
  const boost = fixed + start > 0 ? Math.max(0, fixed + start + burst - (cruise - base))
    : burst * (p.cruiseScale > 1 ? 0.95 : 1)
  const max = (cruise + boost) * (impaired(p) ? 1 - (0.49 - protection(p)) * hitLoss(p) : 1)
  // Give the short drift burst enough thrust to reach its higher ceiling.
  return { cruise, boost, boostThrust: fixed || burst ? 32 * power * driftPower : 0, launch, max }
}

// Latch even a short tap between ticks, but ignore held-key network repeats.
export function setKeys(p, keys) {
  if ((keys & KEY.FIRE) && !(p.keys & KEY.FIRE) && !p.fall && !p.stun && !p.cooldown && p.ammo) p.fire = true
  if ((keys & KEY.BOOST) && !(p.keys & KEY.BOOST) && !p.fall) p.boostTap = true
  if ((keys & KEY.JUMP) && !(p.keys & KEY.JUMP) && !p.fall && !p.stun) {
    if (canSlam(p)) dive(p)
    else if (!p.ramp && Math.max(p.jump, p.hop) <= JUMP_BUFFER + 1e-8) p.jumpTap = true
  }
  // Several taps can arrive together in a LAN update. Holding still uses one.
  if ((keys & KEY.DROP) && !(p.keys & KEY.DROP) && !p.fall && !p.stun) p.dropTaps++
  p.keys = keys
}

// Losing focus or a connection must not count as a deliberate drift release.
export function releaseControls(p) {
  p.keys = p.drift = p.driftSide = p.dropTaps = 0
  p.boostTap = p.jumpTap = p.fire = false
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
      const gap = track.gap(p.d, q.d)
      if (gap <= 0 || gap > 36 || q.v < minSpeed || q.finish || q.fall || q.stun) continue
      if (Math.abs(lateral(track, p.d, p.x, q.x)) > 3) continue
      if (q.id === p.followId) {
        leader = q
        break
      }
      if (!leader || gap < track.gap(p.d, leader.d)) leader = q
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
  if (!seg.helix || track.local(to) <= seg.helix.end) return 1
  return Math.min(1, track.sample(to, 'exitSpan') / track.sample(from, 'exitSpan'))
}

// Blend into the limit as the ribbon curls up. At full lock on a cylinder
// at least 89% of the kart's speed still carries it down the course.
function yawLimit(seg) {
  return HELIX_YAW + (1.22 - HELIX_YAW) * Math.max(0, 1 - 2 * seg.tube)
}

function guardContact(p, track, glycine = p.glycine, from = p.d, previousX = p.x) {
  const section = track.section(p.d)
  if (section.tube === 1) return
  const full = track.level.fullRails || glycine > 0
  const guard = full ? 1 : track.sample(p.d, 'guard')
  if (!guard) return
  // A kart that missed the exit approaches the new rail from outside.
  // It can still recover on its own during the usual edge grace period.
  const start = !full && section.exitGuard
  if (start && (track.local(p.d) < start ||
      Math.abs(previousX - track.sample(from, 'offset')) > track.sample(from, 'span') + EDGE_SUPPORT)) return
  const offset = track.sample(p.d, 'offset')
  const limit = track.sample(p.d, 'span') - HULL_WIDTH / 2 + (EDGE_LIMIT + HULL_WIDTH / 2) * (1 - guard) ** 2
  // Snapshots round to centimetres. Keep parallel slides within half a
  // centimetre of the rail at the same speed on the client and host.
  if (Math.abs(p.x - offset) < limit - 0.005) return
  const side = Math.sign(p.x - offset)
  if (section.slide?.cutAt(track.local(p.d))?.side === side) return
  return { side, x: offset + side * limit, sliding: !!section.slide }
}

// Absorb outward motion and limit the impact angle so it's easy to steer off.
function slideOnRail(p, track, contact) {
  if (!contact) return
  const { side, x } = contact
  p.v = Math.min(p.v, drivingSpeeds(p, track, contact.sliding).max * RAIL_SPEED)
  // Correct actual overlap only, so the first push away always works.
  if (side * (p.x - x) <= 0) return
  p.x = x
  if (side * p.vx > 0) p.vx = 0
  if (side * p.shove > 0) p.shove = 0
  if (side * p.yaw > 0.28) p.yaw = side * 0.28
}

// Item shields are independent of the short recovery immunity (shield).
// Jumping a slick must never turn a three-hit shield into a weaker one.
function grantShield(p, weak, allowBoost = true) {
  if (weak && p.barrier) {
    // Another badge refreshes the boost without multiplying speed again.
    if (allowBoost) {
      if (!p.shieldBoost) p.v *= SHIELD_SPEED
      p.shieldBoost = SHIELD_BOOST_TIME
    }
    if (!p.weak) return
  }
  p.barrier = shieldDuration(weak)
  p.weak = weak
  p.blocks = weak ? 1 : 3
}

const tankCapacity = p => buffers[p.buffer].bars * BOOST_UNIT

// Instant rewards never take a slot or displace a carried item.
export function giveItem(p, kind) {
  if (kind === 'shield') grantShield(p, false)
  else if (kind === 'tank') p.charge += tankCapacity(p)
  else if (kind === 'heme') p.ammo = MAX_AMMO
  else if (kind === 'iptg') p.iptg = IPTG_TIME
  else if (kind === 'super') {
    p.auto = AUTO_TIME
    p.slip = p.hit = 0
  } else if (kind === 'sugar') {
    p.stats.sugars++
    if (p.charge < tankCapacity(p)) p.charge = Math.min(tankCapacity(p), p.charge + BOOST_UNIT)
  } else {
    if (p.inventory.length === 2) p.inventory.shift()
    p.inventory.push({ kind, uses: kind === 'triple' ? 3 : 1 })
  }
}

function tickEffects(p, dt) {
  p.slamBoost = p.slamBoost > dt + 1e-8 ? p.slamBoost - dt : 0
  p.glycine = p.glycine > dt + 1e-8 ? p.glycine - dt : 0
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

// Apply the last boosted step before removing the speed multiplier.
function tickSpeedEffects(p, dt) {
  if (p.bases) tickBases(p, dt)
  if (p.shieldBoost) {
    p.shieldBoost = p.shieldBoost > dt + 1e-8 ? p.shieldBoost - dt : 0
    if (!p.shieldBoost) p.v /= SHIELD_SPEED
  }
  if (p.testosterone) {
    p.testosterone = p.testosterone > dt + 1e-8 ? p.testosterone - dt : 0
    if (!p.testosterone) p.v /= ARMOR_SPEED
  }
}

// Follow the centreline even as a tube opens out. Bleed off extra speed
// just before handing the wheel back so a bend is safe on the last tick.
function autopilot(p, track, dt, sliding) {
  const speed = sliding ? drivingSpeeds(p, track, true).max :
    Math.max(topSpeed(p), basePace(p) + 47 * driveFactor(p) * Math.min(1, p.auto * 1.8))
  if (sliding) p.v = Math.min(p.v, speed)
  p.v += clamp(speed - p.v, -100 * dt * p.speedFactor, 150 * dt * p.speedFactor * thrustScale(p))
  const d = p.d + dt * p.v
  const lane = track.ice ? autoIceOffset(track, d) : 0
  const dx = lateral(track, p.d, track.sample(p.d, 'offset') + lane, p.x)
  p.x = track.sample(d, 'offset') + lane + dx * Math.exp(-dt * 8) * exitScale(track, p.d, d, track.section(p.d))
  p.d = d
  p.turn = p.yaw = p.shove = p.vx = p.edge = p.slip = p.drift = p.driftSide = 0
  const next = track.section(p.d)
  finishRamp(p, next)
  if (next.slide && !sliding) enterSlide(p, track)
  tickSpeedEffects(p, dt)
  return next
}

function enterSlide(p, track) {
  // Keep the remaining buffer and drift time. Only the base speed gets
  // the downhill multiplier, so crossing the lip can't multiply a boost.
  if (p.shieldBoost) p.v /= SHIELD_SPEED
  p.pad = p.kick = p.startTime = p.slamBoost = p.shieldBoost = 0
  const { cruise, boost } = drivingSpeeds(p, track, false)
  const downhill = drivingSpeeds(p, track, true)
  const fraction = boost ? clamp((p.v - cruise) / boost, 0, 1) : 0
  p.v = Math.min(p.v, cruise) * SLIDE_SPEED + fraction * downhill.boost
}

// Same motion for the authoritative world and short client prediction.
export function moveKart(p, track, dt) {
  const car = racerModel(p), jet = jets[p.jet]
  const buffer = buffers[p.buffer]
  const seg = track.section(p.d)
  const sliding = !!seg.slide
  const steer = Number(!!(p.keys & KEY.RIGHT)) - Number(!!(p.keys & KEY.LEFT))
  const gas = p.keys & KEY.GAS
  const brake = p.keys & KEY.BRAKE
  const automatic = p.auto > 1e-8
  const free = p.iptg > 1e-8
  const glycine = p.glycine
  tickEffects(p, dt)
  p.boostPressed = false
  if (p.stun > 0) {
    const remaining = dt - p.stun
    if (p.bases) tickBases(p, Math.min(dt, p.stun))
    p.stun = remaining < -1e-8 ? -remaining : 0
    p.boostTap = p.jumpTap = false
    if (p.stun) return seg
    if (p.captured) {
      p.x = releaseLane(track, p)
      p.captured = 0
      p.shield = 1.6
    }
    // Give held throttle traction on touchdown, including the fraction
    // of this simulation step that lies after the end of the tumble.
    if (gas && !brake) p.v = 18 * p.speedFactor
    if (remaining <= 0) return seg
    dt = remaining
  }
  p.kick = Math.max(0, p.kick - dt)
  p.pad = Math.max(0, p.pad - dt)
  p.hit = Math.max(0, p.hit - dt)
  p.slip = Math.max(0, p.slip - dt)
  p.cooldown = Math.max(0, p.cooldown - dt)
  // A fresh press in the last 150 ms waits for contact. Use only the
  // fraction of this tick after touchdown for the next launch.
  const groundedTime = Math.max(0, dt - Math.max(p.jump, p.hop))
  p.jump = p.jump > dt + 1e-8 ? p.jump - dt : 0
  if (p.ramp && !p.slamHeight) p.slamIn -= dt
  p.hop = p.hop > dt + 1e-8 ? p.hop - dt : 0
  if (p.jumpTap && !p.jump && !p.hop) {
    p.landingSpeed = takeoffSpeed(p)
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
    const charge = p.charge + dt / STEP * (buffer.bars / 4) * car.regen * baseRegen(p)
    // Fractional sheet shares can leave a completed cell a few ulps short.
    const cell = Math.round(charge / BOOST_UNIT) * BOOST_UNIT
    p.charge = Math.min(capacity, Math.abs(charge - cell) < 1e-8 ? cell : charge)
  }
  if (automatic) return autopilot(p, track, dt, sliding)
  if (track.wells && !p.shield) attract(track, p, 1.27 + jumpHeight(p), dt)

  const canDrift = p.v >= 19 * p.speedFactor && !brake && !p.jump && !p.hop && !impaired(p) && !p.slip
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
  const { boostThrust, launch, cruise, max } = drivingSpeeds(p, track, sliding)
  if (p.startTime > 0) {
    p.startTime = Math.max(0, p.startTime - dt)
    if (!p.startTime) p.startPower = null
  }
  // Change forward speed without speeding up the simulation clock, steering,
  // drift response, jump, shot flight or timed effects.
  const accelerationStep = dt * p.speedFactor * (p.shieldBoost ? SHIELD_SPEED : 1)
  if (brake) p.v = Math.max(0, p.v - accelerationStep * 45)
  else if (p.v > max) p.v = Math.max(max, p.v - accelerationStep * (impaired(p) ? 68 : 24))
  else if (gas || boostThrust || launch > 0) {
    const engine = car.launch * jet.acceleration * (1 + 0.8 * launch) * (p.draft ? 1.3 : 1)
    p.v = Math.min(max, p.v + accelerationStep * thrustScale(p) * (engine + boostThrust))
  }
  else p.v = Math.max(0, p.v - accelerationStep * 13)

  // Limit travel during sustained contact as well as velocity on impact.
  if (p.v > max * RAIL_SPEED && guardContact(p, track, glycine)) p.v = max * RAIL_SPEED

  // Keep the usual steering as boost starts. Above 110% of cruise, feed
  // half the extra speed into the turn rate and cap even stacked boosts.
  const surge = clamp((p.v / cruise - 1.1) / 2, 0, 0.25)
  // Apply the global cut equally to normal and drift steering. The live
  // settings tune wheel authority and the time it takes to respond separately.
  const inertia = 1.3 * p.tuning.inertia / 100
  const rate = 1.312 * 0.9 * (p.driftSide ? 0.95 : 0.64) * (p.tuning.handling / 100) *
    jet.handling * car.handling * (1 + surge) * (sliding ? 0.5 : 1) *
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
  if (next.slide && !sliding) enterSlide(p, track)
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
  // Reward the landing after travelling the final fraction of the dive.
  finishRamp(p, next)
  slideOnRail(p, track, guardContact(p, track, glycine, from, previousX))
  tickSpeedEffects(p, dt)
  return next
}

// Only the server can start a fall. Rounding and sub-frame integration
// otherwise let a browser signal a reset just as a driver recovers.
export function drive(p, track, dt) {
  const from = p.d, previousX = p.x
  const height = track.wells && 1.27 + jumpHeight(p)
  const next = moveKart(p, track, dt)
  if (track.wells && !p.stun && !p.shield && !p.auto) {
    const well = capturedBy(track, p, from, previousX, height, 1.27 + jumpHeight(p))
    if (well) {
      stun(p, MEGA_STUN)
      p.captured = well.id
      return
    }
  }
  // Skim the curb while a wing is still over the road. A brief overshoot
  // gives the pilot time to countersteer without changing their heading.
  if (next.tube === 1 || p.jump || p.stun || (p.auto && !next.deck)) {
    p.edge = 0
    return
  }
  if (next.deck?.missing(track.local(p.d), p.x)) return fall(p)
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

function stun(p, duration) {
  clearDraft(p)
  p.stunLift = jumpHeight(p)
  clearRamp(p)
  p.stunDuration = p.stun = duration * hitLoss(p)
  p.v = p.yaw = p.turn = p.shove = p.vx = p.hit = p.slip = p.edge = 0
  p.boosting = p.kick = p.pad = p.slamBoost = p.shieldBoost = p.mini = p.miniStage = p.auto = p.jump = p.hop = 0
  p.drift = p.driftSide = p.dropTaps = p.startTime = p.recovery = p.cooldown = 0
  p.startPower = null
  p.fire = p.jumpTap = p.boostTap = false
}

function fall(p) {
  p.stats.falls++
  clearDraft(p)
  clearRamp(p)
  p.edge = 0
  p.dropTaps = 0
  p.fire = false
  p.fall = FALL_TIME
  p.kick = p.pad = p.slamBoost = p.shieldBoost = p.slip = p.hit = p.v = p.shove = 0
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
  let slick = Infinity, barrier = Infinity, hole = Infinity, sulfur
  for (const o of track.itemsBetween(p.d, p.d + Math.max(70, (air + 0.25) * forward))) {
    const gap = o.d - p.d
    if (gap < 1) continue
    // The opening remains dangerous while another racer has the prize.
    if (o.overGap) {
      hole = Math.min(hole, gap)
      if (o.kind !== 'portal') continue
    }
    if (o.kind === 'proline') {
      barrier = gap
      break
    }
    if (gap > 70) continue
    if (o.kind === 'sulfur') {
      sulfur ??= o
      continue
    }
    if (race.hidden.has(o.id)) continue
    if (o.kind === 'lipid') {
      if (Math.abs(lateral(track, p.d, p.x, o.x)) < o.halfWidth + 1.35) slick = Math.min(slick, gap)
      continue
    }
    // Each CPU follows its own racing line, leaving pickups to contest.
    if ((o.id * 31 + index * 19) % 13 < 5) continue
    const diff = lateral(track, p.d, p.x, o.x)
    const value = ({ oxygen: 2, sugar: 3, lipidPickup: 2, pad: 6, atp: 7, ramp: 8, portal: 6, box: 10, base: 5 })[o.kind] - Math.abs(diff) * 0.4 - gap * 0.035
    if (value > best && Math.abs(diff) < gap * 0.24 + 2.3 && (seg.tube === 1 || Math.abs(o.x) < ahead.width - 1)) {
      best = value
      goal = o.x
    }
  }
  for (const o of race.slicks) {
    const gap = track.gap(p.d, o.d)
    if (o.owner !== p.id && gap > 0 && gap < slick && Math.abs(lateral(track, o.d, p.x, o.x)) < LIPID_RADIUS + 1.35) slick = gap
  }
  for (const wall of race.walls) {
    const gap = track.gap(p.d, wall.d)
    if (gap > 0 && gap < (air + 0.25) * forward) barrier = Math.min(barrier, gap)
  }
  if (canSlam(p) && p.slamIn <= 0 && (index + p.ramp) % 4 <= p.difficulty &&
      racers.some(q => q !== p && !q.finish && track.gap(p.d, q.d) <= 0)) dive(p)
  // Save the jump for a full-width wall if a nearby slick would leave
  // too little time to land, recover and jump again.
  const evade = p.megaIncoming > p.testosterone && p.megaIncoming < air / 2 + 0.05 && (index + Math.floor(time)) % 4 <= p.difficulty
  const reach = (air / 2 + 0.03) * forward
  const smashRange = forward * Math.max(p.slamBoost, p.testosterone)
  const hurdle = barrier > smashRange && barrier < reach
  const avoidSlick = slick > smashRange && slick < reach && barrier === Infinity
  p.jumpTap = !p.recovery && (hole < reach || hurdle || (hole === Infinity && (evade || avoidSlick)))
  if (sulfur && sulfur.d - p.d <= forward * p.testosterone) sulfur = null
  if (sulfur?.spinRadius && !p.barrier && forward > 0 && sulfur.d - p.d < 14 + forward * 0.58) {
    const gap = sulfurGap(sulfur, goal, time + (sulfur.d - p.d) / forward)
    if (Math.abs(gap) < sulfur.halfWidth + 1) goal += Math.sign(gap || 1) * (sulfur.halfWidth + 1.4) - gap
  } else if (sulfur && !p.barrier && sulfur.d - p.d < 14 + forward * 0.58 &&
      Math.abs(lateral(track, sulfur.d, goal, sulfur.x)) < sulfur.halfWidth + 1) {
    const side = sulfur.arc ? lateral(track, sulfur.d, sulfur.x, p.x) : ahead.offset - sulfur.x
    goal = sulfur.x + (side < 0 ? -1 : 1) * (sulfur.halfWidth + 1.4)
  }
  if (seg.slide || ahead.slide) {
    // Aim through the centre of a jump and give the crumbling side a
    // wider berth. A half-grip turn needs to start before the fracture.
    const slide = seg.slide ?? ahead.slide
    const d = track.local(p.d)
    const cut = slide.cuts.find(c => c.end > d && c.start < d + look * 1.7)
    goal = ahead.offset - (cut?.side ?? 0) * 2.6
  }
  if (seg.ragged && !track.polysome) {
    const dodge = seg.ragged.spikeAhead(track.local(p.d), goal, look * 1.65, time, forward)
    if (dodge) goal += dodge
  }
  if (race.branches.length) goal = branchLane(race, p, goal, 1.5) ?? goal
  if (race.caldera) goal = lavaLane(race, p, goal) ?? goal
  if (track.wells) goal = escapeLane(track, p, goal) ?? goal
  if (seg.tube < 1 && Math.abs(p.x - seg.offset) > seg.width - 1.8) goal = ahead.offset
  if (track.level.strictExit && seg.helix && seg.helix.end - track.local(p.d) < EXIT_APPROACH) goal = ahead.offset
  const ice = iceLane(race, p, goal, 4)
  if (ice !== undefined) goal = ice
  if (race.station) goal = bombLane(race, p, goal) ?? laserLane(race, p, goal) ?? goal
  const obstacle = track.polysome && polysomeAhead(race, p, goal, forward)
  if (obstacle) {
    goal += obstacle.shift
    if (!seg.tube) goal = clamp(goal, seg.offset - seg.width + 2, seg.offset + seg.width - 2)
  }
  const dx = lateral(track, p.d, p.x, goal)
  const bend = track.turn(p.d, p.d + look, p.x)
  const aim = Math.atan2(dx, look) + bend * 0.44 - p.yaw - p.turn * 0.068
  p.keys = KEY.GAS
  if (Math.abs(aim) > 0.042) p.keys |= aim > 0 ? KEY.RIGHT : KEY.LEFT
  // Start into the bend, then hold through neutral and small corrections.
  // Unwind at the exit, on a reversal or when the second stage is full.
  if (ice === undefined && !seg.slide && !ahead.slide && !p.jumpTap) {
    const side = p.driftSide
    const drift = side
      ? p.drift < LONG_DRIFT && side * aim > -0.16 && side * bend > (p.drift < DRIFT_LENGTH ? -0.03 : 0.05)
      : !p.mini && Math.abs(bend) > 0.12 && Math.sign(bend) * aim > 0.06
    if (drift) p.keys |= KEY.DRIFT
  }
  p.boostTap = (p.iptg || p.charge >= BOOST_UNIT) && !p.boosting && Math.max(p.kick, p.pad) < 0.2 && !impaired(p) &&
    p.v > 36 * p.speedFactor && seg.curve < 0.016 && Math.abs(p.x) < 4.5
  const target = racers.some(q => track.gap(p.d, q.d) > 0 && track.gap(p.d, q.d) < 83 && !q.finish &&
    Math.abs(lateral(track, p.d, p.x, q.x)) < 4)
  const item = p.inventory[0]?.kind
  p.fire = (obstacle?.kind === 'Lysozyme' && proteinInSight(race, p)) || (target && p.ammo > 0 && !p.cooldown)
  let use = false
  if (!item || isLipid(item)) {
    use = !!(item || p.lipids) && (p.inventory.length > 1 ||
      racers.some(q => !q.finish && !q.fall && track.gap(q.d, p.d) > 7 && track.gap(q.d, p.d) < 68 &&
        Math.abs(lateral(track, p.d, p.x, q.x)) < LIPID_RADIUS))
  } else if (item === 'mega') {
    use = target && !racers.some(q => !q.finish && track.gap(p.d, q.d) > 0 && track.gap(p.d, q.d) < 15)
    if (use) p.fire = false
  } else if (item === 'insulin') use = target
  else if (item === 'glycine') use = !p.glycine
  else if (item === 'testosterone') use = !p.testosterone
  else if (item === 'tele' || (item === 'c14' && time >= p.retryMutation)) use = racers.some(q => !q.finish && q.d > p.d)
  else use = item === 'gravity' && racers.some(q => q !== p && !q.finish && !q.gravity)
  p.dropTaps = Number(use)
}

const isLipid = kind => kind === 'single' || kind === 'triple'

export function carriedLipids(p) {
  let count = p.lipids
  for (const item of p.inventory) if (isLipid(item.kind)) count += item.uses
  return count
}

// The front box takes precedence over any lipids collected on the road.
export function canDropLipid(p) {
  if (p.fall || p.stun || p.finish) return false
  const item = p.inventory[0]
  return item ? isLipid(item.kind) : p.lipids > 0
}

const round = value => Math.round(value * 100) / 100

export class Race {
  constructor(track, entries, random = Math.random, raceSpeed) {
    this.track = track
    this.random = random
    this.tuning = defaultTuning
    this.cruiseScale = raceSpeeds[raceSpeed]?.cruise ?? 1
    this.baseSpeedFactor = this.speedFactor = raceSpeedFactor(track, raceSpeed)
    this.racers = entries.map((entry, i) => {
      // The right lane starts half a row behind the left lane.
      const { gridSlot = i, ...driver } = entry
      return newDriver({ ...driver, cruiseScale: this.cruiseScale }, gridSlot % 2 ? 2.6 : -2.6, -gridSlot * GRID_SPACING, this.speedFactor)
    })
    this.hidden = new Map()
    this.shots = []
    this.slicks = []
    this.walls = []
    if (track.theme.branches) this.orchid = new OrchidBranches(track, random())
    if (track.theme.caldera) this.caldera = new Caldera(random)
    if (track.theme.tidalClock) this.clock = new TidalClock(random)
    if (track.ice) this.brokenIce = new Set()
    if (track.station) this.station = new Station(track, random)
    this.branches = this.orchid?.active ?? []
    this.walledRamps = new Set()
    this.contacts = new Set()
    this.events = []
    this.time = raceStartTime(track)
    this.finishUntil = -Infinity
    this.endAt = Infinity
    this.waitSkipped = false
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
      if (p.iceSpeed !== undefined) p.iceSpeed *= ratio
    }
    this.speedFactor = factor
    return true
  }

  // Drop on the surface behind the tail. A barrel can open into a much
  // narrower ribbon in those few metres, so keep the same lane fraction.
  dropLipid(p) {
    if (!canDropLipid(p)) return false
    const track = this.track, d = p.d - 3.8
    const section = track.section(d), span = track.sample(d, 'span')
    const lane = (p.x - track.sample(p.d, 'offset')) / track.sample(p.d, 'span')
    const x = section.tube === 1 ? onSurface(lane * span, section) :
      track.sample(d, 'offset') + clamp(lane * span, LIPID_RADIUS - span, span - LIPID_RADIUS)
    this.slicks.push({ kind: 'lipid', d, x, owner: p.id, until: this.time + SLICK_LIFE })
    if (!p.inventory.length) p.lipids--
    this.events.push(['drop', p.id])
    return true
  }

  // Find the first slick crossed this tick, including across a lap seam.
  slickInPath(shot, from) {
    const track = this.track
    let nearest, distance = shot.d - from
    for (const o of track.itemsBetween(from, shot.d)) {
      if (o.kind !== 'lipid' || this.hidden.has(o.id) ||
          Math.abs(lateral(track, o.d, shot.x, o.x)) > o.halfWidth) continue
      nearest = o
      distance = o.d - from
      break
    }
    for (const o of this.slicks) {
      const gap = track.gap(from, o.d)
      if (gap < 0 || gap > distance || Math.abs(lateral(track, o.d, shot.x, o.x)) > LIPID_RADIUS) continue
      nearest = o
      distance = gap
    }
    return nearest
  }

  popLipid(shot, slick, driver) {
    if (driver) {
      const slot = driver.inventory.findIndex(item => isLipid(item.kind))
      if (slot < 0) driver.lipids--
      else if (!--driver.inventory[slot].uses) driver.inventory.splice(slot, 1)
    } else if (slick.id !== undefined) this.hidden.set(slick.id, this.time + 2.8)
    else this.slicks.splice(this.slicks.indexOf(slick), 1)
    const d = driver ? driver.d - LIPID_TRAIL * KART_SCALE : slick.d
    this.events.push(['lipidPop', shot.owner, driver?.id ?? null, round(d), round(shot.x)])
  }

  // Mutate a real Cα ahead of the next racer. Leave a full jump between
  // hurdles, including on the far side of the start line on a circuit.
  mutateProline(p) {
    let target
    for (const q of this.racers) {
      if (!q.finish && !q.fall && q.d > p.d && (!target || q.d < target.d)) target = q
    }
    if (!target) {
      this.events.push(['noTarget', p.id])
      return false
    }
    const track = this.track
    const speed = Math.max(topSpeed(target), target.v)
    const lead = speed * Math.max(1.25, target.recovery + AIR_TIME / 2)
    const spacing = speed * AIR_TIME
    // Look up to five seconds ahead so a ramp can be skipped even on
    // long loops where the next two Cα sites are far apart.
    let nearest = Math.min(5 * speed, track.raceLength - target.d)
    let site
    sites: for (const d of track.residues) {
      const gap = track.gap(target.d, d)
      if (gap < lead || gap >= nearest) continue
      const section = track.section(d)
      if (section.bridge || section.slide || section.ragged) continue
      if (this.walls.some(w => Math.abs(track.gap(d, w.d)) < spacing)) continue
      for (const o of track.itemsBetween(d - spacing, d + spacing)) {
        if (o.kind === 'proline' || o.kind === 'ramp' || o.overGap) continue sites
        // Jumping over a ground-level box would make it unreachable.
        if (o.kind === 'box' && Math.abs(o.d - d) < spacing / 3) continue sites
      }
      nearest = gap
      site = d
    }
    if (site === undefined) {
      this.events.push(['noSite', p.id])
      return false
    }
    this.walls.push({ kind: 'c14', d: site, until: this.time + WALL_LIFE })
    this.events.push(['mutation', target.id, p.id])
    return true
  }

  useItem(p) {
    if (p.fall || p.stun || p.finish) return
    const item = p.inventory[0]
    if (!item) return this.dropLipid(p)
    switch (item.kind) {
      case 'single':
      case 'triple':
        if (!this.dropLipid(p)) return
        break
      case 'gravity':
        for (const q of this.racers) if (q !== p && !q.finish) setGravity(q, GRAVITY_TIME)
        break
      case 'glycine':
        p.glycine = GLYCINE_TIME
        break
      case 'testosterone':
        if (!p.testosterone) p.v *= ARMOR_SPEED
        p.testosterone = TESTOSTERONE_TIME
        p.slip = p.hit = p.sulfur = 0
        break
      case 'c14':
        if (!this.mutateProline(p)) {
          if (p.bot) p.retryMutation = this.time + 0.8
          return
        }
        break
      case 'tele':
        if (!this.racers.some(q => !q.finish && q.d > p.d)) {
          this.events.push(['noTarget', p.id])
          return
        }
        this.launchShot(p, 'tele')
        break
      case 'mega':
      case 'insulin':
        this.launchShot(p, item.kind)
        break
    }
    if (!isLipid(item.kind)) this.events.push(['use', p.id, item.kind])
    if (!--item.uses) p.inventory.shift()
  }

  slip(p) {
    p.stats.slips++
    p.v *= 1 - 0.1 * hitLoss(p)
    p.slip = 1.4
    p.vx += p.x > 0 ? -12 : 12
  }

  hitWall(p) {
    p.stats.walls++
    p.v *= wallRetention(p)
    p.kick = p.pad = p.drift = p.driftSide = p.mini = p.miniStage = p.jump = 0
    p.jumpTap = false
    p.hop = p.recovery = HOP_TIME
    clearRamp(p)
  }

  hitIce(p, site) {
    if (site.kind === 'iceWall' && (p.testosterone || turbo(p) || p.shieldBoost)) {
      this.brokenIce.add(site.ca)
      p.stats.wallsBroken++
      this.events.push(['iceBreak', p.id, site.ca, round(site.d), round(p.x), round(p.v * Math.cos(p.yaw))])
      if (p.testosterone) return
      // Spend the entire boost chain. Don't accelerate a kart that braked
      // or suffered a hit since starting the boost.
      p.boosting = p.kick = p.pad = p.mini = p.miniStage = p.slamBoost = 0
      p.startTime = p.shieldBoost = p.auto = 0
      p.v = Math.min(p.v, p.iceSpeed ?? topSpeed(p))
      return
    }
    p.iceFall = site.kind === 'iceWall' ? 1 : 2
    p.stats.walls++
    p.auto = p.startTime = 0
    fall(p)
  }

  breakWall(p, wall) {
    p.stats.wallsBroken++
    // Send the impact site and forward momentum even if the kart has
    // already left the wall by the time the next snapshot goes out.
    this.events.push(['wallBreak', p.id, wall.kind, round(wall.d), round(p.x), round(p.v * Math.cos(p.yaw))])
  }

  landSlam(p, ca, height) {
    p.stats.slams++
    this.events.push(['slam', p.id, ca, round(p.d), round(p.x)])
    // Measure the rear semicircle along the ribbon. Another kart can be
    // airborne on this same ramp and still be below the start of the dive.
    for (const q of this.racers) {
      if (q === p || q.finish || q.fall || q.stun || q.shield || q.auto) continue
      const gap = this.track.gap(q.d, p.d)
      if (gap < 0 || gap > SLAM_RADIUS || jumpHeight(q) > height) continue
      if (Math.hypot(gap, lateral(this.track, p.d, p.x, q.x)) > SLAM_RADIUS) continue
      this.impact(q, { kind: 'slam', owner: p.id })
    }
    // The first landing claims this sheet for the heat, even after expiry.
    if (this.walledRamps.has(ca)) return
    this.walledRamps.add(ca)
    this.walls.push({ kind: 'slam', d: p.d - SLAM_WALL_OFFSET, until: this.time + WALL_LIFE })
  }

  collectOxygen(p, id) {
    if (p.ammo >= MAX_AMMO || this.hidden.has(id)) return
    p.ammo++
    this.hidden.set(id, this.time + 2.8)
    this.events.push(['oxygen', p.id, id])
  }

  collect(p, from, wasJumping = false, previousX = p.x, wasSlamming = false) {
    const height = jumpHeight(p)
    const crest = this.track.section(p.d).ragged
    if (this.track.polysome) {
      const body = ribosomeContact(this, p, from, previousX, STEP)
      if (body && body !== p.ribosome) {
        this.hitWall(p)
        this.events.push(['ribosome', p.id])
      }
      p.ribosome = body
      if (!p.shield && !p.auto) {
        const site = proteinContact(this, p, from, previousX, height + 1.27, 1, STEP)
        if (site) {
          consumeProtein(this, site)
          if (!this.block(p)) this.hit(p, 'lysozyme')
        }
      }
    }
    if (crest && !p.ribosome) {
      const panel = crest.crossing(this.track.local(from), previousX, this.track.local(p.d), p.x)
      const content = panel && crest.content(panel, this.time)
      if (content === 'spike') {
        this.hitWall(p)
        this.events.push(['spike', p.id])
      } else if (panel) {
        // A normal jump clears the ridge within reach of the floating O₂.
        if (content === 'oxygen' && height <= panel.height + 1) this.collectOxygen(p, panel.id)
        if (height < crest.height) {
          p.v *= 0.8
          this.events.push(['crest', p.id])
        }
      }
    }
    // A slide cancels the landing boost, but the dive still clears hazards on touchdown.
    const smash = p.testosterone || slamProtected(p) || wasSlamming
    if (smash || (!p.shield && !p.auto)) {
      for (let i = this.walls.length - 1; i >= 0; i--) {
        const wall = this.walls[i]
        const gap = this.track.gap(from, wall.d)
        if (gap <= 0 || gap > p.d - from || height > wallHeight(this.track, wall, this.time)) continue
        if (smash) {
          this.walls.splice(i, 1)
          this.breakWall(p, wall)
          continue
        }
        this.hitWall(p)
        this.events.push([wall.kind === 'c14' ? 'proline' : 'wall', p.id])
      }
    }
    if (height <= 0.48) {
      for (let i = this.slicks.length - 1; i >= 0; i--) {
        const o = this.slicks[i]
        const gap = this.track.gap(from, o.d)
        if (o.owner === p.id || gap <= 0 || gap > p.d - from || Math.abs(lateral(this.track, o.d, p.x, o.x)) > LIPID_RADIUS) continue
        this.slicks.splice(i, 1)
        if (smash) {
          this.events.push(['lipidBreak', p.id])
          continue
        }
        if (p.shield || p.auto) continue
        const owner = this.racers.find(q => q.id === o.owner)
        if (owner) owner.stats.slicks++
        this.slip(p)
        this.events.push(['lipid', p.id], ['slickHit', o.owner])
      }
    }
    let collectedRow, energyRow
    for (const item of this.track.itemsBetween(from, p.d)) {
      if (this.hidden.has(item.id)) continue
      if (item.kind === 'portal') {
        // Test the centre of the kart where it crosses the circular opening.
        if (!p.jump) continue
        const past = (p.d - item.d) / (p.d - from)
        const x = p.x + (previousX - p.x) * past
        const y = altitude(p, p.jump + past * STEP)
        if (Math.hypot(x - item.x, y - JUMP_HEIGHT) > item.halfWidth) continue
        turboPickup(p)
        this.events.push(['portal', p.id, item.id])
        continue
      }
      // A proline spans the entire ribbon, including the curb and tube seam.
      if (item.kind !== 'proline') {
        const dx = item.spinRadius ? sulfurGap(item, p.x, this.time) : lateral(this.track, item.d, p.x, item.x)
        if (Math.abs(dx) > (item.halfWidth ?? 2.05)) continue
      }
      // The jump lane runs through the suspended prize. Approaching
      // along the rim or in a proline bounce can't collect it.
      if (item.overGap && (!p.jump || height < 1 || height > 6)) continue
      if (item.kind === 'shield') {
        // The whole jumping lane belongs to the badge, from takeoff
        // through the landing tick. A proline bounce isn't a jump.
        if (item.ground || p.jump || wasJumping) {
          const boosted = !!p.barrier && !item.overGap
          grantShield(p, true, !item.overGap)
          this.events.push(['shield', p.id, boosted])
        }
        continue
      }
      if (item.kind === 'sulfur') {
        if (this.block(p, true) || p.shield || p.auto) continue
        // The column extends well above even the apex of a jump.
        this.slip(p)
        p.sulfur = SULFUR_TIME
        this.events.push(['sulfur', p.id, item.id])
        continue
      }
      // A pad at the same Cα rewards jumping the barrier on the gold line.
      if (item.hurdle) {
        if (height <= this.track.level.proline) continue
      } else if (!item.overGap && item.kind !== 'proline' && height > (pickupHeight[item.kind] ?? 1.9)) continue
      const energy = item.kind === 'sugar' || item.kind === 'atp'
      // The hitboxes meet on the centre line. Leave one for the next kart.
      if (energy && energyRow === item.d) continue
      switch (item.kind) {
        case 'base':
          // A kart exactly on a seam takes just one base from this row.
          if (collectedRow === item.ca) continue
          collectedRow = item.ca
          collectBase(p, item.base)
          this.hidden.set(item.id, this.time + 2.8)
          this.events.push(['base', p.id, item.id, item.base])
          continue
        case 'ramp':
          if (p.jump || p.hop) continue
          launchRamp(p, item.ca)
          break
        case 'box': {
          if ((!item.overGap && this.time + 1e-8 < BOX_START) || p.lastBox === item.ca) continue
          p.lastBox = item.ca
          // Practice boxes have a fixed reward for the current exercise.
          const kind = item.reward ?? rollReward(this.racers, p, this.random, p.charge >= tankCapacity(p), this.track.level.fullRails)
          p.stats.boxes++
          giveItem(p, kind)
          this.hidden.set(item.id, this.time + BOX_RESPAWN)
          this.events.push(['box', p.id, kind])
          continue
        }
        case 'oxygen':
          this.collectOxygen(p, item.id)
          continue
        case 'lipidPickup':
          if (p.lipids === MAX_LIPIDS) continue
          p.lipids++
          break
        case 'sugar':
          if (p.charge >= tankCapacity(p)) continue
          giveItem(p, 'sugar')
          break
        case 'atp':
          p.kick = ATP_TIME
          p.v = Math.max(p.v, basePace(p) + 15 * speedScale(p))
          break
        case 'pad':
          if (p.ribosome) continue
          p.stats.pads++
          turboPickup(p)
          break
        case 'proline':
          if (height > this.track.level.proline) continue
          if (smash) {
            this.breakWall(p, item)
            continue
          }
          if (p.shield || p.auto) continue
          this.hitWall(p)
          break
        case 'lipid':
          if (p.jump) continue
          if (smash) {
            this.events.push(['lipidBreak', p.id])
            continue
          }
          if (wasJumping || p.shield || p.auto) continue
          this.slip(p)
          break
      }
      if (energy) {
        energyRow = item.d
        this.hidden.set(item.id, this.time + ENERGY_RESPAWN)
      } else if (item.kind === 'lipidPickup') this.hidden.set(item.id, this.time + 2.8)
      this.events.push([item.kind, p.id, item.id])
    }
  }

  shoot(p) {
    if (!p.ammo || p.cooldown > 0) return
    p.ammo--
    p.cooldown = 0.36
    this.launchShot(p, 'oxygen')
    this.events.push(['fire', p.id])
  }

  launchShot(p, kind) {
    this.shots.push({ id: ++this.shotId, kind, owner: p.id, d: p.d, x: p.x, warned: kind === 'mega' ? new Set() : null,
      // Aim at the same slightly displaced point throughout a CPU shot's flight.
      aimError: p.bot && kind === 'oxygen' ? (this.random() - 0.5) * 2.7 : 0,
      life: kind === 'mega' ? 4 : kind === 'insulin' ? 2.2 : 1.65 })
  }

  block(p, shatter = false) {
    if (p.testosterone) {
      this.events.push(['armorBlock', p.id])
      return true
    }
    if (!p.barrier) return false
    p.stats.shieldSaves++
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
    if ((s.kind === 'mega' || p.testosterone) && this.block(p)) return
    if (s.kind === 'tele') p.stats.lastTeleHit = this.time
    if (s.kind === 'mega' && p.id === s.owner) p.stats.backfires++
    if (s.kind === 'mega' && p.id !== s.owner) this.recordHit(s.owner, p.id)
    stun(p, s.kind === 'mega' ? MEGA_STUN : TELE_STUN)
    this.events.push([s.kind === 'mega' ? 'blast' : 'teleBlast', p.id, s.owner, round(p.d), round(p.x)])
  }

  recordHit(shooter, target) {
    const owner = this.racers.find(q => q.id === shooter)
    if (!owner) return
    owner.stats.hits++
    owner.stats.targets.add(target)
  }

  hit(p, kind, owner) {
    p.hit = 1.65
    p.hitKind = kind
    p.v *= hitRetention(p)
    if (impaired(p)) p.kick = p.pad = 0
    p.shield = 1.9
    this.events.push([kind, p.id, owner])
  }

  impact(p, s) {
    if (s.kind === 'slam' && slamProtected(p)) return
    if (s.kind === 'mega') {
      this.blast(p, s)
      const owner = this.racers.find(q => q.id === s.owner)
      if (owner && !owner.finish && !owner.fall &&
          Math.hypot(this.track.gap(owner.d, p.d), lateral(this.track, p.d, p.x, owner.x)) < 12) this.blast(owner, s)
    } else if (!this.block(p)) {
      if (s.kind === 'insulin') {
        const owner = this.racers.find(q => q.id === s.owner)
        const gain = BOOST_UNIT + p.charge
        if (owner) {
          owner.charge += gain
          owner.stats.stolen += p.charge
        }
        p.charge = 0
        this.events.push(['drain', p.id, s.owner, round(gain / BOOST_UNIT)])
      } else {
        if (s.kind === 'oxygen') this.recordHit(s.owner, p.id)
        this.hit(p, s.kind === 'slam' ? 'slamHit' : 'hit', s.owner)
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

  clearMega(p, s) {
    s.cleared ??= new Set()
    if (s.cleared.has(p.id)) return
    s.cleared.add(p.id)
    driftBoost(p, 2)
    this.events.push(['burst', p.id, 'mega'])
  }

  // An incoming cannon round has a fixed course. Intersect the two
  // movements at the same instant, even at maximum boosted kart speed.
  cannonShot(s) {
    const old = s.d, oldX = s.x
    advanceShell(s, STEP)
    s.life -= STEP
    const width = MEGA_HITBOX.width * CANNON_SCALE
    const height = MEGA_HITBOX.height * CANNON_SCALE
    const track = this.track
    if (s.life <= 0 || (!track.closed && s.d < 0) || track.section(s.d).slide) return false
    for (const p of this.racers) {
      if (p.finish || p.fall || p.shield || p.stun || p.auto) continue
      const before = track.gap(p.from, old), gap = track.gap(p.d, s.d)
      if (before < 0 || s.cleared?.has(p.id)) continue
      if (gap <= 0) {
        const f = before / (before - gap || 1)
        const x = p.fromX + lateral(track, p.d, p.fromX, p.x) * f
        if (Math.abs(lateral(track, p.d, oldX + (s.x - oldX) * f, x)) >= width) continue
        const dy = jumpHeight(p) + 1.35 - shellHeight(track, s, (f - 1) * STEP * CANNON_SPEED)
        if (dy > height && p.jump) this.clearMega(p, s)
        if (Math.abs(dy) >= height) continue
        this.warnMega(s, p)
        this.impact(p, s)
        p.megaIncoming = 0
        return false
      }
      const eta = gap / (CANNON_SPEED + p.v * Math.cos(p.yaw))
      if (eta > Math.min(1.35, s.life) || shellHeight(track, s, CANNON_SPEED * eta) > 1.35 + height) continue
      const lane = s.x + s.slope * CANNON_SPEED * eta
      if (Math.abs(lateral(track, s.d, lane, p.x)) >= width) continue
      this.warnMega(s, p)
      if (!p.megaIncoming || eta < p.megaIncoming) p.megaIncoming = eta
    }
    return true
  }

  projectiles() {
    for (const p of this.racers) p.incoming = p.megaIncoming = 0
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      if (s.gun !== undefined) {
        if (!this.cannonShot(s)) this.shots.splice(i, 1)
        continue
      }
      if (s.kind === 'tele') {
        if (!this.telepathic(s)) this.shots.splice(i, 1)
        continue
      }
      const mega = s.kind === 'mega'
      const speed = SHOT_SPEEDS[s.kind]
      const turn = mega ? 45 : s.kind === 'insulin' ? 18 : 4.725
      const acquire = s.kind === 'oxygen' ? 4.5 : 5.5
      const reach = mega ? MEGA_HITBOX.reach : 1.5 * KART_SCALE
      const tail = mega ? MEGA_HITBOX.tail : 1.2
      const width = mega ? MEGA_HITBOX.width : 2.35 * KART_SCALE
      s.life -= STEP
      const old = s.d, previousX = s.x
      s.d += STEP * speed
      const seg = this.track.section(s.d)
      const from = this.track.section(old)
      s.x = onSurface(s.x, from) * exitScale(this.track, old, s.d, from)
      if (this.track.polysome) {
        const site = proteinContact(this, s, old, previousX, 1.85, mega ? 1.5 : 0.6, STEP)
        if (site) {
          const owner = this.racers.find(p => p.id === s.owner)
          if (owner) {
            giveItem(owner, 'sugar')
            this.events.push(['sugar', owner.id, site.id, 'lysozyme'])
          }
          consumeProtein(this, site)
          this.shots.splice(i, 1)
          continue
        }
      }
      const oxygen = s.kind === 'oxygen'
      const slick = oxygen && this.slickInPath(s, old)
      let first = slick ? this.track.gap(s.d, slick.d) : Infinity
      let nearest = Infinity, aim = 0, target, victim, carrier
      for (const p of this.racers) {
        if (p.id === s.owner || p.finish || p.fall || p.shield || p.stun || this.track.gap(old, p.d) < -tail) continue
        const dx = lateral(this.track, s.d, s.x, p.x)
        const gap = this.track.gap(old, p.d) - (s.d - old)
        if (jumpHeight(p) > (mega ? MEGA_HITBOX.height : 1.95)) {
          if (this.station && mega && p.jump && Math.abs(dx) < width && gap <= 0 &&
              this.track.gap(old, p.from) > 0) this.clearMega(p, s)
          continue
        }
        if (s.cleared?.has(p.id)) continue
        // A trailing lipid can absorb a shot before it reaches the hull.
        // Keep the first contact along the shot path, independent of grid order.
        if (oxygen && !p.barrier && !p.testosterone) {
          const back = gap - LIPID_TRAIL * KART_SCALE
          if (back <= 0 && back >= old - s.d && back < first) {
            const count = carriedLipids(p)
            const half = (count - 1) * LIPID_SPACING * KART_SCALE / 2
            if (count && Math.abs(dx) < half + 0.8) {
              first = back
              carrier = p
              victim = null
            }
          }
        }
        if (gap <= reach && Math.abs(dx) < width && gap - reach < first) {
          first = gap - reach
          victim = p
          if (!oxygen) break
        }
        if (gap < nearest && (mega || Math.abs(dx) < acquire)) {
          nearest = gap
          aim = dx + (s.aimError ?? 0)
          target = p
        }
      }
      if (victim) {
        if (mega) this.warnMega(s, victim)
        this.impact(victim, s)
        victim.incoming = victim.megaIncoming = s.life = 0
      } else if (slick || carrier) {
        this.popLipid(s, slick, carrier)
        this.shots.splice(i, 1)
        continue
      }
      if (target && (!target.jump || mega) && s.life > 0) {
        const closing = speed - target.v * Math.cos(target.yaw)
        const eta = (nearest - reach) / closing
        const key = mega ? 'megaIncoming' : 'incoming'
        if (closing > 0 && eta > 0 && eta <= Math.min(s.life, mega ? 1.35 : 0.82) &&
            s.d + speed * eta < this.track.raceLength && Math.abs(aim) < width + turn * eta) {
          if (mega) this.warnMega(s, target)
          if (!target[key] || eta < target[key]) target[key] = eta
        }
      }
      s.x += clamp(aim, -STEP * turn, STEP * turn)
      if (seg.tube === 1) s.x = wrap(s.x, seg.radius)
      if (s.life <= 0 || s.d > this.track.raceLength) this.shots.splice(i, 1)
    }
  }

  contact(a, b, sign, shareA, shareB) {
    if (a.testosterone || b.testosterone) {
      if (a.testosterone && b.testosterone) return
      const [striker, victim, push] = a.testosterone ? [a, b, sign * shareB] : [b, a, -sign * shareA]
      victim.shove = clamp(victim.shove + push * 24, -26, 26)
      if (!victim.shield && !victim.auto && !this.block(victim)) {
        striker.stats.rams++
        this.hit(victim, 'ramHit', striker.id)
      }
      return
    }
    const turboA = turbo(a), turboB = turbo(b)
    const shove = (turboA && turboB ? 7 : 4.2) + Math.min(4, Math.abs(a.vx - b.vx) * 0.15 + Math.abs(a.v - b.v) * 0.08)
    const samePower = turboA === turboB
    a.shove = clamp(a.shove - sign * shareA * (samePower ? shove : turboA ? 2 : 18), -21, 21)
    b.shove = clamp(b.shove + sign * shareB * (samePower ? shove : turboB ? 2 : 18), -21, 21)
    if (!samePower) {
      const [striker, victim] = turboA ? [a, b] : [b, a]
      this.events.push(['bump', victim.id, striker.id])
    }
  }

  bump() {
    const scale = KART_SCALE * CONTACT_SIZE
    const length = 2.8 * scale, width = HULL_WIDTH * CONTACT_SIZE
    // Apply one impulse per contact. Staying alongside another driver does
    // not retrigger the impact until the two hulls have separated.
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i]
      for (let j = 0; j < i; j++) {
        const b = this.racers[j]
        const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id)
        const gap = this.track.gap(a.d, b.d)
        const dz = Math.abs(gap)
        const d = a.d + gap / 2
        const dx = lateral(this.track, d, a.x, b.x)
        if (a.finish || a.fall || a.stun || b.finish || b.fall || b.stun || dz > 3.5 * scale || Math.abs(dx) > 4.2 * scale ||
            Math.abs(jumpHeight(a) - jumpHeight(b)) > 2.1 * scale) {
          this.contacts.delete(key)
          continue
        }
        if (dz >= length) continue
        const overlap = width * Math.sqrt(1 - (dz / length) ** 2) - Math.abs(dx)
        if (overlap <= 0) continue
        const sign = dx < 0 || (!dx && a.id < b.id) ? -1 : 1
        // Split the correction and impulse by inverse mass. Equal weights
        // keep the original contact, even for two very large proteins.
        const massA = racerMass(a), massB = racerMass(b)
        const shareA = 2 * massB / (massA + massB), shareB = 2 * massA / (massA + massB)
        const push = sign * Math.min(0.36, overlap / 2)
        const seg = this.track.section(d)
        a.x = onSurface(a.x - push * shareA, seg)
        b.x = onSurface(b.x + push * shareB, seg)
        if (!this.contacts.has(key)) {
          this.contacts.add(key)
          this.contact(a, b, sign, shareA, shareB)
        }
        slideOnRail(a, this.track, guardContact(a, this.track))
        slideOnRail(b, this.track, guardContact(b, this.track))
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
        p.boostTap = p.fire = false
        p.dropTaps = 0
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
    for (const [id, until] of this.hidden) if (until <= this.time + 1e-8) this.hidden.delete(id)
    while (this.slicks.length && this.slicks[0].until <= this.time) this.slicks.shift()
    while (this.walls.length && this.walls[0].until <= this.time + 1e-8) this.walls.shift()
    this.orchid?.update(this, topSpeed, SLIDE_SPEED)
    this.caldera?.update(this, topSpeed)
    this.station?.update(this)
    // Measure all gaps before any driver advances this tick.
    for (const p of this.racers) updateDraft(p, this.racers, this.track)
    // Resolve items before anyone moves. A gravity pulse must affect
    // every opponent on the same tick, regardless of starting order.
    for (const p of this.racers) {
      if (p.finish || p.fall || p.stun) continue
      if (p.bot && Math.round(this.time / STEP) % 3 === 0) botInput(p, this)
      if (p.dropTaps) {
        this.useItem(p)
        while (--p.dropTaps && canDropLipid(p)) this.useItem(p)
        p.dropTaps = 0
      }
    }
    const landings = []
    // Crossings within one tick can be in a different order than the grid.
    const firstFinish = this.finishUntil === -Infinity
    for (const p of this.racers) {
      if (p.finish) continue
      if (this.station) {
        p.from = p.d
        p.fromX = p.x
      }
      p.boostPressed = false
      if (p.fall > 0) {
        tickEffects(p, STEP)
        tickSpeedEffects(p, STEP)
        p.fall = Math.max(0, p.fall - STEP)
        if (!p.fall) {
          const line = (this.track.lap(p.d) - 1) * this.track.length
          // A fall just beyond the exit can otherwise respawn inside
          // the final hole and immediately start another drop.
          const deck = this.track.section(p.d).deck ?? (p.d - line >= 32 && this.track.section(p.d - 32).deck)
          p.d = Math.max(line, deck ? line + deck.restart(p.d - line) : p.d - 32)
          p.x = this.track.section(p.d).offset
          if (p.iceFall) {
            const road = this.track.section(p.d)
            const safe = iceLane(this, p, p.x, 3.5) ?? p.x
            p.x = clamp(safe, road.offset - road.span * 0.8, road.offset + road.span * 0.8)
            p.iceFall = 0
          }
          p.vx = p.turn = p.yaw = 0
          p.v = p.stun ? 0 : 18 * impulseScale(p)
          p.shield = 1.6
          p.branchFall = p.branchStart = p.branchHeight = 0
          p.lavaFall = 0
          this.events.push(['return', p.id])
        }
        continue
      }
      if (p.stun) {
        p.fire = false
        p.dropTaps = 0
        if (p.stun >= STEP) {
          moveKart(p, this.track, STEP)
          this.timeLap(p)
          continue
        }
      }
      if (p.fire) this.shoot(p)
      p.fire = false
      if (p.auto && !p.recovery) {
        const reach = (jumpTime(p) / 2 + 0.01) * p.v
        const vulnerable = p.testosterone < jumpTime(p) / 2 + 0.01
        if (vulnerable && this.walls.some(w => this.track.gap(p.d, w.d) > 0 && this.track.gap(p.d, w.d) <= reach)) p.jumpTap = true
        for (const item of this.track.itemsBetween(p.d, p.d + reach)) {
          if (item.overGap || (vulnerable && item.kind === 'proline')) p.jumpTap = true
        }
      }
      const from = p.d, previousX = p.x
      const mini = p.mini
      const { ramp, slamHeight } = p
      const jumping = p.jump > 0, requested = p.jumpTap
      if (this.brokenIce && !turbo(p) && !p.shieldBoost) p.iceSpeed = p.v
      drive(p, this.track, STEP)
      if (p.captured) {
        this.events.push(['capture', p.id])
        continue
      }
      if (p.boostPressed) p.stats.boosts++
      if (p.driftSide || p.draft || jumping || p.jump) {
        const distance = this.track.residueDistance(from, Math.min(p.d, this.track.raceLength))
        if (p.driftSide) p.stats.driftResidues += distance
        if (p.draft) p.stats.draftResidues += distance
        if (jumping || p.jump) p.stats.airResidues += distance
      }
      if (requested && !p.jumpTap && p.jump) {
        p.stats.jumps++
        this.events.push(['jump', p.id])
      }
      if (p.mini > mini) this.events.push([p.miniStage === 2 ? 'burst' : 'drift', p.id])
      const ice = this.brokenIce && !p.fall && iceContact(this, p, from, previousX)
      if (ice) this.hitIce(p, ice)
      if (this.station && !p.fall && !p.shield && !p.auto) {
        if (bombContact(this, p)) this.blast(p, { kind: 'mega' })
        else if (laserContact(this, p, from, previousX, STEP) && !this.block(p)) this.hit(p, 'laser')
      }
      if (this.caldera && !p.fall && !p.auto && !p.shield && jumpHeight(p) <= 0.48 &&
          inLava(this, p, from, previousX)) {
        p.lavaFall = 1
        fall(p)
      }
      if (this.branches.length && !p.fall && !p.auto && !p.shield) {
        const height = jumpHeight(p)
        const side = swat(this, p, from, previousX, height)
        if (side) {
          p.branchFall = side
          p.branchStart = this.time
          p.branchHeight = height
          fall(p)
        }
      }
      if (p.fall) {
        if (this.track.lap(p.d) !== this.track.lap(from)) p.d = from
        const event = p.iceFall ? 'iceHit' : p.branchFall ? 'swat' : p.lavaFall ? 'incinerate' : 'fall'
        this.events.push([event, p.id])
      } else {
        if (slamHeight && !p.jump && p.d < this.track.raceLength) landings.push([p, ramp, slamHeight])
        this.timeLap(p)
        if (this.track.lap(p.d) > this.track.lap(from)) {
          p.lastBox = undefined
          this.events.push(['lap', p.id, this.track.lap(p.d)])
        }
        // A pad under the broken wall must not immediately replace the
        // boost it absorbed. Testosterone drivers keep the normal rewards.
        if (!ice || p.testosterone) this.collect(p, from, jumping, previousX, slamHeight)
        if (p.d >= this.track.raceLength) {
          clearDraft(p)
          clearRamp(p)
          p.finish = this.time - (p.d - this.track.raceLength) / Math.max(1, p.v)
          // A later crossing must never restart a cancelled or running clock.
          if (firstFinish) this.endAt = Math.min(this.endAt, p.finish + FINISH_WAIT)
          this.finishUntil = this.time + FINISH_FLIGHT
          p.d = this.track.raceLength
          p.vx = p.turn = p.drift = p.driftSide = p.mini = p.shove = 0
          this.events.push(['finish', p.id])
        }
      }
    }
    // Use everyone's position at touchdown, independent of grid order.
    for (const [p, ca, height] of landings) this.landSlam(p, ca, height)
    this.bump()
    this.projectiles()
  }

  get done() {
    return this.time >= this.finishUntil && (this.time >= this.endAt || this.racers.every(p => p.finish))
  }

  // A kart pushed back over the gate cannot complete the same lap twice.
  timeLap(p) {
    const laps = this.track.lapIndex(p.d)
    if (laps <= p.laps) return
    const now = this.time - (p.d - laps * this.track.length) / Math.max(1, p.v)
    p.bestLap = Math.min(p.bestLap || Infinity, now - p.lapStart)
    p.lapStart = now
    p.laps = laps
  }

  snapshot() {
    return {
      type: 'tick', time: round(this.time), endAt: Number.isFinite(this.endAt) ? round(this.endAt) : null,
      speedFactor: this.speedFactor, cruiseScale: this.cruiseScale, tuning: this.tuning,
      ...(this.clock && { timeScale: this.clock.rate }),
      racers: this.racers.map(p => [p.id, round(p.d), round(p.x), round(p.v), round(p.vx),
        p.ammo, p.charge, round(p.kick), round(p.boosting), round(p.hit), round(p.slip),
        round(p.fall), Math.round(p.finish * 1000), round(p.shield), p.keys,
        Math.round(p.jump * 1000) / 1000, round(p.recovery), round(p.shove), round(p.yaw), round(p.turn),
        // Keep the old speed multiplier slot neutral for connected LAN clients.
        round(p.drift) * p.driftSide, round(p.mini), 1, round(p.hop),
        round(p.pad), round(p.incoming), p.lipids, p.startPower, round(p.startTime),
        p.inventory.map(o => [o.kind, o.uses]), round(p.megaIncoming), Math.round(p.stun * 1000) / 1000,
        round(p.iptg), round(p.auto), round(p.barrier), p.blocks, p.weak, p.miniStage, round(p.sulfur),
        round(p.gravity), round(p.landingSpeed), p.jumpTap, round(p.followTime), round(p.draft),
        p.ramp, Math.round(p.slamIn * 1000) / 1000, round(p.slamHeight), round(p.slamBoost),
        p.hit ? p.hitKind : '', round(p.glycine), round(p.shieldBoost), round(p.testosterone),
        ...(p.bases ? [round(p.stunDuration), round(p.stunLift), 0, 0, 0, 0, 0, 0,
          Object.fromEntries(Object.entries(p.bases).map(([k, times]) => [k, times.map(t => Math.round(t / STEP))]))] :
          p.stun ? [round(p.stunDuration), round(p.stunLift), ...(p.captured ? [0, 0, 0, 0, 0, p.captured] : [])] :
          p.branchFall ? [0, 0, p.branchFall, round(p.branchStart), round(p.branchHeight)] :
          p.lavaFall ? [0, 0, 0, 0, 0, 1] :
          p.iceFall ? [0, 0, 0, 0, 0, 0, p.iceFall] : [])]),
      ...(this.brokenIce?.size && { brokenIce: [...this.brokenIce] }),
      ...(this.caldera && { caldera: {
        eruption: this.caldera.eruption,
        lava: this.caldera.lava.map(pool => [pool.ca, round(pool.hit)]),
      } }),
      ...(this.station && { station: {
        dock: this.station.dock,
        volleys: this.station.volleys.map(({ gun, fire }) => ({ gun, fire: round(fire) })),
        passes: [...this.station.passes],
        bombs: this.station.bombs.map(({ struck, ...bomb }) => bomb),
      } }),
      shots: this.shots.map(s => [s.id, round(s.d), round(s.x), s.kind, s.target, s.lock, s.dodged,
        ...(s.gun === undefined ? [] : [s.gun, s.slope])]),
      slicks: this.slicks.map(s => [round(s.d), round(s.x)]),
      walls: this.walls.map(w => [round(w.d), round(w.until), w.kind]),
      ...(this.branches.length && { branches: this.branches.map(({ d, x, born, swat }) =>
        [round(d), round(x), round(born), ...(swat ? [round(swat.start), ...swat.victims] : [])]) }),
      hidden: [...this.hidden.keys()], events: this.events.splice(0),
    }
  }
}

export function unpack(row, speedFactor = 1, tuning = defaultTuning, cruiseScale = 1) {
  const [id, d, x, v, vx, ammo, charge, kick, boosting, hit, slip, fall, ms, shield, keys,
    jump, recovery, shove, yaw, turn, drift, mini, , hop, pad, incoming, lipids, startPower, startTime,
    inventory, megaIncoming, stun, iptg, auto, barrier, blocks, weak, miniStage, sulfur,
    gravity, landingSpeed, jumpTap, followTime, draft, ramp, slamIn, slamHeight, slamBoost, hitKind, glycine, shieldBoost, testosterone,
    stunDuration = 0, stunLift = 0, branchFall = 0, branchStart = 0, branchHeight = 0, lavaFall = 0, iceFall = 0, captured = 0, bases] = row
  return { id, speedFactor, cruiseScale, tuning, d, x, v, vx, ammo, charge, kick, boosting, hit, slip, fall, jump, recovery, shove, yaw, turn,
    branchFall, branchStart, branchHeight, lavaFall, iceFall, captured,
    bases: bases && Object.fromEntries(Object.entries(bases).map(([k, ticks]) => [k, ticks.map(n => n * STEP)])),
    drift: Math.abs(drift), driftSide: Math.sign(drift), mini, hop, pad, incoming,
    finish: ms / 1000, shield, keys, cooldown: 0, lipids, dropTaps: 0, startPower, startTime,
    inventory: inventory.map(([kind, uses]) => ({ kind, uses })), megaIncoming,
    stun, stunDuration, stunLift, iptg, auto, barrier, blocks, weak, miniStage, sulfur, gravity, landingSpeed, jumpTap,
    followTime, draft, ramp, slamIn, slamHeight, slamBoost, hitKind, glycine, shieldBoost, testosterone }
}

export function rank(a, b) {
  if (a.finish && b.finish) return a.finish - b.finish
  if (a.finish || b.finish) return a.finish ? -1 : 1
  return b.d - a.d
}
