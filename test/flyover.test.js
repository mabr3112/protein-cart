import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { ClientRace } from '../public/client-race.js'
import { disulfides } from '../public/assets/disulfides.js'
import { standard } from '../public/assets/circuits.js'
import { MIN_RESIDUES } from '../public/course.js'
import { Flyover } from '../public/flyover.js'
import { COUNTDOWN, FLYOVER, Race, STRUCTURE_TIME } from '../public/race.js'
import { BASE_INTRO } from '../public/polymerase.js'
import { Track } from '../public/track.js'

const start = -COUNTDOWN - FLYOVER

function assertInFrame(camera, position, name) {
  const point = new Vector3()
  camera.updateMatrixWorld()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).project(camera)
    assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1, name)
  }
}

test('ATP synthase and disulfide routes start with the whole structure before isolating the road', () => {
  const lineup = [{ id: 1, car: 0 }]
  for (const course of [standard.find(c => c.theme === 'mitochondrion'), ...disulfides]) {
    const track = new Track(0, course)
    const race = new Race(track, lineup)
    assert.equal(race.time, start - STRUCTURE_TIME - (track.theme.polymerase ? BASE_INTRO : 0))
    assert.equal(new ClientRace(track, lineup, 1).time, race.time)
    const atoms = new Set(track.structure.flatMap(chain => chain.ca.map(String)))
    assert.ok(atoms.size > course.ca.length && course.ca.every(p => atoms.has(String(p))))
    const flight = new Flyover(track, false)
    for (const aspect of [390 / 844, 16 / 9]) {
      const chase = new PerspectiveCamera(aspect < 1 ? 71 : 59, aspect, 0.23, 640)
      flight.view(chase, start - STRUCTURE_TIME + 2.9)
      assert.equal(flight.reveal, 0)
      const { camera, scene } = flight.structure
      for (const part of scene.children) if (part.isMesh) assertInFrame(camera, part.geometry.attributes.position, course.name)
      flight.view(chase, start - 0.3)
      assert.ok(flight.reveal > 0 && flight.reveal < 1)
      flight.view(chase, start)
      assert.equal(flight.reveal, 1)
      assert.ok(flight.model.material.uniforms.sweep.value < 0)
      assert.equal(flight.detail, 0)
      flight.view(chase, -COUNTDOWN)
      assert.equal(flight.detail, 1)
    }
    flight.dispose()
  }
})

test('The opening pose fits on a phone and a monitor, and the camera settles exactly behind the kart', () => {
  for (const n of [MIN_RESIDUES, 0, 2048]) {
    const track = n ? new Track(0, {
      name: 'Straight', pdb: 'CUSTOM', sheets: [], helices: [],
      ca: Array.from({ length: n }, (_, i) => [120, -3.8 * i, 0]),
    }) : new Track()
    const flight = new Flyover(track, false)
    const { position, deck } = flight.model.geometry.attributes
    assert.equal(position.count, deck.count)
    assert.ok(position.count < 65536 && deck.array.every(Number.isFinite))
    for (const aspect of [390 / 844, 16 / 9]) {
      const chase = new PerspectiveCamera(aspect < 1 ? 71 : 59, aspect, 0.23, 640)
      chase.position.set(1, 5, 10)
      chase.lookAt(1, 0, -10)
      const camera = flight.view(chase, start)
      assertInFrame(camera, position, track.course.name)
      assert.equal(flight.detail, 0)
      const before = camera.position.clone()
      flight.view(chase, start + 2.5)
      assert.ok(camera.position.distanceTo(before) > 1)
      flight.view(chase, -COUNTDOWN)
      assert.equal(flight.detail, 1)
      assert.ok(camera.position.equals(chase.position))
      assert.ok(camera.quaternion.equals(chase.quaternion))
    }
    flight.dispose()
  }
})

test('Reduced motion keeps the protein still and dissolves straight into the chase view', () => {
  const flight = new Flyover(new Track(0, disulfides[1]), true)
  const chase = new PerspectiveCamera()
  flight.view(chase, start - STRUCTURE_TIME)
  const overview = flight.structure.camera.position.clone()
  flight.view(chase, start - 0.3)
  assert.deepEqual(flight.structure.camera.position, overview)
  flight.view(chase, start)
  const first = flight.camera.matrixWorld.clone()
  assert.equal(flight.view(chase, start + 3.5), chase)
  assert.ok(flight.detail > 0 && flight.detail < 1)
  assert.deepEqual(flight.camera.matrixWorld, first)
  assert.equal(flight.showRearRows, false)
  flight.dispose()
})
