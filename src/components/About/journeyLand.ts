import * as THREE from 'three'
import { LAST_STOP, SNOW_DROP, STEP, depthOf, pathPoint, ridges, smoothstep, snowDrop } from './journeyTerrain.ts'
import type { PbrMapSet } from './journeyAssets.ts'
import { applyHeightFog, createTerrainSplatMaterial, type HeightFogUniforms, type TerrainSplatMaps, type WeatherUniforms } from './journeyShaders.ts'
import { extractGeoPart, getLandGrid, makeRng, mergeParts, visualLandHeight, type GeoPart } from './journeyKit.ts'

// Terrain mesh with the footpath worn into its material, and the timber trail steps.

// The path is drawn inside the ground material: no second transparent sheet over the land, and its
// edge can break up into the grass or snow around it. `vJAcross` is the distance from its middle.
const PATH_HELPERS_GLSL = /* glsl */ `
varying float vJAcross;
uniform float uPathWet;
float jpHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float jpNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(jpHash(i), jpHash(i + vec2(1.0, 0.0)), f.x), mix(jpHash(i + vec2(0.0, 1.0)), jpHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Depth of the boot prints at a point given as (across, along): two overlapping lines of walkers.
float jpPrints(vec2 p) {
  float depth = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 q = vec2(p.x - (fk * 0.74 - 0.4) - sin(p.y * 0.21 + fk * 2.4) * 0.16, p.y / 0.82 + fk * 0.37);
    float cell = floor(q.y);
    float foot = mod(cell, 2.0) * 2.0 - 1.0;
    vec2 j = vec2(jpHash(vec2(cell, fk + 3.1)), jpHash(vec2(cell, fk + 8.7))) - 0.5;
    vec2 d = vec2(q.x - foot * 0.17 - j.x * 0.14, (fract(q.y) - 0.5 - j.y * 0.24) * 0.82);
    d.x += d.y * (foot * 0.16 + j.x * 0.3);
    // Wider at the ball of the foot than at the heel.
    float sole = length(d / vec2(0.115 + 0.02 * (smoothstep(-0.14, 0.14, d.y) * 2.0 - 1.0), 0.27));
    depth = max(depth, (1.0 - smoothstep(0.6, 1.25, sole)) * (0.7 + j.y * 0.6));
  }
  return depth;
}
// Loose stones, "share" of the possible ones present: xy = way down from the top of the stone,
// z = cover, w = its own shade.
vec4 jpPebbles(vec2 p, float share) {
  vec2 cell = floor(p);
  vec4 stone = vec4(0.0);
  for (int k = 0; k < 9; k++) {
    vec2 at = cell + vec2(mod(float(k), 3.0), floor(float(k) / 3.0)) - 1.0;
    float shade = jpHash(at + 5.7);
    if (shade > share) continue;
    float wide = jpHash(at + 41.3);
    wide = 0.13 + 0.36 * wide * wide;
    vec2 d = p - at - 0.2 - 0.6 * vec2(jpHash(at), jpHash(at + 17.9));
    // Turned, then cut by straight edges: broken rock, not river pebbles.
    float turn = shade * 40.0;
    vec2 e = abs(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d) * vec2(1.0, 1.35);
    float cover = 1.0 - smoothstep(0.84, 1.0, max(max(e.x, e.y), (e.x + e.y) * 0.74 + d.x * 0.18) / wide);
    if (cover > stone.z) stone = vec4(d / wide, cover, fract(shade * 17.0));
  }
  return stone;
}
// Relief of the trodden snow: a shallow trough with a soft rim, lumps and prints.
float jpSnowRelief(vec2 p) {
  float a = abs(p.x);
  float trough = smoothstep(0.55, 1.5, a) * 0.13 + 0.05 * exp(-pow((a - 1.6) / 0.35, 2.0));
  return trough + jpNoise(p * vec2(2.6, 2.1)) * 0.07 + jpNoise(p * 6.3) * 0.025 - jpPrints(p) * 0.06;
}
`

const PATH_COLOR_GLSL = /* glsl */ `
vec3 jpTilt = vec3(0.0);
float jpMask = 0.0;
float jpRough = 0.9;
vec2 jpXZ = vJWorldPos.xz;
vec2 jpDx = dFdx(jpXZ);
vec2 jpDz = dFdy(jpXZ);
if (abs(vJAcross) < 4.5) {
  float jpDrift = (jpNoise(vec2(jpXZ.y * 0.31, 4.2)) - 0.5) * 0.7;
  float jpA = vJAcross + jpDrift;
  float jpBreak = jpNoise(jpXZ * 1.15) * 0.62 + jpNoise(jpXZ * 4.3) * 0.38 - 0.5;
  float jpEnd = 1.0 - smoothstep(PATH_END - 45.0, PATH_END, -jpXZ.y);
  float jpSnow = smoothstep(0.50, 0.60, vJBiome.z + jpBreak * 0.42);

  // Bare ground: packed earth in the middle, loose stones pushed to the sides.
  vec3 jpStone = pow(textureGrad(uTrailMap, jpXZ * 0.34, jpDx * 0.34, jpDz * 0.34).rgb, vec3(2.2));
  vec3 jpEarth = pow(textureGrad(uTrailMap, jpXZ * 0.115 + 0.37, jpDx * 0.115, jpDz * 0.115).rgb, vec3(2.2));
  float jpPacked = 1.0 - smoothstep(0.25, 1.05, abs(jpA) + jpBreak * 0.9);
  vec3 jpDirt = mix(jpStone * vec3(0.56, 0.56, 0.53), jpEarth * vec3(0.50, 0.48, 0.42), 0.35 + 0.4 * jpPacked);
  // The warm key light turns a brown texture pink, so the soil itself is kept close to grey.
  jpDirt = mix(jpDirt, dot(jpDirt, vec3(0.33)) * vec3(0.98, 1.0, 0.92), 0.6);
  jpDirt *= mix(1.0, 0.62, uPathWet);
  float jpPuddle = smoothstep(0.72 - 0.26 * uPathWet, 0.84 - 0.26 * uPathWet, jpNoise(jpXZ * vec2(0.8, 0.45) + 7.3)) * jpPacked * smoothstep(0.2, 0.6, uPathWet);
  jpDirt *= 1.0 - 0.45 * jpPuddle;
  float jpDirtMask = 1.0 - smoothstep(0.85, 1.75, abs(jpA) + jpBreak * 1.25);
  // Trampled, thinner growth beside the trail, so grass does not start at a line.
  float jpVerge = (1.0 - smoothstep(1.3, 3.6, abs(jpA) + jpBreak * 2.2)) * 0.42;
  float jpGroundMask = max(jpDirtMask, jpVerge);

  // Snow: trodden and slightly grey, with boot prints and stones melting through in places.
  vec2 jpP = vec2(jpA, jpXZ.y);
  float jpH = jpSnowRelief(jpP);
  // Fades with distance, where prints are finer than a pixel and would only shimmer.
  float jpNear = 1.0 - smoothstep(0.05, 0.22, max(length(jpDx), length(jpDz)));
  vec2 jpGrad = vec2(jpSnowRelief(jpP + vec2(0.05, 0.0)) - jpH, jpSnowRelief(jpP + vec2(0.0, 0.05)) - jpH) / 0.05;
  float jpPrint = jpPrints(jpP) * jpNear;
  float jpTrod = 1.0 - smoothstep(0.7, 1.9, abs(jpA) + jpBreak * 0.7);
  // Where the snow has worn thin, single stones stand out of it with a wet, grey edge.
  float jpThaw = smoothstep(0.56, 0.84, jpNoise(jpXZ * vec2(0.5, 0.24) + 19.0) + jpBreak * 0.34) * (1.0 - smoothstep(0.4, 1.2, abs(jpA) + jpBreak * 0.8));
  vec4 jpPebble = jpThaw > 0.02 ? jpPebbles(jpXZ * 4.6, jpThaw * 0.62) : vec4(0.0);
  float jpGravel = mix(jpThaw * 0.16, jpPebble.z, jpNear);
  float jpWetEdge = smoothstep(0.1, 0.8, jpThaw + jpBreak * 0.5) * jpNear;
  // The floor of a print sees less of the sky than the snow around it, and only its blue part.
  vec3 jpSnowCol = mix(vec3(0.27, 0.29, 0.33), diffuseColor.rgb * 0.88, 0.5) * (0.86 + 0.28 * jpNoise(jpP * 2.9)) * mix(vec3(1.0), vec3(0.44, 0.51, 0.62), jpPrint);
  jpSnowCol *= 1.0 - 0.34 * jpWetEdge;
  jpSnowCol = mix(jpSnowCol, jpStone * vec3(0.44, 0.44, 0.45) * (0.35 + 0.7 * jpPebble.w), jpGravel * 0.95);

  jpMask = mix(jpGroundMask, jpTrod * 0.86, jpSnow) * jpEnd;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(jpDirt, jpSnowCol, jpSnow), jpMask);
  jpRough = mix(mix(0.93, 0.5, uPathWet), 0.72, jpSnow);
  jpRough = mix(jpRough, 0.1, jpPuddle * (1.0 - jpSnow));
  jpTilt.xz = -jpGrad * jpSnow * jpNear * jpEnd * (1.0 - smoothstep(1.9, 2.6, abs(jpA))) * (1.0 - 0.9 * jpGravel);
  jpTilt.xz += jpPebble.xy * jpPebble.z * 0.6 * jpSnow * jpNear;
}
`

const PATH_SURFACE_GLSL = /* glsl */ `
roughnessFactor = mix(roughnessFactor, jpRough, jpMask);
normal = normalize(normal + mat3(viewMatrix) * jpTilt);
`

function wearPathInto(material: THREE.MeshStandardMaterial, weatherUniforms: WeatherUniforms) {
  const splat = material.onBeforeCompile.bind(material)
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => `${key}-path`
  material.onBeforeCompile = (shader, renderer) => {
    splat(shader, renderer)
    shader.uniforms.uPathWet = weatherUniforms.uWetness
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAcross;\nvarying float vJAcross;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvJAcross = aAcross;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PATH_HELPERS_GLSL}\nvoid main() {`)
      // After the ground colour and before lighting: only names three itself defines are written to.
      .replace('#include <color_fragment>', `${PATH_COLOR_GLSL.replaceAll('PATH_END', PATH_END.toFixed(1))}\n#include <color_fragment>`)
      .replace('#include <lights_physical_fragment>', `${PATH_SURFACE_GLSL}\n#include <lights_physical_fragment>`)
  }
}

// The trail fades out in the cloud basin past the final summit instead of striping the far face.
const PATH_END = (LAST_STOP + 0.85) * STEP

// Up to the first depth no camera sees any land past the second one (checked in the tests).
export const VALLEY_UNTIL = depthOf(2.4)
export const HIDDEN_FROM_VALLEY = depthOf(LAST_STOP + 0.15)

export function buildLand(
  _light: boolean, // phones and desktops share one grid, so everything stands on the same ground
  splatMaps: TerrainSplatMaps,
  fogUniforms: HeightFogUniforms,
  weatherUniforms: WeatherUniforms,
) {
  const { rows, columns, rowZ, rowPathX, offsets, heights } = getLandGrid()
  const vertCount = rows * columns
  const positions = new Float32Array(vertCount * 3)
  const across = new Float32Array(vertCount)
  for (let row = 0; row < rows; row++) {
    const next = Math.min(row + 1, rows - 1)
    const before = Math.max(row - 1, 0)
    // Distance measured square to the trail, so it keeps its width in the bends.
    const square = Math.cos(Math.atan2(rowPathX[next] - rowPathX[before], rowZ[before] - rowZ[next]))
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column
      positions[i * 3] = rowPathX[row] + offsets[column]
      positions[i * 3 + 1] = heights[i]
      positions[i * 3 + 2] = rowZ[row]
      across[i] = offsets[column] * square
    }
  }

  const rowIndices = (columns - 1) * 6
  const indices = new Uint32Array((rows - 1) * rowIndices)
  let at = 0
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column
      const c = a + columns
      indices[at++] = a
      indices[at++] = a + 1
      indices[at++] = c
      indices[at++] = a + 1
      indices[at++] = c + 1
      indices[at++] = c
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()

  const normals = geometry.getAttribute('normal').array
  const biomeWeights = new Uint8Array(vertCount * 4)
  for (let row = 0; row < rows; row++) {
    const pathY = heights[row * columns + (columns - 1) / 2]
    const drop = snowDrop(rowZ[row])
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column
      const x = positions[i * 3]
      const y = heights[i]
      const z = rowZ[row]
      const steep = 1 - Math.max(0, Math.min(1, normals[i * 3 + 1]))
      const above = y - pathY
      const wRock = smoothstep(0.16, 0.45, steep + smoothstep(13, 36, above) * 0.42 + smoothstep(30, 56, y) * 0.28)
      let wSnow = 1 - smoothstep(0.4, 0.72, steep)
      // The noise only matters around the snow line.
      const snowBase = y + drop + (1 - steep) * 9
      if (snowBase <= 19) wSnow = 0
      else if (snowBase < 54) wSnow *= smoothstep(34, 54, snowBase + ridges(x * 0.085, z * 0.085) * 15)
      const wForest = Math.max(0.02, 1 - Math.max(wRock, wSnow) * 0.92)
      const scale = 255 / (wForest + wRock + wSnow)
      biomeWeights[i * 4] = wForest * scale
      biomeWeights[i * 4 + 1] = wRock * scale
      biomeWeights[i * 4 + 2] = wSnow * scale
      biomeWeights[i * 4 + 3] = (drop / SNOW_DROP) * 255
    }
  }
  geometry.setAttribute('aBiomeWeights', new THREE.BufferAttribute(biomeWeights, 4, true))

  const material = createTerrainSplatMaterial(splatMaps, fogUniforms, weatherUniforms)
  wearPathInto(material, weatherUniforms)
  const landMesh = new THREE.Mesh(geometry, material)
  const hiddenFrom = rowZ.findIndex((z) => z < HIDDEN_FROM_VALLEY)
  landMesh.receiveShadow = true
  // Rows run from the valley to the peaks, the way the camera walks: skip the ones behind it.
  landMesh.onBeforeRender = (_renderer, _scene, camera) => {
    const behind = Math.floor((rowZ[0] - camera.position.z - 14) / (rowZ[0] - rowZ[1]))
    const skip = Math.max(0, Math.min(rows - 2, behind)) * rowIndices
    // From the valley the land past the summit is hidden by the slopes in between.
    const until = camera.position.z > VALLEY_UNTIL ? hiddenFrom : rows - 1
    geometry.setDrawRange(skip, until * rowIndices - skip)
  }
  return landMesh
}

// Half the length of a log step.
const STEP_REACH = 1.15

// Weathered log steps staked across the steeper stretches, all in one draw call.
export function buildTrailSteps(light: boolean, plankMaps: PbrMapSet, fogUniforms: HeightFogUniforms) {
  const tint = (geometry: THREE.BufferGeometry, color: string): GeoPart => {
    const part = extractGeoPart(geometry)
    const { r, g, b } = new THREE.Color(color)
    part.colors = part.positions.map((_, i) => [r, g, b][i % 3])
    geometry.dispose()
    return part
  }
  const log = new THREE.CylinderGeometry(0.15, 0.17, STEP_REACH * 2, 7, 3)
  const spots = log.getAttribute('position')
  const rng = makeRng(83)
  // Slightly crooked: nothing cut in the forest is a perfect cylinder.
  const bends = Array.from({ length: 4 }, () => (rng() - 0.5) * 0.03)
  for (let i = 0; i < spots.count; i++) {
    const bend = bends[Math.round(((spots.getY(i) + STEP_REACH) / (STEP_REACH * 2)) * 3)]
    spots.setX(i, spots.getX(i) + bend)
    spots.setZ(i, spots.getZ(i) + bend * 0.7)
  }
  // Turned so the grain runs along the log instead of ringing it.
  const grain = log.getAttribute('uv')
  for (let i = 0; i < grain.count; i++) grain.setXY(i, grain.getY(i), grain.getX(i) * 0.5)
  log.rotateZ(Math.PI / 2)
  log.computeVertexNormals()
  const parts = [tint(log, '#b39a82')]
  // Darker towards the ground: without that shade a log looks laid over the trail, not dug into it.
  const [shade, wood] = [parts[0].colors!, parts[0].positions]
  for (let i = 0; i < shade.length; i++) shade[i] *= 0.3 + 0.7 * smoothstep(-0.06, 0.13, wood[i - (i % 3) + 1])
  for (const side of [-0.86, 0.9]) {
    parts.push(tint(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 5).translate(side, 0, -0.2), '#6b5443'))
  }
  const material = new THREE.MeshStandardMaterial({
    map: plankMaps.map,
    normalMap: plankMaps.normalMap,
    roughnessMap: plankMaps.armMap,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
  })
  applyHeightFog(material, fogUniforms, 'journey-step-fog')

  const place = new THREE.Object3D()
  const matrices: THREE.Matrix4[] = []
  const ranges: [number, number][] = [
    [1.8, 3.3],
    [5.2, 6.05],
  ]
  for (const [start, end] of ranges) {
    for (let i = 0; i < 13; i++) {
      const s = start + (i / 12) * (end - start) + (rng() - 0.5) * 0.03
      const [pathX, y, z] = pathPoint(s)
      // Above this the snow has them buried.
      if (y > 21) continue
      const [nextX, , nextZ] = pathPoint(s + 0.02)
      const x = pathX + (rng() - 0.5) * 0.3
      const yaw = Math.atan2(nextX - pathX, nextZ - z) + (rng() - 0.5) * 0.36
      const scale = 0.88 + rng() * 0.24
      // Laid along the ground under it, or one end hangs in the air and the other sinks to a point.
      const reachX = Math.cos(yaw) * STEP_REACH * scale
      const reachZ = -Math.sin(yaw) * STEP_REACH * scale
      const left = visualLandHeight(x - reachX, z - reachZ)
      const right = visualLandHeight(x + reachX, z + reachZ)
      const middle = visualLandHeight(x, z)
      // A hump or a hollow of the trail cannot be spanned by a straight log.
      if (Math.abs((left + right) / 2 - middle) > 0.08) continue
      place.position.set(x, (left + right + middle) / 3 - 0.035, z)
      place.rotation.set(0, yaw, Math.atan2(right - left, STEP_REACH * scale * 2))
      place.scale.setScalar(scale)
      place.updateMatrix()
      matrices.push(place.matrix.clone())
    }
  }
  const steps = new THREE.InstancedMesh(mergeParts(parts), material, matrices.length)
  matrices.forEach((matrix, i) => steps.setMatrixAt(i, matrix))
  steps.castShadow = !light
  steps.receiveShadow = true
  return steps
}
