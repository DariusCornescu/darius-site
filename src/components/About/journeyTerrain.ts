// The shape of the 3D journey: where the path goes and how the land rises around it.
// No rendering here, only numbers, so it can be tested on its own.

export type Vec3 = [number, number, number]

// Distance travelled between two stops, in world units. The path always heads towards -z.
export const STEP = 64

// One stop per part of the story: the opening, then each chapter. `side` is how far the path
// swings left or right, `height` is how high it stands (the ups and downs), and `walls` is how
// much the mountains tower over it there: 1 in a valley, close to 0 on a summit.
export const STOPS = [
  { side: 0, height: 0, walls: 1 }, // opening: the valley
  { side: 9, height: 1, walls: 1 }, // 2004: the cabins
  { side: -13, height: 6, walls: 0.9 }, // 2013: the first bends
  { side: 14, height: 17, walls: 0.75 }, // 2022: steep, in the storm
  { side: -10, height: 27, walls: 0.12 }, // 2023: the first peak
  { side: 12, height: 11, walls: 0.55 }, // first year: down into the saddle
  { side: -12, height: 31, walls: 0.5 }, // it gets lighter: up the big mountain
  { side: 4, height: 47, walls: 0.1 }, // next: its summit
] as const

// The path does not stop at the last chapter: it goes on down the far side of the summit, below the
// sea of clouds, so nothing stands between the last view and the ranges behind it.
const BEYOND = [
  { side: 10, height: 36, walls: 0.28 },
  { side: -5, height: 29, walls: 0.22 },
  { side: 6, height: 24, walls: 0.2 },
  { side: 0, height: 20, walls: 0.18 },
]

const TRACK = [...STOPS, ...BEYOND]

// The last stop the visitor reaches, and how far the land is built past it.
export const LAST_STOP = STOPS.length - 1
const FIRST_PEAK = 4
export const LAND_END = TRACK.length - 1.4

// Low flanking Carpathian ridges framing a wide panoramic opening towards the misty horizon ranges.
const FAR_PEAKS = [
  { at: 8.6, side: -86, height: 28, reach: 54 },
  { at: 9.0, side: 96, height: 28, reach: 56 },
  { at: 9.8, side: -112, height: 36, reach: 66 },
  { at: 10.2, side: -32, height: 20, reach: 56 },
  { at: 10.5, side: 88, height: 30, reach: 66 },
  { at: 11.2, side: 14, height: 22, reach: 68 },
]

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export const smoothstep = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

// A smooth curve through the track values (Catmull-Rom), read at stop number `s`.
function along(key: 'side' | 'height' | 'walls', s: number) {
  const at = clamp(s, 0, TRACK.length - 1)
  const i = Math.min(Math.floor(at), TRACK.length - 2)
  const t = at - i
  const p0 = TRACK[Math.max(i - 1, 0)][key]
  const p1 = TRACK[i][key]
  const p2 = TRACK[i + 1][key]
  const p3 = TRACK[Math.min(i + 2, TRACK.length - 1)][key]
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
}

// Neighbouring samples share the same noise corners, so each corner is worked out only once.
const lattice = new Float32Array(256 * 1024).fill(-1)

// Repeatable noise: the same place always gives the same land.
function hash(x: number, z: number) {
  const inTable = x >= -128 && x < 128 && z >= -896 && z < 128
  const slot = inTable ? (x + 128) * 1024 + z + 896 : 0
  if (inTable && lattice[slot] >= 0) return lattice[slot]
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  const value = Math.fround(n - Math.floor(n))
  if (inTable) lattice[slot] = value
  return value
}

// Smooth noise between 0 and 1.
export function noise(x: number, z: number) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz)
  const b = hash(ix + 1, iz)
  const c = hash(ix, iz + 1)
  const d = hash(ix + 1, iz + 1)
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

// Sharp-crested noise between 0 and 1, the look of mountain ridges.
export function ridges(x: number, z: number) {
  let sum = 0
  let weight = 0.5
  let scale = 1
  for (let octave = 0; octave < 4; octave++) {
    const n = 1 - Math.abs(noise(x * scale, z * scale) * 2 - 1)
    sum += n * n * weight
    weight *= 0.5
    scale *= 2.03
  }
  return sum / 0.9375
}

// Which stop number a depth `z` belongs to, and back.
export const stopAt = (z: number) => -z / STEP
export const depthOf = (s: number) => -s * STEP

// How many units lower the snow lies at depth `z` than its usual height. Around the last summit it
// is winter down to the valley floor, or a green valley would show a few metres below deep snow.
export const SNOW_DROP = 36
export const snowDrop = (z: number) => SNOW_DROP * smoothstep(LAST_STOP - 1.1, LAST_STOP - 0.35, stopAt(z))

// The path values at the last depth asked for: the land is mostly read row by row.
const lane = { z: NaN, side: 0, height: 0, walls: 0, saddle: 0, massif: 0 }

function readLane(z: number) {
  if (lane.z === z) return lane
  const s = stopAt(z)
  lane.z = z
  lane.side = along('side', s)
  lane.height = along('height', s)
  // No rock wall closes in just below the first peak: the view from there has to open.
  const peakView = smoothstep(FIRST_PEAK - 0.4, FIRST_PEAK, s) * (1 - smoothstep(FIRST_PEAK + 0.4, FIRST_PEAK + 0.95, s))
  lane.walls = along('walls', s) * (1 - 0.72 * peakView)
  lane.massif = smoothstep(LAST_STOP + 1.1, LAST_STOP + 2, s)
  lane.saddle = smoothstep(4.15, 4.75, s) * (1 - smoothstep(5.5, 6.1, s))
  return lane
}

// Sideways position of the path at depth `z`.
export const pathSideAt = (z: number) => readLane(z).side

// Height of the land at any point.
export function landHeight(x: number, z: number) {
  const { side, height: pathHeight, walls, saddle, massif } = readLane(z)
  const away = Math.abs(x - side)
  const rough = ridges(x * 0.017, z * 0.017)
  // Next to the path the ground is the path's own height. Further out it either rises into
  // walls (in a valley) or falls away (on a summit).
  const rise = smoothstep(4, 60, away)
  let height = pathHeight + rise * (rough * 62 * walls - 34 * (1 - Math.min(walls, 1)))
  height += (noise(x * 0.16, z * 0.16) - 0.5) * 2.4 * smoothstep(2, 12, away) * (1 - 0.85 * massif)
  // The range closing the last view is cut into sharp spurs rather than rounded humps.
  if (massif > 0) height += (ridges(x * 0.031 + 5.3, z * 0.031) - 0.55) * 21 * massif * smoothstep(3, 24, away)
  // The saddle is moorland, so its floor rolls in low mounds instead of lying flat.
  if (saddle > 0) height += (noise(x * 0.075 + 31.7, z * 0.075) - 0.4) * 5.2 * saddle * smoothstep(2.6, 15, away)
  for (const peak of FAR_PEAKS) {
    const dx = (x - peak.side) * 0.88
    const dz = z - depthOf(peak.at)
    const spread = (dx * dx + dz * dz) / (peak.reach * peak.reach)
    if (spread > 10) continue
    height += peak.height * Math.exp(-spread) * (0.48 + 0.52 * rough)
  }
  return height
}

// The point of the path at stop number `s` (it may run past the last stop).
export function pathPoint(s: number): Vec3 {
  const x = along('side', s)
  const z = depthOf(s)
  return [x, landHeight(x, z), z]
}

// Where the camera stands and what it looks at for stop number `s`. Approaching the final
// summit the camera settles onto a calm ridge gazing gently across layered misty horizons.
export function cameraAt(s: number): { eye: Vec3; target: Vec3 } {
  const here = pathPoint(s)
  const summitLift = smoothstep(LAST_STOP - 0.9, LAST_STOP, s)
  const ahead = pathPoint(s + 0.42 + summitLift * 1.45)
  const trailTargetY = ahead[1] + 3.0
  const vistaTargetY = here[1] + 9.2
  // On the first peak the camera rises clear of the slope and lifts its gaze from the trail to
  // the horizon, so arriving there reads as reaching a summit.
  const peak = smoothstep(FIRST_PEAK - 0.6, FIRST_PEAK, s) * (1 - smoothstep(FIRST_PEAK + 0.1, FIRST_PEAK + 0.7, s))
  const targetY = trailTargetY * (1 - summitLift) + vistaTargetY * summitLift
  return {
    eye: [here[0], here[1] + 4.4 + summitLift * 2.4 + peak * 4.2, here[2]],
    target: [ahead[0] * (1 - summitLift * 0.55), targetY + (here[1] + 6.2 - targetY) * peak, ahead[2]],
  }
}

// Maps world elevation along the path to realistic Carpathian metres (~720 m → 2,544 m).
const VALLEY_Y = pathPoint(0)[1]
const SUMMIT_Y = Math.max(VALLEY_Y + 1, pathPoint(LAST_STOP)[1])

export function elevationAt(s: number): number {
  const here = pathPoint(clamp(s, 0, LAST_STOP))[1]
  const norm = clamp((here - VALLEY_Y) / (SUMMIT_Y - VALLEY_Y), 0, 1)
  return Math.round(720 + norm * (2544 - 720))
}
