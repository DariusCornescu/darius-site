import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { CINEMA_PLATES, neighbours, plateAt } from './journeyCinemaMath.ts'

test('there is an existing wide and tall picture for each of the 8 stops, in order', () => {
  assert.equal(CINEMA_PLATES.length, 8)
  CINEMA_PLATES.forEach((plate, i) => {
    assert.equal(plate.index, i)
    assert.ok(plate.src.endsWith(`/stop-0${i}.webp`))
    for (const file of [plate.src, plate.tall]) {
      assert.ok(existsSync(new URL(`../../../public${file}`, import.meta.url)), file)
    }
  })
})

test('every stop shows its own picture, whatever was shown before', () => {
  for (let stop = 0; stop < CINEMA_PLATES.length; stop++) {
    for (let before = -1; before < CINEMA_PLATES.length; before++) assert.equal(plateAt(stop, before), stop)
  }
})

test('progress outside the trail stays on the first or last picture', () => {
  assert.equal(plateAt(-2), 0)
  assert.equal(plateAt(12), 7)
  assert.equal(plateAt(Number.NaN), 0)
})

test('resting halfway between two stops does not flicker', () => {
  assert.equal(plateAt(2.52, 2), 2)
  assert.equal(plateAt(2.48, 3), 3)
  assert.equal(plateAt(2.6, 2), 3)
  assert.equal(plateAt(2.4, 3), 2)
})

test('the picture ahead loads before the one behind', () => {
  assert.deepEqual(neighbours(0), [1])
  assert.deepEqual(neighbours(3), [4, 2])
  assert.deepEqual(neighbours(7), [6])
})
