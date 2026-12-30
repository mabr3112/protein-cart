import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courses, customSlot } from '../public/circuits.js'
import { bases } from '../public/assets/bases.js'
import { doubleHelix, readComplex } from '../public/environments/duplex.js'
import { readSurfaces } from '../public/environments/surfaces.js'
import { Music } from '../public/music.js'
import { readTrackFile, trackJSON } from '../public/saved-tracks.js'
import { raceScore, raceScores } from '../public/scores/index.js'
import { fanfare } from '../public/scores/podium.js'
import { Sound } from '../public/sound.js'
import { Race } from '../public/race.js'
import { ATP_TIME } from '../public/items.js'
import { molecules } from '../public/assets/chemistry.js'
import { parseStructure, courseFromChain } from '../public/structure.js'
import { courseTheme, MENU_THEME, themes } from '../public/themes.js'
import { Track } from '../public/track.js'

const asset = name => readFileSync(new URL('../public/assets/' + name, import.meta.url))
const songs = themes.flatMap(t => [raceScore(t.id, 'original'), raceScore(t.id, 'overdrive')])

test('Every setting has its own road and portrait crop', () => {
  assert.equal(new Set(themes.map(t => t.seed)).size, themes.length)
  const tiles = []
  for (const theme of themes) {
    const file = theme.id === MENU_THEME ? 'slate.webp' : theme.id + '-road.webp'
    const tile = asset(file)
    assert.equal(tile.toString('ascii', 8, 12), 'WEBP')
    assert.ok(!tiles.some(other => tile.equals(other)), 'Repeated road texture for ' + theme.name)
    tiles.push(tile)
    const anchor = theme.portraitFocus ?? theme.focus
    assert.ok(anchor >= 0.18 && anchor <= 0.82)
    if (theme.portraitHeight !== undefined) assert.ok(theme.portraitHeight > 0 && theme.portraitHeight <= 1)
  }
})

test('Each theme has two distinct race arrangements in the same meter', () => {
  // Nuclear Tides and Golgi Narrows have different tracks titled Undertow.
  assert.equal(new Set(songs.map(song => song.title + ' ' + song.bpm)).size, songs.length)
  assert.equal(new Set(songs.map(song => song.style)).size, songs.length)
  for (const theme of themes) {
    const original = raceScore(theme.id, 'original')
    const alt = raceScore(theme.id, 'overdrive')
    assert.equal(raceScore(theme.id), alt)
    assert.equal(original, raceScores[theme.id])
    assert.equal(alt.beats ?? 4, original.beats ?? 4)
    if (alt.file) {
      assert.equal(alt.duration, 180)
      assert.ok(asset(alt.file + '.mp3').length > 0)
      assert.notEqual(alt.fallback, original)
      continue
    }
    assert.ok(alt.bpm > original.bpm && alt.bpm <= original.bpm * 1.12, theme.name)
    assert.notDeepEqual(alt.bars.slice(0, 8), original.bars.slice(0, 8), theme.name)
    assert.notEqual(alt.play, original.play)
  }
  assert.throws(() => raceScore(MENU_THEME, 'oops'), /Unknown race mix/)
})

test('Only Moonlit Valley and Golgi Narrows use the Horizon recordings', () => {
  assert.deepEqual(songs.filter(song => song.file).map(s => [s.title, s.bpm, s.file]), [
    ['Solar Wind', 160, 'music/solar-wind'], ['Undertow', 176, 'music/undertow'],
  ])
  assert.equal(raceScore('moonlit-valley').title, 'Solar Wind')
  assert.equal(raceScore('golgi-narrows').title, 'Undertow')
  assert.equal(raceScore('nuclear-tides', 'original').bpm, 138)
  assert.equal(raceScore('polysome-passage').title, 'Frameshift')
})

test('Changing the local mix follows the race clock and leaves other cues alone', () => {
  const sound = new Sound(false)
  const starts = []
  sound.music = { start: (...args) => starts.push(args) }
  assert.equal(sound.raceMix, 'overdrive')
  assert.equal(starts.length, 0)
  sound.mode('race', 35, 'shadow-of-m87')
  assert.equal(starts[0][3], 'overdrive')
  sound.launch -= 10
  sound.setRaceMix('original')
  sound.setRaceMix('original')
  assert.equal(starts.length, 2)
  assert.equal(starts[1][0], 'race')
  assert.ok(starts[1][1] >= 45 && starts[1][1] < 46)
  assert.equal(starts[1][2], 'shadow-of-m87')
  assert.equal(starts[1][3], 'original')
  sound.mode('podium')
  sound.setRaceMix('overdrive')
  assert.equal(starts.length, 3)
})

test('A late spectator can change mixes during a pause without losing the race clock', () => {
  const sound = new Sound(false)
  const times = []
  sound.music = { start: (scene, elapsed) => times.push(elapsed) }
  sound.setPaused(true)
  sound.pausedAt -= 10
  sound.mode('race', 35, 'caldera-of-bells')
  sound.setPaused(true)
  sound.setRaceMix('original')
  assert.equal(times.length, 2)
  assert.ok(times.every(time => Math.abs(time - 35) < 0.001))
  sound.setPaused(false)
  sound.setRaceMix('overdrive')
  assert.ok(times[2] >= 35 && times[2] < 36)
})

test('Every theme round-trips the route and rebuilds its own track variant', async () => {
  const families = ['ragged', 'slide'].map(element => themes.filter(t => t.element === element))
  assert.deepEqual(families.map(group => group.length), [8, 8])
  const spans = track => track.helices.map(h => [h.start, h.end, h.inside, h.radius])
  const slopes = track => track.slides.map(s => [s.first, s.last, s.start, s.end, s.grade,
    s.cuts.map(c => [c.ca, c.start, c.end, c.hole, c.large, c.side])])
  const text = courses[0].ca.slice(0, 27).map((v, i) => {
    const kind = ['GLY', 'LYS', 'PRO', 'VAL'][i % 4]
    return 'ATOM  ' + String(i + 1).padStart(5) + '  CA  ' + kind + ' B' + String(i + 8).padStart(4) +
      '    ' + v.map(x => x.toFixed(3).padStart(8)).join('') + '  1.00 10.00           C'
  }).join('\n')
  const { pdb, chains } = parseStructure(text)
  const imported = courseFromChain(pdb, chains[0])
  assert.equal(imported.traits[0], 'G')
  assert.equal(imported.traits[2], 'P')
  for (const [i, course] of [...courses, imported].entries()) {
    // Theme changes leave the course geometry intact.
    const [ragged, slide] = families.map(group => new Track(i, { ...course, theme: group.find(t => !t.station).id }))
    assert.equal(ragged.length, slide.length)
    assert.deepEqual(ragged.residues, slide.residues)
    assert.deepEqual(ragged.sheets, slide.sheets)
    assert.deepEqual(spans(ragged), spans(slide))
    assert.equal(ragged.slides.length, 0)
    assert.equal(slide.raggedHelices.length, 0)
    for (const theme of themes) {
      const recipe = { ...course, theme: theme.id }
      const restored = await readTrackFile(new Blob([trackJSON(recipe)]))
      assert.deepEqual(restored, recipe, course.name + ' / ' + theme.name)
      assert.equal(courseTheme(restored, customSlot), theme)

      // Rebuild one alternate per family and the short import in every theme.
      if (course !== imported && !theme.station && !families.some(group => theme === group[1])) continue
      // Bonus drops have their own pickup IDs, shifting all later IDs
      // including crest sockets. Compare the save with the original recipe.
      const baseline = theme.atpRain || theme.ice || theme.station || theme.spectrum || theme.polysome || theme.polymerase || theme.caldera
        ? new Track(i, recipe) : theme.element === 'ragged' ? ragged : slide
      const track = new Track(customSlot, restored)
      assert.equal(track.theme, theme)
      assert.equal(track.length, baseline.length)
      for (const key of ['residues', 'helices', 'sheets', 'pads', 'items', 'raggedHelices']) {
        assert.deepEqual(track[key], baseline[key], course.name + ' / ' + theme.name + ' / ' + key)
      }
      assert.deepEqual(slopes(track), slopes(baseline), course.name + ' / ' + theme.name)
    }
  }
})

test('Run the real sequencer through the end of each cue and over the loop boundary', () => {
  for (const cue of [...songs, fanfare]) {
    const song = cue.fallback ?? cue
    const tick = 60 * (song.beats ?? 4) / song.bpm / song.steps
    const steps = song.bars.length * song.steps
    let notes = 0, drums = 0
    // Capture the scheduled events without requiring Web Audio in Node.
    const music = Object.assign(Object.create(Music.prototype), {
      song, tick, step: 0, origin: 0,
      note(t, voice, key, len, level) {
        assert.ok(Number.isFinite(t) && voice && Number.isInteger(key) && key >= 0 && key <= 127)
        assert.ok(Number.isFinite(len) && len > 0 && level > 0 && level < 1)
        notes++
      },
      hit(t, voice, level, speed = 1) {
        assert.ok(Number.isFinite(t) && voice && speed > 0 && level > 0 && level < 1)
        if (voice === 'kick' || voice === 'snare') drums++
      },
    })
    for (let t = 0; t <= tick * steps; t += 0.1) music.schedule(t)
    assert.ok(music.step > steps && notes > 0 && drums > 0, song.title)
    const previous = notes
    music.schedule(tick * steps * 2 + 5)
    assert.ok(notes - previous < 60, 'A resumed tab should skip the missed bars')
  }
})

function assertSurfaces(chains) {
  for (const { points, faces } of chains) {
    assert.ok(points.length && points.every(Number.isFinite))
    assert.ok(faces.length && faces.every(i => 3 * i < points.length))
  }
}

test('Mitochondrion uses the 6ZPO motor and three separate ADP sites above the c-ring', () => {
  const { chains, traces: sites } = readSurfaces(Uint8Array.from(asset('synthase.bin')).buffer, 8)
  assertSurfaces(chains)
  assert.equal(sites.length, 3)
  for (const [i, [x, y, z]] of sites.entries()) {
    const [u, , w] = sites[(i + 1) % 3]
    assert.ok(y > 95 && y < 120 && Math.hypot(x, z) > 25)
    assert.ok(z * u - x * w > 0)
  }
  for (const [name, count] of [['ADP', 2], ['PO4', 1], ['ATP', 3]]) {
    assert.equal(molecules[name].atoms.filter(([atom]) => atom.startsWith('P')).length, count)
  }
})

test('Mitochondrion skips 30% of whole ATP showers without moving regular rewards', async () => {
  const heats = courses.filter(c => c.theme === 'mitochondrion')
  assert.deepEqual(heats.map(c => c.pdb), ['6ZPO · D', '1OKC · A', '1OCC · H'])
  const ordinary = t => t.items.filter(o => !o.rain).map(({ id, ...o }) => o)
  const originalRows = [13, 5, 1]
  for (const [i, c] of heats.entries()) {
    const t = new Track(courses.indexOf(c))
    const regular = new Track(customSlot, { ...c, theme: MENU_THEME })
    assert.deepEqual(ordinary(t), ordinary(regular))
    const restored = new Track(customSlot, await readTrackFile(new Blob([trackJSON(c)])))
    assert.deepEqual(restored.items, t.items)
    assert.equal(restored.structure, t.structure)
    const rain = t.items.filter(o => o.rain)
    const rows = new Set(rain.map(o => o.d))
    assert.equal(rows.size, originalRows[i] - Math.round(originalRows[i] * 0.3))
    assert.equal(rain.length, 2 * rows.size)
    for (const o of rain) {
      const surface = t.section(o.d)
      assert.equal(o.kind, 'atp')
      assert.ok(!surface.tube && !surface.bridge && !surface.slide)
      assert.ok(Math.abs(o.x - surface.offset) + o.halfWidth < surface.span)
      assert.ok(t.residues.every(d => Math.abs(o.d - d) >= 11))
    }
    const race = new Race(t, [{ id: 1, car: 0 }])
    const [p] = race.racers, [drop] = rain
    Object.assign(p, { d: drop.d, x: drop.x })
    race.collect(p, p.d - 0.1)
    assert.equal(p.kick, ATP_TIME)
    assert.ok(race.hidden.has(drop.id))
    assert.equal(race.hidden.size, 1)
  }
})

test('The 9R9O model keeps the message, transfer RNA and nascent peptide in register', () => {
  const { chains, traces } = readSurfaces(Uint8Array.from(asset('ribosome.bin')).buffer, 2)
  assertSurfaces(chains)
  const { message, transfer, peptide, rrna } = traces
  for (const [i, chain] of chains.entries()) {
    assert.equal(rrna[i].length, chain.points.length / 3)
    assert.ok(rrna[i].every(n => Number.isInteger(n) && n >= 0 && n <= 255))
    assert.ok(rrna[i].includes(0) && rrna[i].includes(255))
  }
  assert.deepEqual([message.length, transfer.length, peptide.length], [7, 76, 17])
  assert.ok(message[0][0] < message.at(-1)[0])
  const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  assert.ok(distance(peptide.at(-1), transfer.at(-1)) < 9)
  assert.ok(distance(peptide[0], transfer.at(-1)) > 40)
})

test('The polymerase model keeps the blocked primer and the incoming nucleotide separate', () => {
  const { chains, dna } = readComplex(Uint8Array.from(asset('polymerase.bin')).buffer)
  assert.equal(chains.length, 7)
  assertSurfaces(chains)
  assert.equal(dna.bound.length, 23)
  assert.equal(dna.bound[0][1][0], 'C')
  assert.equal(dna.tail.at(-1)[0] + dna.incoming[0], 'AT')
  assert.equal(dna.phosphates.length, 2)
  for (const [a, b] of dna.bound) assert.ok(['AT', 'TA', 'GC', 'CG'].includes(a[0] + b[0]))
  for (const [letter, count] of Object.entries({ A: 10, T: 9, C: 8, G: 11 })) {
    const { atoms, bonds } = bases[letter]
    assert.equal(atoms.length, count)
    assert.ok(atoms.every(([name]) => /^[CNO][1-9]$/.test(name)))
    assert.equal(bonds.length, count + Number('AG'.includes(letter)))
    assert.ok(bonds.every(([i, j, order]) => atoms[i] && atoms[j] && [1, 2].includes(order)))
  }
})

test('B-DNA has right-handed twist, unequal grooves and antiparallel sugar-phosphate paths', () => {
  const pairs = doubleHelix('ATGCATGCATGCATGCATGCAT', 0)
  for (const [i, [a, b]] of pairs.entries()) {
    assert.ok(['AT', 'TA', 'GC', 'CG'].includes(a[0] + b[0]))
    assert.ok(a[1][2] < a[2][2] && b[1][2] > b[2][2])
    const [x, y, z] = a[3]
    assert.ok(Math.abs(z - i * 3.4) < 1e-6)
    assert.ok(Math.abs(Math.hypot(x + b[3][0], y + b[3][1]) - 4.8) < 1e-6)
    if (!i) continue
    const [u, v] = pairs[i - 1][0][3]
    const twist = Math.atan2(u * y - v * x, x * u + y * v)
    assert.ok(Math.abs(twist - 2 * Math.PI / 10.5) < 1e-6)
  }
})
