import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { courses } from '../public/assets/molecules.js'
import { checkedCourse, MAX_RESIDUES } from '../public/course.js'
import { readTrackFile, trackJSON } from '../public/saved-tracks.js'
import { getTheme, themes } from '../public/themes.js'
import { Track } from '../public/track.js'

const sample = { ...courses[0], theme: 'winter-observatory' }

test('Themes are stable local IDs with a valid panorama crop', () => {
  assert.equal(new Set(themes.map(t => t.id)).size, themes.length)
  for (const theme of themes) {
    assert.match(theme.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    assert.match(theme.sky, /^\.\/assets\/[a-z0-9-]+\.webp$/)
    assert.ok(existsSync(new URL('../public/' + theme.sky, import.meta.url)))
    assert.ok(theme.focus >= 0.18 && theme.focus <= 0.82)
    assert.equal(getTheme(theme.id), theme)
    assert.ok(Number.isInteger(theme.seed))
    assert.ok(theme.spill.length === 3 && theme.spill.every(Number.isFinite))
    for (const color of [theme.wick, theme.halo, theme.enamel]) assert.match(color, /^#[0-9a-f]{6}$/i)
  }
  assert.equal(new Track(0).theme.id, 'moonlit-valley')
  assert.equal(new Track(1).theme.id, 'winter-observatory')
  assert.equal(new Track(2, courses[0]).theme.id, 'winter-observatory')
})

test('A portable track preserves pickups within a theme family and drops unrelated data', async () => {
  const json = trackJSON({ ...sample, file: 'private PDB', racers: [1, 2], sky: 'external' })
  const opened = await readTrackFile(new Blob([json]))
  assert.deepEqual(opened, sample)
  assert.equal(trackJSON(opened), json)
  const original = new Track(0)
  const restored = new Track(courses.length, opened)
  assert.notEqual(restored.theme, original.theme)
  assert.equal(restored.theme.element, original.theme.element)
  assert.equal(restored.length, original.length)
  assert.deepEqual(restored.residues, original.residues)
  assert.deepEqual(restored.helices, original.helices)
  assert.deepEqual(restored.sheets, original.sheets)
  assert.deepEqual(restored.items, original.items)
})

test('Version 1 tracks without residue markers derive the variant from the saved theme', async () => {
  const { traits, ...legacy } = sample
  for (const element of ['slide', 'ragged']) {
    const theme = themes.find(t => t.element === element).id
    const course = { ...legacy, theme }
    const file = { format: 'protein-cart-track', version: 1, course }
    const opened = await readTrackFile(new Blob([JSON.stringify(file)]))
    assert.deepEqual(JSON.parse(trackJSON(opened)), file)
    const track = new Track(courses.length, opened)
    if (element === 'slide') {
      assert.ok(track.slides.length)
      for (const slide of track.slides) {
        assert.deepEqual(slide.cuts, [])
        assert.deepEqual(slide.goods, [])
      }
    } else {
      assert.ok(track.raggedHelices.length)
      for (const h of track.raggedHelices) assert.deepEqual(h.goods, [])
    }
  }
})

test('A maximum size route fits the track file and WebSocket limits', async () => {
  const course = { ...sample,
    traits: 'GP'.repeat(MAX_RESIDUES / 2),
    ca: Array.from({ length: MAX_RESIDUES }, (_, i) => [-99999.999 + 3.8 * i, -99999.555, -99999.555]),
    sheets: Array.from({ length: MAX_RESIDUES / 2 }, (_, i) => [2 * i + 1, 2 * i + 2]),
    helices: [],
  }
  const file = new Blob([trackJSON(course)])
  assert.ok(file.size < 64 * 1024)
  const opened = await readTrackFile(file)
  assert.ok(Buffer.byteLength(JSON.stringify({ type: 'import', course: opened })) < 64 * 1024)
  assert.deepEqual(opened, checkedCourse(course))
})

test('A saved name and rounded path pass the same checks on the second read', async () => {
  const course = { ...sample, name: '12345678901234567890123 rest' }
  const json = trackJSON(course)
  const opened = await readTrackFile(new Blob([json]))
  assert.equal(opened.name, '12345678901234567890123')
  assert.equal(trackJSON(opened), json)
  const ca = [[0, 0, 0], [0.09949, 0.01009, 0], [2, 1, 1]]
  assert.throws(() => trackJSON({ ...course, ca, helices: [], sheets: [] }), /coincide/)
})

test('Unknown themes and malformed files cannot be applied or saved', async () => {
  const data = JSON.parse(trackJSON(sample))
  const read = value => readTrackFile(new Blob([JSON.stringify(value)]))
  for (const theme of ['__proto__', 'winter-observatory ', 'https://example.org/sky', {}, 1, null]) {
    const course = { ...sample, theme }
    assert.throws(() => checkedCourse(course), /theme/)
    await assert.rejects(read({ ...data, course }), /theme/)
  }
  await assert.rejects(read({ ...data, course: courses[0] }), /theme/)
  await assert.rejects(read({ ...data, version: 2 }), /version/)
  await assert.rejects(read({ ...data, format: 'other' }), /track file/)
  await assert.rejects(read({ ...data, course: { ...sample, helices: [[1, 500]] } }), /boundaries/)
  await assert.rejects(readTrackFile(new Blob(['{'])), /track file/)
  await assert.rejects(readTrackFile(new Blob([' '.repeat(2 * 1024 * 1024 + 1)])), /2 MiB/)
})
