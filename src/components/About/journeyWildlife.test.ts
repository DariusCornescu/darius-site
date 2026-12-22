import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { createHeightFogUniforms } from './journeyShaders.ts'
import { cameraAt, landHeight, pathPoint } from './journeyTerrain.ts'
import {
  DEER_PLACEMENTS,
  RAPTOR_SPECS,
  buildWildlife,
  computeDeerPose,
  computeRaptorState,
  type DeerPose,
} from './journeyWildlife.ts'

function withMockCanvasDocument<T>(fn: () => T): T {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const noop = () => {}
  const fakeGrad = () => ({ addColorStop: noop })
  const fakeCtx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    stroke: noop,
    fill: noop,
    createLinearGradient: fakeGrad,
    createRadialGradient: fakeGrad,
  }
  const fakeDoc = {
    createElement(tag: string) {
      assert.equal(tag, 'canvas')
      return {
        width: 0,
        height: 0,
        getContext: () => fakeCtx,
      }
    },
  }
  Object.defineProperty(globalThis, 'document', {
    value: fakeDoc,
    configurable: true,
    writable: true,
  })
  try {
    return fn()
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'document', prevDescriptor)
    } else {
      delete (globalThis as Record<string, unknown>).document
    }
  }
}

test('RAPTOR_SPECS keeps the sky sparse: 10 desktop / 8 mobile birds, 3 eagles over the clouds', () => {
  assert.equal(RAPTOR_SPECS.length, 10)
  const mobile = RAPTOR_SPECS.filter((s) => !s.desktopOnly)
  assert.equal(mobile.length, 8)

  const vistaEagles = RAPTOR_SPECS.filter((s) => s.species === 'eagle' && s.stop >= 7.4 && s.stop <= 8.8)
  assert.equal(vistaEagles.length, 3)

  for (const spec of RAPTOR_SPECS) {
    assert.ok(spec.minClearance >= 12, `${spec.id} minClearance too low: ${spec.minClearance}`)
    assert.ok(spec.radiusX > 0 && spec.radiusZ > 0)
    assert.ok(spec.scale > 0.5 && spec.scale < 1.5)
  }
})

test('computeRaptorState produces finite, grounded, banked gliding and flapping states across 0..60s', () => {
  let sawGlide = false
  let sawFlap = false
  let totalSamples = 0
  let flapSamples = 0

  for (const spec of RAPTOR_SPECS) {
    let specGlide = false
    let specFlap = false

    for (let step = 0; step <= 120; step++) {
      const t = step * 0.5
      const state = computeRaptorState(spec, t)
      for (const [k, v] of Object.entries(state)) {
        if (typeof v === 'number') {
          assert.ok(Number.isFinite(v), `${spec.id}.${k} not finite at t=${t}: ${v}`)
        }
      }
      const floor = landHeight(state.x, state.z)
      assert.ok(state.y >= floor + 8, `${spec.id} too close to terrain at t=${t}: y=${state.y}, floor=${floor}`)
      assert.ok(state.y >= floor + spec.minClearance - 1e-6, `${spec.id} violated minClearance at t=${t}`)
      assert.ok(Math.abs(state.roll) <= 0.75, `${spec.id} roll out of bounds at t=${t}: ${state.roll}`)
      assert.ok(state.flapAmp >= 0.01 && state.flapAmp <= 0.78, `${spec.id} flapAmp out of bounds: ${state.flapAmp}`)

      totalSamples++
      if (state.isFlapping) {
        specFlap = true
        sawFlap = true
        flapSamples++
      } else {
        specGlide = true
        assert.ok(state.flapAmp < 0.05, `${spec.id} trembles while gliding at t=${t}`)
        sawGlide = true
      }
    }

    assert.ok(specGlide, `${spec.id} never glided over 60s`)
    assert.ok(specFlap, `${spec.id} never flapped over 60s`)
  }

  assert.ok(sawGlide && sawFlap)
  const flapRatio = flapSamples / totalSamples
  assert.ok(flapRatio > 0.08 && flapRatio < 0.25, `unexpected flap ratio: ${flapRatio.toFixed(3)}`)

  // NaN clock safety check
  const safe = computeRaptorState(RAPTOR_SPECS[0], Number.NaN)
  assert.deepEqual(safe, computeRaptorState(RAPTOR_SPECS[0], 0))
})

test('DEER_PLACEMENTS are grounded, off-trail, split into 2 herds, and clear of chalets', () => {
  assert.ok(DEER_PLACEMENTS.length >= 5)
  const valley = DEER_PLACEMENTS.filter((d) => d.herd === 'valley')
  const saddle = DEER_PLACEMENTS.filter((d) => d.herd === 'saddle')
  assert.equal(valley.length, 3)
  assert.equal(saddle.length, 2)
  assert.ok(valley.some((d) => d.isStag) && valley.some((d) => !d.isStag))
  assert.ok(saddle.some((d) => d.isStag) && saddle.some((d) => !d.isStag))

  for (const d of DEER_PLACEMENTS) {
    assert.ok([d.x, d.y, d.z, d.yaw, d.scale, d.s, d.offset].every(Number.isFinite))
    assert.equal(d.y, landHeight(d.x, d.z), `${d.id} not grounded on landHeight`)
    const [px] = pathPoint(d.s)
    const dx = d.x - px
    assert.ok(Math.abs(dx) >= 6.5, `${d.id} too close to trail: dx=${dx}`)

    const overlapsChalet = d.s >= 1.14 && d.s <= 1.44 && dx > 4 && dx < 14
    assert.equal(overlapsChalet, false, `${d.id} overlaps chalet zone`)

    if (d.herd === 'valley') {
      assert.ok(dx <= -10.5 && dx >= -19, `${d.id} valley herd outside left meadow clearing: ${dx}`)
    } else {
      assert.ok(dx >= 12 && dx <= 17, `${d.id} saddle pair outside right spruce edge: ${dx}`)
    }
  }
})

test('no deer stands behind the stag of its herd on the way to them', () => {
  for (const [herd, from, to] of [['valley', 0.3, 0.6], ['saddle', 4.4, 4.7]] as const) {
    const [stag, ...hinds] = DEER_PLACEMENTS.filter((d) => d.herd === herd)
    assert.ok(stag.isStag)
    for (let s = from; s <= to; s += 0.05) {
      const { eye } = cameraAt(s)
      const angle = (d: { x: number; z: number }) => Math.atan2(d.x - eye[0], eye[2] - d.z)
      for (const hind of hinds) {
        // A body is about 1.6 m long, so this much sideways room keeps the outlines apart.
        const nearer = Math.min(Math.hypot(stag.x - eye[0], stag.z - eye[2]), Math.hypot(hind.x - eye[0], hind.z - eye[2]))
        const gap = Math.abs(angle(stag) - angle(hind)) * nearer
        assert.ok(gap > 1.7, `${hind.id} behind ${stag.id} at ${s.toFixed(2)}: ${gap.toFixed(2)}`)
      }
    }
  }
})

test('birds never jump between frames, whatever the weather does', () => {
  for (const spec of RAPTOR_SPECS) {
    let before = computeRaptorState(spec, 0)
    for (let t = 1 / 30; t < 60; t += 1 / 30) {
      const now = computeRaptorState(spec, t)
      assert.ok(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) < 0.9, `${spec.id} jumps at t=${t}`)
      before = now
    }
  }
})

test('hinds graze most of the time, the stag watches and turns to a visitor on the trail', () => {
  const pose = {} as DeerPose
  const share = (deer: (typeof DEER_PLACEMENTS)[number]) => {
    let down = 0
    for (let t = 0; t < 600; t++) if (computeDeerPose(deer, t, 9, pose).neckPitch > 1) down++
    return down / 600
  }
  for (const deer of DEER_PLACEMENTS) {
    if (deer.isStag) assert.ok(share(deer) < 0.4, deer.id)
    else assert.ok(share(deer) > 0.55, deer.id)
  }
  const stag = DEER_PLACEMENTS[0]
  for (let t = 0; t < 60; t++) assert.ok(Math.abs(computeDeerPose(stag, t, stag.s, pose).neckPitch) < 0.2)
})

test('buildWildlife stays within its draw budget, hides what is far away, and disposes', () => {
  withMockCanvasDocument(() => {
    const fogUniforms = createHeightFogUniforms()
    const desktop = buildWildlife(false, fogUniforms)
    const mobile = buildWildlife(true, fogUniforms)
    const find = (name: string) => desktop.group.getObjectByName(name)!

    const materials = new Set<THREE.Material>()
    let meshes = 0
    desktop.group.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.material) return
      meshes++
      materials.add(mesh.material as THREE.Material)
    })
    assert.ok(meshes <= 7, `${meshes} meshes`)
    assert.ok(materials.size <= 5, `${materials.size} materials`)

    const raptors = find('raptors') as THREE.InstancedMesh
    const material = raptors.material as THREE.MeshStandardMaterial
    assert.equal(material.fog, false)
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    }
    material.onBeforeCompile(shader as never, null as never)
    assert.ok(shader.vertexShader.includes('rLiftAt(rSpan)'))
    assert.ok(!shader.vertexShader.includes('uniform float uTime;'))
    assert.ok(shader.fragmentShader.includes('uFogFalloff'))

    const probe = new THREE.Matrix4()
    for (let s = 0; s <= 7; s += 0.25) {
      const saddle = s >= 4.5 && s <= 5.5 ? 0.9 : 0
      desktop.update(0.016, s * 2.3 + 0.4, s, s === 3 ? 1 : 0, saddle, 0)
      mobile.update(0.016, s, s, 0, saddle, 0)
      assert.ok(raptors.count <= RAPTOR_SPECS.length)
      for (let i = 0; i < raptors.count; i++) {
        raptors.getMatrixAt(i, probe)
        assert.ok(probe.elements.every(Number.isFinite))
      }
      assert.equal(find('saddle-fireflies').visible, saddle > 0)
      assert.equal(find('valley-herd').visible, s < 1)
      assert.equal(find('saddle-herd').visible, s > 3.2 && s < 5.3)
      if (s >= 2) assert.equal(find('meadow-butterflies').visible, false)
    }

    desktop.dispose()
    desktop.dispose() // idempotent
    mobile.dispose()
  })
})
