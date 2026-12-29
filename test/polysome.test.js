import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../public/circuits.js'
import { ClientRace } from '../public/client-race.js'
import { AIR_TIME, BOOST_UNIT, hitRetention, Race, STEP } from '../public/race.js'
import { Track, TAU, wrap } from '../public/track.js'
import { CHAIN_END, hoverHeight, HOVER_SCALE, lysozymeAt, polysomeAhead, RELEASE_TIME, ribosomeAt, ribosomeContact } from '../public/polysome.js'
import { assertClose, tick } from './race-helpers.js'

const tracks = courses.flatMap((c, i) => c.theme === 'polysome-passage' ? [new Track(i)] : [])
const ras = tracks.find(t => t.course.name === 'Ras Relay')
const pilot = { id: 1, car: 0, jet: 0, buffer: 0 }
const site = ras.polysome.sheets[2]
const seconds = 12

function approach(track, t, d, x) {
  const race = new Race(track, [pilot])
  race.time = t
  const p = race.racers[0]
  Object.assign(p, { d, x, v: 52, charge: 0 })
  return { race, p }
}

test('Inside each Polysome cylinder, keep one pad in three, orbit in pairs at A and offer three lanes at S or T', () => {
  for (const track of tracks) {
    const { course, polysome } = track
    const ordinary = new Track(track.index, { ...course, theme: 'moonlit-valley' })
    assert.equal(ordinary.polysome, undefined)
    const expected = []
    for (const [i, h] of track.helices.entries()) {
      if (!h.inside) {
        assert.deepEqual(h.pads, ordinary.helices[i].pads)
        continue
      }
      const [a, b] = course.helices[i]
      assert.equal(h.pads.length, Math.round((b - a + 1) / 3))
      assert.deepEqual(h.pads, ordinary.helices[i].pads.filter((_, n) => n % 3 === 1))
      for (let ca = a; ca <= b; ca++) {
        const trait = course.traits[ca - 1]
        if (trait === 'A') expected.push(ca)
        const sugars = track.items.filter(o => o.ca === ca && o.kind === 'sugar')
        assert.deepEqual(sugars.map(o => o.x), 'ST'.includes(trait) ? [-6.5, 0, 6.5] : [])
        for (const o of sugars) {
          const { race, p } = approach(track, seconds, o.d, o.x)
          race.collect(p, o.d - 0.1)
          assert.equal(p.stats.sugars, 1)
          assert.equal(p.charge, BOOST_UNIT)
        }
      }
    }
    const riders = polysome.ribosomes.filter(o => !o.crest)
    assert.deepEqual(riders.map(o => o.ca), expected.flatMap(ca => [ca, ca]))
    assert.deepEqual(track.items.filter(o => o.kind === 'pad').map(o => o.ca), track.pads.map(o => o.ca))
    for (let i = 0; i < riders.length; i += 2) {
      const o = riders[i], opposite = riders[i + 1]
      const start = ribosomeAt(o, 0), period = TAU / Math.abs(o.omega)
      assertClose(start.d, track.residues[o.ca - 1])
      assertClose(ribosomeAt(o, period).x, start.x)
      assertClose(Math.abs(ribosomeAt(o, period / 2).x - start.x), Math.PI * o.radius)
      for (const t of [0, period / 4, period / 2, 300.43]) {
        const a = ribosomeAt(o, t), b = ribosomeAt(opposite, t)
        assertClose(a.d, b.d)
        assertClose(Math.abs(a.x - b.x), Math.PI * o.radius)
      }
    }
  }
})

test('Polysome motors follow the actual raised spine continuously and leave their O₂ sockets clear', () => {
  for (const { raggedHelices, polysome } of tracks) for (const { crest } of raggedHelices) {
    const bodies = polysome.ribosomes.filter(o => o.crest === crest)
    assert.equal(bodies.length, 2 * crest.turns)
    for (const t of [0, 0.25, 0.51, 2, 8.67, 16, 300.43]) {
      const active = crest.panels.filter(p => crest.content(p, t) === 'ribosome')
      assert.equal(active.length, bodies.length)
      assert.equal(crest.panels.filter(p => crest.spiked(p, t)).length, 0)
      for (const o of bodies) {
        const a = ribosomeAt(o, t), b = ribosomeAt(o, t + STEP)
        assertClose(crest.lift(a.d, a.x), crest.height)
        assert.ok(active.some(p => a.d >= p.start && a.d < p.end))
        assertClose(wrap(b.x - a.x, crest.radius), crest.pitch * STEP)
      }
    }
  }
})

test('Crest and tunnel ribosomes deliver a single spike impact, including at the seam and in midair', () => {
  const { ribosomes } = ras.polysome
  const pair = ribosomes.filter(o => o.ca === 66)
  assert.equal(pair.length, 2)
  for (const o of [ribosomes[0], ...pair]) {
    const t = o.crest ? seconds : (Math.PI - o.x / o.radius) / o.omega + TAU * 3 / Math.abs(o.omega)
    const { d, x } = ribosomeAt(o, t)
    const { race, p } = approach(ras, t, d, wrap(x + 0.1, o.radius))
    const ref = { ...p, stats: { ...p.stats } }
    for (const kart of [ref, p]) Object.assign(kart, { jump: AIR_TIME / 2, pad: 1, kick: 1, drift: 1 })
    race.hitWall(ref)
    race.collect(p, d - 0.5)
    race.collect(p, d)
    for (const k of ['v', 'jump', 'kick', 'pad', 'hop', 'drift', 'recovery']) assert.equal(p[k], ref[k])
    assert.equal(p.stats.walls, 1)
    assert.equal(race.events.filter(([kind]) => kind === 'ribosome').length, 1)
    p.x = wrap(x + 9, o.radius)
    assert.equal(ribosomeContact(race, p, d, p.x, STEP), undefined)
  }
  const [tunnel] = pair
  const { race, p } = approach(ras, 0, tunnel.d, tunnel.x)
  race.collect(p, p.d - 1)
  assert.equal(p.stats.pads, 0)
  assert.equal(p.stats.walls, 1)
})

test('Larger hovering ribosomes release every nine seconds and lysozymes drift at half speed', () => {
  assertClose(HOVER_SCALE, 0.066)
  const s = { ...site, phase: 0, seed: 0, rate: 1 }
  assertClose(lysozymeAt(s, 0).height, hoverHeight(s, 0) - CHAIN_END * HOVER_SCALE)
  assertClose(lysozymeAt(s, 9).age, 0)
  assert.ok(lysozymeAt(s, 0.82).height > 4)
  const fold = lysozymeAt(s, 2)
  const lane = 0.68 * Math.sin(1 + 0.85 * Math.sin(1.42)) + 0.32 * Math.sin(2.27)
  assertClose(fold.x, s.center + s.width * lane)
  assertClose(fold.height, 2.05 + 0.42 * Math.sin(2.3))
})

test('Each sheet produces wandering lysozymes. Racing through one is a normal hit, with shield and jump protection', () => {
  for (const { sheets, polysome } of tracks) {
    for (const [start, end] of sheets) assert.ok(polysome.sheets.some(s => start <= s.d && s.d <= end))
    for (const s of polysome.sheets) {
      const xs = Array.from({ length: 60 }, (_, i) => lysozymeAt(s, i * 0.5).x - s.center)
      assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 0)
      assert.ok(xs.every(x => Math.abs(x) <= s.width))
    }
  }
  // Cross while the fold is low enough to clear at the apex of a jump.
  const crossing = 11
  const { x } = lysozymeAt(site, crossing)
  for (const protect of [{}, { barrier: 5, blocks: 2 }, { jump: AIR_TIME / 2 }]) {
    const { race, p } = approach(ras, crossing, site.d, x)
    Object.assign(p, protect)
    race.collect(p, p.d - 0.1)
    assert.equal(race.hidden.has(site.id), !protect.jump)
    assert.equal(p.stats.sugars, 0)
    if (protect.barrier) assert.equal(p.blocks, 1)
    if (protect.barrier || protect.jump) assert.equal(p.hit, 0)
    else {
      assert.equal(p.hitKind, 'lysozyme')
      assertClose(p.v, 52 * hitRetention(p))
    }
  }
})

test('A direct shot awards exactly one sugar to its owner and hides that fold on all clients until release', () => {
  const { x, age } = lysozymeAt(site, seconds)
  for (const kind of ['oxygen', 'mega', 'insulin']) {
    const { race, p } = approach(ras, seconds, site.d - 3, x)
    race.launchShot(p, kind)
    race.launchShot(p, kind)
    race.projectiles()
    assert.equal(race.shots.length, 1)
    assert.equal(p.charge, BOOST_UNIT)
    assert.equal(p.stats.sugars, 1)
    assert.equal(p.stats.hits, 0)
    assertClose(race.hidden.get(site.id), seconds + RELEASE_TIME - age)
    const client = new ClientRace(ras, [pilot], p.id)
    const packet = JSON.parse(JSON.stringify(race.snapshot()))
    client.receive(packet, 0)
    assert.ok(client.hidden.has(site.id))
    assert.deepEqual(packet.events, [['sugar', p.id, site.id, 'lysozyme']])
    race.time = race.hidden.get(site.id) - STEP
    tick(race)
    assert.ok(!race.hidden.has(site.id))
  }
})

test('Shots that miss keep flying and the warning follows the moving target on later laps', () => {
  const { race, p } = approach(ras, seconds, site.d - 3, lysozymeAt(site, seconds).x + 8)
  race.launchShot(p, 'oxygen')
  race.projectiles()
  assert.equal(race.shots.length, 1)
  assert.equal(p.stats.sugars, 0)
  const loop = tracks.find(t => t.closed)
  const target = loop.polysome.sheets[0]
  const lane = lysozymeAt(target, seconds + 0.4).x
  const later = approach(loop, seconds, loop.length + target.d - 20, lane)
  assert.equal(polysomeAhead(later.race, later.p, lane, 50).kind, 'Lysozyme')
  later.p.x = lysozymeAt(target, seconds).x
  later.p.d += 20
  later.race.collect(later.p, later.p.d - 0.2)
  assert.equal(later.p.hitKind, 'lysozyme')
})
