import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gameFiles } from '../server.js'
import { courses } from '../public/circuits.js'
import { themes } from '../public/themes.js'
import { Track, wrap } from '../public/track.js'
import { BOOST_UNIT, buffers, DRIFT_LENGTH, giveItem, jumpTime, KEY, moveKart, Race, setKeys, STEP, topSpeed } from '../public/race.js'
import { slideSites } from '../public/track-elements.js'
import { previewTrack, grades, lineup, raceSection, studies } from '../theme_preview/variants/course.js'
import { demoKeys } from '../theme_preview/variants/pilot.js'
import { assertClose, straightTrack, tap, tick } from './race-helpers.js'

function startRace(track, d = track.preview.start - 20, x = 0, random) {
  const race = new Race(track, [{ id: 1, car: 0 }], random)
  race.time = 12
  const p = race.racers[0]
  Object.assign(p, { d, x, v: topSpeed(p) })
  return { race, p }
}

test('Sixteen different surface materials ship in the game. The comparison gallery is opt-in', () => {
  const game = gameFiles()
  assert.ok(![...game.keys()].some(path => /^\/(variants|mitochondrion|caldera|spectrum|polysome)\//.test(path)))
  const tiles = themes.map(t => readFileSync(game.get('/assets/variants/' + t.id + '.webp')))
  for (const [i, tile] of tiles.entries()) {
    assert.equal(tile.toString('ascii', 8, 12), 'WEBP')
    assert.ok(!tiles.slice(0, i).some(other => tile.equals(other)))
  }
  const assets = gameFiles(true)
  for (const folder of ['caldera', 'spectrum', 'polysome']) {
    for (const path of ['index.html', 'preview.js', 'preview.css']) assert.ok(assets.has('/' + folder + '/' + path))
  }
  for (const file of ['index.html', 'race.mp4', 'synthase.mp4', 'intro.mp4', 'phone.jpg', 'crossing.jpg', 'pocket.jpg']) {
    assert.ok(assets.has('/mitochondrion/' + file))
  }
  for (const { id } of themes) assert.ok(assets.has('/mitochondrion/themes/' + id + '.jpg'))
  for (const theme of studies) for (const kind of ['slide', 'ragged']) {
    assert.ok(assets.has('/variants/textures/' + theme + '-' + kind + '.webp'))
    const sample = previewTrack(theme, kind)
    const normal = new Track(0, sample.course)
    assert.equal(!!normal.slides.length, kind === 'slide' && (normal.theme.element === kind || !!normal.theme.ice))
    assert.equal(!!normal.raggedHelices.length, kind === 'ragged' && normal.theme.element === kind)
  }
  assert.throws(() => previewTrack('mitochondrion', 'slide'))
  assert.throws(() => previewTrack(studies[0], 'slide', 60))
})

test('Caldera trials leave oxygen on the intact road beside each slide opening and lava pool', () => {
  for (const grade of grades) {
    const track = previewTrack('caldera-of-bells', 'slide', grade)
    const row = track.items.filter(o => o.kind === 'oxygen' && !o.overGap)
    assert.deepEqual(row.map(o => o.ca), [8, 8, 10, 10])
    for (const o of row) {
      assert.ok(!track.slides[0].missing(o.d, o.x))
      const pool = track.lavaSites.get(o.ca)
      if (pool) assert.ok(Math.abs(o.x - pool.x) > pool.radius)
    }
  }
})

test('Every built-in uses only its assigned element and preserves the course and lap joins', () => {
  const rewards = new Set()
  for (const i of courses.keys()) {
    const track = new Track(i)
    const energy = new Map()
    for (const item of track.items) {
      if (!['sugar', 'atp'].includes(item.kind)) continue
      const key = item.kind + item.d
      if (!energy.has(key)) energy.set(key, [])
      energy.get(key).push(item)
      const dx = item.x - track.sample(item.d, 'offset')
      assert.ok(Math.abs(dx) + item.halfWidth <= track.sample(item.d, 'span') + 1e-8, track.course.name)
    }
    for (const row of energy.values()) {
      assert.equal(row.length, 2, track.course.name)
      assertClose(row[1].x - row[0].x, row[0].halfWidth + row[1].halfWidth)
    }
    const { raggedHelices, theme } = track
    assert.equal(!!raggedHelices.length, theme.element === 'ragged', track.course.name)
    const expectedSlides = theme.ice ? Math.round(track.residues.length / 50) : 0
    if (theme.ice) assert.equal(track.slides.length, track.sheets.length ? expectedSlides : 0, track.course.name)
    else assert.equal(!!track.slides.length, theme.element === 'slide', track.course.name)
    if (track.closed) {
      for (const field of ['pos', 'up', 'forward']) assert.deepEqual(track.frames[0][field], track.frames.at(-1)[field])
    }
    if (theme.element === 'ragged') {
      const available = track.helices.filter(h => !h.inside && h.end - h.start >= 44)
      const target = Math.max(1, Math.round(track.residues.length / 50))
      assert.equal(raggedHelices.length, Math.min(available.length, target), track.course.name)
    } else {
      assert.equal(track.slides.length, Math.max(1, Math.round(track.residues.length / 75)), track.course.name)
    }
    for (const ragged of raggedHelices) {
      const { first, last, crest } = ragged
      assert.equal(track.section(crest.start).ragged, crest)
      assert.ok(!track.section(crest.start).inside)
      assert.equal(crest.panels.length, 14 * crest.turns)
      for (let j = 0; j < crest.turns; j++) {
        const panels = crest.panels.slice(j * 14, (j + 1) * 14)
        const obstacle = theme.polysome ? 'ribosome' : 'spike'
        assert.equal(panels.filter(o => crest.content(o, 0) === obstacle).length, 2)
        assert.ok(panels.every(p => p.end > p.start))
      }
      const row = track.items.filter(o => o.d >= ragged.start && o.d <= ragged.end)
      assert.ok(row.every(o => o.ground || (theme.caldera && o.kind === 'oxygen')))
      assert.deepEqual(row.map(o => o.kind), [...track.course.traits.slice(first - 1, last)]
        .flatMap(r => {
          const rewards = 'LV'.includes(r) ? ['shield'] : 'STNQY'.includes(r) ? ['sugar', 'sugar'] : []
          if (theme.caldera && r === 'K') rewards.push('shield')
          if (theme.caldera && 'DEST'.includes(r)) rewards.push('oxygen', 'oxygen')
          return rewards
        }))
    }
    for (const slide of track.slides) {
      const { start, end } = slide
      assert.equal(slide.grade, 40)
      assertClose(track.section(start).up.dot(track.section(end).forward), 0)
      assert.ok(slide.cuts.every(c => c.start >= start + 56), track.course.name)
      const holes = slide.cuts.filter(c => c.hole)
      const prizes = track.items.filter(o => o.d > start && o.d < end && !o.iceSugar && o.kind !== 'portal' && o.kind !== 'base')
      assert.equal(prizes.length, holes.length)
      for (const [j, c] of holes.entries()) {
        const o = prizes[j]
        assert.ok(o.overGap && o.ca === c.ca && slide.missing(o.d, o.x))
        assert.equal(o.kind, c.large ? 'box' : c.residue === 'T' ? 'shield' : 'oxygen')
        assert.equal(c.large, c.end - c.start >= 16)
        for (const side of [-1, 1]) {
          assert.ok(!slide.missing(o.d, o.x + side * track.sample(o.d, 'span') * 0.85))
        }
        rewards.add(o.kind)
      }
    }
  }
  assert.deepEqual(rewards, new Set(['box', 'shield', 'oxygen']))
})

test('Suspended rewards need a jump through the opening, stay clear of both rims and work on subsequent laps', () => {
  const track = new Track(courses.findIndex(c => c.name === 'Thaumatin Halo'))
  const prizes = track.items.filter(o => o.overGap)
  assert.ok(prizes.length && track.closed)
  const trial = previewTrack('orchid-flood', 'slide')
  for (const road of [track, trial]) for (const item of road.items.filter(o => o.overGap)) {
    const d = item.d + (road.closed ? road.length : 0)
    const { race, p } = startRace(road, d, item.x)
    race.collect(p, d - 0.1)
    assert.ok(!p.ammo && !p.barrier && !race.events.length)
    p.jump = jumpTime(p) / 2
    p.x += road.sample(d, 'span') * 0.88
    race.collect(p, d - 0.1)
    assert.ok(!race.events.length)
    p.x = item.x
    race.collect(p, d - 0.1)
    assert.ok(race.events.some(([kind]) => kind === item.kind))
    if (item.kind === 'oxygen') assert.equal(p.ammo, 1)
    if (item.kind === 'box') assert.ok(race.hidden.has(item.id))
    if (item.kind === 'shield') {
      assert.ok(p.barrier)
      race.collect(p, d - 0.1)
      assert.equal(p.shieldBoost, 0)
    }
  }
})

test('Autopilot carries a reduced boost onto a slide and jumps for a box during the first ten seconds', () => {
  const track = previewTrack('glass-tide', 'slide')
  const box = track.items.find(o => o.kind === 'box')
  const { race, p } = startRace(track, track.preview.start - 1.25, box.x)
  race.time = 3
  race.random = () => 0.4
  Object.assign(p, { auto: 5, v: topSpeed(p) * 1.8, pad: 1 })
  setKeys(p, KEY.GAS | KEY.BOOST)
  assert.ok(!track.section(p.d).slide)
  race.step()
  assert.ok(track.section(p.d).slide)
  assertClose(p.v, topSpeed(p) * 1.38 + buffers[p.buffer].strength * 0.8)
  assert.ok(p.boosting && !p.pad)
  for (let i = 0; i < 240 && p.d < box.d + 20; i++) race.step()
  assert.ok(p.d >= box.d + 20)
  assert.equal(p.stats.jumps, 1)
  assert.equal(p.stats.falls, 0)
  assert.ok(race.time < 10 && race.hidden.has(box.id))
})

test('A ramp dive landing on a slide keeps its impact but cannot add a boost', () => {
  const track = previewTrack('glass-tide', 'slide')
  for (const auto of [0, 5]) {
    const { race, p } = startRace(track, track.preview.start + 18)
    Object.assign(p, { auto, v: topSpeed(p) * 1.38, ramp: 1, slamHeight: 3, jump: STEP })
    race.slicks.push({ d: p.d + 0.1, x: p.x, owner: 2, until: race.time + 10 })
    setKeys(p, KEY.GAS)
    race.step()
    assert.equal(p.stats.slams, 1)
    assert.equal(p.ramp + p.slamBoost, 0)
    assert.equal(p.slip + race.slicks.length, 0)
    assertClose(p.v, topSpeed(p) * 1.38)
  }
})

test('A fall just after a slide gives the driver a clear run at the last gap', () => {
  const track = new Track(courses.findIndex(c => c.name === 'Mog1 Junction'))
  const slide = track.slides.at(-1), last = slide.cuts.at(-1)
  const { race, p } = startRace(track, last.d + 32)
  assert.ok(last.hole && p.d > slide.end)
  p.fall = STEP / 2
  race.step()
  assert.equal(p.fall, 0)
  assert.ok(p.d <= last.start - 42)
  assert.ok(!slide.missing(p.d, p.x))
})

test('A slide near the start of a circuit preserves the closing bridge across the grid', () => {
  const index = courses.findIndex(c => c.name === 'Elastase Switchback')
  const original = new Track(index, { ...courses[index], theme: 'glass-tide' })
  const track = new Track(index, { ...courses[index], theme: 'orchid-flood' })
  assert.ok(track.slides.length && track.frames[0].bridge)
  for (const [j, f] of track.frames.entries()) if (f.bridge) {
    assert.ok(!f.slide && !f.ragged)
    for (const field of ['pos', 'forward', 'up']) assert.deepEqual(f[field], original.frames[j][field])
  }
})

test('Slides require a curve after the sheet and are spaced by protein length', () => {
  const course = straightTrack(38, { sheets: [[4, 12], [18, 30]] })
  assert.deepEqual(slideSites(course), [])
  const many = new Track(0, courses.find(c => c.name === 'Starch Cascade'))
  const sites = slideSites(many)
  assert.equal(sites.length, Math.round(many.residues.length / 75))
  assert.ok(sites[0].last < sites[1].first)
  for (const s of sites) assert.ok(Math.abs(many.turn(s.end, s.end + 72, 0)) >= Math.PI / 12)
  const sheet = new Track(0, previewTrack(studies[0], 'slide').course)
  const [site] = slideSites(sheet)
  const middle = sheet.section((site.start + site.end) / 2)
  middle.bridge = {}
  assert.deepEqual(slideSites(sheet), [])
  delete middle.bridge
  middle.tube = 1
  assert.deepEqual(slideSites(sheet), [])
})

test('All three grades widen the same sheet by 15%, ease in and level out into the bend', () => {
  const drops = []
  for (const grade of grades) {
    const track = previewTrack(studies[0], 'slide', grade)
    const baseline = new Track(0, { ...track.course, theme: 'moonlit-valley' })
    const { start, end } = track.preview
    const a = track.section(start), b = track.section(end), d = (start + end) / 2
    const mid = track.section(d)
    const slope = -mid.forward.dot(a.up)
    assertClose(slope / Math.sqrt(1 - slope * slope), grade / 100)
    assertClose(a.forward.dot(a.up), 0)
    assertClose(b.forward.dot(a.up), 0)
    assert.ok(Math.abs(track.turn(end, end + 72, 0)) > 0.25)
    assertClose(mid.span / baseline.section(d).span, 1.15)
    assertClose(mid.width / baseline.section(d).width, 1.15)
    assert.ok(!track.items.some(o => o.kind === 'ramp'))
    drops.push(Math.round(a.pos.clone().sub(b.pos).dot(a.up)))
  }
  assert.deepEqual(drops, [90, 132, 171])
})

test('The slide accelerates on entry and halves both steering rates', () => {
  const track = previewTrack(studies[1], 'slide')
  const { start, end } = track.preview
  const { race, p } = startRace(track, start - 1.1)
  setKeys(p, KEY.GAS)
  race.step()
  assertClose(p.v, topSpeed(p) * 1.38)
  const normal = new Track(0, track.course)
  function steering(road, keys) {
    const from = (start + end) / 2
    const { p } = startRace(road, from)
    setKeys(p, keys)
    moveKart(p, road, STEP)
    return p.yaw + road.turn(from, p.d, 0)
  }
  for (const keys of [KEY.GAS | KEY.RIGHT, KEY.GAS | KEY.DRIFT | KEY.RIGHT]) {
    const rate = steering(normal, keys)
    assert.ok(rate > 0)
    assertClose(steering(track, keys), rate / 2)
  }
})

test('Slide boosts keep their cost and duration but add 80% speed and thrust, including free boosts', () => {
  const track = previewTrack('glass-tide', 'slide')
  const { race, p } = startRace(track, track.preview.start + 5)
  const buffer = buffers[p.buffer]
  const downhill = topSpeed(p) * 1.38
  const unboosted = { ...p }
  setKeys(unboosted, KEY.GAS)
  moveKart(unboosted, track, STEP)
  tap(p, KEY.BOOST, KEY.GAS)
  race.step()
  assert.equal(p.stats.boosts, 1)
  assertClose(p.boosting, buffer.duration)
  assertClose(p.charge, unboosted.charge - BOOST_UNIT)
  assertClose(p.v - unboosted.v, 32 * 0.8 * STEP)
  tick(race, 48) // Allow RAD35 to reach the boosted downhill cap.
  assertClose(p.v, downhill + buffer.strength * 0.8)
  Object.assign(p, { iptg: 2, boosting: 0, charge: 0, drift: DRIFT_LENGTH, driftSide: 1 })
  setKeys(p, KEY.GAS | KEY.BOOST)
  race.step()
  assert.ok(p.boosting && p.charge > 0 && p.mini)
})

test('A driver can shoot in midair and collect a box on a boosted slide jump', () => {
  const track = previewTrack('glass-tide', 'slide')
  const box = track.items.find(o => o.kind === 'box')
  for (const kind of ['oxygen', 'mega']) {
    const { race, p } = startRace(track, box.d, box.x)
    race.random = () => 0 // Draw a lipid so Heme cannot refill the ammo we just spent.
    p.v = topSpeed(p) * 1.38
    p.d -= p.v * jumpTime(p) / 2
    if (kind === 'mega') giveItem(p, kind)
    else p.ammo = 1
    setKeys(p, KEY.GAS | KEY.BOOST | KEY.JUMP)
    race.step()
    assert.ok(track.section(p.d).slide && p.jump && p.boosting)
    tap(p, kind === 'mega' ? KEY.DROP : KEY.FIRE, KEY.GAS)
    tick(race, Math.ceil(jumpTime(p) / (2 * STEP)))
    assert.equal(p.ammo, 0)
    assert.equal(race.shots[0].kind, kind)
    assert.ok(race.hidden.has(box.id))
  }
})

test('Sliding along a rail costs 10% of the downhill speed', () => {
  const track = previewTrack('glass-tide', 'slide')
  const d = track.preview.start + 32
  const { p } = startRace(track, d, track.sample(d, 'span'))
  const downhill = topSpeed(p) * 1.38
  Object.assign(p, { glycine: 1, v: downhill })
  setKeys(p, KEY.GAS)
  moveKart(p, track, STEP)
  assertClose(p.v, downhill * 0.9)
})

test('Polar gaps need jumps and each broken edge leaves the other side intact', () => {
  const track = previewTrack('orchid-flood', 'slide')
  const { firstCa, cuts } = track.preview
  assert.deepEqual(cuts.map(c => c.residue + (firstCa + c.ca - 1)), ['Q94', 'E95', 'R96', 'T97', 'F99', 'F100'])
  assert.deepEqual(cuts.filter(c => c.hole).map(c => c.residue), ['Q', 'T'])
  for (const c of cuts) {
    const offset = track.sample(c.d, 'offset')
    const edge = c.side * track.sample(c.d, 'span') * 0.78
    assert.equal(track.preview.missing(c.d, offset), c.hole)
    if (!c.hole) assert.equal(track.preview.missing(c.d, offset - edge), false)
    const { p, race } = startRace(track, c.d - 0.4, offset + edge)
    race.step()
    assert.ok(p.fall)
    const fallenAt = p.d
    for (let i = 0; i < 75 && p.fall; i++) race.step()
    assert.equal(p.fall, 0)
    assert.equal(p.stats.falls, 1)
    assert.ok(p.d <= fallenAt - 70)
    assert.ok(!track.preview.missing(p.d, p.x))
    for (let i = 0; i < 360 && p.d < fallenAt + 18; i++) {
      setKeys(p, demoKeys(race, p))
      race.step()
    }
    assert.ok(p.d >= fallenAt + 18)
    assert.equal(p.stats.falls, 1)
  }
})

test('A ragged helix preserves its diameter and surface rewards as both spikes move one panel per second', () => {
  const track = previewTrack(studies[2], 'ragged'), h = track.helices[0]
  const { crest, sequence, firstCa, first } = track.preview
  const regular = new Track(0, track.course)
  assert.equal(h.inside, false)
  assertClose(h.radius, regular.helices[0].radius)
  assert.equal(crest.panels.length, 14 * crest.turns)
  assert.equal(crest.turns, 5)
  for (let i = 0; i < crest.turns; i++) {
    const turn = crest.panels.slice(i * 14, (i + 1) * 14)
    const active = time => turn.flatMap((p, j) => crest.spiked(p, time) ? [j] : [])
    const start = active(0)
    assert.equal(start.length, 2)
    for (let second = 0; second <= 14; second++) {
      const expected = start.map(j => (j + second) % 14).sort((a, b) => a - b)
      assert.deepEqual(active(second), expected)
      assert.deepEqual(active(second + 0.99), expected)
      assert.equal(turn.filter(p => crest.content(p, second) === 'oxygen').length, 6)
    }
    assertClose(Math.abs(crest.x(i * 14) - crest.x((i + 1) * 14)), Math.PI * 2 * h.radius)
    for (const panel of turn) {
      assert.ok(panel.start < panel.end)
      if (panel.index) assert.equal(panel.start, crest.panels[panel.index - 1].end)
    }
  }
  assert.ok(crest.start > h.start && crest.start < h.start + 10)
  assert.equal(crest.lift(crest.start, 0), 0)
  assert.equal(track.pads.length + h.pads.length, 0)
  assert.ok(track.items.every(o => o.ground && ['sugar', 'shield'].includes(o.kind)))
  const expected = [...sequence].map(r => 'LV'.includes(r) ? 'shield' : 'STNQY'.includes(r) ? 'sugar' : null)
  for (const [i, kind] of expected.entries()) {
    const item = track.items.find(o => o.ca + firstCa - 1 === first + i)
    assert.equal(item?.kind ?? null, kind)
    if (!kind) continue
    const { p, race } = startRace(track, item.d - 0.3, item.x)
    p.charge = 0
    race.step()
    assert.equal(p.jump, 0)
    if (kind === 'shield') assert.ok(p.barrier)
    else assert.ok(p.charge >= BOOST_UNIT)
  }
})

test('Only marked crest panels give O₂, even on a jump. Spikes catch the kart instead', () => {
  const track = previewTrack(studies[2], 'ragged')
  const { crest } = track.preview, { radius } = track.helices[0]
  for (const panel of crest.panels) {
    const center = (panel.start + panel.end) / 2
    const x = wrap(crest.x(panel.index + 0.5), radius)
    assertClose(crest.lift(center, x), crest.height)
    assert.equal(crest.crossing(center - 0.3, x, center + 0.3, x), panel)
    const opposite = wrap(x + Math.PI * radius, radius)
    assert.equal(crest.crossing(center - 0.3, opposite, center + 0.3, opposite), undefined)
    for (const jump of [false, true]) {
      const { race, p } = startRace(track, center + 0.3, x)
      if (jump) p.jump = jumpTime(p) / 2
      const before = p.v
      race.collect(p, center - 0.3)
      if (crest.spiked(panel, race.time)) {
        assert.equal(p.ammo, 0)
        assert.equal(p.stats.walls, 1)
        assert.ok(p.hop && !p.jump)
      } else {
        const oxygen = crest.content(panel, race.time) === 'oxygen'
        assert.equal(p.ammo, oxygen ? 1 : 0)
        assert.equal(race.hidden.has(panel.id), oxygen)
        assertClose(p.v, jump ? before : before * 0.8)
        const after = p.v
        p.d += 0.5
        race.collect(p, center + 0.3)
        assertClose(p.v, after)
      }
    }
  }
})

test('The race gallery takes one playable section from each of the 16 production themes', () => {
  const seen = new Set()
  for (const index of lineup) {
    const { track, preview } = raceSection(index)
    seen.add(track.theme.id)
    // Both alternating sets of roots can force a dodge into a broken edge.
    for (const roll of track.theme.branches ? [0.25, 0.75] : [0.25]) {
      const { race, p } = startRace(track, preview.start - 20, 0, () => roll)
      const end = preview.end + 15
      for (let frame = 0; frame < 60 * 25 && p.d < end; frame++) {
        setKeys(p, demoKeys(race, p, preview))
        race.step()
      }
      assert.ok(p.d >= end, track.course.name)
      assert.equal(p.stats.falls + p.stats.walls, 0, track.course.name)
    }
  }
  assert.deepEqual(seen, new Set(themes.map(t => t.id)))
})

test('Every preview can be driven with regular steering and jump controls', () => {
  for (const theme of studies) for (const kind of ['slide', 'ragged']) {
    for (const grade of kind === 'slide' ? grades : [30]) {
      const track = previewTrack(theme, kind, grade)
      const { race, p } = startRace(track)
      const goal = track.preview.end + 15
      for (let i = 0; i < 900 && p.d < goal; i++) {
        setKeys(p, demoKeys(race, p))
        tick(race)
      }
      assert.ok(p.d >= goal)
      assert.equal(p.stats.falls + p.stats.walls, 0)
      if (kind === 'slide') {
        // The Orchid pilot also clears the chipped exit as it dodges the last claw.
        assert.equal(p.stats.jumps, track.theme.branches ? 3 : 2)
        assert.ok(race.events.some(e => e[0] === 'box'))
        assert.ok(race.events.some(e => e[0] === 'shield'))
      }
      else {
        assert.ok(p.stats.sugars)
        assert.ok(race.events.some(e => e[0] === 'shield'))
        assert.equal(race.events.filter(e => e[0] === 'crest').length, 5)
      }
    }
  }
})
