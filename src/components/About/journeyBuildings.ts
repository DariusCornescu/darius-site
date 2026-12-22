import * as THREE from 'three'
import { LAST_STOP, pathPoint } from './journeyTerrain.ts'
import type { PbrMapSet } from './journeyAssets.ts'
import { applyHeightFog, type HeightFogUniforms } from './journeyShaders.ts'
import { makeRng, visualLandHeight } from './journeyKit.ts'

// Valley chalets, trail signposts and the summit cairn.
//
// Everything here is baked into a few merged meshes that share three materials: weathered timber,
// stone, and untextured "plain" surfaces (paint, glass, iron, snow). Color, grime and lamp light
// live in vertex attributes, so no real light source is needed.

type Rgb = readonly [number, number, number]

const rgb = (hex: string): Rgb => {
  const c = new THREE.Color(hex)
  return [c.r, c.g, c.b]
}

const WOOD = {
  silver: rgb('#b9aea2'),
  log: rgb('#b0967c'),
  dark: rgb('#75604f'),
  cut: rgb('#d9b78d'),
  shingle: rgb('#9c958d'),
  chink: rgb('#8d8878'),
}
const ROCK = { wall: rgb('#b9b6b1'), cairn: rgb('#8f9296'), lichen: rgb('#928f72') }
const PLAIN = {
  iron: rgb('#1d1c1c'),
  white: rgb('#d6d0c4'),
  snow: rgb('#e6eaf0'),
  glassDark: rgb('#1b222b'),
  glassLit: rgb('#e0a35c'),
  flame: rgb('#ffcb8a'),
}
// Ground above this height is snow covered, so signs and stones carry a cap of it.
const SNOW_GROUND = 29

// ---------------------------------------------------------------------------------------------
// Merged geometry

const scratch = new THREE.Vector3()
const scratchN = new THREE.Vector3()
const scratchM = new THREE.Matrix4()
const scratchNormalM = new THREE.Matrix3()
const scratchE = new THREE.Euler()
const scratchQ = new THREE.Quaternion()
const scratchS = new THREE.Vector3()

type Place = { at: readonly [number, number, number]; rot?: readonly [number, number, number]; scale?: readonly [number, number, number] }

class Batch {
  positions: number[] = []
  normals: number[] = []
  uvs: number[] = []
  colors: number[] = []
  glows: number[] = []
  indices: number[] = []

  // Appends a geometry. `uv` receives the untransformed position and normal, so textures keep a
  // real-world size whatever the part's shape.
  add(
    geo: THREE.BufferGeometry,
    place: Place,
    color: (p: THREE.Vector3, n: THREE.Vector3) => Rgb,
    uv: (p: THREE.Vector3, n: THREE.Vector3) => readonly [number, number],
    glow = 0,
  ) {
    const r = place.rot ?? [0, 0, 0]
    const s = place.scale ?? [1, 1, 1]
    scratchM.compose(
      new THREE.Vector3(...place.at),
      scratchQ.setFromEuler(scratchE.set(r[0], r[1], r[2])),
      scratchS.set(s[0], s[1], s[2]),
    )
    scratchNormalM.getNormalMatrix(scratchM)
    const pos = geo.getAttribute('position')
    const nor = geo.getAttribute('normal')
    const start = this.positions.length / 3
    for (let i = 0; i < pos.count; i++) {
      scratch.fromBufferAttribute(pos, i)
      scratchN.fromBufferAttribute(nor, i)
      const c = color(scratch, scratchN)
      const t = uv(scratch, scratchN)
      this.uvs.push(t[0], t[1])
      this.colors.push(c[0], c[1], c[2])
      this.glows.push(glow)
      scratch.applyMatrix4(scratchM)
      scratchN.applyMatrix3(scratchNormalM).normalize()
      this.positions.push(scratch.x, scratch.y, scratch.z)
      this.normals.push(scratchN.x, scratchN.y, scratchN.z)
    }
    const index = geo.getIndex()
    const count = index ? index.count : pos.count
    for (let i = 0; i < count; i++) this.indices.push(start + (index ? index.getX(i) : i))
    geo.dispose()
  }

  // Runs over every vertex from `from` on; `edit` may change the color and returns the glow.
  shade(from: number, edit: (p: THREE.Vector3, n: THREE.Vector3, glow: number) => { light: number; glow: number }) {
    for (let i = from; i < this.positions.length / 3; i++) {
      scratch.fromArray(this.positions, i * 3)
      scratchN.fromArray(this.normals, i * 3)
      const out = edit(scratch, scratchN, this.glows[i])
      for (let k = 0; k < 3; k++) this.colors[i * 3 + k] *= out.light
      this.glows[i] = out.glow
    }
  }

  transform(from: number, matrix: THREE.Matrix4) {
    scratchNormalM.getNormalMatrix(matrix)
    for (let i = from; i < this.positions.length / 3; i++) {
      scratch.fromArray(this.positions, i * 3).applyMatrix4(matrix).toArray(this.positions, i * 3)
      scratchN.fromArray(this.normals, i * 3).applyMatrix3(scratchNormalM).normalize().toArray(this.normals, i * 3)
    }
  }

  get size() {
    return this.positions.length / 3
  }

  mesh(material: THREE.Material, shadows: boolean) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glows, 1))
    geo.setIndex(this.indices)
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = shadows
    mesh.receiveShadow = shadows
    mesh.matrixAutoUpdate = false
    return mesh
  }
}

// Timber, stone and plain parts of one merged group, plus the shapes they are made of.
class Builder {
  wood = new Batch()
  stone = new Batch()
  plain = new Batch()
  rng: () => number

  constructor(seed: number) {
    this.rng = makeRng(seed)
  }

  jitter(color: Rgb, amount = 0.16): Rgb {
    const k = 1 - amount + this.rng() * amount * 2
    const warm = (this.rng() - 0.5) * amount * 0.5
    return [color[0] * k * (1 + warm), color[1] * k, color[2] * k * (1 - warm)]
  }

  // The plank scan holds 8 boards; this lands in the middle of one so no seam crosses a beam.
  private board() {
    return { u: this.rng(), v: 0.911 - Math.floor(this.rng() * 8) / 8 }
  }

  // Sawn timber: the grain follows the longest side.
  beam(size: readonly [number, number, number], place: Place, tone: Rgb, segments = 1) {
    const { u, v } = this.board()
    const color = this.jitter(tone)
    const long = size.indexOf(Math.max(...size))
    const seg = [1, 1, 1]
    seg[long] = segments
    this.wood.add(
      new THREE.BoxGeometry(size[0], size[1], size[2], seg[0], seg[1], seg[2]),
      place,
      () => color,
      (p, n) => {
        const a = [p.x, p.y, p.z]
        const facing = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
        const across = [0, 1, 2].find((k) => k !== long && facing[k] < 0.5) ?? 0
        return [u + a[long] / 2.2, v + Math.max(-0.05, Math.min(0.05, a[across] / 2.2))]
      },
    )
  }

  // Round log along its local y axis, with paler sawn ends.
  log(radius: number, length: number, place: Place, tone: Rgb, sides = 8, segments = 1, taper = 0.94) {
    const { u, v } = this.board()
    const color = this.jitter(tone)
    const cut = this.jitter(WOOD.cut, 0.2)
    this.wood.add(
      new THREE.CylinderGeometry(radius * taper, radius, length, sides, segments),
      place,
      (_p, n) => (Math.abs(n.y) > 0.9 ? cut : color),
      (p) => [u + p.y / 2.2, v + (p.x / radius) * 0.045],
    )
  }

  // Dressed masonry: the wall scan at real size on every face.
  masonry(size: readonly [number, number, number], place: Place) {
    this.stone.add(
      new THREE.BoxGeometry(...size),
      place,
      () => ROCK.wall,
      (p, n) => (Math.abs(n.y) > 0.5 ? [p.x / 2.6, p.z / 2.6] : [(Math.abs(n.x) > 0.5 ? p.z : p.x) / 2.6, p.y / 2.6]),
    )
  }

  // A single uneven field stone, half faceted so edges read without looking low-poly.
  rock(size: readonly [number, number, number], place: Place, tone: Rgb, snow = false) {
    const geo = new THREE.IcosahedronGeometry(1, 1)
    const pos = geo.getAttribute('position')
    const seed = this.rng() * 50
    for (let i = 0; i < pos.count; i++) {
      scratch.fromBufferAttribute(pos, i)
      const k = Math.sin(scratch.x * 3.1 + seed) * Math.cos(scratch.z * 2.7 - seed) + Math.sin(scratch.y * 4.3 + seed * 2) * 0.6
      // Squared off a little: split stone rather than pebble.
      const box = 0.86 / Math.max(Math.abs(scratch.x), Math.abs(scratch.y), Math.abs(scratch.z))
      scratch.multiplyScalar((1 + k * 0.13) * (0.45 + 0.55 * Math.min(1.25, box)))
      pos.setXYZ(i, scratch.x * size[0], scratch.y * size[1], scratch.z * size[2])
    }
    geo.computeVertexNormals()
    const nor = geo.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      scratch.fromBufferAttribute(pos, i).divide(scratchS.set(size[0] ** 2, size[1] ** 2, size[2] ** 2)).normalize()
      scratchN.fromBufferAttribute(nor, i).lerp(scratch, 0.55).normalize()
      nor.setXYZ(i, scratchN.x, scratchN.y, scratchN.z)
    }
    const color = this.jitter(tone, 0.24)
    // Wind strips some stones bare and leaves others capped.
    const blown = 0.3 + this.rng() * 1.3
    const du = this.rng()
    const dv = this.rng()
    this.stone.add(
      geo,
      place,
      (_p, n) => {
        const cover = snow ? THREE.MathUtils.smoothstep(n.y, 0.62, 0.9) * blown : 0
        return [color[0] + cover, color[1] + cover, color[2] + cover * 1.08]
      },
      (p, n) => (Math.abs(n.y) > 0.6 ? [du + p.x / 5, dv + p.z / 5] : [du + (p.x + p.z) / 5, dv + p.y / 5]),
    )
  }

  flat(geo: THREE.BufferGeometry, place: Place, tone: Rgb, glow = 0) {
    this.plain.add(geo, place, () => tone, () => [0, 0], glow)
  }

  // A soft-edged lump of settled snow.
  snow(size: readonly [number, number, number], place: Place) {
    this.flat(new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), { ...place, scale: size }, PLAIN.snow)
  }

  attach(group: THREE.Group, materials: Materials, shadows: boolean) {
    if (this.wood.size) group.add(this.wood.mesh(materials.timber, shadows))
    if (this.stone.size) group.add(this.stone.mesh(materials.stone, shadows))
    if (this.plain.size) group.add(this.plain.mesh(materials.plain, false))
  }
}

// ---------------------------------------------------------------------------------------------
// Shared materials

type Materials = { timber: THREE.MeshStandardMaterial; stone: THREE.MeshStandardMaterial; plain: THREE.MeshStandardMaterial }

const materialCache = new WeakMap<HeightFogUniforms, Materials>()

function materialsFor(plankMaps: PbrMapSet, slateMaps: PbrMapSet, fogUniforms: HeightFogUniforms): Materials {
  const known = materialCache.get(fogUniforms)
  if (known) return known
  const textured = (maps: PbrMapSet, bump: number) =>
    new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(bump, bump),
      roughnessMap: maps.armMap,
      roughness: 1,
      metalness: 0,
      vertexColors: true,
    })
  const materials: Materials = {
    timber: textured(plankMaps, 0.9),
    stone: textured(slateMaps, 1),
    plain: new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, vertexColors: true, side: THREE.DoubleSide }),
  }
  const bakedGlow = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.32) * vGlow
        * (0.95 + 0.05 * sin(uTime * 6.5 + vJWorldPos.z) * sin(uTime * 2.3));`,
    )
  }
  // Timber and stone differ only in textures, so they compile to one program.
  applyHeightFog(materials.timber, fogUniforms, 'journey-built-textured', bakedGlow)
  applyHeightFog(materials.stone, fogUniforms, 'journey-built-textured', bakedGlow)
  applyHeightFog(materials.plain, fogUniforms, 'journey-built-plain', bakedGlow)
  materialCache.set(fogUniforms, materials)
  return materials
}

// One draw call for any number of lamps: a tight halo, not a flare.
function buildLampGlow(at: readonly THREE.Vector3[], glowTex: THREE.Texture) {
  const material = new THREE.PointsMaterial({
    map: glowTex,
    color: '#d98a45',
    size: 0.85,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  return new THREE.Points(new THREE.BufferGeometry().setFromPoints([...at]), material)
}

// ---------------------------------------------------------------------------------------------
// Valley

const HALF_W = 2.25
const HALF_D = 1.75
const WALL_TOP = 3.1
const PITCH = 0.76 // about 43 degrees, steep enough to shed snow
const RIDGE = WALL_TOP + HALF_W * Math.tan(PITCH) + 0.12
const LAMP: readonly [number, number, number] = [0.72, 2.12, HALF_D + 0.36]

const roofY = (x: number) => RIDGE - Math.abs(x) * Math.tan(PITCH)

// Overlapping split-wood shingles: each course is laid in uneven strips, like a hand-made roof.
function shingleRoof(b: Builder, back: number, front: number, courses: number) {
  const eave = HALF_W + 0.72
  const slope = eave / Math.cos(PITCH)
  const step = slope / courses
  for (const side of [-1, 1]) {
    // Boards under the shingles close any gap to the sky.
    b.beam([slope, 0.05, front - back], {
      at: [(side * eave) / 2, roofY(eave / 2) - 0.02, (front + back) / 2],
      rot: [0, 0, side * -PITCH],
    }, WOOD.dark)
    for (let c = 0; c < courses; c++) {
      const along = slope - (c + 0.5) * step
      let z = back - 0.04
      while (z < front) {
        const w = Math.min(0.34 + b.rng() * 0.42, front + 0.05 - z)
        const len = step * 1.45 + b.rng() * 0.07
        const lift = 0.055 + b.rng() * 0.018
        const x = Math.cos(PITCH) * along + Math.sin(PITCH) * lift
        const y = RIDGE - Math.sin(PITCH) * along + Math.cos(PITCH) * lift
        const u = b.rng()
        const v = b.rng()
        // Damp eaves grow moss, the ridge bleaches in the sun.
        const damp = Math.max(0, 1 - c / 4) * b.rng()
        const tone = b.jitter(WOOD.shingle, 0.2)
        const color: Rgb = [tone[0] * (1 - damp * 0.45), tone[1] * (1 - damp * 0.2), tone[2] * (1 - damp * 0.55)]
        b.wood.add(
          new THREE.BoxGeometry(len, 0.035, w - 0.012),
          { at: [side * x, y, z + w / 2], rot: [0, 0, side * (-PITCH + 0.075)] },
          () => color,
          (p) => [u + p.x / 1.5, v + p.z / 1.7],
        )
        z += w
      }
    }
  }
  b.beam([0.24, 0.1, front - back + 0.06], { at: [0, RIDGE + 0.09, (front + back) / 2] }, WOOD.silver)
}

function gable(b: Builder, z: number, facing: 1 | -1) {
  const shape = new THREE.Shape()
  shape.moveTo(-HALF_W, 0)
  shape.lineTo(HALF_W, 0)
  shape.lineTo(0, RIDGE - WALL_TOP - 0.06)
  shape.closePath()
  b.wood.add(new THREE.ShapeGeometry(shape), { at: [0, WALL_TOP, z], rot: [0, facing === 1 ? 0 : Math.PI, 0] }, () => WOOD.log, (p) => [p.y / 2.2, p.x / 1.9])
}

function windowIn(b: Builder, x: number, y: number, z: number, turn: number, lit: boolean, scale = 1) {
  const place = (dx: number, dy: number, dz: number): Place => ({
    at: [x + Math.cos(turn) * dx * scale + Math.sin(turn) * dz, y + dy * scale, z - Math.sin(turn) * dx * scale + Math.cos(turn) * dz],
    rot: [0, turn, 0],
    scale: [scale, scale, 1],
  })
  const from = b.plain.size
  b.flat(new THREE.PlaneGeometry(0.62, 0.78, 1, 3), place(0, 0, 0.03), lit ? PLAIN.glassLit : PLAIN.glassDark, lit ? 1 : 0)
  // Lamp-lit panes: brightest near the sill, dim under the lintel.
  if (lit) b.plain.shade(from, (p) => ({ light: 0.35, glow: 1.75 - ((p.y - y) / (0.39 * scale)) * 0.75 }))
  for (const side of [-1, 1]) {
    b.beam([0.1, 0.98, 0.1], place(side * 0.36, 0, 0.04), WOOD.silver)
    b.beam([0.3, 0.9, 0.04], place(side * 0.59, 0, 0.05), WOOD.dark)
    b.beam([0.24, 0.05, 0.03], place(side * 0.59, 0.28, 0.08), WOOD.silver)
    b.beam([0.24, 0.05, 0.03], place(side * 0.59, -0.28, 0.08), WOOD.silver)
  }
  b.beam([0.84, 0.1, 0.11], place(0, 0.44, 0.045), WOOD.silver)
  b.beam([0.92, 0.07, 0.17], place(0, -0.44, 0.07), WOOD.silver)
  b.beam([0.035, 0.78, 0.03], place(0, 0, 0.05), WOOD.silver)
  b.beam([0.62, 0.035, 0.03], place(0, 0.1, 0.05), WOOD.silver)
}

type HouseSpot = { s: number; offset: number; turn: number; scale: number; home: boolean }

function house(b: Builder, spot: HouseSpot, light: boolean) {
  const [px, , z] = pathPoint(spot.s)
  const x = px + spot.offset
  const matrix = new THREE.Matrix4()
  const toWorld = (dx: number, dz: number) => {
    const cos = Math.cos(spot.turn) * spot.scale
    const sin = Math.sin(spot.turn) * spot.scale
    return visualLandHeight(x + dx * cos + dz * sin, z - dx * sin + dz * cos)
  }
  const front = spot.home ? HALF_D + 1.35 : HALF_D + 0.45
  const corners = [-2.5, 0, 2.5].flatMap((dx) => [-2, 0, front].map((dz) => toWorld(dx, dz)))
  const low = Math.min(...corners)
  const high = Math.max(...corners)
  // Dug a little into the slope at the back, standing on a taller stone base at the front.
  const ground = low + (high - low) * 0.22
  const below = (ground - low) / spot.scale + 0.5
  matrix.compose(
    new THREE.Vector3(x, ground, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spot.turn, 0)),
    new THREE.Vector3().setScalar(spot.scale),
  )
  const starts = [b.wood.size, b.stone.size, b.plain.size]
  const sides = light ? 6 : 8

  b.masonry([HALF_W * 2 + 0.42, 0.62 + below, HALF_D * 2 + 0.42], { at: [0, (0.62 - below) / 2, 0] })

  // Round-log walls, crossing at the corners; moss chinking shows between the courses.
  b.beam([HALF_W * 2 - 0.06, WALL_TOP - 0.5, HALF_D * 2 - 0.06], { at: [0, (WALL_TOP + 0.55) / 2, 0] }, WOOD.chink)
  for (let r = 0; r < 9; r++) {
    const y = 0.76 + r * 0.275
    for (const side of [-1, 1]) {
      const bow = (b.rng() - 0.5) * 0.012
      b.log(0.15 + b.rng() * 0.012, r === 8 ? HALF_W * 2 - 0.1 : r === 7 ? HALF_W * 2 + 0.34 : HALF_W * 2 + 0.62 + b.rng() * 0.12, { at: [0, y, side * HALF_D], rot: [0, bow, Math.PI / 2] }, WOOD.log, sides, side === 1 ? 6 : 1)
      if (r < 8) b.log(0.15 + b.rng() * 0.012, HALF_D * 2 + 0.62 + b.rng() * 0.12, { at: [side * HALF_W, y + 0.1375, 0], rot: [Math.PI / 2, 0, bow] }, WOOD.log, sides)
    }
  }
  gable(b, HALF_D + 0.02, 1)
  gable(b, -HALF_D - 0.02, -1)

  const back = -HALF_D - 0.5
  shingleRoof(b, back, front, light ? 9 : 13)
  // Rafters, barge boards and the ends of the purlins.
  const eave = HALF_W + 0.62
  for (const side of [-1, 1]) {
    for (const end of [back + 0.02, front - 0.02]) {
      b.beam([eave / Math.cos(PITCH) + 0.12, 0.2, 0.06], { at: [(side * eave) / 2, roofY(eave / 2) - 0.07, end], rot: [0, 0, side * -PITCH] }, WOOD.silver)
    }
    for (let k = 0; k < 7; k++) {
      b.beam([0.6, 0.11, 0.09], { at: [side * (HALF_W + 0.36), roofY(HALF_W + 0.36) - 0.13, back + 0.35 + (k * (front - back - 0.7)) / 6], rot: [0, 0, side * -PITCH] }, WOOD.dark)
    }
    b.log(0.11, front - back - 0.16, { at: [side * HALF_W, roofY(HALF_W) - 0.2, (front + back) / 2], rot: [Math.PI / 2, 0, 0] }, WOOD.dark, 6)
  }

  // Plank door in the middle of the front wall
  const doorX = spot.home ? 0.05 : 0
  const doorW = spot.home ? 0.92 : 1.7
  const doorZ = HALF_D + 0.13
  for (let k = 0; k < 4; k++) {
    b.beam([doorW / 4 - 0.012, 1.86, 0.07], { at: [doorX + (k - 1.5) * (doorW / 4), 1.56, doorZ] }, WOOD.dark)
  }
  for (const y of [1.02, 2.1]) b.beam([doorW - 0.08, 0.11, 0.04], { at: [doorX, y, doorZ + 0.05] }, WOOD.dark)
  for (const side of [-1, 1]) b.beam([0.14, 2.0, 0.14], { at: [doorX + side * (doorW / 2 + 0.07), 1.6, doorZ] }, WOOD.silver)
  b.beam([doorW + 0.44, 0.15, 0.15], { at: [doorX, 2.62, doorZ] }, WOOD.silver)

  if (spot.home) {
    windowIn(b, -1.35, 1.78, HALF_D + 0.13, 0, true)
    windowIn(b, 1.42, 1.78, HALF_D + 0.13, 0, true)
    windowIn(b, 0, WALL_TOP + 0.78, HALF_D + 0.03, 0, false, 0.74)
    windowIn(b, -HALF_W - 0.13, 1.78, 0.1, -Math.PI / 2, false)

    // Porch under the roof overhang
    const deckZ = HALF_D + 0.72
    for (let k = 0; k < 5; k++) b.beam([HALF_W * 2 + 0.3, 0.07, 0.23], { at: [0, 0.6, HALF_D + 0.28 + k * 0.245] }, WOOD.silver, 4)
    b.masonry([HALF_W * 2 + 0.1, 0.5 + below, 1.16], { at: [0, (0.5 - below) / 2 + 0.05, deckZ - 0.02] })
    const postZ = front - 0.24
    for (const px of [-HALF_W + 0.02, -0.74, 0.86, HALF_W - 0.02]) {
      const top = 2.98
      b.beam([0.15, top - 0.6, 0.15], { at: [px, (top + 0.6) / 2, postZ] }, WOOD.silver)
      for (const side of [-1, 1]) {
        if (Math.abs(px + side * 0.3) < HALF_W) b.beam([0.5, 0.08, 0.08], { at: [px + side * 0.19, top - 0.2, postZ], rot: [0, 0, side * 0.78] }, WOOD.silver)
      }
    }
    b.beam([HALF_W * 2 + 0.2, 0.18, 0.17], { at: [0, 2.98, postZ] }, WOOD.log)
    b.beam([0.15, RIDGE - 3.35, 0.13], { at: [0, (RIDGE + 2.95) / 2, postZ] }, WOOD.silver)
    for (const [from, to] of [[-HALF_W, -0.74], [0.86, HALF_W]] as const) {
      const mid = (from + to) / 2
      b.beam([to - from, 0.08, 0.12], { at: [mid, 1.46, postZ] }, WOOD.silver)
      b.beam([to - from, 0.06, 0.08], { at: [mid, 0.78, postZ] }, WOOD.silver)
      const n = 6
      for (let k = 0; k < n; k++) b.beam([0.075, 0.64, 0.03], { at: [from + ((k + 0.5) * (to - from)) / n, 1.12, postZ] }, WOOD.silver)
    }
    // Steps go down until they meet the grass.
    const foot = (toWorld(0.05, front + 0.6) - ground) / spot.scale
    const steps = Math.max(2, Math.ceil((0.56 - foot) / 0.2))
    for (let k = 0; k < steps; k++) {
      const top = 0.44 - k * 0.2
      b.masonry([1.5 + k * 0.08, top - foot + 0.5, 0.34], { at: [0.05, (top + foot - 0.5) / 2, front - 0.03 + k * 0.3] })
    }

    b.masonry([0.66, 2.3, 0.62], { at: [0.95, RIDGE - 0.3, -0.75] })
    b.masonry([0.82, 0.12, 0.78], { at: [0.95, RIDGE + 0.88, -0.75] })
    for (const side of [-1, 1]) b.masonry([0.12, 0.22, 0.6], { at: [0.95 + side * 0.25, RIDGE + 1.04, -0.75] })
    b.masonry([0.84, 0.07, 0.8], { at: [0.95, RIDGE + 1.18, -0.75] })

    // Firewood along the trail-side wall, against two stakes
    const wood0 = Math.max(0, (toWorld(-2.7, 0.9) - ground) / spot.scale) + 0.06
    for (let row = 0; row < 7; row++) {
      for (let c = 0; c < 9; c++) {
        const r = 0.066 + b.rng() * 0.018
        b.log(r, 0.42 + b.rng() * 0.08, { at: [-HALF_W - 0.48, wood0 + row * 0.13, -1.55 + c * 0.145 + (row % 2) * 0.07], rot: [0, b.rng() * 0.12, Math.PI / 2] }, WOOD.log, 6)
      }
    }
    // Bench by the door
    b.beam([1.15, 0.07, 0.32], { at: [-1.45, 1.02, HALF_D + 0.42] }, WOOD.silver)
    for (const side of [-1, 1]) b.beam([0.08, 0.38, 0.28], { at: [-1.45 + side * 0.45, 0.82, HALF_D + 0.42] }, WOOD.dark)

    lantern(b, LAMP)
    b.flat(new THREE.BoxGeometry(0.03, 0.03, 0.3), { at: [LAMP[0], LAMP[1] + 0.27, LAMP[2] - 0.13] }, PLAIN.iron)
  }

  // Grime at the base, shade under the eaves, and the lamp's warm pool on the porch.
  const paint = (p: THREE.Vector3, n: THREE.Vector3, glow: number) => {
    const inside = Math.abs(p.x) < HALF_W + 0.35 && p.y < roofY(p.x) - 0.04
    const eaves = inside ? THREE.MathUtils.smoothstep(p.y, 1.7, roofY(p.x)) * 0.5 : 0
    const base = 0.72 + 0.28 * THREE.MathUtils.smoothstep(p.y, -0.4, 1.1)
    let warm = 0
    if (spot.home && p.z > HALF_D - 0.2 && p.y < roofY(p.x) + 0.02) {
      const dx = LAMP[0] - p.x
      const dy = LAMP[1] - p.y
      const dz = LAMP[2] - p.z
      const d2 = dx * dx + dy * dy + dz * dz
      const facing = (n.x * dx + n.y * dy + n.z * dz) / Math.sqrt(d2 + 0.01)
      warm = (0.62 * Math.max(0, facing * 0.75 + 0.25)) / (0.55 + d2)
    }
    return { light: base * (1 - eaves), glow: glow + warm }
  }
  b.wood.shade(starts[0], paint)
  b.stone.shade(starts[1], paint)
  b.wood.transform(starts[0], matrix)
  b.stone.transform(starts[1], matrix)
  b.plain.transform(starts[2], matrix)
  return matrix
}

// Small iron lantern with a candle-sized light, centered on `at`.
function lantern(b: Builder, at: readonly [number, number, number]) {
  const [x, y, z] = at
  b.flat(new THREE.CylinderGeometry(0.052, 0.045, 0.13, 6), { at: [x, y, z] }, PLAIN.flame, 1.7)
  b.flat(new THREE.ConeGeometry(0.11, 0.09, 6), { at: [x, y + 0.13, z] }, PLAIN.iron)
  b.flat(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 6), { at: [x, y - 0.08, z] }, PLAIN.iron)
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5
    b.flat(new THREE.BoxGeometry(0.012, 0.16, 0.012), { at: [x + Math.cos(a) * 0.066, y, z + Math.sin(a) * 0.066] }, PLAIN.iron)
  }
}

// Thin woodsmoke from the chimney. All movement is in the vertex shader; one draw call.
function buildSmoke(at: THREE.Vector3, cloudTex: THREE.Texture, fogUniforms: HeightFogUniforms, puffs: number) {
  const quad = new THREE.PlaneGeometry(1, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.setIndex(quad.getIndex())
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setAttribute('uv', quad.getAttribute('uv'))
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs }, (_, i) => i / puffs), 1))
  geo.instanceCount = puffs
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(1.6, 3.4, 0), 6)
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: cloudTex }, uTime: fogUniforms.uTime, uTint: fogUniforms.uFogColor },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        float life = fract(aPhase + uTime * 0.07);
        float spin = aPhase * 40.0 + life * 1.1;
        vec2 corner = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * position.xy;
        vec3 centre = vec3(
          life * life * 3.6 + sin(life * 7.0 + uTime * 0.35) * 0.32 * life,
          life * 6.4,
          sin(life * 5.0 + aPhase * 9.0) * 0.3 * life);
        vec4 view = modelViewMatrix * vec4(centre, 1.0);
        view.xy += corner * (0.45 + life * 2.0);
        vUv = uv;
        vAlpha = smoothstep(0.0, 0.08, life) * pow(1.0 - life, 1.2) * 0.95;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        float a = texture2D(uMap, vUv).a * vAlpha;
        gl_FragColor = vec4(mix(vec3(0.21, 0.23, 0.28), uTint, 0.15), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const smoke = new THREE.Mesh(geo, material)
  smoke.position.copy(at)
  return smoke
}

// The 2004 homestead: a log chalet with a porch, and a hay barn behind it.
export function buildCabins(
  light: boolean,
  plankMaps: PbrMapSet,
  slateMaps: PbrMapSet,
  glowTex: THREE.Texture,
  cloudTex: THREE.Texture,
  fogUniforms: HeightFogUniforms,
) {
  const group = new THREE.Group()
  const b = new Builder(91)
  const materials = materialsFor(plankMaps, slateMaps, fogUniforms)

  // Far enough along the bend that the whole house sits in frame at the 2004 stop.
  const home = house(b, { s: 1.41, offset: 7.1, turn: -0.42, scale: 1.12, home: true }, light)
  house(b, { s: 1.5, offset: 14.2, turn: 0.3, scale: 0.78, home: false }, light)

  // Flagstones from the porch steps to the trail
  const step = new THREE.Vector3(0.05, 0, 4.1).applyMatrix4(home)
  const [tx, , tz] = pathPoint(1.335)
  for (let k = 0; k < 7; k++) {
    const f = k / 6.6
    const sx = step.x + (tx + 1.1 - step.x) * f + Math.sin(k * 2.3) * 0.16
    const sz = step.z + (tz - step.z) * f + Math.cos(k * 1.7) * 0.14
    b.rock([0.4 + b.rng() * 0.1, 0.09, 0.3 + b.rng() * 0.08], { at: [sx, visualLandHeight(sx, sz) - 0.01, sz], rot: [0, b.rng() * 6, 0] }, ROCK.wall)
  }

  // Split-rail fence along the yard, open where the flagstones meet the trail
  const posts: THREE.Vector3[] = []
  for (let i = 0; i < 7; i++) {
    const [fx, , fz] = pathPoint(1.17 + i * 0.024)
    const x = fx + 3.5 + Math.sin(i * 1.9) * 0.12
    posts.push(new THREE.Vector3(x, visualLandHeight(x, fz), fz))
  }
  posts.forEach((p, i) => {
    b.log(0.075, 1.6, { at: [p.x, p.y + 0.35, p.z], rot: [(b.rng() - 0.5) * 0.12, b.rng() * 3, (b.rng() - 0.5) * 0.14] }, WOOD.silver, 6)
    const next = posts[i + 1]
    if (!next) return
    const dir = next.clone().sub(p)
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()))
    for (const h of [0.45, 0.86]) {
      const sag = (b.rng() - 0.5) * 0.07
      b.log(0.045, dir.length() + 0.34, { at: [(p.x + next.x) / 2 + 0.07, (p.y + next.y) / 2 + h + sag, (p.z + next.z) / 2], rot: [e.x, e.y, e.z] }, WOOD.silver, 5)
    }
  })

  b.attach(group, materials, !light)
  group.add(buildLampGlow([new THREE.Vector3(...LAMP).applyMatrix4(home)], glowTex))
  group.add(buildSmoke(new THREE.Vector3(0.95, RIDGE + 1.2, -0.75).applyMatrix4(home), cloudTex, fogUniforms, light ? 9 : 14))

  return group
}

// ---------------------------------------------------------------------------------------------
// Trail

// Irregular stones heaped around a point, each one resting on the ground or on the ring below.
function heap(b: Builder, x: number, z: number, rings: readonly { count: number; radius: number; y: number; size: number }[], snow: boolean) {
  for (const ring of rings) {
    const turn = b.rng() * Math.PI * 2
    for (let k = 0; k < ring.count; k++) {
      const a = turn + ((k + (b.rng() - 0.5) * 0.35) / ring.count) * Math.PI * 2
      const r = ring.radius * (0.9 + b.rng() * 0.2)
      const sx = x + Math.cos(a) * r
      const sz = z + Math.sin(a) * r
      const size = ring.size * (0.8 + b.rng() * 0.45)
      const ground = ring.y > 0 ? visualLandHeight(x, z) : visualLandHeight(sx, sz)
      b.rock(
        [size * (1 + b.rng() * 0.4), size * (0.6 + b.rng() * 0.28), size * 0.95],
        { at: [sx, ground + ring.y + size * (0.1 + b.rng() * 0.3), sz], rot: [(b.rng() - 0.5) * 0.3, -a + Math.PI / 2 + (b.rng() - 0.5) * 0.5, (b.rng() - 0.5) * 0.3] },
        b.rng() < 0.3 ? ROCK.lichen : ROCK.cairn,
        snow,
      )
    }
  }
}

// A plank with one end cut to a point, the way Carpathian trail arrows are sawn.
function arrowBoard(b: Builder, place: Place, length: number, side: number) {
  const h = 0.105
  const shape = new THREE.Shape()
  shape.moveTo(-0.22 * side, -h)
  shape.lineTo((length - 0.13) * side, -h)
  shape.lineTo(length * side, 0)
  shape.lineTo((length - 0.13) * side, h)
  shape.lineTo(-0.22 * side, h)
  shape.closePath()
  const color = b.jitter(WOOD.silver)
  const u = b.rng()
  b.wood.add(new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }), place, () => color, (p) => [u + p.x / 2.2, 0.911 - 3 / 8 + p.y / 2.4])
}

// The painted trail mark: a colored band on a white field.
function blaze(b: Builder, place: Place, paint: Rgb) {
  const [x, y, z] = place.at
  b.flat(new THREE.PlaneGeometry(0.2, 0.2), place, PLAIN.white)
  b.flat(new THREE.PlaneGeometry(0.066, 0.2), { ...place, at: [x, y, z + 0.004] }, paint)
}

// 2027+ summit cairn with its pole, elevation board and wind ribbon. The caller moves the ribbon.
export function buildSummitBeacon(
  light: boolean,
  signal: string,
  slateMaps: PbrMapSet,
  fogUniforms: HeightFogUniforms,
  plankMaps?: PbrMapSet,
) {
  const group = new THREE.Group()
  const materials = materialsFor(plankMaps ?? slateMaps, slateMaps, fogUniforms)
  const b = new Builder(2027)
  const [px, , z] = pathPoint(LAST_STOP + 0.36)
  const x = px + 2.7
  const y = visualLandHeight(x, z)

  heap(
    b,
    x,
    z,
    [
      { count: 8, radius: 0.76, y: 0, size: 0.27 },
      { count: 3, radius: 1.12, y: 0, size: 0.17 },
      { count: 5, radius: 0.34, y: 0.08, size: 0.32 },
      { count: 7, radius: 0.55, y: 0.27, size: 0.25 },
      { count: 6, radius: 0.41, y: 0.52, size: 0.23 },
      { count: 5, radius: 0.28, y: 0.76, size: 0.21 },
      { count: 3, radius: 0.15, y: 0.98, size: 0.19 },
    ],
    true,
  )
  b.log(0.06, 3.1, { at: [x, y + 1.35, z], rot: [0.02, 0, -0.035] }, WOOD.silver, 7)
  b.beam([0.86, 0.24, 0.045], { at: [x + 0.05, y + 2.08, z + 0.085], rot: [0, 0.08, -0.03] }, WOOD.silver)
  b.snow([0.4, 0.06, 0.05], { at: [x + 0.05, y + 2.19, z + 0.085], rot: [0, 0.08, -0.03] })
  b.snow([0.075, 0.07, 0.075], { at: [x + 0.054, y + 2.88, z + 0.03] })
  b.attach(group, materials, !light)

  const ribbonGeo = new THREE.PlaneGeometry(0.92, 0.14, 6, 1)
  ribbonGeo.translate(0.46, 0, 0)
  const cloth = rgb(signal)
  const count = ribbonGeo.getAttribute('position').count
  ribbonGeo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => cloth).flat(), 3))
  ribbonGeo.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(count), 1))
  const ribbon = new THREE.Mesh(ribbonGeo, materials.plain)
  ribbon.position.set(x + 0.08, y + 2.66, z)
  group.add(ribbon)
  return { group, ribbon }
}

// Wooden signposts between the stops, and tall snow poles where the trail can vanish under snow.
export function buildMarkers(
  signal: string,
  plankMaps: PbrMapSet,
  slateMaps: PbrMapSet,
  glowTex: THREE.Texture,
  fogUniforms: HeightFogUniforms,
) {
  const group = new THREE.Group()
  const b = new Builder(417)
  const materials = materialsFor(plankMaps, slateMaps, fogUniforms)
  const faded = new THREE.Color(signal).lerp(new THREE.Color('#8c2a1c'), 0.62)
  const paint: Rgb = [faded.r, faded.g, faded.b]
  const lamps: THREE.Vector3[] = []

  // The last stop has the cairn instead of a signpost.
  for (let stop = 1; stop < LAST_STOP; stop++) {
    const [px, , z] = pathPoint(stop + 0.36)
    // The first one stands across the trail from the chalet, so it never overlaps the porch.
    const side = stop === 1 || stop % 2 === 0 ? -1 : 1
    const x = px + side * 2.1
    const y = visualLandHeight(x, z)
    const snow = y > SNOW_GROUND
    const lean = (b.rng() - 0.5) * 0.07

    heap(b, x, z, [
      { count: 6, radius: 0.36, y: 0, size: 0.22 },
      { count: 4, radius: 0.19, y: 0.15, size: 0.18 },
    ], snow)
    b.log(0.085, 2.95, { at: [x, y + 1.0, z], rot: [0, 0.4, lean] }, WOOD.silver, 8, 1, 0.86)
    const topX = x - Math.sin(lean) * 1.3
    arrowBoard(b, { at: [topX, y + 2.08, z + 0.075], rot: [0, 0.1 * side, 0.02] }, 0.82, -side)
    arrowBoard(b, { at: [topX, y + 1.8, z + 0.075], rot: [0, -0.16 * side, -0.03] }, 0.66, side)
    blaze(b, { at: [topX, y + 1.42, z + 0.09] }, paint)
    if (snow) {
      b.snow([0.44, 0.055, 0.055], { at: [topX - side * 0.24, y + 2.18, z + 0.1], rot: [0, 0.1 * side, 0.02] })
      b.snow([0.1, 0.085, 0.1], { at: [topX, y + 2.46, z] })
    }
    // A short arm carries the lantern on the trail side.
    b.beam([0.4, 0.05, 0.05], { at: [topX - side * 0.18, y + 2.36, z] }, WOOD.dark)
    const lamp: [number, number, number] = [topX - side * 0.34, y + 2.14, z]
    b.flat(new THREE.BoxGeometry(0.012, 0.1, 0.012), { at: [lamp[0], lamp[1] + 0.2, z] }, PLAIN.iron)
    lantern(b, lamp)
    lamps.push(new THREE.Vector3(...lamp))
  }

  for (let s = 4.6, i = 0; s < LAST_STOP + 1.4; s += 0.3, i++) {
    // Signposts and the cairn already mark these spots.
    if (Math.abs((s % 1) - 0.36) < 0.1) continue
    // On a phone this one would stand behind the text of the 2025 chapter.
    if (i === 5) continue
    const [px, , z] = pathPoint(s)
    const x = px + (i % 2 ? 1.75 : -1.75)
    const y = visualLandHeight(x, z)
    if (y < SNOW_GROUND) continue
    const lean = (b.rng() - 0.5) * 0.12
    b.log(0.04, 2.3, { at: [x, y + 0.65, z], rot: [0.02, 0, lean] }, WOOD.silver, 6)
    b.flat(new THREE.CylinderGeometry(0.043, 0.043, 0.16, 6, 1, true), { at: [x - Math.sin(lean) * 0.8, y + 1.5, z + 0.016], rot: [0, 0, lean] }, paint)
    b.snow([0.24, 0.09, 0.22], { at: [x, y - 0.01, z] })
  }

  b.attach(group, materials, true)
  group.add(buildLampGlow(lamps, glowTex))
  return group
}
