import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Color, Float32BufferAttribute } from 'three'
import { Room } from '../room.js'
import { Track } from '../public/track.js'
import { courses } from '../public/assets/molecules.js'
import { molecules } from '../public/assets/chemistry.js'
import { defaultAppearance, proteinStats, checkedProtein, proteinFromChains, MAX_RACER_RESIDUES } from '../public/protein.js'
import { foldMesh, ribbonPainter } from '../public/fold-mesh.js'
import { cars, rivals, racerModel } from '../public/rivals.js'
import { buffers, jets, KEY, moveKart, newDriver, Race, racerMass, setKeys, STEP, topSpeed } from '../public/race.js'
import { ClientRace } from '../public/client-race.js'
import { assertClose, straightTrack } from './race-helpers.js'

const track = new Track(0)
const profile = (residues, helix = residues, sheet = 0) => proteinStats({ residues, helix, sheet })
const light = profile(50), heavy = profile(500)
const driver = (protein, jet = 0) => newDriver({ id: 1, car: 0, protein, jet }, 0, 0)

test('The stock and CPU stats count the actual ribbon residues, excluding chain markers', () => {
  for (const [folder, models] of [['', cars], ['rivals/', rivals]]) {
    for (const model of models) {
      const file = readFileSync(new URL('../public/assets/' + folder + model.id + '.bin', import.meta.url))
      const n = file.readUInt16LE()
      const ss = file.subarray(4 + 6 * n, 4 + 7 * n).map(code => code & 127)
      assert.equal(model.residues, n, model.id)
      assert.equal(model.helix, ss.filter(code => code === 1).length, model.id)
      assert.equal(model.sheet, ss.filter(code => code === 2).length, model.id)
    }
  }
  for (const model of [...cars, ...rivals]) {
    const stats = proteinStats(model)
    for (const [key, value] of Object.entries(stats)) assert.equal(model[key], value, model.id + ' ' + key)
    assert.ok(model.launch >= 23.75 && model.launch <= 26.25)
  }
  assert.equal(cars[0].top, 53)
  assert.equal(cars[0].launch, 25)
  assertClose(rivals.find(r => r.id === '1FHA').top / rivals.find(r => r.id === '1EZG').top, 1.15 / 1.05)
  assert.ok(racerModel({ car: 0, rival: 0 }).handling > 1)
})

test('All roster entries and equivalent uploads use the same base speed and acceleration exactly once', () => {
  const straight = straightTrack(20)
  for (const [index, model] of [...cars, ...rivals].entries()) {
    const { residues, helix, sheet } = model
    const share = helix + sheet ? sheet / (helix + sheet) : 0.5
    const speed = 53 * (1 - 0.1 * share / 1.15)
    const acceleration = 25 * (1 - 0.05 * Math.tanh(1.35 * Math.log(residues / 200)))
    const protein = checkedProtein([{
      xyz: Array.from({ length: 3 * residues }, (_, i) => i),
      ss: 'H'.repeat(helix) + 'E'.repeat(sheet) + '-'.repeat(residues - helix - sheet),
    }])
    const stock = index < cars.length ? { car: index } : { car: 0, rival: index - cars.length }
    const lineup = [{ ...stock, id: 1 }, { id: 2, car: 0, protein }, { ...stock, id: -1, bot: true, difficulty: 0 }]
    const race = new Race(straight, lineup, Math.random, 1)
    for (const p of race.racers) {
      setKeys(p, KEY.GAS)
      moveKart(p, straight, STEP)
      assertClose(p.v / STEP, acceleration * 0.85)
      for (let i = 0; i < 180; i++) moveKart(p, straight, STEP)
      assertClose(p.v, speed * 0.935 * (p.bot ? 0.9 : 1))
    }
  }
})

test('Size mainly matters in a shove, with little gain past 500 residues', () => {
  let previous = light
  for (const n of [75, 100, 150, 200, 300, 400, 500, 1000, MAX_RACER_RESIDUES]) {
    const current = profile(n)
    assert.ok(current.scale > previous.scale && current.mass > previous.mass)
    assert.ok(current.launch < previous.launch && current.protection > previous.protection)
    assert.equal(current.top, light.top)
    assert.equal(current.handling, light.handling)
    previous = current
  }
  assert.ok(heavy.mass / light.mass > 1.5 && heavy.mass / light.mass < 1.65)
  assert.ok(light.launch / heavy.launch < 1.10)
  assert.ok(heavy.protection - light.protection < 0.05)
  assert.ok(previous.mass / heavy.mass < 1.04 && previous.scale / heavy.scale < 1.03)
  assert.equal(profile(200).mass, 1)
})

test('Contact splits push and overlap by mass once, regardless of join order or boosts', () => {
  for (const reverse of [true, false]) for (const boost of [0, 1, 2]) {
    const field = [{ id: 1, car: 0, protein: light }, { id: 2, car: 0, protein: heavy }]
    const race = new Race(track, reverse ? field.reverse() : field)
    const [small, large] = [...race.racers].sort((a, b) => a.id - b.id)
    Object.assign(small, { d: 0, x: -0.75, boosting: Number(boost === 1) })
    Object.assign(large, { d: 0, x: 0.75, boosting: Number(boost === 2) })
    race.bump()
    assertClose((-small.x - 0.75) / (large.x - 0.75), heavy.mass / light.mass)
    assert.ok(small.shove < 0 && large.shove > 0)
    if (!boost) assertClose(-small.shove / large.shove, heavy.mass / light.mass)
    if (boost === 1) assert.ok(large.shove < 18 && large.shove > 12)
    if (boost === 2) assert.equal(small.shove, -21)
    const impulse = small.shove
    small.x += 0.1
    race.bump()
    assert.equal(small.shove, impulse)
  }
})

test('Jets change top speed and can raise or lower collision mass', () => {
  for (const [name, speed, mass] of [
    ['Plasma Twin', 1.01, -0.40], ['Vortex Ring', 0.99, 0.1], ['Ironclad', 1.10, 0.30],
  ]) {
    const jet = jets.findIndex(j => j.name === name)
    const race = new Race(track, [{ id: 1, car: 0 }, { id: 2, car: 0, jet }])
    const [base, fitted] = race.racers
    assertClose(topSpeed(fitted), topSpeed(base) * speed)
    assertClose(racerMass(base), 1)
    assertClose(racerMass(fitted), 1 + mass)
    Object.assign(base, { d: 0, x: -0.75 })
    Object.assign(fitted, { d: 0, x: 0.75 })
    race.bump()
    assertClose(-base.shove / fitted.shove, 1 + mass)
    assertClose(racerMass(driver(heavy, jet)), heavy.mass + mass)
  }
})

test('Oxygen takes speed according to mass and leaves normal acceleration available immediately', () => {
  const hurdle = track.items.find(item => item.kind === 'proline')
  for (const protein of [light, profile(200), heavy]) for (const jet of [0, 2, 3, 5]) {
    const race = new Race(track, [{ id: 1, car: 0 }, { id: 2, car: 1, protein, jet }])
    const [shooter, target] = race.racers
    const protection = protein.protection + jets[jet].mass / 10
    Object.assign(shooter, { ammo: 1, x: 0 })
    Object.assign(target, { d: 2, x: 0, v: 40 })
    race.shoot(shooter)
    race.projectiles()
    assertClose(target.v, 40 * (0.52 + protection))
    const control = driver(protein, jet)
    control.v = target.v
    for (const p of [target, control]) setKeys(p, KEY.GAS)
    for (let i = 0; i < 40; i++) {
      for (const p of [target, control]) moveKart(p, track, STEP)
      assertClose(target.v, control.v)
    }
    Object.assign(target, { d: hurdle.d, v: 40, shield: 0 })
    race.collect(target, target.d - 0.01)
    assertClose(target.v, 40 * (0.34 + protection))
  }
})

test('A boost on the tick after O₂ matches a clean kart, while a slam still caps speed', () => {
  for (const kind of ['oxygen', 'slam']) {
    const race = new Race(track, [{ id: 1, car: 0 }])
    const [p] = race.racers
    p.v = topSpeed(p)
    p.kick = 0.2
    race.impact(p, { kind, owner: 2 })
    const hitSpeed = p.v
    assert.ok(hitSpeed < topSpeed(p))
    assert.equal(p.kick, kind === 'oxygen' ? 0.2 : 0)
    const control = { ...p, hit: 0 }
    for (const kart of [p, control]) setKeys(kart, KEY.GAS | KEY.BOOST)
    for (let i = 0; i < 45; i++) {
      for (const kart of [p, control]) moveKart(kart, track, STEP)
      if (kind === 'oxygen') {
        assert.ok(p.v > hitSpeed && p.boosting && p.hit)
        assertClose(p.v, control.v)
      }
    }
    if (kind === 'oxygen') assert.ok(p.v > topSpeed(p))
    else assert.ok(p.v < topSpeed(p))
  }
})

test('Helix and sheet balance affects speed and turning. Each new jet offsets a different trait', () => {
  const alpha = profile(200), beta = profile(200, 0, 200)
  assert.deepEqual(profile(200, 0, 0).handling, profile(200, 45, 45).handling)
  assertClose(profile(200, 40, 120).top, profile(200, 5, 15).top)
  const steer = (protein, jet) => {
    const p = driver(protein, jet)
    p.v = 25
    setKeys(p, KEY.GAS | KEY.LEFT)
    for (let i = 0; i < 10; i++) moveKart(p, track, STEP)
    return Math.abs(p.yaw)
  }
  assertClose(topSpeed(driver(beta)), topSpeed(driver(alpha)) / 1.15 * 1.05)
  assertClose(steer(beta) / steer(alpha), 1.12)
  const ring = jets.findIndex(j => j.name === 'Vortex Ring')
  const trio = jets.findIndex(j => j.name === 'Pulse Trio')
  assert.ok(steer(alpha, ring) > steer(alpha))
  assert.ok(steer(beta, trio) < steer(beta) && topSpeed(driver(beta, trio)) > topSpeed(driver(beta)))
  const start = [driver(light), driver(heavy), driver(heavy, ring)]
  for (const p of start) {
    setKeys(p, KEY.GAS)
    moveKart(p, track, STEP)
  }
  assert.ok(start[1].v < start[2].v && start[2].v < start[0].v)
  assert.ok(start[2].v / STEP > 25)
})

test('Helices increase top speed and sheets strengthen boosts, with loops alone at the midpoint', () => {
  for (const [helix, sheet, share] of [[200, 0, 0], [30, 10, 0.25], [0, 0, 0.5], [0, 200, 1]]) {
    for (const [buffer, tank] of buffers.entries()) {
      const p = driver(profile(200, helix, sheet))
      p.buffer = buffer
      p.v = topSpeed(p)
      assertClose(p.v, 53 / 1.15 * (1.15 - 0.1 * share))
      setKeys(p, KEY.GAS | KEY.BOOST)
      for (let i = 0; i < 45; i++) moveKart(p, track, STEP)
      assertClose(p.v - topSpeed(p), tank.strength * (1 + 0.1575 * share))
      assertClose(p.boosting, tank.duration - 44 * STEP)
    }
  }
})

test('The client predicts the same motion for an uploaded model with every engine', () => {
  for (const jet of jets.keys()) {
    const lineup = [{ id: 1, car: 5, jet, buffer: (jet + 1) % buffers.length, protein: profile(417, 57, 178) }]
    const race = new Race(track, lineup)
    race.time = 1
    const [server] = race.racers
    const client = new ClientRace(track, lineup, 1)
    server.v = 30
    client.receive(race.snapshot(), 0)
    for (let i = 1; i <= 6; i++) {
      const keys = KEY.GAS | KEY.RIGHT | KEY.BOOST
      setKeys(server, keys)
      race.step()
      const predicted = client.animate(1000 * i * STEP, STEP, keys)
      for (const key of ['v', 'd', 'x', 'yaw', 'charge']) assertClose(predicted[key], server[key])
    }
  }
})

test('Each flask has a distinct real molecular model, pH range and racing advice', () => {
  assert.deepEqual(buffers.map(b => b.name), ['Phosphate', 'HEPES', 'MOPS', 'TRIS', 'MES', 'Citrate'])
  assert.equal(new Set(buffers.map(b => b.molecule)).size, buffers.length)
  assert.equal(new Set(buffers.map(b => b.tip)).size, buffers.length)
  for (const b of buffers) {
    const [low, high] = b.ph.split('–').map(Number)
    assert.ok(low > 0 && high > low && high < 14)
    assert.ok(molecules[b.molecule].bonds.length && b.tip.length)
  }
})

const chain = { ca: courses[0].ca, sections: 'HHHEE'.padEnd(courses[0].ca.length, '-') }
const trace = proteinFromChains([chain])

test('Only the normalized shape and secondary structure travel, with breaks at chain ends and gaps', () => {
  const p = proteinFromChains([
    { ca: [[0, 0, 0], [3, 0, 0], [30, 0, 0]], sections: ['H', 'H', ''] },
    { ca: [[31, 0, 0], [32, 1, 0], [33, 2, 0]], sections: ['E', 'E', 'E'] },
  ])
  assert.deepEqual(p.chains.map(c => c.ss), ['HH', '-', 'EEE'])
  assert.equal(p.chains[0].xyz[0], -4095)
  assert.equal(p.chains[2].xyz[6], 4095)
  assert.deepEqual(checkedProtein(JSON.parse(JSON.stringify(p.chains))), p)
  assert.deepEqual(checkedProtein(trace.chains.map(c => ({ ...c, sequence: 'secret', mass: 100 }))), trace)
  assert.equal(p.residues, 6)
  assert.equal(p.helix, 2)
  assert.equal(p.sheet, 3)
})

test('Both detail levels preserve the chain lengths and yield finite, indexed fold surfaces', () => {
  const line = proteinFromChains([{ ca: [[0, -3, 0], [0, 0, 0], [0, 3, 0]], sections: '---' }])
  for (const p of [line, trace, proteinFromChains([chain, chain])]) for (const low of [true, false]) {
    const { chains, surface } = foldMesh(p, low)
    assert.equal(chains.reduce((sum, c) => sum + c.path.length, 0), p.residues)
    const { position, normal } = surface.attributes
    assert.ok(position.count > 0 && normal.count === position.count)
    assert.ok(position.array.every(v => Number.isFinite(v) && Math.abs(v) < 1.2))
    assert.ok(normal.array.every(Number.isFinite))
    assert.ok(surface.index.count > 0 && surface.index.array.every(i => i < position.count))
    surface.dispose()
  }
})

test('Ribbon colors follow structure or a continuous N-to-C spectrum per chain, including gaps', () => {
  const protein = proteinFromChains([
    { ca: [[0, 0, 0], [3, 0, 0], [6, 0, 0], [20, 0, 0], [23, 0, 0]], sections: 'HE--H' },
    { ca: [[0, 3, 0], [3, 3, 0], [6, 3, 0]], sections: 'EEE' },
  ])
  const { chains, surface } = foldMesh(checkedProtein(protein.chains), false)
  const paint = { ...defaultAppearance('#886699'), helix: '#123456', sheet: '#abcdef', loop: '#ddeeff' }
  const samples = chains.map(chain => {
    const colors = new Float32BufferAttribute(Array(chain.ss.length * 3).fill(1), 3)
    const repaint = ribbonPainter(chain, colors, 1)
    return mode => {
      repaint({ ...paint, mode })
      return Array.from(chain.ss, (_, i) => '#' + new Color().fromBufferAttribute(colors, i).getHexString())
    }
  })
  assert.deepEqual(samples[0]('solid'), Array(3).fill(paint.shell))
  assert.deepEqual(samples[0]('structure'), [paint.helix, paint.sheet, paint.loop])
  assert.deepEqual(samples.flatMap(sample => sample('spectrum')), [
    '#2e2eff', '#2effff', '#2eff2e', '#ffff2e', '#ff2e2e',
    '#2e2eff', '#2eff2e', '#ff2e2e',
  ])
  surface.dispose()
})

test('The largest racer fits the LAN message limit. Invalid shapes cannot set a mass or crash the mesh', () => {
  const segments = Array.from({ length: 64 }, () => ({
    xyz: Array(3 * MAX_RACER_RESIDUES / 64).fill(-4095), ss: 'E'.repeat(MAX_RACER_RESIDUES / 64), continued: true,
  }))
  segments[0].xyz[0] = 4095
  const p = checkedProtein(segments)
  assert.equal(p.residues, MAX_RACER_RESIDUES)
  const wire = JSON.stringify({ type: 'protein', label: '🌙'.repeat(15), chains: p.chains, appearance: defaultAppearance('#ffffff') })
  assert.ok(Buffer.byteLength(wire) < 64 * 1024)
  assert.throws(() => checkedProtein([...segments, segments[0]]), /64/)
  segments[0].ss += 'H'
  segments[0].xyz.push(1, 2, 3)
  assert.throws(() => checkedProtein(segments), /3072/)
  for (const shapes of [null, [], [null], [{ ss: 'H', xyz: [0, 0, 0] }], [{ ss: 'HE-', xyz: Array(9).fill(1) }],
    [{ ss: 'HE?' }], [{ ss: 'HE-', xyz: [0, 1, 2] }], [{ ss: 'HE-', xyz: [0, 0, 0, 1, 0, 0, 4096, 0, 0] }]]) {
    assert.throws(() => checkedProtein(shapes))
  }
})

function connect(room, key) {
  const messages = []
  const client = {
    send(packet) { messages.push(structuredClone(packet)) },
    act(type, data, now = 0) { room.handle(this, { type, ...data }, now) },
    packets(type) { return messages.filter(m => m.type === type) },
  }
  client.act('hello', { key })
  return client
}

test('A guest can equip a fold privately previewed in the browser, then change gear and return to stock', () => {
  const room = new Room('test')
  const host = connect(room), guest = connect(room), title = connect(room)
  host.act('join')
  guest.act('join')
  guest.act('ready', { ready: true })
  const data = { label: '  My   racer  ', chains: trace.chains, mass: 999, top: 999 }
  guest.act('protein', data)
  const model = guest.player.protein
  assert.equal(model.id, 'My racer')
  assert.deepEqual(model.appearance, defaultAppearance(cars[guest.player.car].color))
  assert.equal(model.mass, trace.mass)
  assert.equal(model.top, trace.top)
  assert.equal(guest.player.ready, false)
  assert.equal(title.packets('protein').length, 0)
  assert.deepEqual(host.packets('protein'), [{ type: 'protein', version: model.version, chains: trace.chains }])
  guest.act('protein', { chains: [] })
  assert.ok(guest.packets('proteinError').length)
  guest.act('custom', { jet: 4, buffer: 5, name: 'Aria' })
  assert.equal(guest.player.protein, model)
  assert.equal(host.packets('protein').length, 1)
  assert.ok(!JSON.stringify(room.state()).includes('xyz'))
  guest.act('custom', { car: guest.player.car })
  assert.equal(guest.player.protein, undefined)
  assert.equal(room.proteins.size, 1)
  for (let i = 0; i < 3; i++) guest.act('protein', data)
  assert.match(guest.packets('proteinError').at(-1).message, /wait/)
  assert.equal(room.proteins.size, 1)
})

test('The host validates colors and poses before replacing a racer and ignores extra fields', () => {
  const room = new Room('test'), host = connect(room)
  host.act('join')
  const appearance = { ...defaultAppearance('#0088aa'), rotation: [0.6, 0, 0.8, 0], mode: 'spectrum' }
  host.act('protein', { chains: trace.chains, appearance: { ...appearance, top: 999, file: 'private' } })
  const model = host.player.protein
  assert.deepEqual(model.appearance, appearance)
  assert.equal(model.color, appearance.shell)
  assert.equal(model.top, trace.top)
  for (const change of [{ shell: 'red' }, { sheet: '#22446677' }, { loop: ['#abcdef'] }, { mode: 'unknown' },
    { rotation: [0, 0, 0] }, { rotation: [1, 1, 1, 1] }, { rotation: [0, null, 0, 1] }, { rotation: [NaN, 0, 0, 1] }]) {
    host.act('protein', { chains: trace.chains, appearance: { ...appearance, ...change } })
    assert.match(host.packets('proteinError').at(-1).message, /Invalid racer (rotation|colors)/)
    assert.equal(host.player.protein, model)
    assert.equal(room.proteinVersion, 1)
  }
})

test('Lobby uploads outlive their uploader and only the host can retire them', () => {
  const room = new Room('test')
  const host = connect(room), guest = connect(room)
  host.act('join')
  guest.act('join')
  guest.act('protein', { label: 'Moon', chains: trace.chains })
  const model = guest.player.protein
  const version = model.version
  guest.act('leave')
  const late = connect(room)
  late.act('join', { rival: 2, jet: 3 })
  assert.deepEqual(late.packets('proteinLibrary').at(-1).racers, [model])
  assert.deepEqual(late.packets('protein').at(-1).chains, trace.chains)
  late.act('removeProtein', { version })
  late.act('custom', { version, top: 999 })
  assert.equal(late.player.protein, model)
  assert.equal(late.player.rival, undefined)
  assert.equal(late.player.jet, 3)
  host.act('custom', { version })
  late.act('ready', { ready: true })
  host.act('removeProtein', { version })
  assert.equal(late.player.ready, false)
  assert.deepEqual(late.packets('proteinLibrary').at(-1).racers, [])
  late.act('custom', { version })
  for (const seat of room.seats) assert.equal(racerModel(seat), cars[0])
  assert.equal(room.proteins.size, 0)
})

test('Same-label racers remain distinct across reconnects, multi-heat races and the awards', () => {
  const room = new Room('test')
  const host = connect(room), guest = connect(room)
  host.act('join')
  guest.act('join')
  host.act('queue', { action: 'add', index: 1 })
  host.act('protein', { label: 'Fold', chains: trace.chains })
  guest.act('protein', { label: 'Fold', chains: proteinFromChains([chain, chain]).chains })
  guest.act('ready', { ready: true })
  host.act('start')
  const models = room.state().lineup.slice(0, 2).map(p => p.protein)
  assert.notEqual(models[0].version, models[1].version)
  assert.ok(models[0].mass < models[1].mass)
  const key = guest.player.key
  room.disconnect(guest, 0)
  const back = connect(room, key)
  assert.equal(back.player.protein, models[1])
  assert.equal(back.packets('protein').length, 2)
  assert.ok(!JSON.stringify(room.race.snapshot()).includes('protein'))
  for (let heat = 0; heat < 2; heat++) {
    assert.deepEqual(room.race.racers.slice(0, 2).map(p => p.protein), models)
    room.race.time = 10
    room.race.racers.forEach((p, i) => { p.finish = i + 1 })
    room.step(1000 + heat)
    assert.equal(room.phase, 'results')
    assert.deepEqual(room.standings.slice(0, 2).map(p => p.protein), models)
    if (!heat) {
      host.act('again')
      back.act('again')
    }
  }
  back.act('leave')
  assert.equal(connect(room).packets('protein').length, 0)
  assert.equal(room.proteins.size, 2)
  host.act('again')
  assert.equal(room.proteins.size, 2)
  assert.equal(host.packets('protein').length, 2)
  assert.equal(host.player.protein.id, 'Fold')
})
