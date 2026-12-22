import * as THREE from 'three'
import { LAND_END, LAST_STOP, STEP, depthOf, landHeight, noise, pathSideAt, ridges, smoothstep } from './journeyTerrain.ts'
import { DEER_PLACEMENTS } from './journeyWildlife.ts'

// Shared pieces for the Journey world: palette, seeded random, rendered ground height, sprite textures and geometry merging.

export const PALETTE = {
  forestDeep: new THREE.Color('#182e28'),
  forestMoss: new THREE.Color('#2d4732'),
  meadowLow: new THREE.Color('#496034'),
  meadowSun: new THREE.Color('#6b743f'),
  rockSlate: new THREE.Color('#484e5a'),
  rockWarm: new THREE.Color('#a46645'),
  rockLit: new THREE.Color('#d28154'),
  snow: new THREE.Color('#f1e9e1'),
  bark: new THREE.Color('#2a201b'),
  pathTint: new THREE.Color('#f0dfc8'),
  dawnTop: new THREE.Color('#354b84'),
  dawnLow: new THREE.Color('#eab495'),
  duskTop: new THREE.Color('#0f183d'),
  duskLow: new THREE.Color('#d99a66'),
  stormTop: new THREE.Color('#121822'),
  stormLow: new THREE.Color('#232c3b'),
  mistLow: new THREE.Color('#4e577d'),
  sunDawn: new THREE.Color('#ffdbb8'),
  sunDusk: new THREE.Color('#ffc48a'),
  cloudDayTop: new THREE.Color('#e6d7d0'),
  cloudDayBot: new THREE.Color('#697192'),
  cloudDuskTop: new THREE.Color('#ef976a'),
  cloudDuskBot: new THREE.Color('#2a3150'),
  cloudStorm: new THREE.Color('#2c3342'),
}

export function makeRng(seedStart: number) {
  let seed = seedStart
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

// The rendered ground as one grid of heights. Columns follow the path (`offsets` are distances from
// it), tight at the trail and wide on the far slopes; rows are looser past the last stop. The grid
// starts just behind the first camera and ends where the sea of clouds has covered the last land.
const ROW_NEAR = 2
const ROW_FAR = 3
const LAND_NEAR = STEP * 0.35
const ROWS_NEAR = Math.ceil((LAND_NEAR - depthOf(LAST_STOP + 0.4)) / ROW_NEAR)
const LAND_TURN = LAND_NEAR - ROWS_NEAR * ROW_NEAR
const ROWS = ROWS_NEAR + Math.ceil((LAND_TURN - (depthOf(LAND_END) - 54)) / ROW_FAR)
const HALF_COLUMNS = 56
const COLUMN_FIRST = 0.65
const COLUMN_GROWTH = 0.045

export type LandGrid = {
  rows: number
  columns: number
  rowZ: Float32Array
  rowPathX: Float32Array
  offsets: Float32Array
  heights: Float32Array
}

let landGrid: LandGrid | null = null

// Away from the trail the points stand several units apart, too far to carry the finest noise: a
// single high one is drawn as a needle or a cut-off cone. Averaging each point there with its
// neighbours takes out just the detail the grid cannot draw and leaves the ridges.
function softenPeaks(heights: Float32Array, rows: number, columns: number, amountAt: (column: number) => number) {
  const soft = heights.slice()
  for (let column = 1; column < columns - 1; column++) {
    const amount = amountAt(column)
    if (amount === 0) continue
    for (let row = 1; row < rows - 1; row++) {
      const i = row * columns + column
      const up = i - columns
      const down = i + columns
      const mean =
        heights[i] * 0.25 +
        (heights[i - 1] + heights[i + 1] + heights[up] + heights[down]) * 0.125 +
        (heights[up - 1] + heights[up + 1] + heights[down - 1] + heights[down + 1]) * 0.0625
      soft[i] += (mean - heights[i]) * amount
    }
  }
  return soft
}

// The spurs and saddles of the high ground on the far side: long creases, wide enough for the grid
// to draw them as ridge lines.
function crests(x: number, z: number) {
  const bendX = x + (noise(x * 0.021 + 3.7, z * 0.021) - 0.5) * 26
  const bendZ = z + (noise(x * 0.021 - 8.1, z * 0.021 + 4.4) - 0.5) * 26
  const spur = 1 - Math.abs(noise(bendX * 0.026 + 11.3, bendZ * 0.026) * 2 - 1)
  const rib = 1 - Math.abs(noise(bendX * 0.061 - 2.2, bendZ * 0.061 + 7.9) * 2 - 1)
  return (spur - 0.62) * 15 + (rib - 0.6) * (3 + 5 * spur)
}

// Built once and kept: the mesh and everything standing on it read the same heights.
export function getLandGrid(): LandGrid {
  if (landGrid) return landGrid
  const rows = ROWS + 1
  const columns = HALF_COLUMNS * 2 + 1
  const rowZ = new Float32Array(rows)
  const rowPathX = new Float32Array(rows)
  const offsets = new Float32Array(columns)
  const base = new Float32Array(rows * columns)
  for (let i = 1; i <= HALF_COLUMNS; i++) {
    const offset = (COLUMN_FIRST * (Math.pow(1 + COLUMN_GROWTH, i) - 1)) / COLUMN_GROWTH
    offsets[HALF_COLUMNS + i] = offset
    offsets[HALF_COLUMNS - i] = -offset
  }
  for (let row = 0; row < rows; row++) {
    const z = row <= ROWS_NEAR ? LAND_NEAR - row * ROW_NEAR : LAND_TURN - (row - ROWS_NEAR) * ROW_FAR
    rowZ[row] = z
    rowPathX[row] = pathSideAt(rowZ[row])
    for (let column = 0; column < columns; column++) {
      base[row * columns + column] = landHeight(rowPathX[row] + offsets[column], rowZ[row])
    }
  }

  // Eroded strata and gullies on steep walls away from the trail, the chalets and the deer.
  const heights = base.slice()
  for (let row = 0; row < rows; row++) {
    const z = rowZ[row]
    const s = -z / STEP
    const chalets = smoothstep(0.8, 0.92, s) * (1 - smoothstep(1.58, 1.7, s))
    if (chalets >= 1) continue
    const above = Math.max(row - 1, 0)
    const below = Math.min(row + 1, rows - 1)
    const depth = rowZ[below] - rowZ[above]
    const shear = rowPathX[below] - rowPathX[above]
    for (let column = 1; column < columns - 1; column++) {
      const away = Math.abs(offsets[column])
      if (away <= 8.5) continue
      const i = row * columns + column
      const sx = (base[i + 1] - base[i - 1]) / (offsets[column + 1] - offsets[column - 1])
      const sz = (base[below * columns + column] - base[above * columns + column] - shear * sx) / depth
      let mask = smoothstep(8.5, 22, away) * smoothstep(0.22, 0.56, Math.hypot(sx, sz)) * (1 - chalets)
      if (mask <= 0.005) continue
      const x = rowPathX[row] + offsets[column]
      for (const deer of DEER_PLACEMENTS) mask *= smoothstep(8.5, 12, Math.hypot(x - deer.x, z - deer.z))
      const strata = Math.sin(base[i] * 0.68 + ridges(x * 0.055, z * 0.055) * 4.2) * 1.15
      const gully = (ridges(x * 0.095 + 1.7, z * 0.095 - 0.8) - 0.5) * 2.5
      // Bigger buttresses, so a wall near the trail breaks up instead of rising as one smooth cone.
      const buttress = (ridges(x * 0.043 - 6.2, z * 0.043 + 2.9) - 0.6) * 9 * smoothstep(12, 30, away)
      heights[i] += ((strata + gully) * 0.85 + buttress) * mask
    }
  }
  const drawn = softenPeaks(heights, rows, columns, (column) => smoothstep(14, 32, Math.abs(offsets[column])))
  for (let row = 0; row < rows; row++) {
    const beyond = smoothstep(LAST_STOP + 0.45, LAST_STOP + 1.3, -rowZ[row] / STEP)
    if (beyond === 0) continue
    for (let column = 0; column < columns; column++) {
      const mask = beyond * smoothstep(26, 64, Math.abs(offsets[column]))
      if (mask > 0.01) drawn[row * columns + column] += crests(rowPathX[row] + offsets[column], rowZ[row]) * mask
    }
  }
  const finished = softenPeaks(drawn, rows, columns, (column) => smoothstep(30, 60, Math.abs(offsets[column])) * 0.3)
  landGrid = { rows, columns, rowZ, rowPathX, offsets, heights: finished }
  return landGrid
}

// Height of the rendered ground: read off the triangle under the point, so nothing placed with it
// can float above the mesh or sink into it.
export function visualLandHeight(x: number, z: number): number {
  const { rows, columns, rowZ, rowPathX, offsets, heights } = getLandGrid()
  const row = z > LAND_TURN ? Math.floor((LAND_NEAR - z) / ROW_NEAR) : ROWS_NEAR + Math.floor((LAND_TURN - z) / ROW_FAR)
  if (row < 0 || row >= rows - 1) return landHeight(x, z)
  const v = (rowZ[row] - z) / (rowZ[row] - rowZ[row + 1])
  const offset = x - (rowPathX[row] + (rowPathX[row + 1] - rowPathX[row]) * v)
  const step = Math.floor(Math.log(1 + (Math.abs(offset) * COLUMN_GROWTH) / COLUMN_FIRST) / Math.log(1 + COLUMN_GROWTH))
  if (step >= HALF_COLUMNS) return landHeight(x, z)
  const column = offset < 0 ? HALF_COLUMNS - step - 1 : HALF_COLUMNS + step
  const u = (offset - offsets[column]) / (offsets[column + 1] - offsets[column])
  const i = row * columns + column
  const b = heights[i + 1]
  const c = heights[i + columns]
  if (u + v <= 1) return heights[i] + (b - heights[i]) * u + (c - heights[i]) * v
  const d = heights[i + columns + 1]
  return d + (c - d) * (1 - u) + (b - d) * (1 - v)
}

export function makeContactShadowTexture(track: THREE.Texture[]) {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(6, 10, 14, 0.56)')
  g.addColorStop(0.55, 'rgba(6, 10, 14, 0.24)')
  g.addColorStop(1, 'rgba(6, 10, 14, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  track.push(tex)
  return tex
}

export function makeCloudTexture(track: THREE.Texture[]) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)

  // Soft painterly multi-lobe cumulus puff with sunlit top and shadowed base — zero hard edges
  const lobes: [number, number, number, number][] = [
    [128, 134, 78, 0.42],
    [82, 146, 56, 0.36],
    [176, 148, 54, 0.34],
    [110, 110, 56, 0.32],
    [152, 114, 52, 0.3],
    [128, 152, 66, 0.28],
    [60, 158, 38, 0.22],
    [198, 158, 36, 0.22],
  ]
  for (const [cx, cy, r, a] of lobes) {
    const g = ctx.createRadialGradient(cx, cy - r * 0.14, r * 0.08, cx, cy, r)
    const bright = cy < 130 ? 252 : 212
    const warm = cy < 130 ? 244 : 196
    const cool = cy < 130 ? 238 : 204
    g.addColorStop(0, `rgba(${bright}, ${warm}, ${cool}, ${a})`)
    g.addColorStop(0.55, `rgba(${Math.round(bright * 0.88)}, ${Math.round(warm * 0.85)}, ${Math.round(cool * 0.88)}, ${a * 0.58})`)
    g.addColorStop(1, 'rgba(180, 178, 192, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  // Mask soft outer fade so sprite corners are guaranteed invisible
  ctx.globalCompositeOperation = 'destination-in'
  const mask = ctx.createRadialGradient(128, 136, 40, 128, 136, 124)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(0.75, 'rgba(0,0,0,0.65)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = mask
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'source-over'

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  track.push(tex)
  return tex
}

export function makeGlowTexture(track: THREE.Texture[]) {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
  g.addColorStop(0, 'rgba(255, 240, 210, 1)')
  g.addColorStop(0.32, 'rgba(255, 170, 96, 0.55)')
  g.addColorStop(0.7, 'rgba(255, 113, 70, 0.14)')
  g.addColorStop(1, 'rgba(255, 113, 70, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  track.push(tex)
  return tex
}

export type GeoPart = {
  positions: number[]
  normals: number[]
  uvs: number[]
  colors?: number[]
  indices: number[]
}

export function mergeParts(parts: GeoPart[]): THREE.BufferGeometry {
  let vertCount = 0
  let idxCount = 0
  let hasColors = false
  for (const p of parts) {
    vertCount += p.positions.length / 3
    idxCount += p.indices.length
    if (p.colors) hasColors = true
  }
  const pos = new Float32Array(vertCount * 3)
  const norm = new Float32Array(vertCount * 3)
  const uv = new Float32Array(vertCount * 2)
  const col = hasColors ? new Float32Array(vertCount * 3) : null
  const idx = new Uint32Array(idxCount)

  let vOffset = 0
  let iOffset = 0
  for (const p of parts) {
    const pv = p.positions.length / 3
    pos.set(p.positions, vOffset * 3)
    norm.set(p.normals, vOffset * 3)
    uv.set(p.uvs, vOffset * 2)
    if (col) {
      if (p.colors) col.set(p.colors, vOffset * 3)
      else col.fill(1, vOffset * 3, (vOffset + pv) * 3)
    }
    for (let i = 0; i < p.indices.length; i++) idx[iOffset + i] = p.indices[i] + vOffset
    vOffset += pv
    iOffset += p.indices.length
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(new THREE.BufferAttribute(idx, 1))
  return geo
}

export function extractGeoPart(geo: THREE.BufferGeometry): GeoPart {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals()
  const p = geo.getAttribute('position') as THREE.BufferAttribute
  const n = geo.getAttribute('normal') as THREE.BufferAttribute
  const u = geo.getAttribute('uv') as THREE.BufferAttribute
  const index = geo.getIndex()
  const indices: number[] = []
  if (index) {
    for (let i = 0; i < index.count; i++) indices.push(index.getX(i))
  } else {
    for (let i = 0; i < p.count; i++) indices.push(i)
  }
  return {
    positions: Array.from(p.array),
    normals: Array.from(n.array),
    uvs: Array.from(u.array),
    indices,
  }
}
