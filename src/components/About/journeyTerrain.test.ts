import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAND_END, LAST_STOP, STOPS, cameraAt, landHeight, pathPoint } from './journeyTerrain.ts'
import { getLandGrid, visualLandHeight } from './journeyKit.ts'
import { HIDDEN_FROM_VALLEY, VALLEY_UNTIL, buildTrailSteps } from './journeyLand.ts'
import { createHeightFogUniforms } from './journeyShaders.ts'
import * as THREE from 'three'

test('the path always moves forward', () => {
  for (let s = 0; s < LAND_END; s += 0.1) assert.ok(pathPoint(s + 0.1)[2] < pathPoint(s)[2])
})

test('the land is the same every time it is asked', () => {
  assert.equal(landHeight(12.5, -140), landHeight(12.5, -140))
})

test('the story has its ups and downs', () => {
  const height = (stop: number) => pathPoint(stop)[1]
  assert.ok(height(4) > height(3), 'the first peak stands above the storm slope')
  assert.ok(height(5) < height(4) - 8, 'the first year at university is a real descent')
  assert.ok(height(6) > height(4), 'the big mountain passes the first peak')
  assert.ok(height(LAST_STOP) > height(6))
})

test('the path goes on past the last chapter, down into the clouds', () => {
  assert.equal(LAST_STOP, STOPS.length - 1)
  assert.ok(LAND_END > LAST_STOP + 2)
  assert.ok(pathPoint(LAST_STOP + 2)[1] < pathPoint(LAST_STOP)[1] - 8)
})

test('no land close ahead blocks the last view', () => {
  const { eye } = cameraAt(LAST_STOP)
  for (let s = LAST_STOP + 0.1; s < LAND_END; s += 0.1) {
    const [x, , z] = pathPoint(s)
    for (const offset of [-24, -12, 0, 12, 24]) {
      assert.ok(visualLandHeight(x + offset, z) < eye[1], `blocked at ${s.toFixed(1)}, ${offset}`)
    }
  }
})

test('the path swings to both sides', () => {
  const sides = STOPS.map((stop) => Math.sign(stop.side))
  assert.ok(sides.includes(1) && sides.includes(-1))
})

test('the camera stays above the ground and looks ahead', () => {
  for (let s = 0; s <= LAST_STOP; s += 0.05) {
    const { eye, target } = cameraAt(s)
    assert.ok(eye[1] > landHeight(eye[0], eye[2]) + 2, `above ground at ${s.toFixed(2)}`)
    assert.ok(target[2] < eye[2])
    assert.ok(eye.concat(target).every(Number.isFinite))
  }
})

test('objects are placed on the rendered triangles', () => {
  const { rows, columns, rowZ, rowPathX, offsets, heights } = getLandGrid()
  for (let row = 3; row < rows - 1; row += 29) {
    for (let column = 2; column < columns - 1; column += 7) {
      const i = row * columns + column
      // The middle of the edge both triangles of a cell share.
      const x = (rowPathX[row] + offsets[column + 1] + rowPathX[row + 1] + offsets[column]) / 2
      const y = (heights[i + 1] + heights[i + columns]) / 2
      assert.ok(Math.abs(visualLandHeight(x, (rowZ[row] + rowZ[row + 1]) / 2) - y) < 0.01)
    }
  }
})

test('the rendered ground matches the land beside the trail', () => {
  for (let s = 0; s <= LAST_STOP; s += 0.037) {
    const [x, , z] = pathPoint(s)
    for (const offset of [-6, -1.2, 0, 1.2, 6]) {
      assert.ok(Math.abs(visualLandHeight(x + offset, z) - landHeight(x + offset, z)) < 0.35, `at ${s.toFixed(2)}, ${offset}`)
    }
  }
})

test('the view opens from the first peak', () => {
  const { eye } = cameraAt(4)
  for (let s = 4.05; s < 5; s += 0.05) {
    const [x, , z] = pathPoint(s)
    for (const offset of [-60, -40, -20, 0, 20, 40, 60]) {
      assert.ok(visualLandHeight(x + offset, z) < eye[1] + 6, `blocked at ${s.toFixed(2)}, ${offset}`)
    }
  }
})

test('no single point of the land sticks out as a needle', () => {
  const { rows, columns, offsets, heights } = getLandGrid()
  for (let row = 1; row < rows - 1; row++) {
    for (let column = 1; column < columns - 1; column++) {
      if (Math.abs(offsets[column]) < 32) continue
      const i = row * columns + column
      const around = [i - 1, i + 1, i - columns, i + columns, i - columns - 1, i - columns + 1, i + columns - 1, i + columns + 1]
      const above = heights[i] - Math.max(...around.map((n) => heights[n]))
      assert.ok(above < 2, `${above.toFixed(1)} too high at row ${row}, ${offsets[column].toFixed(0)}`)
    }
  }
})

test('both ends of every trail step lie on the ground', () => {
  const texture = new THREE.Texture()
  const steps = buildTrailSteps(true, { map: texture, normalMap: texture, armMap: texture } as never, createHeightFogUniforms())
  assert.ok(steps.count >= 10, `only ${steps.count} steps left`)
  const matrix = new THREE.Matrix4()
  for (let i = 0; i < steps.count; i++) {
    steps.getMatrixAt(i, matrix)
    for (const along of [-1.1, -0.55, 0, 0.55, 1.1]) {
      const point = new THREE.Vector3(along, 0, 0).applyMatrix4(matrix)
      const gap = point.y - visualLandHeight(point.x, point.z)
      assert.ok(gap > -0.1 && gap < 0.1, `step ${i} is ${gap.toFixed(2)} off the ground at ${along}`)
    }
  }
})

test('the land left out of the valley views is really hidden there', () => {
  const { rows, columns, rowZ, rowPathX, offsets, heights } = getLandGrid()
  for (let s = 0; s * -64 > VALLEY_UNTIL; s += 0.2) {
    const { eye } = cameraAt(s)
    for (let row = rows - 1; row > 0 && rowZ[row] < HIDDEN_FROM_VALLEY; row -= 5) {
      for (let column = 0; column < columns; column += 4) {
        const x = rowPathX[row] + offsets[column]
        const y = heights[row * columns + column]
        let hidden = false
        for (let k = 1; k < 120 && !hidden; k++) {
          const t = k / 120
          hidden = visualLandHeight(eye[0] + (x - eye[0]) * t, eye[2] + (rowZ[row] - eye[2]) * t) > eye[1] + (y - eye[1]) * t
        }
        assert.ok(hidden, `seen from ${s.toFixed(1)}: ${x.toFixed(0)}, ${rowZ[row]}`)
      }
    }
  }
})
