import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../room.js'
import { raceAwards } from '../public/awards.js'
import { cups } from '../public/circuits.js'
import { rollReward } from '../public/items.js'
import { BOOST_UNIT, drive, giveItem, KEY, moveKart, Race, STEP, topSpeed, unpack } from '../public/race.js'
import { Track, sulfurX, wrap } from '../public/track.js'
import { assertClose } from './race-helpers.js'

const field = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, car: 0 }))
const course = (loops, traits) => ({
  name: 'Straight', pdb: 'Test', traits, helices: [], sheets: loops === 100 ? [] : [[loops + 1, 100]],
  ca: Array.from({ length: 100 }, (_, i) => [0, 0, -3.8 * i]),
})
const open = new Track(0, course(30))

test('Boomer guards every exposed edge and keeps the Easy road and obstacles', () => {
  const easy = new Track(0), boomer = new Track(0, undefined, 3)
  assert.equal(boomer.level.proline, easy.level.proline)
  assert.deepEqual(boomer.items, easy.items)
  for (const [i, f] of boomer.frames.entries()) {
    assert.equal(f.guard, f.tube === 1 ? 0 : 1)
    assert.equal(f.span, easy.frames[i].span)
    assert.equal(f.exitSpan, easy.frames[i].exitSpan)
  }
})

test('Sliding along a Boomer or personal rail caps speed at 90% only while touching it', () => {
  for (const track of [new Track(0, course(30), 3), open]) {
    const race = new Race(track, field)
    const [p] = race.racers
    const speed = topSpeed(p)
    const side = track === open ? -1 : 1
    const edge = side * track.sample(100, 'span')
    Object.assign(p, { d: 100, x: edge, v: speed, keys: KEY.GAS, glycine: track === open ? 10 : 0 })
    drive(p, track, STEP)
    assertClose(p.v, speed * 0.9)
    const predicted = { ...p, ...unpack(race.snapshot().racers[0]) }
    for (let n = 0; n < 3; n++) moveKart(predicted, track, STEP)
    assertClose(predicted.v, p.v)
    const start = p.d
    for (let i = 0; i < 60; i++) drive(p, track, STEP)
    assertClose(p.d - start, speed * 0.9)
    assertClose(p.v, speed * 0.9)
    const x = p.x
    p.keys |= side > 0 ? KEY.LEFT : KEY.RIGHT
    drive(p, track, STEP)
    assert.ok(Math.abs(p.x) < Math.abs(x))
    for (let i = 1; i < 20; i++) drive(p, track, STEP)
    assertClose(p.v, speed)
  }
})

test('A rail leaves low speeds and an unguarded edge alone', () => {
  const [slow, free] = new Race(open, field).racers
  const edge = open.sample(100, 'span')
  Object.assign(slow, { d: 100, x: edge, v: 20, glycine: 2, keys: KEY.GAS })
  Object.assign(free, { d: 100, x: edge, v: topSpeed(free), keys: KEY.GAS })
  drive(slow, open, STEP)
  drive(free, open, STEP)
  assert.ok(slow.x < edge && slow.v > 20)
  assertClose(free.v, topSpeed(free))
})

test('Loop rails scale above 30%, with the same seeded choices on every client', () => {
  function guarded(loops, traits) {
    const t = new Track(0, course(loops, traits))
    return t.residues.flatMap((d, i) => t.sample(d, 'guard') > 0.95 ? [i] : [])
  }
  assert.deepEqual(guarded(30), [])
  assert.deepEqual(guarded(31), [30])
  assert.deepEqual(guarded(40), [1, 5, 7, 15, 29, 30])
  const half = guarded(65)
  assert.equal(half.length, 33)
  assert.ok(half.every(i => i < 65))
  assert.deepEqual(guarded(65), half)
  assert.equal(guarded(100).length, 100)
  const glycines = guarded(65, 'G-'.repeat(50))
  assert.ok(glycines.filter(i => i % 2 === 0).length > half.filter(i => i % 2 === 0).length)
})

test('Three or more consecutive loop glycines are always protected, even below 30%', () => {
  for (const level of [0, 1, 2]) {
    const t = new Track(0, course(20, '--GG----GGGG------GGGG'.padEnd(100, '-')), level)
    for (const i of [8, 9, 10, 11]) {
      for (const offset of [-24, 0, 24]) assert.equal(t.sample(t.residues[i] + offset, 'guard'), 1)
    }
    // A pair and a run split across the loop/sheet boundary do not qualify.
    for (const i of [2, 3, 18, 19, 20, 21]) assert.equal(t.sample(t.residues[i], 'guard'), 0)
  }
})

test('Both ends of a tunnel cysteine rotate with the race clock, including across the seam', () => {
  const track = new Track(0)
  const vent = track.items.find(item => item.spinRadius)
  const radius = track.section(vent.d).radius
  assert.ok(track.section(vent.d).inside)
  assert.equal(vent.spinRadius, radius)
  const race = new Race(track, field)
  function cross(i, time, x) {
    const p = race.racers[i]
    race.time = time
    Object.assign(p, { d: vent.d + 0.1, x: wrap(x, radius), jump: 0.25 })
    race.collect(p, vent.d - 0.1)
    return p.sulfur
  }
  assert.equal(cross(0, 0, vent.x), 5)
  assert.equal(cross(1, 0, vent.x + Math.PI * radius), 5)
  assert.equal(cross(2, 1.5, vent.x), 0)
  assert.equal(cross(3, 1.5, vent.x + Math.PI * radius / 2), 5)
  assert.equal(cross(4, 1.5, sulfurX(vent, 1.5) - Math.PI * radius), 5)
})

test('Glycine is a comeback draw and grants twenty seconds of personal rails', () => {
  const race = new Race(open, field)
  const [p, q] = race.racers
  for (const r of race.racers) r.d = 200
  function draws(fullRails = false) {
    return Array.from({ length: 100 }, (_, i) => rollReward(race.racers, p, () => (i + 0.5) / 100, false, fullRails))
  }
  q.d += 260
  assert.ok(!draws().includes('glycine'))
  for (const r of race.racers.slice(1)) r.d = p.d + 259
  assert.ok(!draws().includes('glycine'))
  q.d++
  assert.equal(draws().filter(s => s === 'glycine').length, 5)
  assert.ok(!draws(true).includes('glycine'))
  giveItem(p, 'glycine')
  race.useItem(p)
  assert.equal(p.inventory.length, 0)
  assert.deepEqual(race.snapshot().racers.map(row => unpack(row).glycine), [20, 0, 0, 0, 0])
  const edge = open.sample(p.d, 'span')
  q.d = p.d
  p.x = q.x = edge + 5
  drive(p, open, STEP)
  drive(q, open, STEP)
  assert.ok(!p.fall && p.x < edge && q.fall)
  for (let i = 1; i < 1199; i++) drive(p, open, STEP)
  p.x = edge + 5
  drive(p, open, STEP)
  assert.ok(!p.fall && p.x < edge)
  assert.equal(p.glycine, 0)
  p.x = edge + 5
  drive(p, open, STEP)
  assert.ok(p.fall)
})

test('Insulin transfers every last fraction plus one bar, even into an overfull tank', () => {
  const race = new Race(open, field)
  const [p, q] = race.racers
  const shot = { owner: p.id, kind: 'insulin' }
  p.charge = 6 * BOOST_UNIT
  for (const bars of [0, 2.25, 7]) {
    q.charge = bars * BOOST_UNIT
    const before = p.charge
    race.impact(q, shot)
    assert.equal(q.charge, 0)
    assert.equal(p.charge - before, (1 + bars) * BOOST_UNIT)
  }
  giveItem(q, 'shield')
  q.charge = BOOST_UNIT
  race.impact(q, shot)
  assert.equal(q.charge, BOOST_UNIT)
  assert.equal(p.charge, 18.25 * BOOST_UNIT)
  assert.equal(p.stats.stolen, 9.25 * BOOST_UNIT)
})

test('Awards use unique rivals, falls, sugars and stolen fuel from just this heat', () => {
  const race = new Race(open, field)
  const [ace, falling, sweet, thief, rival] = race.racers
  for (const p of [falling, falling, sweet, thief]) race.impact(p, { kind: 'oxygen', owner: ace.id })
  assert.ok(!raceAwards(race.racers, open.length).some(a => a.title === 'O₂ distributor'))
  race.impact(rival, { kind: 'oxygen', owner: ace.id })
  falling.x = 100
  drive(falling, open, STEP)
  for (let i = 0; i < 3; i++) giveItem(sweet, 'sugar')
  race.impact(rival, { kind: 'insulin', owner: thief.id })
  const awards = raceAwards(race.racers, open.length)
  assert.deepEqual(awards.map(a => a.id), [ace.id, sweet.id, falling.id])
  assert.equal(awards[1].title, 'Prediabetic')
  for (const [i, expected] of [/4 rivals/, /3 sugars/, /once/].entries()) assert.match(awards[i].detail, expected)
  assert.equal(awards.filter(a => a.detail.includes('. ')).length, 1)
  thief.stats.stolen = 12 * BOOST_UNIT
  assert.match(raceAwards(race.racers, open.length)[0].detail, /12 bars/)
})

test('Victim counts only a landed tele shot in the last 15 seconds of that racer’s heat', () => {
  const race = new Race(open, field)
  const [winner, late, early, armored, dnf] = race.racers
  const shot = { kind: 'tele', owner: dnf.id }
  race.time = 10
  race.blast(late, shot)
  race.time = 30
  for (const p of [late, early, dnf]) race.blast(p, shot)
  race.blast(winner, { kind: 'mega', owner: dnf.id })
  race.time = 34
  armored.testosterone = 5
  race.blast(armored, shot)
  winner.finish = 35
  late.finish = 45
  early.finish = 45 + STEP
  armored.finish = 46
  winner.stats.jumps = 100
  const cards = raceAwards(race.racers, open.length)
  assert.deepEqual(cards.filter(a => a.title === 'Victim'), [
    { id: late.id, title: 'Victim', icon: 'tele', detail: 'got hit by tele-shot before the finish line.' },
  ])
  assert.equal(cards.length, 3)
})

test('Every late tele victim gets one card even when the usual three slots fill up', () => {
  const race = new Race(open, field)
  race.time = 40
  for (const [i, p] of race.racers.entries()) {
    p.bot = i >= 2
    if (i) race.blast(p, { kind: 'tele', owner: field[0].id })
    p.finish = 45 + i
  }
  const cards = raceAwards(race.racers, open.length)
  assert.deepEqual(cards.filter(a => a.title === 'Victim').map(a => a.id), field.slice(1).map(p => p.id))
  assert.ok(cards.some(a => a.id === field[0].id))
})

test('Heat highlights count powered slipstream distance, jumps, shields, smashed walls and boxes', () => {
  const race = new Race(open, field.slice(0, 2), () => 0)
  race.time = 15
  const [p, q] = race.racers
  Object.assign(p, { d: 10, x: 0, v: 40, keys: KEY.GAS })
  Object.assign(q, { d: 34, x: 0, v: 40, keys: KEY.GAS })
  for (let i = 0; i < 59; i++) race.step()
  assert.equal(p.stats.draftResidues, 0)
  const launch = p.d
  p.jumpTap = true
  race.step()
  while (p.jump) race.step()
  assertClose(p.stats.airResidues, open.residueDistance(launch, p.d))
  assertClose(p.stats.draftResidues, open.residueDistance(launch, p.d))
  assert.equal(q.stats.draftResidues, 0)

  giveItem(p, 'shield')
  race.impact(p, { kind: 'oxygen', owner: q.id })
  p.testosterone = 1
  race.impact(p, { kind: 'oxygen', owner: q.id })
  assert.equal(p.stats.shieldSaves, 1)
  race.walls.push({ d: p.d + 0.1, until: race.time + 5, kind: 'c14' })
  race.step()
  assert.equal(p.stats.wallsBroken, 1)
  assert.equal(p.stats.walls, 0)
  const box = open.items.find(o => o.kind === 'box')
  Object.assign(p, { d: box.d, x: box.x })
  race.collect(p, box.d - 0.1)
  race.collect(p, box.d - 0.1)
  assert.equal(p.stats.boxes, 1)
})

test('New highlights can each win a card and only the ram award uses the coroner line', () => {
  for (const [stat, n, detail] of [
    ['draftResidues', 22.4, '22.4 residues with a slipstream boost.'],
    ['airResidues', 11.6, 'Covered 11.6 residues in the air.'],
    ['shieldSaves', 3, 'Shields stopped 3 hits.'],
    ['wallsBroken', 1, 'Smashed through 1 barrier.'],
    ['boxes', 1, 'Opened 1 item box.'],
    ['boxes', 6, 'Opened 6 item boxes.'],
  ]) {
    const { racers } = new Race(open, field)
    racers[1].stats[stat] = n
    const [card] = raceAwards(racers, open.length)
    assert.equal(card.id, racers[1].id)
    assert.equal(card.detail, detail)
  }
  const { racers } = new Race(open, field)
  racers[0].stats.rams = 4
  racers[1].stats.driftResidues = 16
  const cards = raceAwards(racers, open.length)
  assert.deepEqual(cards.filter(a => /coroner/i.test(a.detail)).map(a => a.id), [racers[0].id])
  assert.ok(cards.some(a => a.detail.includes('16 residues')))
})

test('Three distinct cards cover quiet races, with one driver per card when possible', () => {
  for (const n of [1, 2, 5]) {
    const { racers } = new Race(open, field.slice(0, n))
    racers[0].finish = 45.25
    const cards = raceAwards(racers, open.length)
    assert.equal(new Set(cards.map(a => a.title)).size, 3)
    assert.equal(new Set(cards.map(a => a.id)).size, Math.min(n, 3))
    assert.match(cards[0].detail, /45.25 s/)
  }
})

test('Extreme stats win over routine results while two human racers keep a place', () => {
  const { racers } = new Race(open, field)
  const [pilot, guest, a, b, c] = racers
  for (const p of [a, b, c]) p.bot = true
  // On a long circuit everyone can rack up nearly a hundred boosts.
  for (const p of racers) p.stats.boosts = 90
  pilot.stats.slams = 2
  guest.stats.driftResidues = 11.5
  a.stats.jumps = 55
  b.stats.walls = 35
  c.stats.backfires = 12
  const cards = raceAwards(racers, open.length)
  assert.deepEqual(cards.map(a => a.id), [c.id, guest.id, pilot.id])
  assert.match(cards[1].detail, /11.5 residues/)
  assert.match(cards[2].detail, /2 slams/)
})

function join(room, name) {
  const log = []
  const client = { send: msg => log.push(msg) }
  const act = (type, props, now = 0) => room.handle(client, { type, ...props }, now)
  act('hello')
  act('join', { name })
  return { act, log }
}

test('Only other lobby racers hear a bell, at most once per sender every three seconds', () => {
  const room = new Room('test')
  const host = join(room, 'Pilot'), guest = join(room, 'Comet')
  const bells = player => player.log.filter(m => m.type === 'bell').map(m => m.name)
  guest.act('bell')
  guest.act('bell', {}, 2999)
  assert.deepEqual(bells(host), ['Comet'])
  assert.deepEqual(bells(guest), [])
  guest.act('bell', {}, 3000)
  room.start(field)
  guest.act('bell', {}, 6000)
  assert.deepEqual(bells(host), ['Comet', 'Comet'])
})

test('Only the host can submit a complete and valid custom Grand Prix', () => {
  const room = new Room('test')
  const host = join(room, 'Pilot'), guest = join(room, 'Comet')
  const before = room.queue, tracks = cups[0].tracks.slice()
  tracks[1] = cups.find(c => c.set === 'disulfide').tracks[1]
  tracks[2] = course(30)
  guest.act('cup', { id: 'custom', tracks })
  host.act('cup', { id: 'custom', tracks: tracks.slice(1) })
  host.act('cup', { id: 'custom', tracks: [...tracks.slice(0, 3), {}] }, 1500)
  assert.equal(host.log.filter(m => m.type === 'cupError').length, 2)
  assert.equal(room.queue, before)
  host.act('cup', { id: 'custom', tracks }, 3000)
  assert.deepEqual(room.queue.map(t => t.name), tracks.map(t => t.name))
  assert.equal(room.cup, 'custom')
  assert.deepEqual(guest.log.findLast(m => m.type === 'playlist').tracks, room.queue)

  host.act('queue', { action: 'move', index: 1, to: 0 })
  assert.equal(room.cup, 'custom')
  assert.ok(room.track.closed)
  assert.deepEqual(guest.log.findLast(m => m.type === 'playlist').tracks, room.queue)
  host.act('queue', { action: 'remove', index: 2 })
  assert.equal(room.cup, undefined)
})
