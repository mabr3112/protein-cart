import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { MAX_RESIDUES, MIN_RESIDUES } from '../public/course.js'
import { Flyover } from '../public/flyover.js'
import { COUNTDOWN, FLYOVER } from '../public/race.js'
import { Track } from '../public/track.js'

const start = -COUNTDOWN - FLYOVER

test('The opening pose fits on a phone and a monitor, and the camera settles exactly behind the kart', () => {
  for (const n of [MIN_RESIDUES, 0, MAX_RESIDUES]) {
    const track = n ? new Track(0, {
      name: 'Straight', pdb: 'CUSTOM', sheets: [], helices: [],
      ca: Array.from({ length: n }, (_, i) => [120, -3.8 * i, 0]),
    }) : new Track()
    const flight = new Flyover(track, false)
    const { position, deck } = flight.model.geometry.attributes
    assert.equal(position.count, deck.count)
    assert.ok(position.count < 65536 && deck.array.every(Number.isFinite))
    const point = new Vector3()
    for (const aspect of [390 / 844, 16 / 9]) {
      const chase = new PerspectiveCamera(aspect < 1 ? 71 : 59, aspect, 0.23, 640)
      chase.position.set(1, 5, 10)
      chase.lookAt(1, 0, -10)
      const camera = flight.view(chase, start)
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).project(camera)
        assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1)
      }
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
  const flight = new Flyover(new Track(), true)
  const chase = new PerspectiveCamera()
  flight.view(chase, start)
  const first = flight.camera.matrixWorld.clone()
  assert.equal(flight.view(chase, start + 3.5), chase)
  assert.ok(flight.detail > 0 && flight.detail < 1)
  assert.deepEqual(flight.camera.matrixWorld, first)
  assert.equal(flight.showRearRows, false)
  flight.dispose()
})
