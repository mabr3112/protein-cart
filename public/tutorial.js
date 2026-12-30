import { customSlot } from './circuits.js'
import { rivals } from './rivals.js'
import { BOOST_UNIT, COUNTDOWN, driftStage, FINISH_FLIGHT, jumpHeight, jumpTime, KEY, MAX_AMMO, newDriver, Race,
  rank, releaseControls, setKeys, STEP, topSpeed } from './race.js'
import { LIPID_RADIUS, SCALE, Track } from './track.js'

const wall = 590, slick = 715, ramp = 890
const player = { id: 1, name: 'You', car: 0, jet: 0, buffer: 0 }
const target = { id: 2, name: 'Target', car: 0, rival: 0, jet: 0, buffer: 0 }

function put(track, kind, d, halfWidth, x = 0, extra) {
  track.items.push({ id: track.items.length, ca: track.residue(d), d, x, kind, halfWidth, ...extra })
}

// One right turn leads into a straight practice lane. Keep random ATP, boxes
// and other distractions off the road between exercises.
function practiceTrack() {
  let x = 0, z = 0
  const ca = [[x, 0, z]]
  for (let i = 0; i < 72; i++) {
    const turn = Math.max(0, Math.min(1, (i - 8) / 2)) * 0.48
    x += 25 * Math.sin(turn) / SCALE
    z -= 25 * Math.cos(turn) / SCALE
    ca.push([x, 0, z])
  }
  const track = new Track(customSlot, {
    name: 'Practice track', pdb: 'Tutorial', theme: 'moonlit-valley', ca, helices: [], sheets: [[4, 20], [29, 37]],
  }, 3)
  track.items = []
  for (const x of [-3, 3]) put(track, 'sugar', 205, 3, x)
  put(track, 'proline', wall, track.sample(wall, 'span'))
  put(track, 'lipid', slick, LIPID_RADIUS)
  put(track, 'shield', slick, 3.9)
  put(track, 'ramp', ramp, 5 * track.widthScale)
  for (const x of [-10, -5, 0, 5, 10]) put(track, 'box', 1050, 2.5, x, { reward: 'single' })
  for (let i = 0; i < MAX_AMMO + 1; i++) {
    for (const x of [-5, 0, 5]) put(track, 'oxygen', 1220 + 16 * i, 2.35, x)
  }
  for (const x of [-10, -5, 0, 5, 10]) put(track, 'box', 1540, 2.5, x, { reward: 'mega' })
  return track
}

function practiceOval() {
  // Two straight sheets joined by semicircles. Start just after the bend
  // so the entire grid fits on the first straight, facing the same way.
  const ca = []
  for (const side of [1, -1]) {
    const add = (x, z) => ca.push([side * x / SCALE, 0, side * z / SCALE])
    for (let i = 0; i < 12; i++) add(-80, 120 - 20 * i)
    for (let i = 0; i < 12; i++) {
      const angle = Math.PI * i / 12
      add(-80 * Math.cos(angle), -120 - 80 * Math.sin(angle))
    }
  }
  ca.push(...ca.splice(0, 2))
  const track = new Track(customSlot, {
    name: 'Practice oval', pdb: 'Tutorial', theme: 'moonlit-valley', ca,
    route: [[1, ca.length]], helices: [], sheets: [[2, 10], [26, 34]],
  }, 3, undefined, undefined, 2, { flat: true })
  track.items = []
  // Boxes open after ten seconds as usual. The far straight gives the
  // player a first draw on lap one, and both rows are live on lap two.
  for (const [start, end] of track.sheets) {
    for (const x of [-10, -5, 0, 5, 10]) put(track, 'oxygen', start + 20, 2.35, x)
    // Cover the full width so learners following the rail can draw an item.
    const row = start + 76, lane = 2 * track.sample(row, 'span') / 9
    for (let i = -4; i <= 4; i++) put(track, 'box', row, lane / 2, i * lane)
    for (const x of [-9, 0, 9]) put(track, 'shield', end - 32, 3.9, x, { ground: true })
  }
  return track
}

// The hint stays on the HUD while driving. Bracketed actions use the
// player's bindings or the matching controls on a touchscreen.
const lessons = [
  {
    title: 'Start boost', icon: 'bolt', end: 0, manual: true,
    text: 'Tap [boost] once halfway through 2 on the countdown. Aim for the center of the gauge. You can turn this helper on in Settings for races.',
    hint: 'Tap [boost] halfway through 2', goal: p => p.startPower > 0,
  },
  {
    title: 'Driving', icon: 'gamepad', end: 125, manual: true,
    text: 'Hold [gas] to accelerate. Tap [left] or [right] to steer. Hold [brake] to slow down.',
    hint: 'Hold [gas] and steer with [left] or [right]',
    goal: p => p.v > 0 && !!(p.keys & (KEY.LEFT | KEY.RIGHT)),
  },
  {
    title: 'Boost', icon: 'bolt', end: 310,
    text: 'Your kart now accelerates automatically. Tap [boost] to speed up. Each boost uses one bar.',
    hint: 'Tap [boost] to boost', goal: p => p.boostPressed, fuel: BOOST_UNIT,
  },
  {
    title: 'Drift', icon: 'arrows', end: 510,
    text: 'Hold [drift] and tap [right] to drift. Release [drift] when the gauge turns gold for a boost.',
    hint: 'Hold [drift] and tap [right]', event: 'drift',
  },
  {
    title: 'Jump', icon: 'jump', end: 640, obstacle: wall,
    text: 'Tap [jump] just before the proline wall to jump over it.',
    hint: 'Wait for the jump signal',
    goal: (p, from, track) => from < wall && p.d >= wall && jumpHeight(p) > track.level.proline,
  },
  {
    title: 'Shield', icon: 'shield', end: 800, obstacle: slick,
    text: 'Tap [jump] to jump over the purple slick. The shield above it blocks one hit for five seconds.',
    hint: 'Wait for the jump signal', event: 'shield',
  },
  {
    title: 'Ramp', icon: 'ramp', end: ramp,
    text: 'Drive up the blue ramp. It launches your kart automatically.',
    hint: 'Stay in the middle of the ramp', goal: p => !!p.ramp,
  },
  {
    title: 'Slam', icon: 'slam', end: 1000,
    text: 'Tap [slam] when the bar turns green. A slam gives you a boost on landing.',
    hint: 'Wait for green', event: 'slam',
  },
  {
    title: 'Item boxes', icon: 'box', end: 1190,
    text: 'Drive through a box to collect a lipid. Tap [drop] to leave a slick behind you.',
    hint: 'Drive through an item box', event: 'drop',
  },
  {
    title: 'Oxygen', icon: 'oxygen', end: 1340,
    text: 'Collect three red O₂ molecules to fill your tank. Each one gives you one shot.',
    hint: 'Collect three O₂ molecules', goal: p => p.ammo === MAX_AMMO,
  },
  {
    title: 'Firing', icon: 'oxygen', end: 1500, target: true,
    text: 'Line up behind the other kart. Press [fire] to fire an oxygen shot immediately.',
    hint: 'Tap [fire] once', event: 'fire',
  },
  {
    title: 'Mega shot', icon: 'mega', end: 1700, target: true,
    text: 'Drive through a box to get a mega shot. Tap [drop] to launch it. It homes in on a rival and costs no O₂.',
    hint: 'Drive through an item box', event: 'use',
  },
]

// Run the ordinary fixed-step race in this tab. The renderer and HUD can
// read it directly, without a seat, server ticks or client prediction.
class LocalRace extends Race {
  constructor(track, lineup, random) {
    super(track, lineup, random, 0)
    this.lineup = lineup
    this.id = this.focus = player.id
    this.watching = false
    this.time = -COUNTDOWN
    this.elapsed = 0
    this.paused = true
    this.count = lessons.length + 1
  }

  get driver() { return this.racers[0] }

  resume() {
    this.paused = false
    this.elapsed = 0
    this.input(0)
  }

  input(keys) {
    if (!this.paused) setKeys(this.driver, this.lesson.manual ? keys : keys | KEY.GAS)
  }

  displayTime() { return this.time * 1000 }

  animate(now, dt) {
    if (!this.paused) {
      // Slow only the short jump and slam windows.
      const gap = this.lesson.obstacle - this.driver.d
      const slow = (gap > 0 && gap < 32) || (this.driver.ramp && !this.driver.slamHeight)
      this.elapsed += dt * (slow ? 0.3 : 1)
      while (this.elapsed >= STEP && !this.paused) {
        this.elapsed -= STEP
        this.step()
      }
    }
    return this.driver
  }
}

export class Tutorial extends LocalRace {
  constructor() {
    super(practiceTrack(), [player], () => 0)
    this.lineup = [player, target]
    this.index = -1
    this.nextLesson()
  }

  get lesson() { return lessons[this.index] }

  nextLesson() {
    this.index++
    this.paused = true
    this.retry = this.passed = false
    if (!this.lesson) {
      this.nextRace = new PracticeRace()
      return
    }
    const p = this.driver
    releaseControls(p)
    // Line up each exercise so a wide drift can't spoil the next jump.
    p.x = p.yaw = p.turn = p.vx = 0
    if (this.lesson.fuel) p.charge = Math.max(p.charge, this.lesson.fuel)
    if (this.lesson.target) {
      p.inventory.length = 0
      if (this.lesson.event === 'fire') p.ammo = Math.max(p.ammo, 1)
      p.cooldown = 0
      this.racers[1] = newDriver({ ...target, cruiseScale: this.cruiseScale }, 0, p.d + 42, this.speedFactor)
      this.racers[1].v = topSpeed(p)
    }
    // Includes the exact airborne state at the start of the slam lesson.
    this.checkpoint = structuredClone(this.racers)
  }

  skip() {
    if (this.lesson.end === 0) this.racers = this.checkpoint
    // Start the slam in midair even if the player drove around the ramp.
    if (this.lesson.end === ramp) {
      this.racers = this.checkpoint
      this.driver.d = ramp
      this.collect(this.driver, ramp - 1)
    }
    this.nextLesson()
  }

  resume() {
    if (this.retry) {
      this.racers = structuredClone(this.checkpoint)
      if (this.lesson.end === 0) this.time = -COUNTDOWN
      this.hidden.clear()
      this.shots.length = this.slicks.length = 0
      this.retry = false
    }
    super.resume()
  }

  get jumpNow() {
    const p = this.driver, gap = this.lesson.obstacle - p.d
    return !p.jump && gap > 0 && gap <= p.v * jumpTime(p) * 0.75
  }

  get hint() {
    const p = this.driver
    if (this.lesson.manual && this.passed) return 'Keep holding [gas]'
    if (this.passed) return this.index === lessons.length - 1 ? 'Cross the finish line' : this.lesson.title
    if (this.jumpNow) return 'Jump now [jump]'
    if (this.lesson.obstacle && p.jump) return 'Airborne'
    if (this.lesson.event === 'drift' && p.drift) return driftStage(p.drift) ? 'Release [drift]' : 'Keep holding [drift]'
    if (this.lesson.event === 'drop' && p.inventory.length) return 'Tap [drop] to drop the lipid'
    if (this.lesson.event === 'use' && p.inventory.length) return 'Tap [drop] to launch the mega shot'
    return this.lesson.hint
  }

  step() {
    if (this.paused) return
    const p = this.driver, from = p.d, lesson = this.lesson
    const before = this.events.length
    const rival = this.racers[1]
    if (rival && !rival.hit && !rival.stun) rival.v = p.v
    super.step()
    if (this.time < 0) return
    if (p.finish && this.time - p.finish >= FINISH_FLIGHT) return this.nextLesson()
    this.passed ||= lesson.goal ? lesson.goal(p, from, this.track) :
      this.events.slice(before).some(([kind, id]) => id === p.id &&
        (kind === lesson.event || (lesson.event === 'drift' && kind === 'burst')))
    if (p.d < lesson.end) return
    if (!this.passed) {
      this.paused = this.retry = true
    } else if (this.index < lessons.length - 1) this.nextLesson()
  }
}

// Use a fresh grid and the normal CPU and item rules. The scripted target
// and the guided lane's forced rewards stay behind on the previous track.
export class PracticeRace extends LocalRace {
  constructor(random = Math.random) {
    const bots = [0, 2, 3].map((rival, i) => {
      const { name, jet, buffer } = rivals[rival]
      return { id: -i - 1, bot: true, difficulty: 0, car: 0, rival, name, jet, buffer }
    })
    super(practiceOval(), [player, ...bots], random)
    this.index = lessons.length
    this.lesson = {
      title: 'Practice race', icon: 'flag', manual: true,
      text: 'Race three Easy CPUs for two laps. Hold [gas] to accelerate. Steer [right] through both turns. Collect boxes, shields and O₂ on the straights. Finish in any place.',
    }
  }

  step() {
    if (this.paused) return
    super.step()
    // Let a learner take as long as needed, even if a CPU finishes first.
    this.endAt = Infinity
    if (this.driver.finish && this.time - this.driver.finish >= FINISH_FLIGHT) {
      this.place = [...this.racers].sort(rank).indexOf(this.driver) + 1
      this.paused = true
      this.index = this.count
      this.lesson = undefined
    }
  }
}
