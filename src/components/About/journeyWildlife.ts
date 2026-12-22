// Carpathian wildlife for the 3D journey on /about:
// - golden eagles and ravens, one instanced draw, wing beat in the vertex shader
// - two herds of red deer (Cervus elaphus), instanced, posed in the vertex shader
// - meadow butterflies (valley) and fireflies (saddle), animated entirely on the GPU

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cameraAt, landHeight, pathPoint, smoothstep } from './journeyTerrain.ts'
import { applyHeightFog, type HeightFogUniforms } from './journeyShaders.ts'

export type RaptorSpecies = 'eagle' | 'raven'

export type RaptorSpec = {
  id: string
  species: RaptorSpecies
  stop: number
  centerX: number
  centerZ: number
  radiusX: number
  radiusZ: number
  baseY: number
  minClearance: number
  bobAmp: number
  bobSpeed: number
  speed: number
  phase: number
  scale: number
  flapPeriod: number
  flapDuty: number
  flapFreq: number
  flapPhaseOffset: number
  desktopOnly?: boolean
}

export type RaptorState = {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  roll: number
  flapPhase: number
  flapAmp: number
  isFlapping: boolean
}

export type DeerPlacement = {
  id: string
  herd: 'valley' | 'saddle'
  isStag: boolean
  s: number
  offset: number
  x: number
  y: number
  z: number
  yaw: number
  scale: number
  phase: number
}

export type WildlifeSystem = {
  group: THREE.Group
  update: (
    dt: number,
    clock: number,
    progress: number,
    storm: number,
    saddle: number,
    summitClear: number,
  ) => void
  dispose: () => void
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

function makeRng(seedStart: number) {
  let seed = seedStart
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function makeRaptorSpec(
  cfg: Omit<RaptorSpec, 'centerX' | 'centerZ' | 'baseY'> & {
    sideOffset: number
    heightAbovePath: number
  },
): RaptorSpec {
  const [px, py, pz] = pathPoint(cfg.stop)
  const centerX = px + cfg.sideOffset
  const centerZ = pz
  const groundCenter = landHeight(centerX, centerZ)
  const baseY = Math.max(py + cfg.heightAbovePath, groundCenter + cfg.minClearance + 2)
  return {
    id: cfg.id,
    species: cfg.species,
    stop: cfg.stop,
    centerX,
    centerZ,
    radiusX: cfg.radiusX,
    radiusZ: cfg.radiusZ,
    baseY,
    minClearance: cfg.minClearance,
    bobAmp: cfg.bobAmp,
    bobSpeed: cfg.bobSpeed,
    speed: cfg.speed,
    phase: cfg.phase,
    scale: cfg.scale,
    flapPeriod: cfg.flapPeriod,
    flapDuty: cfg.flapDuty,
    flapFreq: cfg.flapFreq,
    flapPhaseOffset: cfg.flapPhaseOffset,
    ...(cfg.desktopOnly ? { desktopOnly: true } : {}),
  }
}

// One or two birds per chapter: golden eagles hold huge territories, so a sky full of them
// would look wrong. Ravens belong to the storm cliffs and the saddle.
export const RAPTOR_SPECS: RaptorSpec[] = [
  // Stop 0.5: valley dawn Golden Eagles
  makeRaptorSpec({
    id: 'dawn-eagle-1',
    species: 'eagle',
    stop: 0.5,
    sideOffset: -11,
    heightAbovePath: 21,
    radiusX: 20,
    radiusZ: 14,
    minClearance: 14,
    bobAmp: 1.8,
    bobSpeed: 0.34,
    speed: 0.28,
    phase: 0.4,
    scale: 1.16,
    flapPeriod: 16,
    flapDuty: 0.13,
    flapFreq: 13.5,
    flapPhaseOffset: 1.2,
  }),
  // Stop 1.3: chalets clearing
  makeRaptorSpec({
    id: 'chalet-eagle-1',
    species: 'eagle',
    stop: 1.3,
    sideOffset: -9,
    heightAbovePath: 22,
    radiusX: 21,
    radiusZ: 15,
    minClearance: 14,
    bobAmp: 1.6,
    bobSpeed: 0.31,
    speed: 0.3,
    phase: 1.15,
    scale: 1.12,
    flapPeriod: 15,
    flapDuty: 0.13,
    flapFreq: 14.1,
    flapPhaseOffset: 4.1,
  }),
  // Stop 3.4: storm cliff Alpine Ravens
  makeRaptorSpec({
    id: 'storm-raven-1',
    species: 'raven',
    stop: 3.42,
    sideOffset: -12,
    heightAbovePath: 19,
    radiusX: 16,
    radiusZ: 12,
    minClearance: 13,
    bobAmp: 1.7,
    bobSpeed: 0.44,
    speed: 0.46,
    phase: 0.9,
    scale: 0.76,
    flapPeriod: 12,
    flapDuty: 0.28,
    flapFreq: 21.0,
    flapPhaseOffset: 2.3,
  }),
  makeRaptorSpec({
    id: 'storm-raven-2',
    species: 'raven',
    stop: 3.5,
    sideOffset: 8,
    heightAbovePath: 22,
    radiusX: 15,
    radiusZ: 11,
    minClearance: 14,
    bobAmp: 1.5,
    bobSpeed: 0.48,
    speed: -0.49,
    phase: 3.4,
    scale: 0.68,
    flapPeriod: 11.5,
    flapDuty: 0.27,
    flapFreq: 22.0,
    flapPhaseOffset: 5.9,
    desktopOnly: true,
  }),
  // Stop 4.2: first summit
  makeRaptorSpec({
    id: 'peak1-eagle-1',
    species: 'eagle',
    stop: 4.2,
    sideOffset: 7,
    heightAbovePath: 20,
    radiusX: 25,
    radiusZ: 17,
    minClearance: 15,
    bobAmp: 2.0,
    bobSpeed: 0.3,
    speed: 0.27,
    phase: 5.1,
    scale: 1.24,
    flapPeriod: 17.5,
    flapDuty: 0.13,
    flapFreq: 13.3,
    flapPhaseOffset: 11.3,
  }),
  // Stop 5.1: misty saddle raven
  makeRaptorSpec({
    id: 'saddle-raven-1',
    species: 'raven',
    stop: 5.1,
    sideOffset: -10,
    heightAbovePath: 19,
    radiusX: 17,
    radiusZ: 13,
    minClearance: 13,
    bobAmp: 1.4,
    bobSpeed: 0.39,
    speed: 0.42,
    phase: 2.0,
    scale: 0.74,
    flapPeriod: 12.5,
    flapDuty: 0.26,
    flapFreq: 20.4,
    flapPhaseOffset: 7.4,
  }),
  // Stop 6.5: timberline eagle
  makeRaptorSpec({
    id: 'timberline-eagle-1',
    species: 'eagle',
    stop: 6.5,
    sideOffset: 12,
    heightAbovePath: 21,
    radiusX: 23,
    radiusZ: 16,
    minClearance: 15,
    bobAmp: 1.8,
    bobSpeed: 0.32,
    speed: -0.29,
    phase: 0.2,
    scale: 1.18,
    flapPeriod: 16.5,
    flapDuty: 0.13,
    flapFreq: 13.8,
    flapPhaseOffset: 3.1,
    desktopOnly: true,
  }),
  // Stop 7.4 onwards: eagles over the sea of clouds
  makeRaptorSpec({
    id: 'vista-eagle-1',
    species: 'eagle',
    stop: 7.45,
    sideOffset: -14,
    heightAbovePath: 16,
    radiusX: 22,
    radiusZ: 15,
    minClearance: 14,
    bobAmp: 2.0,
    bobSpeed: 0.28,
    speed: 0.25,
    phase: 1.6,
    scale: 1.28,
    flapPeriod: 18,
    flapDuty: 0.13,
    flapFreq: 12.8,
    flapPhaseOffset: 0.8,
  }),
  makeRaptorSpec({
    id: 'vista-eagle-2',
    species: 'eagle',
    stop: 7.8,
    sideOffset: 15,
    heightAbovePath: 20,
    radiusX: 26,
    radiusZ: 18,
    minClearance: 16,
    bobAmp: 2.2,
    bobSpeed: 0.25,
    speed: -0.22,
    phase: 3.8,
    scale: 1.3,
    flapPeriod: 19,
    flapDuty: 0.13,
    flapFreq: 12.5,
    flapPhaseOffset: 8.6,
  }),
  makeRaptorSpec({
    id: 'vista-eagle-3',
    species: 'eagle',
    stop: 8.15,
    sideOffset: -8,
    heightAbovePath: 23,
    radiusX: 30,
    radiusZ: 20,
    minClearance: 16,
    bobAmp: 2.4,
    bobSpeed: 0.26,
    speed: 0.23,
    phase: 5.5,
    scale: 1.22,
    flapPeriod: 17.5,
    flapDuty: 0.13,
    flapFreq: 13.1,
    flapPhaseOffset: 13.4,
  }),
]

function raptorHeightAt(spec: RaptorSpec, x: number, z: number, t: number): number {
  const bob =
    Math.sin(t * spec.bobSpeed + spec.phase * 1.7) * spec.bobAmp +
    Math.sin(t * spec.bobSpeed * 0.43 + spec.phase) * spec.bobAmp * 0.4
  const free = spec.baseY + bob
  const floor = landHeight(x, z) + spec.minClearance
  // Smooth maximum: a hard one makes the bird jerk where the slope starts to push it up.
  const near = Math.max(0, 1 - Math.abs(free - floor) / 6)
  return Math.max(free, floor) + near * near * 1.5
}

export function computeRaptorState(
  spec: RaptorSpec,
  clock: number,
  out: RaptorState = {} as RaptorState,
): RaptorState {
  const t = Number.isFinite(clock) ? clock : 0
  const angle = spec.phase + t * spec.speed
  const cosA = Math.cos(angle)
  const sinA = Math.sin(angle)

  const x = spec.centerX + cosA * spec.radiusX
  const z = spec.centerZ + sinA * spec.radiusZ
  const y = raptorHeightAt(spec, x, z, t)

  // Velocity and acceleration along the elliptical thermal orbit.
  const vx = -sinA * spec.radiusX * spec.speed
  const vz = cosA * spec.radiusZ * spec.speed
  const ax = -cosA * spec.radiusX * spec.speed * spec.speed
  const az = -sinA * spec.radiusZ * spec.speed * spec.speed

  // Local mesh faces -Z; forward vector after yaw is (-sin(yaw), 0, -cos(yaw)).
  const yaw = Math.atan2(-vx, -vz)
  const speedXZSq = Math.max(vx * vx + vz * vz, 1e-6)
  const speedXZ = Math.sqrt(speedXZSq)

  // Exact angular yaw rate d(yaw)/dt: negative when turning right, so right wing dips down.
  const turnRate = (vz * ax - vx * az) / speedXZSq
  const bankTurbulence = Math.sin(t * 0.88 + spec.phase) * 0.03
  const roll = clamp(turnRate * 1.05 + bankTurbulence, -0.58, 0.58)

  // Vertical climb rate for smooth pitch angle.
  const dtEps = 0.05
  const angleAhead = spec.phase + (t + dtEps) * spec.speed
  const xAhead = spec.centerX + Math.cos(angleAhead) * spec.radiusX
  const zAhead = spec.centerZ + Math.sin(angleAhead) * spec.radiusZ
  const yAhead = raptorHeightAt(spec, xAhead, zAhead, t + dtEps)
  const vy = (yAhead - y) / dtEps
  const pitch = clamp(Math.atan2(vy, Math.max(speedXZ, 0.1)), -0.34, 0.34)

  // Long glides on still wings, broken by a short run of deep beats.
  const rawCycle = (t + spec.flapPhaseOffset) / Math.max(spec.flapPeriod, 1)
  const cyclePos = ((rawCycle % 1) + 1) % 1
  const isFlapping = cyclePos < spec.flapDuty
  const flapWindow =
    smoothstep(0, 0.03, cyclePos) * (1 - smoothstep(spec.flapDuty - 0.04, spec.flapDuty, cyclePos))
  const flapAmp = 0.012 + flapWindow * (0.66 + 0.05 * Math.sin(t * 1.35 + spec.phase))
  const flapPhase = t * spec.flapFreq + spec.flapPhaseOffset * 5.0

  out.x = x
  out.y = y
  out.z = z
  out.yaw = yaw
  out.pitch = pitch
  out.roll = roll
  out.flapPhase = flapPhase
  out.flapAmp = flapAmp
  out.isFlapping = isFlapping
  return out
}

function makeDeerPlacement(cfg: {
  id: string
  herd: 'valley' | 'saddle'
  isStag: boolean
  s: number
  offset: number
  yaw: number
  scale: number
  phase: number
}): DeerPlacement {
  const [px, , z] = pathPoint(cfg.s)
  const x = px + cfg.offset
  const y = landHeight(x, z)
  return { ...cfg, x, y, z }
}

// Two serene midground Carpathian Red Deer herds grounded directly on landHeight(x, z).
// Valley herd sits on the LEFT meadow clearing (well away from the RIGHT chalets at s=1.24..1.36).
export const DEER_PLACEMENTS: DeerPlacement[] = [
  makeDeerPlacement({
    id: 'valley-stag',
    herd: 'valley',
    isStag: true,
    s: 0.72,
    offset: -11.2,
    yaw: 1.1,
    scale: 1.12,
    phase: 0.4,
  }),
  makeDeerPlacement({
    id: 'valley-doe-1',
    herd: 'valley',
    isStag: false,
    s: 0.7,
    offset: -15.6,
    yaw: -1.95,
    scale: 0.94,
    phase: 2.1,
  }),
  makeDeerPlacement({
    id: 'valley-doe-2',
    herd: 'valley',
    isStag: false,
    // Clear of the stag from every step of the approach: right behind him, her body fills his antlers.
    s: 0.9,
    offset: -10.8,
    yaw: 0.38,
    scale: 0.9,
    phase: 4.5,
  }),
  makeDeerPlacement({
    id: 'saddle-stag',
    herd: 'saddle',
    isStag: true,
    s: 4.9,
    offset: 12.6,
    yaw: -1.18,
    scale: 1.15,
    phase: 1.3,
  }),
  makeDeerPlacement({
    id: 'saddle-doe',
    herd: 'saddle',
    isStag: false,
    s: 5.08,
    offset: 14,
    yaw: -0.72,
    scale: 0.92,
    phase: 3.7,
  }),
]

// ---------- Geometry helpers ----------

type Rig = [neck: number, head: number, ear: number, special: number]

/** One cross-section of an organic tube: centre, half height in the path plane, half width. */
type Ring = [y: number, z: number, half: number, wide: number]

function catmull(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

// Skins a tube through hand-placed rings, so a silhouette can be drawn like a profile sketch.
function loft(rings: Ring[], radial: number, subdivide: number, xAt: (t: number) => number = () => 0) {
  const steps = (rings.length - 1) * subdivide
  const samples: Ring[] = []
  for (let i = 0; i <= steps; i++) {
    const k = Math.min(rings.length - 2, Math.floor(i / subdivide))
    const t = i / subdivide - k
    const at = (n: number) => rings[clamp(n, 0, rings.length - 1)]
    samples.push(
      [0, 1, 2, 3].map((c) => {
        const v = catmull(at(k - 1)[c], at(k)[c], at(k + 1)[c], at(k + 2)[c], t)
        return c > 1 ? Math.max(0.002, v) : v
      }) as Ring,
    )
  }
  const positions: number[] = []
  const index: number[] = []
  samples.forEach(([y, z, half, wide], i) => {
    const before = samples[Math.max(0, i - 1)]
    const after = samples[Math.min(steps, i + 1)]
    const ty = after[0] - before[0]
    const tz = after[1] - before[1]
    const len = Math.hypot(ty, tz) || 1
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2
      const up = Math.sin(a) * half
      positions.push(xAt(i / steps) + Math.cos(a) * wide, y + (tz / len) * up, z - (ty / len) * up)
      if (i < steps) {
        const p = i * radial + j
        const q = i * radial + ((j + 1) % radial)
        index.push(p, q, p + radial, q, q + radial, p + radial)
      }
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

function mergeParts(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  return merged
}

function buildQuadGrid(
  cols: number,
  rows: number,
  sample: (u: number, v: number) => [number, number, number],
  uvMap: (u: number, v: number) => [number, number],
  flipWinding: boolean,
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      positions.push(...sample(i / cols, j / rows))
      uvs.push(...uvMap(i / cols, j / rows))
      if (i === cols || j === rows) continue
      const a = i * (rows + 1) + j
      const b = a + rows + 1
      if (flipWinding) indices.push(a, b + 1, b, a, a + 1, b + 1)
      else indices.push(a, b, b + 1, a, b + 1, a + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ---------- Eagles and ravens ----------

// Bird facing -Z, wingspan about 2.1 m. Wing UVs fill v 0..0.5; body is the top left of the
// atlas, tail the top right.
function makeRaptorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []

  const profile = [
    [0.012, -0.34],
    [0.044, -0.27],
    [0.076, -0.14],
    [0.1, 0.02],
    [0.092, 0.14],
    [0.064, 0.23],
    [0.054, 0.29],
    [0.036, 0.34],
    [0.02, 0.378],
    [0.001, 0.412],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const body = new THREE.LatheGeometry(profile, 10)
  body.rotateX(-Math.PI / 2)
  body.scale(1.06, 0.84, 1)
  const bp = body.getAttribute('position')
  const buv = body.getAttribute('uv')
  for (let i = 0; i < bp.count; i++) {
    const z = bp.getZ(i)
    const hook = clamp((-z - 0.34) / 0.07, 0, 1)
    bp.setY(i, bp.getY(i) - hook * hook * 0.03)
    buv.setXY(i, 0.02 + clamp((-z + 0.34) / 0.752, 0, 1) * 0.52, 0.56 + buv.getX(i) * 0.4)
  }
  body.computeVertexNormals()
  parts.push(body)

  parts.push(
    buildQuadGrid(
      8,
      2,
      (u, v) => {
        const fan = (u - 0.5) * 2
        const z = 0.22 + v * 0.36 * (1 - fan * fan * 0.2)
        return [fan * (0.06 + v * 0.15), 0.012 + (1 - fan * fan) * 0.014 - v * 0.012, z]
      },
      (u, v) => [0.58 + u * 0.4, 0.52 + v * 0.44],
      true,
    ),
  )

  for (const side of [-1, 1] as const) {
    parts.push(
      buildQuadGrid(
        10,
        3,
        (u, v) => {
          // Narrow at the body, broadest across the secondaries, wrist pushed forward.
          const lead = -0.16 - Math.sin(u * Math.PI * 0.72) * 0.07 + Math.pow(u, 2.2) * 0.075
          const chord = 0.32 * (1 - 0.3 * Math.pow(u, 1.6)) + 0.085 * Math.sin(u * Math.PI * 0.95)
          const y = 0.02 + Math.sin(v * Math.PI) * 0.032 * (1 - 0.55 * u) + u * 0.022
          return [side * (0.05 + u * 0.75), y, lead + chord * (1 - v)]
        },
        (u, v) => [clamp(u * 0.84, 0.01, 0.84), 0.02 + v * 0.46],
        side < 0,
      ),
    )
    // Five primaries, broad and overlapping at the hand, parting only towards the tips.
    const fingers = [
      [17, 0.19, -0.128, 0.05],
      [8, 0.245, -0.09, 0.058],
      [-2, 0.265, -0.045, 0.054],
      [-12, 0.245, 0.002, 0.044],
      [-23, 0.195, 0.046, 0.032],
    ]
    for (const [degrees, length, anchor, lift] of fingers) {
      const angle = (degrees * Math.PI) / 180
      const dirX = Math.cos(angle)
      const dirZ = -Math.sin(angle)
      parts.push(
        buildQuadGrid(
          4,
          1,
          (u, v) => {
            const along = u * length
            const across = (v - 0.5) * 0.066 * (1 - u * u * 0.62)
            return [
              side * (0.765 + dirX * along + dirZ * across),
              0.042 + u * u * lift,
              anchor + dirZ * along - dirX * across,
            ]
          },
          (u, v) => [0.82 + u * 0.17, 0.06 + v * 0.18],
          side < 0,
        ),
      )
    }
  }
  return mergeParts(parts)
}

function makeRaptorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const rng = makeRng(7411)
  const gradient = (box: [number, number, number, number], stops: [number, string][]) => {
    const g = ctx.createLinearGradient(...box)
    for (const [at, color] of stops) g.addColorStop(at, color)
    return g
  }

  // Body: dark brown, tawny gold nape, pale cere, slate beak.
  ctx.fillStyle = gradient(
    [0, 0, 290, 0],
    [
      [0, '#38302a'],
      [0.6, '#463a30'],
      [0.74, '#8a7350'],
      [0.86, '#66523c'],
      [0.93, '#a3905c'],
      [1, '#2a2724'],
    ],
  )
  ctx.fillRect(0, 0, 290, 128)
  ctx.lineWidth = 1.2
  for (let i = 0; i < 150; i++) {
    ctx.strokeStyle = i % 2 ? 'rgba(158, 118, 74, 0.22)' : 'rgba(22, 14, 9, 0.26)'
    ctx.beginPath()
    ctx.arc(rng() * 235, rng() * 124, 4 + rng() * 5, 0.2, Math.PI - 0.2)
    ctx.stroke()
  }

  // Tail: greyish base, dark terminal band.
  ctx.fillStyle = gradient(
    [0, 128, 0, 0],
    [
      [0, '#86705c'],
      [0.5, '#66523f'],
      [0.7, '#2c211a'],
      [1, '#211813'],
    ],
  )
  ctx.fillRect(290, 0, 222, 128)
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.5)'
  ctx.lineWidth = 3.5
  for (let k = 0; k < 12; k++) {
    const x = 304 + (k / 11) * 198
    ctx.beginPath()
    ctx.moveTo(x, 128)
    ctx.lineTo(x, 0)
    ctx.stroke()
  }

  // Wing, leading edge at the top: bronze coverts, a paler grey-brown band, dark trailing edge.
  ctx.fillStyle = gradient(
    [0, 128, 0, 256],
    [
      [0, '#52443a'],
      [0.36, '#40352d'],
      [0.5, '#7d7264'],
      [0.74, '#5f554a'],
      [0.9, '#2b2520'],
      [1, '#221d19'],
    ],
  )
  ctx.fillRect(0, 128, 512, 128)
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 26; i++) {
      const warm = Math.floor(rng() * 34)
      ctx.fillStyle = `rgba(${118 + warm}, ${84 + warm * 0.7}, ${50 + warm * 0.4}, ${0.2 + rng() * 0.16})`
      ctx.beginPath()
      ctx.ellipse((i / 26) * 440 + (row % 2) * 8, 136 + row * 13, 10, 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = (i / 21) * 504 + 4
    ctx.strokeStyle = 'rgba(16, 12, 10, 0.7)'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(x, 180)
    ctx.lineTo(x + (i / 22) * 14 - 4, 256)
    ctx.stroke()
  }
  ctx.fillStyle = gradient(
    [350, 0, 512, 0],
    [
      [0, 'rgba(20, 14, 11, 0)'],
      [1, 'rgba(20, 14, 11, 0.8)'],
    ],
  )
  ctx.fillRect(350, 128, 162, 128)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function createRaptorMaterial(map: THREE.Texture, fogUniforms: HeightFogUniforms) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, side: THREE.DoubleSide })
  applyHeightFog(mat, fogUniforms, 'journey-raptor-v2', (shader) => {
    // aFlap: x phase of the beat, y its depth (0 while gliding).
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec2 aFlap;
float rLiftAt(float span) {
  float beat = sin(aFlap.x - span * 1.5) - 0.12;
  float glide = 1.0 - smoothstep(0.1, 0.5, aFlap.y);
  float tip = smoothstep(0.6, 1.0, span);
  return smoothstep(0.05, 0.2, span) * (beat * aFlap.y * span * 0.66 + span * span * mix(0.05, 0.15, glide) + tip * 0.05 * glide);
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float rSpan = abs(position.x);
        float rSlope = (rLiftAt(rSpan + 0.04) - rLiftAt(rSpan)) / 0.04;
        objectNormal = normalize(objectNormal - vec3(sign(position.x) * rSlope * objectNormal.y, 0.0, 0.0));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += rLiftAt(rSpan) - (1.0 - smoothstep(0.05, 0.2, rSpan)) * sin(aFlap.x) * aFlap.y * 0.05;
        // The hand folds in and back on the way up, spreads on the way down.
        float rFold = max(0.0, cos(aFlap.x - rSpan)) * aFlap.y * smoothstep(0.35, 1.0, rSpan);
        transformed.x *= 1.0 - rFold * 0.2;
        transformed.z += rFold * 0.16;`,
      )
    // Feathers are thin: they glow against a low sun, and snow and haze light the underside.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `{
        vec3 rView = normalize(vJWorldPos - cameraPosition);
        float rBack = pow(clamp(dot(rView, normalize(uSunDir + vec3(0.0, 0.0001, 0.0))), 0.0, 1.0), 3.0);
        gl_FragColor.rgb += diffuseColor.rgb * (uFogColor * 0.55 + uSunScatterColor * (0.04 + rBack * 0.2));
      }\n#include <dithering_fragment>`,
    )
  })
  return mat
}

// ---------- Red deer ----------

const NECK_PIVOT = [0, 1.04, 0.42] as const
const HEAD_PIVOT = [0, 1.58, 0.76] as const
const EAR_PIVOT = [0.05, 1.65, 0.73] as const
const glVec3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(4)).join(', ')})`

type Paint = (x: number, y: number, z: number, out: THREE.Color) => void

function dress(geo: THREE.BufferGeometry, paint: Paint, rig: (y: number, z: number) => Rig) {
  geo.deleteAttribute('uv')
  const pos = geo.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const rigs = new Float32Array(pos.count * 4)
  const color = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    paint(pos.getX(i), pos.getY(i), pos.getZ(i), color)
    color.toArray(colors, i * 3)
    rigs.set(rig(pos.getY(i), pos.getZ(i)), i * 4)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('aRig', new THREE.BufferAttribute(rigs, 4))
  return geo
}

// One mesh for stag and hind: antlers collapse and the mane flattens on a hind.
// Faces +Z, hooves at y = 0, 1.2 m at the withers.
function makeDeerGeometry(): THREE.BufferGeometry {
  const back = new THREE.Color('#382c22')
  const flank = new THREE.Color('#6d5a47')
  const belly = new THREE.Color('#a1927b')
  const shank = new THREE.Color('#41342a')
  const patch = new THREE.Color('#c4b08c')
  const dark = new THREE.Color('#1c1714')
  const face = new THREE.Color('#5d4a3b')
  const bone = new THREE.Color('#8d7a60')

  const coat: Paint = (_x, y, z, out) => {
    out.copy(belly).lerp(flank, smoothstep(0.72, 0.86, y)).lerp(back, smoothstep(1.02, 1.17, y))
    // The pale rump, framed by the darker coat around it.
    const rump = smoothstep(-0.55, -0.66, z) * smoothstep(0.78, 0.88, y)
    out.lerp(back, smoothstep(-0.44, -0.56, z) * smoothstep(0.78, 0.9, y) * 0.45).lerp(patch, rump)
  }
  const leg: Paint = (x, y, z, out) => {
    coat(x, y, z, out)
    out.lerp(shank, 1 - smoothstep(0.45, 0.75, y))
    if (y < 0.05) out.copy(dark)
  }
  const still = (): Rig => [0, 0, 0, 0]
  const headRig = (): Rig => [1, 1, 0, 0]
  const parts: THREE.BufferGeometry[] = []

  parts.push(
    dress(
      loft(
        [
          [1.0, -0.75, 0.01, 0.01],
          [0.99, -0.71, 0.13, 0.09],
          [0.98, -0.6, 0.21, 0.155],
          [0.97, -0.42, 0.235, 0.18],
          [0.96, -0.16, 0.205, 0.17],
          [0.94, 0.08, 0.228, 0.18],
          [0.935, 0.3, 0.258, 0.17],
          [0.95, 0.46, 0.24, 0.145],
          [0.98, 0.58, 0.16, 0.1],
          [1.0, 0.64, 0.01, 0.01],
        ],
        12,
        2,
      ),
      coat,
      still,
    ),
  )

  const alongNeck = (y: number, z: number) => clamp(((y - 1.02) * 0.6 + (z - 0.36) * 0.4) / 0.42, 0, 1)
  parts.push(
    dress(
      loft(
        [
          [0.99, 0.34, 0.2, 0.12],
          [1.09, 0.47, 0.185, 0.108],
          [1.24, 0.6, 0.135, 0.085],
          [1.4, 0.69, 0.1, 0.068],
          [1.53, 0.745, 0.085, 0.06],
          [1.6, 0.765, 0.06, 0.05],
        ],
        10,
        2,
      ),
      (x, y, z, out) => {
        const nape = smoothstep(0.02, -0.1, z - 0.36 - (y - 0.99) * 0.68) * 0.8
        coat(x, y, z, out)
        const base = out.clone()
        const throat = smoothstep(-0.02, 0.1, z - 0.36 - (y - 0.99) * 0.68) * smoothstep(1.2, 1.42, y)
        out.copy(flank).lerp(back, nape).lerp(patch, throat * 0.5).lerp(base, 1 - smoothstep(1.0, 1.25, y))
      },
      (y, z) => {
        const t = alongNeck(y, z)
        return [smoothstep(0, 0.85, t), smoothstep(0.9, 1, t), 0, -Math.sin(clamp(t, 0, 0.92) * Math.PI)]
      },
    ),
  )

  parts.push(
    dress(
      loft(
        [
          [1.6, 0.69, 0.01, 0.01],
          [1.605, 0.73, 0.07, 0.055],
          [1.6, 0.8, 0.088, 0.07],
          [1.575, 0.88, 0.074, 0.06],
          [1.54, 0.97, 0.05, 0.04],
          [1.51, 1.05, 0.042, 0.035],
          [1.495, 1.09, 0.03, 0.026],
          [1.49, 1.105, 0.004, 0.004],
        ],
        10,
        2,
      ),
      (x, y, z, out) => {
        // Pale chin and a light ring around the eye, dark along the bridge of the nose.
        const chin = smoothstep(0.86, 1.0, z) * (1 - smoothstep(1.5, 1.545, y))
        const eyeRing = Math.max(0, 1 - Math.hypot(Math.abs(x) - 0.062, y - 1.612, z - 0.835) / 0.045)
        out.copy(face).lerp(back, smoothstep(1.6, 1.66, y) * 0.6).lerp(patch, Math.max(chin * 0.6, eyeRing * 0.45)).lerp(dark, smoothstep(1.05, 1.08, z))
      },
      headRig,
    ),
  )

  for (const side of [-1, 1] as const) {
    const ear = new THREE.SphereGeometry(1, 6, 5)
    ear.scale(0.022, 0.105, 0.05)
    ear.translate(0, 0.095, 0)
    ear.rotateX(-0.35)
    ear.rotateZ(-side * 1.02)
    ear.translate(side * EAR_PIVOT[0], EAR_PIVOT[1], EAR_PIVOT[2])
    parts.push(dress(ear, (_x, _y, _z, out) => out.copy(flank), () => [1, 1, side, 0]))

    const eye = new THREE.SphereGeometry(0.017, 5, 4)
    eye.translate(side * 0.062, 1.612, 0.835)
    parts.push(dress(eye, (_x, _y, _z, out) => out.copy(dark), headRig))

    // Uneven stance: a deer at rest never stands on four matching legs.
    const fore = side > 0 ? 0.05 : -0.04
    const hind = side > 0 ? -0.07 : 0.05
    const stance = (rings: Ring[], shift: number) =>
      rings.map(([y, z, half, wide]): Ring => [y, z + shift * clamp((0.85 - y) / 0.75, 0, 1), half, wide])
    parts.push(
      dress(
        loft(
          stance(
            [
              [1.04, 0.35, 0.09, 0.04],
              [0.9, 0.36, 0.13, 0.075],
              [0.74, 0.36, 0.092, 0.06],
              [0.6, 0.37, 0.054, 0.042],
              [0.45, 0.378, 0.04, 0.034],
              [0.37, 0.372, 0.03, 0.026],
              [0.16, 0.368, 0.025, 0.021],
              [0.1, 0.374, 0.031, 0.025],
              [0.045, 0.4, 0.027, 0.023],
              [-0.03, 0.418, 0.038, 0.028],
            ],
            fore,
          ),
          7,
          1,
          () => side * 0.092,
        ),
        leg,
        still,
      ),
      dress(
        loft(
          stance(
            [
              [1.08, -0.48, 0.1, 0.05],
              [0.94, -0.5, 0.18, 0.09],
              [0.79, -0.49, 0.145, 0.078],
              [0.66, -0.5, 0.088, 0.055],
              [0.55, -0.565, 0.05, 0.036],
              [0.46, -0.62, 0.042, 0.031],
              [0.38, -0.61, 0.031, 0.026],
              [0.16, -0.57, 0.026, 0.021],
              [0.1, -0.56, 0.032, 0.025],
              [0.045, -0.535, 0.027, 0.023],
              [-0.03, -0.515, 0.038, 0.028],
            ],
            hind,
          ),
          7,
          1,
          () => side * 0.098,
        ),
        leg,
        still,
      ),
    )

    // Main beam, brow tine, trez tine, crown fork.
    const branches: [number[][], number, number][] = [
      [[[0, 0, 0], [0.07, 0.12, -0.07], [0.2, 0.3, -0.15], [0.29, 0.5, -0.14], [0.28, 0.68, -0.05], [0.22, 0.79, 0.02]], 0.027, 9],
      [[[0.01, 0.03, 0], [0.06, 0.06, 0.12], [0.09, 0.17, 0.2]], 0.018, 4],
      [[[0.16, 0.25, -0.12], [0.22, 0.29, 0.01], [0.24, 0.4, 0.09]], 0.017, 4],
      [[[0.29, 0.54, -0.13], [0.35, 0.66, -0.17], [0.38, 0.77, -0.14]], 0.016, 4],
    ]
    for (const [points, radius, segments] of branches) {
      const curve = new THREE.CatmullRomCurve3(
        points.map(([x, y, z]) => new THREE.Vector3(side * (0.03 + x), 1.67 + y, 0.76 + z)),
      )
      const tine = new THREE.TubeGeometry(curve, segments, radius, 4, false)
      const pos = tine.getAttribute('position')
      const centre = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        const t = Math.floor(i / 5) / segments
        curve.getPointAt(t, centre)
        const k = 1 - t * 0.7
        pos.setXYZ(
          i,
          centre.x + (pos.getX(i) - centre.x) * k,
          centre.y + (pos.getY(i) - centre.y) * k,
          centre.z + (pos.getZ(i) - centre.z) * k,
        )
      }
      parts.push(dress(tine, (_x, _y, _z, out) => out.copy(bone), () => [1, 1, 0, 1]))
    }
  }

  const tail = new THREE.SphereGeometry(1, 6, 5)
  tail.scale(0.032, 0.085, 0.03)
  tail.rotateX(0.25)
  tail.translate(0, 1.0, -0.75)
  parts.push(dress(tail, (_x, y, _z, out) => out.copy(patch).lerp(flank, smoothstep(0.98, 1.06, y)), still))
  return mergeParts(parts)
}

function createDeerMaterial(fogUniforms: HeightFogUniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 })
  applyHeightFog(mat, fogUniforms, 'journey-deer-v3', (shader) => {
    // aRig: neck weight, head weight, ear side, antler (+1) or mane (< 0).
    // aPose: neck pitch, neck yaw, head pitch, head yaw. aTraits: ear left, ear right, stag.
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aRig;
attribute vec4 aPose;
attribute vec3 aTraits;
varying vec3 vCoat;
vec3 dPitch(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 dYaw(vec3 v, float a) { float c = cos(a); float s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
vec3 dTurn(vec3 v, vec4 pose) {
  v = dYaw(dPitch(v, pose.z), pose.w);
  return v;
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float dMane = max(0.0, -aRig.w) * aTraits.z;
        float dEar = aRig.z < 0.0 ? aTraits.x : aTraits.y * aRig.z;
        vec4 dPose = vec4(aPose.xy * aRig.x, aPose.zw * aRig.y);
        vec3 dNormal = objectNormal;
        objectNormal = dYaw(dPitch(dTurn(dPitch(objectNormal, dEar), dPose), dPose.x), dPose.y);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = position;
        vCoat = position;
        if (aRig.w > 0.5) transformed = mix(${glVec3(HEAD_PIVOT)}, transformed, aTraits.z);
        transformed += dNormal * dMane * vec3(0.026, 0.045, 0.045);
        vec3 dEarAt = ${glVec3(EAR_PIVOT)} * vec3(aRig.z, 1.0, 1.0);
        transformed = dEarAt + dPitch(transformed - dEarAt, dEar);
        transformed = ${glVec3(HEAD_PIVOT)} + dTurn(transformed - ${glVec3(HEAD_PIVOT)}, dPose);
        transformed = ${glVec3(NECK_PIVOT)} + dYaw(dPitch(transformed - ${glVec3(NECK_PIVOT)}, dPose.x), dPose.y);
        vColor.rgb *= 1.0 - dMane * 0.5;`,
      )
    // Uneven winter coat: patches a hand wide, brushed along the body.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vCoat;
float cHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 o = vec2(0.0, 1.0);
  return mix(
    mix(mix(cHash(i), cHash(i + o.yxx), f.x), mix(cHash(i + o.xyx), cHash(i + o.yyx), f.x), f.y),
    mix(mix(cHash(i + o.xxy), cHash(i + o.yxy), f.x), mix(cHash(i + o.xyy), cHash(i + o.yyy), f.x), f.y),
    f.z
  );
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float cTuft = cNoise(vCoat * vec3(52.0, 60.0, 15.0));
        diffuseColor.rgb *= 0.46 + 0.52 * cNoise(vCoat * vec3(8.0, 10.0, 4.5)) + 0.56 * cTuft;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Hair breaks the light into tufts, and its tips glow where the body turns away.
          vec3 cDx = dFdx(-vViewPosition);
          vec3 cDy = dFdy(-vViewPosition);
          vec3 cR1 = cross(cDy, normal);
          vec3 cR2 = cross(normal, cDx);
          float cDet = dot(cDx, cR1);
          vec3 cBump = sign(cDet) * (dFdx(cTuft) * cR1 + dFdy(cTuft) * cR2) * 0.012;
          normal = normalize(max(abs(cDet), 1e-9) * normal - cBump);
          diffuseColor.rgb *= 1.0 + 0.7 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        }`,
      )
  })
  return mat
}

/** Pseudo-random 0..1 for beat number `n`; stable, so poses never depend on frame rate. */
function chance(n: number, seed: number) {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453
  return s - Math.floor(s)
}

// Holds a pose, then moves to the next one, as an animal looking around does. Range -1..1.
function lookAround(t: number, period: number, seed: number) {
  const n = Math.floor(t / period)
  return THREE.MathUtils.lerp(chance(n, seed), chance(n + 1, seed), smoothstep(0.72, 1, t / period - n)) * 2 - 1
}

// A double twitch lasting a third of a second, at an irregular moment of each cycle.
function earFlick(t: number, seed: number) {
  const period = 3.4
  const n = Math.floor(t / period)
  const at = t - n * period - chance(n, seed) * 2.8
  return at > 0 && at < 0.36 ? Math.abs(Math.sin((at / 0.36) * Math.PI * 2)) : 0
}

export type DeerPose = {
  neckPitch: number
  neckYaw: number
  headPitch: number
  headYaw: number
  earL: number
  earR: number
}

export function computeDeerPose(deer: DeerPlacement, clock: number, progress: number, out: DeerPose): DeerPose {
  const t = Number.isFinite(clock) ? clock : 0
  const seed = deer.phase
  // Hinds feed most of the time; the stag keeps watch and only dips now and then.
  const period = deer.isStag ? 31 : 23
  const cycle = (((t / period + seed * 0.18 + (deer.isStag ? 0.3 : 0)) % 1) + 1) % 1
  const until = deer.isStag ? 0.3 : 0.72
  // Down slowly, up quickly.
  let graze = smoothstep(0, 0.09, cycle) * (1 - smoothstep(until, until + 0.04, cycle))

  let toTrail = 0
  let aware = 0
  if (deer.isStag) {
    const [px, , pz] = pathPoint(progress)
    const turn = Math.atan2(px - deer.x, pz - deer.z) - deer.yaw
    toTrail = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.1, 1.1)
    aware = 1 - smoothstep(0.2, 0.6, Math.abs(progress - deer.s))
    graze *= 1 - aware
  }

  const look = lookAround(t, 4.6, seed) * (1 - graze)
  const yaw = look * 0.55 * (1 - aware) + toTrail * aware
  const nibble = graze * Math.sin(t * 5.2 + seed) * 0.03
  out.neckPitch = graze * 1.98 + look * 0.05 + nibble
  out.neckYaw = yaw * 0.6 + graze * lookAround(t, 5.5, seed + 3) * 0.28
  out.headPitch = -graze * 1.05 - nibble * 1.6
  out.headYaw = yaw * 0.4
  out.earL = earFlick(t, seed + 5) * 0.7 - aware * 0.25
  out.earR = earFlick(t, seed + 9) * 0.7 - aware * 0.25
  return out
}

// Shears the animal along the slope: legs stay vertical and all four hooves meet the ground.
function groundMatrix(deer: DeerPlacement, out: THREE.Matrix4) {
  const reach = 0.6 * deer.scale
  const slopeX = (landHeight(deer.x + reach, deer.z) - landHeight(deer.x - reach, deer.z)) / (2 * reach)
  const slopeZ = (landHeight(deer.x, deer.z + reach) - landHeight(deer.x, deer.z - reach)) / (2 * reach)
  const c = Math.cos(deer.yaw) * deer.scale
  const s = Math.sin(deer.yaw) * deer.scale
  return out.set(
    c, 0, s, deer.x,
    slopeX * c - slopeZ * s, deer.scale, slopeX * s + slopeZ * c, deer.y,
    -s, 0, c, deer.z,
    0, 0, 0, 1,
  )
}

function makeSoftShadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(8, 11, 12, 0.62)')
  g.addColorStop(0.5, 'rgba(8, 11, 12, 0.34)')
  g.addColorStop(1, 'rgba(8, 11, 12, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ---------- Butterflies ----------

function makeButterflyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.bezierCurveTo(0.04, 0.085, 0.135, 0.095, 0.155, 0.02)
  shape.bezierCurveTo(0.145, -0.012, 0.095, -0.015, 0.068, -0.012)
  shape.bezierCurveTo(0.115, -0.035, 0.105, -0.095, 0.052, -0.11)
  shape.bezierCurveTo(0.026, -0.115, 0.014, -0.085, 0, -0.045)
  shape.closePath()
  const right = new THREE.ShapeGeometry(shape, 3)
  right.rotateX(Math.PI / 2)
  const left = right.clone()
  left.scale(-1, 1, 1)
  return mergeParts([left, right])
}

function createButterflyMaterial(fogUniforms: HeightFogUniforms, time: { value: number }) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide })
  applyHeightFog(mat, fogUniforms, 'journey-butterfly-v2', (shader) => {
    shader.uniforms.uFlyTime = time
    // aFly: phase, wander speed, beat frequency, wander radius. aSlope: ground gradient.
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aFly;
attribute vec2 aSlope;
uniform float uFlyTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `float bT = uFlyTime * aFly.y + aFly.x;
        // Flutters in bursts and holds the wings half open in between.
        float bBurst = smoothstep(-0.5, 0.1, sin(uFlyTime * 1.9 + aFly.x * 3.0));
        float bBeat = 0.45 + bBurst * sin(uFlyTime * aFly.z + aFly.x) * 0.85;
        vec3 bWing = vec3(position.x * cos(bBeat), abs(position.x) * sin(bBeat), position.z);
        vec2 bWay = vec2(sin(bT) + 0.35 * sin(bT * 2.7), 0.8 * sin(bT * 1.6 + 0.7) + 0.3 * cos(bT * 3.1)) * aFly.w;
        vec2 bVel = vec2(cos(bT) + 0.945 * cos(bT * 2.7), 1.28 * cos(bT * 1.6 + 0.7) - 0.93 * sin(bT * 3.1));
        vec2 bDir = bVel / max(length(bVel), 0.001);
        vec3 transformed = vec3(bWing.x * bDir.y + bWing.z * bDir.x, bWing.y, bWing.z * bDir.y - bWing.x * bDir.x);
        transformed += vec3(bWay.x, dot(bWay, aSlope) + 0.24 * sin(uFlyTime * 2.1 + aFly.x) + bBurst * 0.12, bWay.y);`,
      )
  })
  return mat
}

// ---------- Fireflies ----------

function buildFireflies(light: boolean, time: { value: number }) {
  const count = light ? 10 : 22
  const rng = makeRng(6193)
  const positions = new Float32Array(count * 3)
  const flight = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const [px, , pz] = pathPoint(4.5 + rng() * 1.1)
    const x = px + (rng() > 0.5 ? 1 : -1) * (4.2 + rng() * 13.8)
    const z = pz + (rng() - 0.5) * 6
    positions.set([x, landHeight(x, z) + 0.45 + rng() * 2.2, z], i * 3)
    flight.set([rng() * Math.PI * 2, 0.35 + rng() * 0.45, 0.65 + rng() * 1.25, 9 + rng() * 6], i * 4)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aFlight', new THREE.BufferAttribute(flight, 4))

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uFlyTime: time, uOpacity: { value: 0 }, uPixelRatio: { value: light ? 1 : 1.5 } },
    vertexShader: /* glsl */ `
      attribute vec4 aFlight;
      uniform float uFlyTime;
      uniform float uPixelRatio;
      varying float vPulse;
      void main() {
        float phase = aFlight.x;
        float u = uFlyTime * aFlight.y + phase;
        vec3 p = position + vec3(sin(u) * aFlight.z, sin(u * 1.37 + 0.5) * 0.34, cos(u * 0.83 + 1.1) * aFlight.z * 0.8);
        // A short glow, then a longer dark pause.
        vPulse = pow(max(0.0, sin(uFlyTime * 1.65 + phase)), 2.0) * (0.6 + 0.4 * sin(uFlyTime * 0.62 + phase * 1.7));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(aFlight.w * uPixelRatio * (36.0 / max(-mv.z, 2.0)), 3.0, 12.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vPulse;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = exp(-d * d * 16.0) + 0.22 * exp(-d * d * 4.0) * (1.0 - smoothstep(0.7, 1.0, d));
        float alpha = glow * uOpacity * vPulse;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.36), alpha);
      }
    `,
  })
  const points = new THREE.Points(geometry, material)
  points.name = 'saddle-fireflies'
  points.frustumCulled = false
  points.visible = false
  return { points, geometry, material }
}

// ---------- Main builder ----------

// Birds shrink away between these distances (metres per unit of scale): further out they are
// a few dark pixels that read as dirt on the lens.
const BIRD_NEAR = 62
const BIRD_FAR = 80

export function buildWildlife(light: boolean, fogUniforms: HeightFogUniforms): WildlifeSystem {
  const group = new THREE.Group()
  group.name = 'carpathian-wildlife'
  const owned: { dispose: () => void }[] = []
  const flyTime = { value: 0 }
  const matrix = new THREE.Matrix4()

  // Eagles and ravens: one draw for the whole sky, only birds near enough to read are written.
  const specs = light ? RAPTOR_SPECS.filter((spec) => !spec.desktopOnly) : RAPTOR_SPECS
  const raptorGeo = makeRaptorGeometry()
  const raptorTex = makeRaptorTexture()
  const raptorMat = createRaptorMaterial(raptorTex, fogUniforms)
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(specs.length * 2), 2)
  flap.setUsage(THREE.DynamicDrawUsage)
  raptorGeo.setAttribute('aFlap', flap)
  const raptors = new THREE.InstancedMesh(raptorGeo, raptorMat, specs.length)
  raptors.name = 'raptors'
  raptors.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  raptors.frustumCulled = false
  const eagleTint = new THREE.Color(0.8, 0.94, 1.12)
  const ravenTint = new THREE.Color(0.2, 0.27, 0.42)
  for (let i = 0; i < specs.length; i++) raptors.setColorAt(i, eagleTint)
  group.add(raptors)
  owned.push(raptorGeo, raptorTex, raptorMat, raptors)

  // Red deer: one draw per herd plus its ground shadow; the herds are never on screen together.
  const deerGeo = makeDeerGeometry()
  const deerMat = createDeerMaterial(fogUniforms)
  const shadowTex = makeSoftShadowTexture()
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  })
  owned.push(deerGeo, deerMat, shadowTex, shadowGeo, shadowMat)
  const deerGroup = new THREE.Group()
  deerGroup.name = 'red-deer-herds'
  group.add(deerGroup)

  const herds = (
    [
      ['valley', -1, 1],
      ['saddle', 3.2, 5.3],
    ] as const
  ).map(([name, from, to]) => {
    const animals = DEER_PLACEMENTS.filter((deer) => deer.herd === name)
    const geometry = new THREE.BufferGeometry()
    geometry.setIndex(deerGeo.index)
    for (const [key, attribute] of Object.entries(deerGeo.attributes)) geometry.setAttribute(key, attribute)
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(animals.length * 4), 4)
    const traits = new THREE.InstancedBufferAttribute(new Float32Array(animals.length * 3), 3)
    pose.setUsage(THREE.DynamicDrawUsage)
    traits.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('aPose', pose)
    geometry.setAttribute('aTraits', traits)

    const bodies = new THREE.InstancedMesh(geometry, deerMat, animals.length)
    bodies.receiveShadow = true
    // A painted shadow, stretched away from the low sun: the shadow map ends before the herd.
    const shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, animals.length)
    const lie = new THREE.Matrix4()
    animals.forEach((deer, i) => {
      bodies.setMatrixAt(i, groundMatrix(deer, matrix))
      groundMatrix({ ...deer, yaw: -1.05 }, matrix)
      lie.makeScale(1.15, 1, 2.9).setPosition(0, 0.05, 0.75)
      shadows.setMatrixAt(i, matrix.multiply(lie))
    })
    const herd = new THREE.Group()
    herd.name = `${name}-herd`
    herd.visible = false
    herd.add(shadows, bodies)
    deerGroup.add(herd)
    owned.push(geometry, bodies, shadows)
    return { herd, animals, pose, traits, from, to }
  })

  // Meadow butterflies: static instances, the flight path lives in the vertex shader.
  const butterflyCount = light ? 8 : 14
  const butterflyGeo = makeButterflyGeometry()
  const butterflyMat = createButterflyMaterial(fogUniforms, flyTime)
  const butterflies = new THREE.InstancedMesh(butterflyGeo, butterflyMat, butterflyCount)
  butterflies.name = 'meadow-butterflies'
  butterflies.frustumCulled = false
  const fly = new Float32Array(butterflyCount * 4)
  const slope = new Float32Array(butterflyCount * 2)
  const wings = [new THREE.Color('#d9c896'), new THREE.Color('#e4dfd0'), new THREE.Color('#7f9fc0')]
  const rng = makeRng(4419)
  for (let i = 0; i < butterflyCount; i++) {
    const [px, , pz] = pathPoint(0.08 + rng() * 1.77)
    const x = px + (rng() > 0.48 ? 1 : -1) * (2.6 + rng() * 7)
    const z = pz + (rng() - 0.5) * 4
    const size = 0.5 + rng() * 0.3
    const y = landHeight(x, z)
    fly.set([rng() * Math.PI * 2, 0.36 + rng() * 0.3, 22 + rng() * 11, 1.6 + rng() * 1.4], i * 4)
    slope.set([landHeight(x + 1, z) - y, landHeight(x, z + 1) - y], i * 2)
    matrix.makeScale(size, size, size).setPosition(x, y + 0.7 + rng() * 1.1, z)
    butterflies.setMatrixAt(i, matrix)
    butterflies.setColorAt(i, wings[i % 3])
  }
  butterflyGeo.setAttribute('aFly', new THREE.InstancedBufferAttribute(fly, 4))
  butterflyGeo.setAttribute('aSlope', new THREE.InstancedBufferAttribute(slope, 2))
  group.add(butterflies)
  owned.push(butterflyGeo, butterflyMat, butterflies)

  const fireflies = buildFireflies(light, flyTime)
  group.add(fireflies.points)
  owned.push(fireflies.geometry, fireflies.material)

  const birdPos = new THREE.Vector3()
  const birdScale = new THREE.Vector3()
  const birdTurn = new THREE.Quaternion()
  const birdEuler = new THREE.Euler(0, 0, 0, 'YXZ')
  const bird = {} as RaptorState
  const deerPose = {} as DeerPose
  let disposed = false

  function update(_dt: number, clock: number, progress: number, storm: number, saddle: number) {
    if (disposed) return
    const t = Number.isFinite(clock) ? clock : 0
    const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 9)
    const stormAmt = clamp(Number.isFinite(storm) ? storm : 0, 0, 1)
    const saddleAmt = clamp(Number.isFinite(saddle) ? saddle : 0, 0, 1)
    flyTime.value = t

    const [ex, ey, ez] = cameraAt(p).eye
    let shown = 0
    for (const spec of specs) {
      // The orbit is a few dozen metres wide: skip the maths for birds a whole valley away.
      const reach = Math.max(spec.radiusX, spec.radiusZ) + BIRD_FAR * spec.scale
      if (Math.hypot(spec.centerX - ex, spec.centerZ - ez) > reach || spec.centerZ - spec.radiusZ > ez) continue
      computeRaptorState(spec, t, bird)
      const away = Math.hypot(bird.x - ex, bird.y - ey, bird.z - ez) / spec.scale
      const size = spec.scale * (1 - smoothstep(BIRD_NEAR, BIRD_FAR, away))
      if (size < 0.02) continue
      birdTurn.setFromEuler(birdEuler.set(bird.pitch, bird.yaw, bird.roll))
      matrix.compose(birdPos.set(bird.x, bird.y, bird.z), birdTurn, birdScale.setScalar(size))
      raptors.setMatrixAt(shown, matrix)
      raptors.setColorAt(shown, spec.species === 'raven' ? ravenTint : eagleTint)
      flap.setXY(shown, bird.flapPhase, bird.flapAmp)
      shown++
    }
    raptors.count = shown
    raptors.visible = shown > 0
    if (shown) {
      raptors.instanceMatrix.needsUpdate = true
      raptors.instanceColor!.needsUpdate = true
      flap.needsUpdate = true
    }

    for (const { herd, animals, pose, traits, from, to } of herds) {
      herd.visible = p > from && p < to
      if (!herd.visible) continue
      for (let i = 0; i < animals.length; i++) {
        computeDeerPose(animals[i], t, p, deerPose)
        pose.setXYZW(i, deerPose.neckPitch, deerPose.neckYaw, deerPose.headPitch, deerPose.headYaw)
        traits.setXYZ(i, deerPose.earL, deerPose.earR, animals[i].isStag ? 1 : 0)
      }
      pose.needsUpdate = true
      traits.needsUpdate = true
    }

    butterflies.visible = p < 2 && stormAmt < 0.5

    const glow = clamp(saddleAmt * 1.15, 0, 1) * (1 - stormAmt * 0.5)
    fireflies.points.visible = glow > 0.015
    fireflies.material.uniforms.uOpacity.value = glow
  }

  function dispose() {
    if (disposed) return
    disposed = true
    for (const resource of owned) resource.dispose()
  }

  return { group, update, dispose }
}
