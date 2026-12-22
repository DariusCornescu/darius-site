import * as THREE from 'three'
import { LAND_END, LAST_STOP, cameraAt, pathPoint, pathSideAt, ridges, smoothstep, stopAt } from './journeyTerrain.ts'
import { DEER_PLACEMENTS } from './journeyWildlife.ts'
import type { LoadedModel, PbrMapSet } from './journeyAssets.ts'
import { applyHeightFog, enhanceFoliageMaterial, type HeightFogUniforms, type WindUniforms } from './journeyShaders.ts'
import { makeContactShadowTexture, makeRng, visualLandHeight, mergeParts, extractGeoPart, type GeoPart } from './journeyKit.ts'

// Spruces, ferns and moss. Every plant is a row in a plain array; ForestField
// copies only the rows the camera can see into a handful of instanced meshes, picking a
// detail level by distance, so the whole forest is a few draw calls.

const TREE_HEIGHT = 7
const CROWN_START = 1.15
const CROWN_RADIUS = 1.7
const TRUNK_BURIED = 0.6

// The bough texture is mostly empty around the twig: cards use only the part that has needles.
const BOUGH_U0 = 0.19
const BOUGH_U1 = 0.81
const BOUGH_V0 = 0.05
const BOUGH_V1 = 0.93

type CardShape = {
  length: number
  width: number
  angle: number // around the trunk
  y: number
  pitch: number // up (+) or down (-) where the bough leaves the trunk
  droop: number
  lift: number // upturned tip
  fold: number // how far the side twigs hang below the spine
  rows: number
  inner: number
  outer: number
}

// One bough: a card folded along its spine like a tent, so it has depth from the side too.
// Normals follow the crown instead of the card, which lights the tree as one soft volume.
function makeBough(c: CardShape): GeoPart {
  const part: GeoPart = { positions: [], normals: [], uvs: [], colors: [], indices: [] }
  const cos = Math.cos(c.angle)
  const sin = Math.sin(c.angle)
  for (let row = 0; row <= c.rows; row++) {
    const v = row / c.rows
    const out = v * c.length * Math.cos(c.pitch)
    const spine = c.y + v * c.length * Math.sin(c.pitch) - c.droop * v * v + c.lift * v * v * v
    const shade = c.inner + (c.outer - c.inner) * Math.pow(v, 0.9)
    for (let col = 0; col < 3; col++) {
      const side = col - 1
      const across = side * 0.5 * c.width
      part.positions.push(across * cos + out * sin, spine - Math.abs(across) * c.fold, -across * sin + out * cos)
      const nx = side * 0.45 * cos + 0.62 * sin
      const nz = -side * 0.45 * sin + 0.62 * cos
      const ny = 0.3 + v * 0.45
      const len = Math.hypot(nx, ny, nz)
      part.normals.push(nx / len, ny / len, nz / len)
      part.uvs.push(BOUGH_U0 + (col / 2) * (BOUGH_U1 - BOUGH_U0), BOUGH_V0 + v * (BOUGH_V1 - BOUGH_V0))
      part.colors!.push(shade, shade, shade * 0.94)
    }
  }
  for (let row = 0; row < c.rows; row++) {
    for (let col = 0; col < 2; col++) {
      const a = row * 3 + col
      part.indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
    }
  }
  return part
}

// Upright crossed cards. The bough picture is itself shaped like a small spruce, so this serves
// as the fine leader and as the dark core that stops you seeing through the crown.
function makeUprightCards(cards: number, y0: number, y1: number, width: number, low: number, high: number): GeoPart[] {
  const parts: GeoPart[] = []
  for (let k = 0; k < cards; k++) {
    const angle = 0.4 + (k / cards) * Math.PI
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const part: GeoPart = { positions: [], normals: [], uvs: [], colors: [], indices: [0, 1, 2, 2, 1, 3] }
    for (const v of [0, 1]) {
      for (const side of [-1, 1]) {
        const half = side * 0.5 * width * (v ? 0.5 : 1) // narrower on top, for a pointed tip
        part.positions.push(half * cos, y0 + v * (y1 - y0), -half * sin)
        part.normals.push(side * 0.8 * cos, 0.6, -side * 0.8 * sin)
        part.uvs.push(side < 0 ? BOUGH_U0 : BOUGH_U1, BOUGH_V0 + v * (BOUGH_V1 - BOUGH_V0))
        const shade = v ? high : low
        part.colors!.push(shade, shade, shade * 0.94)
      }
    }
    parts.push(part)
  }
  return parts
}

function makeCrownGeo(whorls: number, perWhorl: number, rows: number, extra: GeoPart[] = []): THREE.BufferGeometry {
  const rng = makeRng(509)
  const parts = makeUprightCards(2, CROWN_START * 0.8, TREE_HEIGHT - 0.5, CROWN_RADIUS * 1.2, 0.26, 0.6)
  let turn = 0
  for (let w = 0; w < whorls; w++) {
    // Whorls crowd together towards the top and are never evenly spaced.
    const f = Math.pow((w + (rng() - 0.5) * 0.55) / whorls, 0.92) || 0
    const up = Math.max(0, f)
    const y = CROWN_START + up * (TREE_HEIGHT - CROWN_START - 0.75)
    // The lowest boughs are shaded out and shorter, so the crown does not end in a skirt.
    const reach = (CROWN_RADIUS * Math.pow(1 - up, 0.98) + 0.2) * (0.68 + 0.32 * smoothstep(0, 0.16, up))
    const whorlReach = 0.86 + rng() * 0.24
    const count = up > 0.8 ? perWhorl - 1 : perWhorl
    for (let k = 0; k < count; k++) {
      if (up < 0.22 && rng() < 0.2) continue
      const length = reach * whorlReach * (0.74 + rng() * 0.42)
      const tone = 0.86 + rng() * 0.26
      parts.push(
        makeBough({
          length,
          width: length * (perWhorl > 5 ? 0.86 : 1.12) + 0.16,
          angle: turn + (k / count) * Math.PI * 2 + (rng() - 0.5) * 0.5,
          y: y + (rng() - 0.5) * 0.26,
          pitch: -0.2 + up * 0.75 + (rng() - 0.5) * 0.16,
          droop: length * (0.42 - up * 0.2),
          lift: length * 0.24,
          fold: 0.4 + rng() * 0.4 - up * 0.15,
          rows,
          inner: (0.3 + up * 0.24) * tone,
          outer: (0.84 + up * 0.26) * tone,
        }),
      )
    }
    turn += 2.399963
  }
  parts.push(...makeUprightCards(3, TREE_HEIGHT - 1.6, TREE_HEIGHT + 0.12, 0.62, 0.7, 1.12), ...extra)
  return mergeParts(parts)
}

// Trunk profile from the ground up: height, and how much the root flare widens it there.
const TRUNK_RINGS = [
  [-TRUNK_BURIED, 1.6],
  [0, 1.55],
  [0.12, 1.24],
  [0.36, 1.07],
  [0.8, 1],
  [2.6, 1],
  [4.6, 1],
  [TREE_HEIGHT - 0.6, 1],
]

// Trunk with root flare and dead twigs all the way up: they show under the crown of a living
// spruce and are all that is left on a dead one. It runs on below the ground, so no slope can
// uncover its cut, and it ends in a splintered face because fallen trees use it lying down.
function makeTrunkGeo(): THREE.BufferGeometry {
  const sides = 8
  const rng = makeRng(311)
  const wood: GeoPart = { positions: [], normals: [], uvs: [], colors: [], indices: [] }
  TRUNK_RINGS.forEach(([y, flare], ring) => {
    const radius = 0.018 + 0.142 * (1 - Math.max(0, y) / (TREE_HEIGHT - 0.6))
    // Dark and damp at the foot, where grass and boughs keep the light off it.
    const tone = 0.5 + 0.5 * smoothstep(-0.05, 0.9, y)
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * Math.PI * 2
      const r = radius * (flare + (flare - 1) * 0.45 * Math.sin(angle * 3 + 0.6))
      const jag = ring ? 0 : ((k % sides) * 0.37) % 0.21
      wood.positions.push(Math.cos(angle) * r + Math.sin((Math.max(0, y) / TREE_HEIGHT) * Math.PI) * 0.05, y - jag, Math.sin(angle) * r)
      wood.normals.push(Math.cos(angle), 0.02 + (flare - 1) * 0.5, Math.sin(angle))
      wood.uvs.push(k / sides, y * 0.8)
      wood.colors!.push(tone, tone, tone)
      if (ring && k < sides) {
        const a = (ring - 1) * (sides + 1) + k
        const b = a + sides + 1
        wood.indices.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  })
  // The broken face: pale wood, hollowed towards the middle.
  const rim = wood.positions.length / 3
  for (let k = 0; k <= sides; k++) {
    const at = (k % sides) * 3
    wood.positions.push(k < sides ? wood.positions[at] : 0.02, k < sides ? wood.positions[at + 1] : 0.16 - TRUNK_BURIED, k < sides ? wood.positions[at + 2] : 0)
    wood.normals.push(0, -1, 0)
    wood.uvs.push(0.3 + k * 0.01, 0.2)
    wood.colors!.push(1.7, 1.35, 0.95)
    if (k < sides) wood.indices.push(rim + k, rim + ((k + 1) % sides), rim + sides)
  }
  // The thin end is closed too: a fallen one shows it.
  const top = rim - sides - 1
  const middle = wood.positions.length / 3
  wood.positions.push(0, TREE_HEIGHT - 0.57, 0)
  wood.normals.push(0, 1, 0)
  wood.uvs.push(0.3, 0.2)
  wood.colors!.push(1.4, 1.15, 0.85)
  for (let k = 0; k < sides; k++) wood.indices.push(top + k + 1, top + k, middle)
  const parts: GeoPart[] = [wood]
  for (let k = 0; k < 16; k++) {
    const y = 0.7 + k * 0.33 + rng() * 0.2
    const length = (0.35 + rng() * 0.65) * (1.05 - y / (TREE_HEIGHT + 1))
    const twig = new THREE.ConeGeometry(0.022, length, 3, 1, true)
    twig.translate(0, length * 0.5, 0)
    twig.rotateZ(Math.PI * 0.5 + 0.1 + rng() * 0.45)
    twig.rotateY(k * 2.4 + rng())
    twig.translate(0, y, 0)
    parts.push(extractGeoPart(twig))
    twig.dispose()
  }
  return mergeParts(parts)
}

// The middle level carries its own short trunk inside the crown mesh. Texture coordinates left of
// the picture mark it as wood for the needle shader, which saves a second mesh.
function makeTrunkStub(): GeoPart {
  const part: GeoPart = { positions: [], normals: [], uvs: [], colors: [], indices: [] }
  const rings = [[-TRUNK_BURIED, 0.25], [0, 0.24], [0.3, 0.17], [2, 0.12]]
  rings.forEach(([y, r], ring) => {
    for (let k = 0; k <= 5; k++) {
      const angle = (k / 5) * Math.PI * 2
      const tone = 0.5 + 0.5 * smoothstep(-0.05, 0.9, y)
      part.positions.push(Math.cos(angle) * r, y, Math.sin(angle) * r)
      part.normals.push(Math.cos(angle), 0.1, Math.sin(angle))
      part.uvs.push(-1, 0)
      part.colors!.push(tone, tone, tone)
      if (ring && k < 5) {
        const a = (ring - 1) * 6 + k
        part.indices.push(a, a + 6, a + 1, a + 1, a + 6, a + 7)
      }
    }
  })
  return part
}

// Far trees are one card each, turned to the camera, wearing a picture of the near crown baked
// from this very geometry (31 KB). It holds four 128 x 256 cells: two sides of the tree bare, then
// the same two under snow. It has to be baked again if makeCrownGeo() or the trunk changes.
const FAR_PICTURE = '/about/pbr/spruce-far.webp'
const FAR_WIDTH = 4.4
const FAR_LOW = -0.45
const FAR_HIGH = 7.35

function makeFarCard(): THREE.BufferGeometry {
  const card = new THREE.PlaneGeometry(FAR_WIDTH, FAR_HIGH - FAR_LOW)
  card.translate(0, (FAR_HIGH + FAR_LOW) / 2, 0)
  const corners = card.getAttribute('position').count * 3
  card.setAttribute('color', new THREE.BufferAttribute(new Float32Array(corners).fill(1), 3))
  return card
}

// Distances over which a detail level appears and disappears again. Two neighbouring levels share
// a stretch in which each draws the pixels the other leaves out, so a tree never snaps.
type Fade = [inFrom: number, inTo: number, outFrom: number, outTo: number]

const FADE_VERTEX = /* glsl */ `
uniform vec4 uFade;
varying vec2 vJFade;`

// The same point of the plant as in ForestField.update, so both agree on the distance.
const FADE_BEGIN = /* glsl */ `
#ifdef USE_INSTANCING
  float jFar = distance(cameraPosition, instanceMatrix[3].xyz + vec3(0.0, length(instanceMatrix[1].xyz) * ${(TREE_HEIGHT / 2).toFixed(1)}, 0.0));
#else
  float jFar = 0.0;
#endif
vJFade = vec2(smoothstep(uFade.x, uFade.y, jFar), smoothstep(uFade.z, uFade.w, jFar));`

const FADE_FRAGMENT = /* glsl */ `
if (vJFade.x < 0.999 || vJFade.y > 0.001) {
  float jGrain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (jGrain >= vJFade.x || jGrain < vJFade.y) discard;
}`

function fadeBetween(shader: THREE.WebGLProgramParametersWithUniforms, fade: Fade) {
  // Smoothstep needs two different edges; a level without a nearer neighbour is simply there.
  const [inFrom, inTo, outFrom, outTo] = fade
  shader.uniforms.uFade = { value: new THREE.Vector4(inTo > 0 ? inFrom : -2, inTo > 0 ? inTo : -1, outFrom, outTo) }
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>${FADE_VERTEX}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>${FADE_BEGIN}`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vJFade;')
    .replace('#include <map_fragment>', `${FADE_FRAGMENT}\n#include <map_fragment>`)
}

// Foliage shading on top of the shared wind and fog: no normal flip on back faces, alpha that
// keeps its coverage as the mipmaps blur it, and snow lying on the upper side of the boughs.
// `far` switches to the baked picture on a card that turns towards the camera.
function makeNeedleMaterial(map: THREE.Texture, fog: HeightFogUniforms, wind: WindUniforms, msaa: boolean, fade: Fade, far = false) {
  const mat = new THREE.MeshLambertMaterial({
    map,
    alphaTest: 0.4,
    alphaToCoverage: msaa,
    side: THREE.DoubleSide,
    vertexColors: true,
  })
  enhanceFoliageMaterial(mat as unknown as THREE.MeshStandardMaterial, fog, wind, 1.2, 7, 0.16, 'journey-needles-v2')
  const sharedKey = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => `${sharedKey}-${far ? 'far-spruce' : 'spruce'}`
  const enhance = mat.onBeforeCompile
  mat.onBeforeCompile = (shader, renderer) => {
    enhance(shader, renderer)
    fadeBetween(shader, fade)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFrost;\nvarying float vJSnow;\nvarying vec2 vJCell;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvJSnow = aFrost;\n${far ? 'transformed.xz = jSide * position.x;' : 'vJCell = vec2(0.0);'}`)
    if (far) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `vec2 jToEye = normalize(cameraPosition.xz - instanceMatrix[3].xz);
        vec2 jSide = vec2(jToEye.y, -jToEye.x);
        // Round like the crown it stands for, so it is lit like the levels in front of it.
        vec3 objectNormal = normalize(vec3(jSide.x, 0.0, jSide.y) * (uv.x - 0.5) * 1.5 + vec3(jToEye.x * 0.5, 0.52, jToEye.y * 0.5));
        float jPick = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 437.5453);
        vJCell = vec2((step(0.5, jPick) + 0.5 + (uv.x - 0.5) * (fract(jPick * 7.0) < 0.5 ? -0.98 : 0.98)) * 0.25, uv.y);`,
      )
    }
    const pixels = far ? '512.0, 256.0' : '1024.0, 1024.0'
    const foliage = far
      ? `vec4 jBare = texture2D(map, vJCell);
          vec4 jWhite = texture2D(map, vJCell + vec2(0.5, 0.0));
          diffuseColor = vec4(mix(jBare.rgb * vColor.rgb, jWhite.rgb, vJSnow), mix(jBare.a, jWhite.a, vJSnow) * (1.25 + jLod * 0.16));`
      : `float jClump = 0.5 + 0.5 * sin(vMapUv.x * 31.0 + vJWorldPos.x * 2.0) * sin(vMapUv.y * 19.0 + vJWorldPos.z * 2.0);
          float jLoad = clamp(vJSnow * (gl_FrontFacing ? 1.0 : 0.4) * (0.35 + jClump), 0.0, 0.94);
          diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + jLod * 0.09 + jLoad * 0.7));
          // The scan is a lawn green; spruce is greyer and bluer.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(0.92, 1.0, 0.98), 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.8, 0.88) * min(1.0, 0.25 + vColor.g * 0.8), jLoad);
          if (vMapUv.x < -0.5) diffuseColor = vec4(vec3(0.12, 0.103, 0.09) * vColor.g, 1.0);`
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vJSnow;\nvarying vec2 vJCell;')
      .replace(
        '#include <alphatest_fragment>',
        `{
          vec2 jDx = dFdx(${far ? 'vJCell' : 'vMapUv'}) * vec2(${pixels});
          vec2 jDy = dFdy(${far ? 'vJCell' : 'vMapUv'}) * vec2(${pixels});
          float jLod = max(0.0, 0.5 * log2(max(dot(jDx, jDx), dot(jDy, jDy))));
          ${foliage}
        }
        #include <alphatest_fragment>`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
    if (far) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '')
  }
  return mat
}

// Bending the normals up stops single leaves from going black or flashing, which read as plastic.
function prepareScannedFoliage(mat: THREE.MeshStandardMaterial, fog: HeightFogUniforms, wind: WindUniforms, msaa: boolean, reach: number) {
  mat.alphaTest = 0.42
  mat.alphaToCoverage = msaa
  mat.transparent = false
  mat.side = THREE.DoubleSide
  mat.vertexColors = false
  mat.roughness = 1
  mat.metalness = 0
  mat.normalScale.set(0.5, 0.5)
  enhanceFoliageMaterial(mat, fog, wind, 0.04, 0.7, 0.1, 'journey-scan-foliage-v2')
  const sharedKey = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => `${sharedKey}-scan`
  const enhance = mat.onBeforeCompile
  mat.onBeforeCompile = (shader, renderer) => {
    enhance(shader, renderer)
    // Small plants shrink into the turf with distance; a dissolve would show as loose dots.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed *= 1.0 - smoothstep(${(reach - 7).toFixed(1)}, ${reach.toFixed(1)}, distance(cameraPosition, instanceMatrix[3].xyz));
      #endif`,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(0.0, 1.4, 0.0, 0.0)).xyz);',
    )
  }
}

// Soft darkness on the ground under a crown, which is what makes a tree stand instead of hover.
function makeShadeMaterial(fog: HeightFogUniforms, reach: number) {
  const pictures: THREE.Texture[] = []
  const mat = new THREE.MeshBasicMaterial({
    map: makeContactShadowTexture(pictures),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  mat.addEventListener('dispose', () => pictures.forEach((picture) => picture.dispose()))
  applyHeightFog(mat as unknown as THREE.MeshStandardMaterial, fog, 'journey-tree-shade', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      diffuseColor.a *= 1.0 - smoothstep(${(reach * 0.6).toFixed(1)}, ${reach.toFixed(1)}, distance(cameraPosition, vJWorldPos));`,
    )
  })
  return mat
}

// All plants of one kind: matrices, colours, snow load and a bounding sphere each.
class PlantRows {
  count = 0
  readonly matrices: Float32Array
  readonly colors: Float32Array
  readonly frost: Float32Array
  readonly spheres: Float32Array // x, y, z, radius
  constructor(capacity: number) {
    this.matrices = new Float32Array(capacity * 16)
    this.colors = new Float32Array(capacity * 3)
    this.frost = new Float32Array(capacity)
    this.spheres = new Float32Array(capacity * 4)
  }
  add(place: THREE.Object3D, color: THREE.Color, height: number, radius: number, frost = 0) {
    const i = this.count++
    place.updateMatrix()
    place.matrix.toArray(this.matrices, i * 16)
    color.toArray(this.colors, i * 3)
    this.frost[i] = frost
    this.spheres.set([place.position.x, place.position.y + height * 0.5, place.position.z, radius], i * 4)
  }
}

class PlantMesh extends THREE.InstancedMesh {
  private readonly frost: THREE.InstancedBufferAttribute | null
  private readonly upright: boolean
  // `needles` meshes know how much snow each tree carries; `upright` ones only take the place
  // and size of a tree, because their card turns with the camera instead of with the trunk.
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, needles = false, upright = false) {
    super(geometry, material, capacity)
    this.upright = upright
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    this.instanceColor.setUsage(THREE.DynamicDrawUsage)
    this.frost = needles ? new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1) : null
    if (this.frost) geometry.setAttribute('aFrost', this.frost.setUsage(THREE.DynamicDrawUsage))
    this.frustumCulled = false // ForestField already culls each plant
    this.receiveShadow = true
    this.count = 0 // an empty mesh stays visible: the renderer skips it without a draw call
  }
  put(rows: PlantRows, i: number, paint?: THREE.Color) {
    if (this.count >= this.instanceMatrix.count) return
    const at = this.count++
    const to = at * 16
    const from = i * 16
    const matrices = this.instanceMatrix.array
    const m = rows.matrices
    if (this.upright) {
      matrices.fill(0, to, to + 15)
      matrices[to] = matrices[to + 10] = Math.hypot(m[from], m[from + 1], m[from + 2])
      matrices[to + 5] = Math.hypot(m[from + 4], m[from + 5], m[from + 6])
      for (let k = 12; k < 16; k++) matrices[to + k] = m[from + k]
    } else {
      for (let k = 0; k < 16; k++) matrices[to + k] = m[from + k]
    }
    const colors = this.instanceColor!.array
    if (paint) paint.toArray(colors, at * 3)
    else for (let k = 0; k < 3; k++) colors[at * 3 + k] = rows.colors[i * 3 + k]
    if (this.frost) this.frost.array[at] = rows.frost[i]
  }
  finish() {
    if (!this.count) return
    for (const buffer of [this.instanceMatrix, this.instanceColor, this.frost]) {
      if (!buffer) continue
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0, this.count * buffer.itemSize)
      buffer.needsUpdate = true
    }
  }
}

// Draws the shadows of the crowns and nothing else. A shadow needs only the simple crown, which
// saves three quarters of its triangles, and it can reach further than the detailed trees do.
class ShadowCrowns extends PlantMesh {
  private casting = 0
  override finish() {
    super.finish()
    this.casting = this.count
  }
  override onBeforeShadow = () => {
    this.count = this.casting
  }
  override onBeforeRender = () => {
    this.count = 0 // no instances, so the renderer sends no draw call
  }
}

// `levels` are ordered near to far; each draws the plants between `from` and `until`, and
// neighbours overlap where their shaders blend one into the other. `trunks` is shared by several
// layers and therefore told the colour of this one.
type PlantLevel = { from?: number; until: number; meshes: PlantMesh[]; trunks?: PlantMesh; bark?: THREE.Color }
type PlantLayer = { rows: PlantRows; levels: PlantLevel[]; margin: number }

// How far the camera may move before the lists are made again, and the slack that needs.
const REFILL_AFTER = 1.2
const SLACK = 1.8

// The renderer calls update() on LOD objects before it draws their children, which lets this
// refill the instanced meshes in time without any hook in the main loop. It does nothing until
// the camera has moved or turned enough to matter.
class ForestField extends THREE.LOD {
  readonly plantLayers: PlantLayer[] = []
  private readonly meshes = new Set<PlantMesh>()
  private readonly frustum = new THREE.Frustum()
  private readonly clip = new THREE.Matrix4()
  private readonly sphere = new THREE.Sphere()
  private readonly eye = new THREE.Vector3(Infinity, 0, 0)
  private readonly facing = new THREE.Quaternion()
  private readonly here = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  private lens = 0

  addLayer(layer: PlantLayer) {
    this.plantLayers.push(layer)
    for (const { meshes, trunks } of layer.levels) {
      for (const mesh of trunks ? [...meshes, trunks] : meshes) this.meshes.add(mesh)
    }
    this.add(...this.meshes)
    this.eye.x = Infinity
  }

  override update(camera: THREE.Camera) {
    this.here.setFromMatrixPosition(camera.matrixWorld)
    this.turn.setFromRotationMatrix(camera.matrixWorld)
    const p = camera.projectionMatrix.elements
    const lens = p[0] + p[5] * 3.1 + p[8] * 7.7
    const moved = this.here.distanceTo(this.eye) > REFILL_AFTER || this.turn.angleTo(this.facing) > 0.03
    if (!moved && lens === this.lens) return
    this.eye.copy(this.here)
    this.facing.copy(this.turn)
    this.lens = lens
    this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.clip)

    for (const mesh of this.meshes) mesh.count = 0
    for (const { rows, levels, margin } of this.plantLayers) {
      const reach = levels[levels.length - 1].until + SLACK
      for (let i = 0; i < rows.count; i++) {
        const s = i * 4
        const dx = rows.spheres[s] - this.eye.x
        const dy = rows.spheres[s + 1] - this.eye.y
        const dz = rows.spheres[s + 2] - this.eye.z
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (distance > reach) continue
        // The margin covers small camera moves, and shadows cast into view from beside it.
        this.sphere.center.set(rows.spheres[s], rows.spheres[s + 1], rows.spheres[s + 2])
        this.sphere.radius = rows.spheres[s + 3] + 1.4 + distance * 0.035 + (distance < 56 ? margin : 0)
        if (!this.frustum.intersectsSphere(this.sphere)) continue
        for (const { from = 0, until, meshes, trunks, bark } of levels) {
          if (distance > until + SLACK || (from > 0 && distance < from - SLACK)) continue
          for (const mesh of meshes) mesh.put(rows, i)
          trunks?.put(rows, i, bark)
        }
      }
    }
    for (const mesh of this.meshes) mesh.finish()
  }
}

// How white the ground is here. Same rule as for the stones, so a tree only carries snow where
// the land around it does, and neighbours agree.
function whiteAt(x: number, y: number, z: number): number {
  const weight = smoothstep(34, 54, y + ridges(x * 0.085, z * 0.085) * 15 + 8)
  const altitude = smoothstep(31, 43, y)
  const lying = smoothstep(0.34, 0.62, weight * (0.45 + 0.55 * altitude) + altitude * 0.55)
  // Around the last summit the snow line comes down and winter holds the whole height.
  return Math.max(lying, smoothstep(6, 6.7, stopAt(z)) * smoothstep(14, 24, y))
}

// How much bare rock shows here (0 to 1), after the rule that paints the land.
function rockAt(x: number, y: number, z: number, pathY: number): number {
  const slopeX = visualLandHeight(x + 1.2, z) - visualLandHeight(x - 1.2, z)
  const slopeZ = visualLandHeight(x, z + 1.2) - visualLandHeight(x, z - 1.2)
  const steep = 1 - 1 / Math.hypot(1, slopeX / 2.4, slopeZ / 2.4)
  return smoothstep(0.16, 0.45, steep + smoothstep(13, 36, y - pathY) * 0.42 + smoothstep(30, 56, y) * 0.28)
}

// Lowest ground under a round foot, so a trunk on a slope is seated on its downhill side.
function footing(x: number, z: number, reach: number): number {
  return Math.min(
    visualLandHeight(x + reach, z),
    visualLandHeight(x - reach, z),
    visualLandHeight(x, z + reach),
    visualLandHeight(x, z - reach),
  )
}

// Turns `place` so that its up axis stands square on the ground there.
const UP = new THREE.Vector3(0, 1, 0)
const slope = new THREE.Vector3()
const spin = new THREE.Quaternion()
function layOnGround(place: THREE.Object3D, x: number, z: number, reach: number, yaw: number) {
  const dx = (visualLandHeight(x + reach, z) - visualLandHeight(x - reach, z)) / (reach * 2)
  const dz = (visualLandHeight(x, z + reach) - visualLandHeight(x, z - reach)) / (reach * 2)
  slope.set(-dx, 1, -dz).normalize()
  place.quaternion.setFromUnitVectors(UP, slope).multiply(spin.setFromAxisAngle(UP, yaw))
}

// Where the camera looks along the way, sampled once, to keep trees out of the shot.
type Sight = { x: number; y: number; z: number; dx: number; dz: number; vista: boolean }

function sampleSights(): Sight[] {
  const sights: Sight[] = []
  for (let k = 0; k <= LAST_STOP * 8; k++) {
    const s = k / 8
    const { eye, target } = cameraAt(s)
    const dx = target[0] - eye[0]
    const dz = target[2] - eye[2]
    const len = Math.hypot(dx, dz) || 1
    // The two summits are about the view: nothing may stand up into it.
    const vista = Math.abs(s - 4) < 0.2 || s > LAST_STOP - 0.3
    sights.push({ x: eye[0], y: eye[1], z: eye[2], dx: dx / len, dz: dz / len, vista })
  }
  return sights
}

function blocksView(sights: Sight[], x: number, z: number, top: number, radius: number) {
  for (const s of sights) {
    const rx = x - s.x
    const rz = z - s.z
    const ahead = rx * s.dx + rz * s.dz
    if (ahead < -4 || ahead > 130) continue
    const aside = Math.abs(rx * s.dz - rz * s.dx)
    if (ahead < 22 && aside < radius + 1.4 + Math.max(0, ahead) * 0.16) return true
    if (s.vista && aside < ahead * 0.8 + 5 && (ahead < 28 || top > s.y - ahead * 0.05)) return true
  }
  return false
}

type Tree = { x: number; y: number; z: number; size: number; offset: number }

// Ground that has to stay open whatever grows around it.
function keptClear(s: number, offset: number) {
  // Sightlines in front of the 2004 chalets and both deer clearings
  if (s > 0.85 && s < 1.52 && offset > 1.0 && offset < 15.5) return true
  if (s > 0.58 && s < 1.02 && offset < -6.5 && offset > -22.5) return true
  // ... the hay barn behind them, and the line from the trail to the valley stag
  if (s > 1.44 && s < 1.57 && offset > 9 && offset < 18.5) return true
  if (s > 0.45 && s < 0.72 && offset < 0 && offset > -11.2 * ((s - 0.25) / 0.47) - 2.5) return true
  return s > 4.74 && s < 5.18 && offset > 7.5 && offset < 19.5
}

export function buildForest(
  light: boolean,
  barkMaps: PbrMapSet,
  spruceBough: PbrMapSet,
  fogUniforms: HeightFogUniforms,
  windUniforms: WindUniforms,
) {
  const group = new THREE.Group()
  const field = new ForestField()
  group.add(field)
  const wanted = light ? 1000 : 2100
  const logWanted = light ? 10 : 18
  // [end of the near crowns, end of the middle ones]; the level behind starts a little earlier
  const nearFade: Fade = light ? [0, 0, 23, 28] : [0, 0, 26, 31]
  const midFade: Fade = light ? [23, 28, 62, 70] : [26, 31, 70, 79]
  const farFade: Fade = [midFade[2], midFade[3], 5000, 5001]
  const shadeReach = light ? 30 : 46

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkMaps.map,
    normalMap: barkMaps.normalMap,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  })
  applyHeightFog(trunkMat, fogUniforms, 'journey-trunk-v2', (shader) => {
    // Two things the shared mesh cannot know. A trunk lying down is a broken length of stem, so it
    // must not run out into a spear: it is made nearly even in width, while its twigs stay as they
    // are. And inside a living crown (bark colour below 1) the stem stands in the shade.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float jUp = clamp(position.y / ${(TREE_HEIGHT - 0.6).toFixed(1)}, 0.0, 1.0);
        float jStem = 0.018 + 0.142 * (1.0 - jUp);
        float jReach = length(position.xz);
        if (abs(instanceMatrix[1].y) < 0.6 * length(instanceMatrix[1].xyz) && jReach > 0.005 && jReach < jStem * 2.1 + 0.05) {
          transformed.xz *= (0.17 - 0.06 * jUp) / mix(jStem, jReach, 0.75);
        }
        if (instanceColor.r < 1.0) vColor.rgb *= 1.0 - 0.72 * smoothstep(0.9, 1.7, position.y);
      #endif`,
    )
    // The scan has rusty flakes that belong to a pine; spruce bark is grey.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))) * vec3(1.06, 1.0, 0.92), 0.6);',
    )
  })
  const farPicture = new THREE.TextureLoader().load(FAR_PICTURE)
  farPicture.colorSpace = THREE.SRGBColorSpace
  farPicture.anisotropy = 4
  const needles = (fade: Fade) => makeNeedleMaterial(spruceBough.map, fogUniforms, windUniforms, !light, fade)
  const farMat = makeNeedleMaterial(farPicture, fogUniforms, windUniforms, !light, farFade, true)
  farMat.addEventListener('dispose', () => farPicture.dispose())

  const place = new THREE.Object3D()
  const tint = new THREE.Color()
  const freshTint = new THREE.Color('#e9ecc4')
  const deepTint = new THREE.Color('#8fa898')
  const deadTint = new THREE.Color(1.2, 1.24, 1.28)
  const barkTint = new THREE.Color(0.94, 0.98, 1)
  const livingBark = new THREE.Color(0.5, 0.5, 0.5)
  const rng = makeRng(7)

  const living = new PlantRows(wanted)
  const dead = new PlantRows(64)
  const shades = new PlantRows(wanted)
  const trees: Tree[] = []
  const sights = sampleSights()
  // Trees by depth, so a new one is only compared with those beside it.
  const lanes = new Map<number, Tree[]>()
  const lane = (z: number) => Math.floor(z / 4)
  const near = (z: number, reach: number) => {
    const found: Tree[] = []
    for (let k = lane(z - reach); k <= lane(z + reach); k++) found.push(...(lanes.get(k) ?? []))
    return found
  }

  const plant = (x: number, z: number, grown: number, spacing: number): Tree | null => {
    const s = stopAt(z)
    const offset = x - pathSideAt(z)
    if (s < 0 || s > LAND_END - 1.1 || Math.abs(offset) < 5.2 || keptClear(s, offset)) return null
    const y = visualLandHeight(x, z)
    const pathY = pathPoint(s)[1]
    if (y > 41 || y - pathY > 22) return null
    // Mostly grown trees with young ones between them, all smaller near the timberline
    const size = (grown < 0.24 ? 0.32 + rng() * 0.4 : 0.82 + rng() * 0.62) * (1 - smoothstep(22, 41, y) * 0.42)
    if (near(z, 4).some((t) => Math.hypot(t.x - x, t.z - z) < spacing + (t.size + size) * 0.62)) return null
    // Forest needs soil: it stops where the rock comes through instead of dotting the walls.
    if (rockAt(x, y, z, pathY) > 0.4 + rng() * 0.25) return null
    const girth = size * (0.78 + rng() * 0.34)
    if (blocksView(sights, x, z, y + size * TREE_HEIGHT * 1.1, girth * CROWN_RADIUS)) return null

    const foot = Math.min(y, footing(x, z, girth * 0.24))
    place.position.set(x, foot - 0.05, z)
    place.rotation.set((rng() - 0.5) * 0.05, rng() * Math.PI * 2, (rng() - 0.5) * 0.05)
    place.scale.set(girth, size * (0.95 + rng() * 0.2), girth)
    const tree = { x, y, z, size, offset }
    trees.push(tree)
    lanes.set(lane(z), [...(lanes.get(lane(z)) ?? []), tree])
    const isDead = grown > 0.4 && rng() < 0.014 && dead.count < 64
    if (isDead) {
      place.scale.y *= 0.62 + rng() * 0.3
      dead.add(place, tint.copy(deadTint), size * TREE_HEIGHT, size * TREE_HEIGHT * 0.5)
    } else {
      tint.copy(deepTint).lerp(freshTint, rng() * rng()).multiplyScalar(1.15 + rng() * 0.35)
      const frost = whiteAt(x, y, z) * (0.8 + rng() * 0.2)
      living.add(place, tint, size * TREE_HEIGHT, size * TREE_HEIGHT * 0.56, frost)
      if (size > 0.45 && Math.abs(offset) < 48) {
        const wide = girth * 3.1
        layOnGround(place, x, z, girth, 0)
        place.position.set(x, y, z).addScaledVector(slope, 0.05)
        place.scale.set(wide, 1, wide)
        shades.add(place, tint.setRGB(1, 1, 1), 0, wide * 0.6)
      }
    }
    return tree
  }

  for (let attempt = 0; attempt < wanted * 12 && trees.length < wanted; attempt++) {
    // The valley is where the forest closes in, so it gets a larger share of the trees.
    const s = rng() < 0.4 ? rng() * 3.4 : rng() * (LAND_END - 1.1)
    const z = pathPoint(s)[2]
    const x = pathSideAt(z) + (rng() < 0.5 ? -1 : 1) * (5.2 + rng() * 62)
    // Stands and glades instead of an even spread
    const stand = smoothstep(0.12, s < 3.4 ? 0.36 : 0.5, ridges(x * 0.045 + 9, z * 0.045))
    if (rng() > stand + 0.04) continue
    if (!plant(x, z, 0.25 + rng() * 0.75, 0.9)) continue
    // Spruces seed themselves beside each other: a grown one stands in a group of all ages.
    const family = 2 + Math.floor(rng() * 5 * stand)
    for (let k = 0; k < family && trees.length < wanted; k++) {
      const angle = rng() * Math.PI * 2
      const away = 1.6 + rng() * 3.8
      plant(x + Math.cos(angle) * away, z + Math.sin(angle) * away, rng() * 0.75, 0.5)
    }
  }

  // Weathered fallen trees on the forest floor beside the lower-to-mid trail. They are the same
  // mesh as the standing trunks, lying down, with the root end broken off.
  const logs = new PlantRows(logWanted)
  const logSpots: [number, number][] = []
  const fallen = new THREE.Vector3()
  for (let attempt = 0; attempt < logWanted * 40 && logs.count < logWanted; attempt++) {
    const s = 0.4 + rng() * 5.2
    const [px, , z] = pathPoint(s)
    const offset = (rng() < 0.5 ? -1 : 1) * (6.5 + rng() * 13)
    // None in the yard of the chalet, nor in the foreground of the first peak
    if ((s > 1.08 && s < 1.58 && offset > 0) || (s > 3.6 && s < 4.4)) continue
    const x = px + offset
    // Trees fall one here, one there; close together they read as a timber yard
    if (logSpots.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 13)) continue
    const y = visualLandHeight(x, z)
    if (y > 25) continue
    const yaw = rng() * Math.PI * 2
    const dx = Math.cos(yaw)
    const dz = -Math.sin(yaw)
    // Seen end on, a log on rising ground looks like a post, so none points along the trail.
    const [aheadX, , aheadZ] = pathPoint(s + 0.05)
    if (Math.abs((dx * (aheadX - px) + dz * (aheadZ - z)) / Math.hypot(aheadX - px, aheadZ - z)) > 0.7) continue
    const stretch = 0.5 + rng() * 0.25
    const girth = 0.95 + rng() * 0.55
    const length = (TREE_HEIGHT - 0.6) * stretch
    const at = (along: number) => visualLandHeight(x + dx * along * length, z + dz * along * length)
    // Sunk a little into the turf at the thick end, resting on it at the thin one
    const root = at(-0.5) + 0.16 * girth * 0.3
    const tip = at(0.5) + 0.03
    if (Math.abs(tip - root) > length * 0.3) continue
    const fits = [-0.55, -0.25, 0, 0.25].every((along) => {
      const above = root + (tip - root) * (along + 0.5) - at(along)
      return above < 0.16 * girth * (0.5 - along) + 0.04 && above > -0.14
    })
    if (!fits) continue
    const crossing = near(z, 6).some((t) => {
      const along = Math.max(-0.6, Math.min(0.5, ((t.x - x) * dx + (t.z - z) * dz) / length)) * length
      return Math.hypot(t.x - x - dx * along, t.z - z - dz * along) < 0.5 + t.size * 0.9
    })
    if (crossing || DEER_PLACEMENTS.some((deer) => Math.hypot(deer.x - x, deer.z - z) < length * 0.5 + 2.5)) continue
    fallen.set(dx * length, tip - root, dz * length).normalize()
    place.position.set(x - dx * length * 0.5, root, z - dz * length * 0.5)
    place.quaternion.setFromUnitVectors(UP, fallen).multiply(spin.setFromAxisAngle(UP, rng() * Math.PI * 2))
    place.scale.set(girth, stretch, girth)
    logs.add(place, barkTint, 0.2, length)
    logSpots.push([x, z])
  }

  const trunks = new PlantMesh(makeTrunkGeo(), trunkMat, 600)
  const nearCrowns = new PlantMesh(makeCrownGeo(17, 6, 2), needles(nearFade), living.count, true)
  const midGeo = makeCrownGeo(10, 5, 1, [makeTrunkStub()])
  const midMat = needles(midFade)
  const midCrowns = new PlantMesh(midGeo, midMat, living.count, true)
  const farTrees = new PlantMesh(makeFarCard(), farMat, living.count, true, true)
  const shadeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const treeShades = new PlantMesh(shadeGeo, makeShadeMaterial(fogUniforms, shadeReach), shades.count)
  trunks.castShadow = !light
  if (!light) {
    const shadowCrowns = new ShadowCrowns(midGeo.clone().deleteAttribute('aFrost'), midMat, living.count)
    shadowCrowns.castShadow = true
    field.addLayer({ rows: living, margin: 8, levels: [{ until: 50, meshes: [shadowCrowns] }] })
  }
  field.addLayer({
    rows: living,
    margin: light ? 0 : 2,
    levels: [
      { until: nearFade[3], meshes: [nearCrowns], trunks, bark: livingBark },
      { from: midFade[0], until: midFade[3], meshes: [midCrowns] },
      { from: farFade[0], until: 900, meshes: [farTrees] },
    ],
  })
  field.addLayer({ rows: dead, margin: 0, levels: [{ until: light ? 100 : 130, meshes: [], trunks }] })
  field.addLayer({ rows: logs, margin: 0, levels: [{ until: 70, meshes: [], trunks }] })
  field.addLayer({ rows: shades, margin: 0, levels: [{ until: shadeReach, meshes: [treeShades] }] })

  const attachScan = (model: LoadedModel, rows: PlantRows, until: number) => {
    field.addLayer({ rows, margin: 0, levels: [{ until, meshes: [new PlantMesh(model.geometry, model.material, rows.count)] }] })
  }

  // Ferns grow in the shade: colonies at the foot of trees near the trail and along its edge.
  // Every stretch of the way has its own share, so the first trees cannot use them all up.
  const swapScannedFern = (model: LoadedModel) => {
    const stretches = 7
    const share = light ? 8 : 18
    const reach = light ? 20 : 25
    const rows = new PlantRows(stretches * share)
    const fRng = makeRng(619)
    prepareScannedFoliage(model.material, fogUniforms, windUniforms, !light, reach)
    for (let stretch = 0; stretch < stretches; stretch++) {
      const full = (stretch + 1) * share
      const shady = trees.filter((t) => Math.floor(stopAt(t.z) * 2) === stretch && t.size > 0.75 && Math.abs(t.offset) < 13 && t.y < 24)
      for (let clump = 0; clump < share && rows.count < full; clump++) {
        const host = clump % 2 && shady.length ? shady[Math.floor(fRng() * shady.length)] : null
        const s = host ? stopAt(host.z) : (stretch + fRng()) / 2
        const [px, , pz] = pathPoint(s)
        const cx = host ? host.x : px + (fRng() < 0.5 ? -1 : 1) * (2.9 + fRng() * 3.2)
        const cz = host ? host.z : pz
        const from = fRng() * Math.PI * 2
        const colony = 3 + Math.floor(fRng() * 3)
        for (let k = 0; k < colony && rows.count < full; k++) {
          const angle = from + k * 1.1 + fRng() * 0.5
          const out = host ? host.size * (0.75 + fRng() * 1.2) : 0.3 + k * 0.32
          const x = cx + Math.cos(angle) * out
          const z = cz + Math.sin(angle) * out
          const offset = x - pathSideAt(z)
          // Not on the path, nor in the chalet yard or against a signpost
          if (Math.abs(offset) < 2.1 || (s > 1.0 && s < 1.58 && offset > 0)) continue
          if (Math.abs(offset) < 3.6 && Math.abs(s - Math.floor(s) - 0.36) < 0.03) continue
          const size = 1.15 + fRng() * 0.85
          place.position.set(x, visualLandHeight(x, z) - 0.04, z)
          place.scale.set(size, size * (1.1 + fRng() * 0.4), size)
          layOnGround(place, x, z, 0.5, fRng() * Math.PI * 2)
          rows.add(place, tint.setRGB(1.1, 0.92, 2).multiplyScalar(0.58 + fRng() * 0.34), size * 0.4, size)
        }
      }
    }
    attachScan(model, rows, reach)
  }

  // Shoots of clubmoss, a hand high, in patches around the trunks where it stays damp
  const swapScannedMoss = (model: LoadedModel) => {
    const max = light ? 40 : 120
    const reach = light ? 13 : 18
    const rows = new PlantRows(max)
    const mRng = makeRng(1889)
    prepareScannedFoliage(model.material, fogUniforms, windUniforms, !light, reach)
    for (const tree of trees) {
      if (rows.count >= max) break
      if (tree.y > 24 || tree.size < 0.75 || Math.abs(tree.offset) > 11) continue
      const from = mRng() * Math.PI * 2
      for (let k = 0; k < 4 && rows.count < max; k++) {
        const angle = from + k * 0.6
        const x = tree.x + Math.cos(angle) * (0.4 + mRng() * 0.5) * tree.size
        const z = tree.z + Math.sin(angle) * (0.4 + mRng() * 0.5) * tree.size
        const size = 0.2 + mRng() * 0.16
        place.position.set(x, visualLandHeight(x, z) - 0.02, z)
        place.scale.set(size * 1.3, size, size * 1.3)
        layOnGround(place, x, z, 0.3, mRng() * Math.PI * 2)
        rows.add(place, tint.setRGB(0.62, 0.72, 1.4).multiplyScalar(0.7 + mRng() * 0.4), size, size)
      }
    }
    attachScan(model, rows, reach)
  }

  return { group, swapScannedFern, swapScannedMoss }
}
