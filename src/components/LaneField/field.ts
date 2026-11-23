// The lane field: rows of points drawn as lines. Smooth noise makes the lines
// ripple, the pointer pushes the points near it, and a damped spring pulls each
// one back. Nothing here is 3D; the relief is an illusion from line density.
// This file is pure logic with no React in it. Tune the feel in `settings`.

export const settings = {
  rowGap: 10, // px between lines
  pointGap: 10, // px between points on a line
  pointGapNarrow: 14, // same, below `narrowBelow`
  narrowBelow: 600,
  lanes: 8, // every lane edge is drawn thicker
  waveX: 12, // how far the ripple moves a point sideways, px
  waveY: 24, // and vertically, px
  reach: 175, // radius around the pointer that gets pushed, px
  push: 0.00065, // pointer strength
  tension: 0.005, // spring pulling a point back home
  friction: 0.925,
  maxOffset: 100, // px
  thin: 0.7, // line widths, px
  thick: 1.8,
}

type Point = { x: number; y: number; wx: number; wy: number; cx: number; cy: number; vx: number; vy: number }

// 2D Perlin noise with a fixed seed, so the field looks the same on every load.
// Also used by ContourField to draw its contour lines.
const perm = new Uint8Array(512)
{
  const p = Uint8Array.from({ length: 256 }, (_, i) => i)
  let seed = 20040927
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const grad = (hash: number, x: number, y: number) => (hash & 1 ? -x : x) + (hash & 2 ? -y : y)
export function noise(x: number, y: number) {
  const X = Math.floor(x) & 255
  const Y = Math.floor(y) & 255
  x -= Math.floor(x)
  y -= Math.floor(y)
  const u = fade(x)
  const v = fade(y)
  const a = perm[X] + Y
  const b = perm[X + 1] + Y
  const top = grad(perm[a], x, y) + u * (grad(perm[b], x - 1, y) - grad(perm[a], x, y))
  const bottom = grad(perm[a + 1], x, y - 1) + u * (grad(perm[b + 1], x - 1, y - 1) - grad(perm[a + 1], x, y - 1))
  return top + v * (bottom - top)
}

export function createField() {
  let width = 0
  let height = 0
  let rows: Point[][] = []
  let laneEvery = 1
  // Pointer: raw position, a smoothed copy, and its smoothed speed and angle.
  const pointer = { x: -9999, y: -9999, lastX: 0, lastY: 0, smoothX: 0, smoothY: 0, speed: 0, angle: 0, seen: false }

  function resize(w: number, h: number) {
    width = w
    height = h
    const { rowGap } = settings
    const pointGap = w < settings.narrowBelow ? settings.pointGapNarrow : settings.pointGap
    const rowCount = Math.ceil(h / rowGap) + 3
    const pointCount = Math.ceil(w / pointGap) + 3
    laneEvery = Math.max(2, Math.round(h / rowGap / settings.lanes))
    rows = Array.from({ length: rowCount }, (_, i) =>
      Array.from({ length: pointCount }, (_, j) => ({ x: -pointGap + j * pointGap, y: -rowGap + i * rowGap, wx: 0, wy: 0, cx: 0, cy: 0, vx: 0, vy: 0 })),
    )
  }

  function movePointer(x: number, y: number) {
    pointer.x = x
    pointer.y = y
    if (!pointer.seen) {
      pointer.smoothX = pointer.lastX = x
      pointer.smoothY = pointer.lastY = y
      pointer.seen = true
    }
  }

  function step(time: number) {
    const s = settings
    pointer.smoothX += (pointer.x - pointer.smoothX) * 0.1
    pointer.smoothY += (pointer.y - pointer.smoothY) * 0.1
    const dx = pointer.x - pointer.lastX
    const dy = pointer.y - pointer.lastY
    const moved = Math.hypot(dx, dy)
    pointer.speed = Math.min(100, pointer.speed + (moved - pointer.speed) * 0.1)
    if (moved > 0.01) pointer.angle = Math.atan2(dy, dx)
    pointer.lastX = pointer.x
    pointer.lastY = pointer.y

    const reach = Math.max(s.reach, pointer.speed)
    const cos = Math.cos(pointer.angle)
    const sin = Math.sin(pointer.angle)
    for (const row of rows) {
      for (const p of row) {
        const n = noise((p.x + time * 0.0125) * 0.002, (p.y + time * 0.005) * 0.0015) * 12
        p.wx = Math.cos(n) * s.waveX
        p.wy = Math.sin(n) * s.waveY

        const distance = Math.hypot(p.x - pointer.smoothX, p.y - pointer.smoothY)
        if (distance < reach) {
          const force = Math.cos(distance * 0.001) * (1 - distance / reach) * reach * pointer.speed * s.push
          p.vx += cos * force
          p.vy += sin * force
        }
        p.vx = (p.vx - p.cx * s.tension) * s.friction
        p.vy = (p.vy - p.cy * s.tension) * s.friction
        p.cx = Math.max(-s.maxOffset, Math.min(s.maxOffset, p.cx + p.vx * 2))
        p.cy = Math.max(-s.maxOffset, Math.min(s.maxOffset, p.cy + p.vy * 2))
      }
    }
  }

  // `still` draws the lines straight, for visitors who asked for reduced motion.
  function draw(ctx: CanvasRenderingContext2D, color: string, still = false) {
    ctx.clearRect(0, 0, width, height)
    ctx.strokeStyle = color
    ctx.lineJoin = 'round'
    rows.forEach((row, i) => {
      ctx.lineWidth = (i - 1) % laneEvery === 0 ? settings.thick : settings.thin
      ctx.beginPath()
      row.forEach((p, j) => {
        const x = still ? p.x : p.x + p.wx + p.cx
        const y = still ? p.y : p.y + p.wy + p.cy
        if (j === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()
    })
  }

  return { resize, movePointer, step, draw }
}
