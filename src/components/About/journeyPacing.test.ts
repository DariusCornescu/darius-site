import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPacer, createResolutionScaler, follow } from './journeyPacing.ts'

const glide = (fps: number, seconds: number, wanted: number) => {
  const state = { at: 0, speed: 0 }
  for (let i = 0; i < Math.round(fps * seconds); i++) follow(state, wanted, 1 / fps)
  return state.at
}

test('the camera follows the same way at any frame rate', () => {
  assert.ok(Math.abs(glide(30, 0.4, 1) - glide(150, 0.4, 1)) < 1e-6)
})

test('a jump across the page glides, never overshoots and arrives', () => {
  const state = { at: 0, speed: 0 }
  let before = 0
  for (let i = 0; i < 180; i++) {
    follow(state, 7, 1 / 60)
    assert.ok(state.at >= before - 1e-9 && state.at <= 7 + 1e-9)
    assert.ok(state.at - before < 0.12)
    before = state.at
  }
  assert.ok(Math.abs(state.at - 7) < 0.01)
})

test('drawing is evenly spaced near 60 fps on fast screens', () => {
  for (const [hz, every] of [[60, 1], [75, 1], [120, 2], [144, 2], [165, 3], [240, 4]]) {
    const pacer = createPacer()
    const drawn: number[] = []
    for (let i = 1; i <= 600; i++) if (pacer.due((i * 1000) / hz, false)) drawn.push(i)
    const late = drawn.slice(-20)
    for (let i = 1; i < late.length; i++) assert.equal(late[i] - late[i - 1], every, `${hz} Hz`)
  }
})

test('slow frames lower the resolution, and a level that failed is not tried again', () => {
  const scaler = createResolutionScaler()
  const feed = (gap: number, frames: number) => {
    for (let i = 0; i < frames; i++) scaler.sample(gap, 16.7)
  }
  feed(16.7, 450)
  assert.equal(scaler.scale, 1)
  feed(30, 45)
  assert.equal(scaler.scale, 0.85)
  feed(16.7, 45 * 8)
  assert.equal(scaler.scale, 1)
  feed(30, 45)
  assert.equal(scaler.scale, 0.85)
  feed(16.7, 45 * 40)
  assert.equal(scaler.scale, 0.85)
  feed(40, 45 * 10)
  assert.equal(scaler.scale, 0.6)
})

test('a busy processor does not cost any resolution', () => {
  const scaler = createResolutionScaler()
  for (let i = 0; i < 45 * 10; i++) scaler.sample(33, 16.7, 14)
  assert.equal(scaler.scale, 1)
  for (let i = 0; i < 45; i++) scaler.sample(33, 16.7, 3)
  assert.equal(scaler.scale, 0.85)
})

test('someone who stops to read gets the full resolution back', () => {
  const scaler = createResolutionScaler()
  for (let i = 0; i < 45 * 10; i++) scaler.sample(30, 16.7)
  assert.equal(scaler.scale, 0.6)
  assert.equal(scaler.sample(33.4, 33.4, 0, true), true)
  for (let i = 0; i < 45 * 10; i++) scaler.sample(33.4, 33.4, 0, true)
  assert.equal(scaler.scale, 1)
  scaler.sample(33.4, 16.7)
  assert.equal(scaler.scale, 0.6)
})

test('a phone keeps the lowest resolution it was given', () => {
  const scaler = createResolutionScaler(1 / 1.35)
  for (let i = 0; i < 45 * 10; i++) scaler.sample(40, 16.7)
  assert.equal(scaler.scale, 1 / 1.35)
})

test('only a device that stays far too slow is given up on', () => {
  const steps = (gaps: number[]) => {
    const scaler = createResolutionScaler()
    const at = gaps.findIndex((gap) => {
      scaler.sample(gap, 16.7, 2)
      return scaler.hopeless
    })
    return at < 0 ? Infinity : gaps.slice(0, at + 1).reduce((sum, gap) => sum + gap, 0)
  }
  // Two frames a second: the still pictures are back within ten seconds.
  assert.ok(steps(Array(60).fill(500)) < 10000)
  assert.ok(steps(Array(400).fill(100)) < 25000)
  // A slow but usable device, single long pauses, and a short bad moment keep the scene.
  assert.equal(steps(Array(2000).fill(60)), Infinity)
  assert.equal(steps(Array.from({ length: 2000 }, (_, i) => (i % 5 ? 16.7 : 900))), Infinity)
  assert.equal(steps([...Array(30).fill(120), ...Array(2000).fill(16.7)]), Infinity)
})
