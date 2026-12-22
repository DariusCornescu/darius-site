// Wind for the 3D Carpathian journey on /about: its strength and heading, the meadow it combs,
// valley mist, snow blown along the ground and needles torn off the trees.

import * as THREE from 'three'
import { applyHeightFog, type HeightFogUniforms, type WindUniforms } from './journeyShaders.ts'
import { landHeight, pathPoint, ridges, smoothstep, stopAt } from './journeyTerrain.ts'
import { makeRng, visualLandHeight } from './journeyKit.ts'

export type WindState = {
  windStrength: number
  gustStrength: number
  windDirX: number
  windDirZ: number
}

export type WindEffects = {
  group: THREE.Group
  update: (
    dt: number,
    clock: number,
    cameraPos: THREE.Vector3,
    progress: number,
    storm: number,
    saddle: number,
    summitClear: number,
    windDirX: number,
    windDirZ: number,
    gustStrength: number,
    fogColor: THREE.Color,
    sunColor: THREE.Color,
  ) => void
  dispose: () => void
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const bump = (center: number, width: number, x: number) => {
  const d = (x - center) / width
  return Math.exp(-(d * d))
}

export function createWindUniforms(): Required<WindUniforms> {
  return {
    uTime: { value: 0 },
    uWind: { value: 1 },
    uWindDir: { value: new THREE.Vector2(0.88, 0.47).normalize() },
    uGust: { value: 1 },
  }
}

export function computeWindState(progress: number, clock: number): WindState {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 7)
  const t = Number.isFinite(clock) ? clock : 0

  const storm = bump(3, 0.58, p)
  const saddle = bump(5, 0.72, p)
  const ridge = smoothstep(5.4, 7.0, p)

  const gustOsc =
    0.5 +
    0.5 *
      (Math.sin(t * 0.58) * 0.55 +
        Math.sin(t * 1.23 + 1.4) * 0.3 +
        Math.sin(t * 2.11 + 0.6) * 0.15)

  const windBase = 0.78 + storm * 1.48 + saddle * 0.24 + ridge * 0.68
  const windSwing = 0.26 + storm * 0.76 + ridge * 0.26
  const windStrength = clamp(windBase + (gustOsc - 0.5) * windSwing, 0.55, 2.9)

  const gustBase = 0.58 + storm * 0.84 + saddle * 0.18 + ridge * 0.36
  const gustSwing = 0.32 + storm * 0.52 + ridge * 0.22
  const gustStrength = clamp(gustBase + (gustOsc - 0.5) * gustSwing, 0.4, 1.8)

  const angle = 0.49 + storm * 0.36 - ridge * 0.2 + Math.sin(t * 0.17) * 0.14 + Math.sin(t * 0.071 + 1.2) * 0.09
  const rawX = Math.cos(angle)
  const rawZ = Math.sin(angle)
  const len = Math.hypot(rawX, rawZ) || 1

  return {
    windStrength,
    gustStrength,
    windDirX: rawX / len,
    windDirZ: rawZ / len,
  }
}

// ---------- Wind-swept alpine meadow grass field ----------

// The field is a set of tufts that travels with the camera: each tuft lives in a square cell that
// wraps around the view, so the density is spent where the lens can resolve it. Heights and
// growing conditions come from one small baked map.
const MEADOW = { x0: -50, z0: 24, step: 1.6, columns: 64, rows: 240 }

// `ground` holds r: height, g: how well grass grows, b: distance from the path (signed), a: dryness.
// `lie` holds the slope of the land in x and z, so blades are lit like the ground under them.
function bakeMeadowMaps() {
  const { x0, z0, step, columns, rows } = MEADOW
  const data = new Uint16Array(columns * rows * 4)
  const slopes = new Uint16Array(columns * rows * 2)
  const heights = new Float32Array(columns * rows)
  const half = THREE.DataUtils.toHalfFloat
  for (let i = 0; i < heights.length; i++) {
    heights[i] = visualLandHeight(x0 + (i % columns) * step, z0 - Math.floor(i / columns) * step)
  }
  for (let row = 0; row < rows; row++) {
    const z = z0 - row * step
    const s = stopAt(z)
    const pathX = pathPoint(s)[0]
    for (let column = 0; column < columns; column++) {
      const x = x0 + column * step
      const lateral = x - pathX
      const cell = row * columns + column
      const index = cell * 4
      const y = heights[cell]
      const slopeX = (heights[column < columns - 1 ? cell + 1 : cell] - heights[column > 0 ? cell - 1 : cell]) / (2 * step)
      const slopeZ = (heights[row > 0 ? cell - columns : cell] - heights[row < rows - 1 ? cell + columns : cell]) / (2 * step)
      const slope = Math.hypot(slopeX, slopeZ)
      const level = 1 / Math.hypot(1, slope)
      const snow = smoothstep(34, 54, y + ridges(x * 0.085, z * 0.085) * 15 + level * 9)
      const onChaletPad = s > 1.12 && s < 1.46 && lateral > 3.6 && lateral < 14.8
      const grow =
        (1 - smoothstep(0.42, 0.78, slope)) *
        (1 - smoothstep(0.12, 0.42, snow)) *
        (1 - smoothstep(19, 28, y) * 0.75) *
        (1 - smoothstep(27, 35, Math.abs(lateral))) *
        (1 - smoothstep(5.2, 5.6, s)) *
        (onChaletPad ? 0 : 1)
      const patch = ridges(x * 0.031 + 5.3, z * 0.031 - 2.1) * 0.65 + ridges(x * 0.11, z * 0.11 + 7.7) * 0.35
      const dry = Math.min(1, smoothstep(0.38, 0.86, patch) * 0.8 + smoothstep(11, 25, y) * 0.55)
      data[index] = half(y)
      data[index + 1] = half(grow)
      data[index + 2] = half(lateral)
      data[index + 3] = half(dry)
      slopes[index / 2] = half(slopeX)
      slopes[index / 2 + 1] = half(slopeZ)
    }
  }
  const smooth = (texture: THREE.DataTexture) => {
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
  }
  return {
    ground: smooth(new THREE.DataTexture(data, columns, rows, THREE.RGBAFormat, THREE.HalfFloatType)),
    lie: smooth(new THREE.DataTexture(slopes, columns, rows, THREE.RGFormat, THREE.HalfFloatType)),
  }
}

const BLADES = 7

// One tuft. `position` holds blade space (side, 0..1 along the blade, 0), the shader does the rest.
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const rng = makeRng(311)
  const positions: number[] = []
  const normals: number[] = []
  const tips: number[] = []
  const roots: number[] = []
  const shapes: number[] = []
  const indices: number[] = []
  for (let blade = 0; blade < BLADES; blade++) {
    const base = positions.length / 3
    const around = (blade / BLADES) * Math.PI * 2 + rng() * 0.8
    const reach = Math.sqrt((blade + 0.4) / BLADES)
    // The last blade is a flowering stalk: taller and thinner, it only shows on dry ground.
    const stalk = blade === BLADES - 1 ? 1 : 0
    const root = [Math.cos(around) * reach, Math.sin(around) * reach, around + (rng() - 0.5) * 2.4]
    const shape = [stalk ? 0.56 : 0.24 + rng() * 0.2, stalk ? 0.14 : 0.35 + rng() * 0.7, rng(), stalk]
    const rows: [number, number][] = [
      [1, 0],
      [0.78, 0.5],
    ]
    for (const [width, along] of rows) {
      for (const side of [-1, 1]) {
        positions.push(side * width, along, 0)
        tips.push(along)
      }
    }
    positions.push(0, 1, 0)
    tips.push(1)
    for (let k = 0; k < 5; k++) {
      normals.push(0, 1, 0)
      roots.push(root[0], root[1], root[2])
      shapes.push(shape[0], shape[1], shape[2], shape[3])
    }
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('aBladeTip', new THREE.Float32BufferAttribute(tips, 1))
  geo.setAttribute('aRoot', new THREE.Float32BufferAttribute(roots, 3))
  geo.setAttribute('aShape', new THREE.Float32BufferAttribute(shapes, 4))
  geo.setIndex(indices)
  return geo
}

export function buildWindGrassField(
  light: boolean,
  fogUniforms: HeightFogUniforms,
  windUniforms: Required<WindUniforms>,
): THREE.Group {
  const group = new THREE.Group()
  // [cell size, tufts in it, tuft radius]: dense by the lens, broad and sparse in the distance.
  const rings: [number, number, number][] = light
    ? [
        [22, 1900, 0.34],
        [44, 1200, 0.56],
        [80, 600, 0.9],
      ]
    : [
        [25, 5000, 0.32],
        [48, 3300, 0.54],
        [90, 1700, 0.95],
      ]
  const count = rings.reduce((sum, ring) => sum + ring[1], 0)
  const geometry = buildGrassTuftGeometry()
  const meadow = bakeMeadowMaps()

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
  })
  material.addEventListener('dispose', () => {
    meadow.ground.dispose()
    meadow.lie.dispose()
  })

  applyHeightFog(material, fogUniforms, 'journey-wind-grass-v2', (shader) => {
    // Dedicated vertex uniform names avoid colliding with fragment fogUniforms.uTime.
    shader.uniforms.uWindTime = windUniforms.uTime
    shader.uniforms.uWind = windUniforms.uWind
    shader.uniforms.uWindDir = windUniforms.uWindDir
    shader.uniforms.uWindGust = windUniforms.uGust
    shader.uniforms.uMeadow = { value: meadow.ground }
    shader.uniforms.uMeadowLie = { value: meadow.lie }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aBladeTip;
attribute vec3 aRoot;
attribute vec4 aShape;
attribute vec4 aTuft;
uniform sampler2D uMeadow;
uniform sampler2D uMeadowLie;
uniform float uWindTime;
uniform float uWind;
uniform vec2 uWindDir;
uniform float uWindGust;
varying vec3 vGrassCol;
varying float vTipFactor;
varying vec3 vGrassNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `
        // Wrap the tuft's cell around the ground ahead of the lens.
        float jCell = aTuft.z;
        vec2 jSeed = instanceMatrix[3].xz;
        vec2 jAhead = normalize(vec2(-viewMatrix[0][2], -viewMatrix[2][2]) + vec2(0.0, -0.0001));
        vec2 jCentre = cameraPosition.xz + jAhead * (jCell * 0.5 + 2.0);
        vec2 jTuft = jCentre + mod(jSeed - jCentre + jCell * 0.5, jCell) - jCell * 0.5;
        float jTc = cos(aTuft.x);
        float jTs = sin(aTuft.x);
        vec2 jRoot = jTuft + mat2(jTc, jTs, -jTs, jTc) * aRoot.xy * aTuft.w;

        vec2 jMapUv = vec2(
          (jRoot.x - ${MEADOW.x0.toFixed(1)}) / ${(MEADOW.step * MEADOW.columns).toFixed(1)} + ${(0.5 / MEADOW.columns).toFixed(6)},
          (${MEADOW.z0.toFixed(1)} - jRoot.y) / ${(MEADOW.step * MEADOW.rows).toFixed(1)} + ${(0.5 / MEADOW.rows).toFixed(6)});
        vec4 jGround = textureLod(uMeadow, jMapUv, 0.0);
        vec2 jLie = textureLod(uMeadowLie, jMapUv, 0.0).xy;
        vGrassNormal = (viewMatrix * vec4(-jLie.x, 1.0, -jLie.y, 0.0)).xyz;
        float jRnd = fract(aShape.z + aTuft.y);
        float jDry = clamp(jGround.w + (jRnd - 0.5) * 0.3, 0.0, 1.0);
        float jSide = abs(jGround.z);

        // Trodden short beside the path, thinning out blade by blade where little grows.
        float jGrow = jGround.y * smoothstep(1.15, 2.3, jSide - (jRnd - 0.5) * 0.9);
        jGrow = smoothstep(0.0, 0.3, jGrow - aTuft.y * 0.62);
        jGrow *= mix(0.45, 1.0, smoothstep(1.4, 4.4, jSide)) * mix(1.0, step(0.52, jDry), aShape.w);
        vec2 jFromCentre = abs(jTuft - jCentre) / jCell;
        jGrow *= 1.0 - smoothstep(0.38, 0.5, max(jFromCentre.x, jFromCentre.y));
        float jLen = aShape.x * (0.75 + 0.6 * fract(aTuft.y * 7.31)) * jGrow;

        // Gust fronts roll through the meadow along a fixed heading; the lean follows the live wind.
        float jFront = dot(jRoot, vec2(0.88, 0.47)) * 0.16 - uWindTime * 1.5 + jGround.w * 2.2;
        float jGust = 0.5 + 0.5 * sin(jFront) * (0.75 + 0.25 * sin(jFront * 0.37 + jRoot.x * 0.06));
        float jFlutter = sin(uWindTime * 5.2 + jRnd * 19.0) * 0.07 * (0.4 + jGust);
        float jYaw = aRoot.z + aTuft.x;
        vec2 jFwd = vec2(sin(jYaw), cos(jYaw));
        vec2 jLean = jFwd * aShape.y + uWindDir * ((0.08 + 0.42 * jGust * uWindGust + jFlutter) * uWind);
        float jLeanLen = length(jLean);
        jLean *= min(1.0, 1.15 / max(jLeanLen, 0.001));

        // A blade never gets thinner than about a pixel, or it would sparkle in the distance.
        float jDistCam = distance(cameraPosition.xz, jRoot);
        float jHalfW = max(mix(0.0175, 0.007, aShape.w), jDistCam * 0.0009) * smoothstep(0.0, 0.05, jLen);
        float jT = aBladeTip;
        vec2 jXZ = jRoot + vec2(jFwd.y, -jFwd.x) * position.x * jHalfW + jLean * jLen * jT * jT;
        float jY = jGround.x - 0.035 + jLen * jT * (1.0 - 0.34 * min(jLeanLen, 1.15) * jT);
        vec3 transformed = vec3(jXZ.x - jSeed.x, jY, jXZ.y - jSeed.y);

        vec3 jFresh = mix(vec3(0.088, 0.122, 0.034), vec3(0.175, 0.190, 0.062), jRnd);
        vec3 jHay = mix(vec3(0.210, 0.172, 0.072), vec3(0.290, 0.232, 0.112), jRnd);
        vGrassCol = mix(jFresh, jHay, clamp(jDry * 0.62 + aShape.w * 0.4 + jT * jDry * 0.25, 0.0, 1.0));
        vGrassCol *= mix(0.42, 1.1, smoothstep(0.0, 0.7, jT)) * (0.9 + 0.22 * jGust * jT);
        vTipFactor = jT;`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGrassCol;\nvarying float vTipFactor;\nvarying vec3 vGrassNormal;`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vGrassCol;')
      .replace(
        '#include <normal_fragment_begin>',
        `// Lit like the ground it grows from, whichever way the blade faces.
        vec3 normal = normalize(vGrassNormal);
        vec3 nonPerturbedNormal = normal;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `{
          float jSss = pow(clamp(dot(normalize(vJWorldPos - cameraPosition), uSunDir), 0.0, 1.0), 3.0);
          gl_FragColor.rgb += diffuseColor.rgb * uSunScatterColor * jSss * 0.42 * vTipFactor;
        }\n#include <dithering_fragment>`,
      )
  })

  const rng = makeRng(409)
  const tufts = new Float32Array(count * 4)
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  const matrix = new THREE.Matrix4()
  let placed = 0
  for (const [cell, amount, radius] of rings) {
    for (let i = 0; i < amount; i++) {
      matrix.makeTranslation(rng() * cell, 0, rng() * cell)
      mesh.setMatrixAt(placed, matrix)
      tufts.set([rng() * Math.PI * 2, rng(), cell, radius * (0.75 + rng() * 0.5)], placed * 4)
      placed++
    }
  }
  geometry.setAttribute('aTuft', new THREE.InstancedBufferAttribute(tufts, 4))

  group.add(mesh)
  return group
}

// ---------- Valley mist, blown snow and wind-borne needles ----------

// Upright cards carry the mist; the last zone is one sheet draped over the snow for the spindrift.
function buildMistGeometry(light: boolean): THREE.BufferGeometry {
  const rng = makeRng(917)
  const zones: { start: number; end: number; count: number; zoneId: number; lift: number; width: [number, number]; height: [number, number]; opacity: [number, number] }[] = [
    { start: 0.25, end: 1.75, count: light ? 4 : 7, zoneId: 0, lift: 1.4, width: [30, 50], height: [3.2, 5.2], opacity: [0.13, 0.22] },
    { start: 2.5, end: 3.7, count: light ? 3 : 6, zoneId: 1, lift: 2.6, width: [32, 52], height: [4.2, 7.2], opacity: [0.16, 0.27] },
    { start: 4.5, end: 5.6, count: light ? 3 : 6, zoneId: 2, lift: 2.2, width: [32, 50], height: [4.2, 7.4], opacity: [0.17, 0.29] },
  ]

  const positions: number[] = []
  const uvs: number[] = []
  const metas: number[] = []
  const indices: number[] = []
  const segs = 10

  for (const zone of zones) {
    for (let i = 0; i < zone.count; i++) {
      const s = zone.start + ((i + rng() * 0.72) / zone.count) * (zone.end - zone.start)
      const [px, , pz] = pathPoint(s)
      const cx = px + (rng() - 0.5) * 34
      const cz = pz + (rng() - 0.5) * 14
      const width = zone.width[0] + rng() * (zone.width[1] - zone.width[0])
      const height = zone.height[0] + rng() * (zone.height[1] - zone.height[0])
      const angle = (rng() - 0.5) * 0.65
      const dirX = Math.cos(angle)
      const dirZ = Math.sin(angle)
      const curve = (rng() - 0.5) * 6.5
      const lift = zone.lift + rng() * 3.8
      const phase = rng() * 20
      const speed = 0.26 + rng() * 0.34
      const opacity = zone.opacity[0] + rng() * (zone.opacity[1] - zone.opacity[0])

      const base = positions.length / 3
      for (let k = 0; k <= segs; k++) {
        const u = k / segs
        const t = (u - 0.5) * width
        const arch = Math.sin(u * Math.PI) * curve
        const x = cx + dirX * t - dirZ * arch
        const z = cz + dirZ * t + dirX * arch
        const y = landHeight(x, z) + lift * (0.65 + 0.35 * Math.sin(u * Math.PI))
        positions.push(x, y, z, x, y + height, z)
        uvs.push(u, 0, u, 1)
        metas.push(phase, speed, opacity, zone.zoneId, phase, speed, opacity, zone.zoneId)
      }
      for (let k = 0; k < segs; k++) {
        const a = base + k * 2
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
  }

  const rows = light ? 34 : 52
  const columns = light ? 14 : 22
  const base = positions.length / 3
  for (let row = 0; row <= rows; row++) {
    const v = row / rows
    const [px, , z] = pathPoint(5.55 + v * 1.95)
    for (let column = 0; column <= columns; column++) {
      const u = column / columns
      const x = px + (u - 0.5) * 48
      positions.push(x, visualLandHeight(x, z) + 0.05, z)
      uvs.push(u, v)
      metas.push(0, 1, 0.5, 3)
      if (row < rows && column < columns) {
        const a = base + row * (columns + 1) + column
        const c = a + columns + 1
        indices.push(a, a + 1, c, a + 1, c + 1, c)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aRibbonMeta', new THREE.Float32BufferAttribute(metas, 4))
  geo.setIndex(indices)
  return geo
}

// Box that needles wrap around in, centred on the camera.
const NEEDLE_BOX = [34, 14, 36] as const

function buildNeedleGeometry(count: number): THREE.InstancedBufferGeometry {
  const geo = new THREE.InstancedBufferGeometry()
  geo.instanceCount = count
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0, 0.008, 0.006, 0, -0.008, 0.005, 0.05, 0, -0.004], 3))
  geo.setIndex([0, 2, 1, 1, 2, 3])
  const rng = makeRng(1237)
  const seeds = new Float32Array(count * 4)
  const traits = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    seeds.set([rng() * NEEDLE_BOX[0], rng() * NEEDLE_BOX[1], rng() * NEEDLE_BOX[2], rng() * Math.PI * 2], i * 4)
    traits.set([0.7 + rng() * 0.6, rng(), 0.7 + rng() * 0.7, 0.45 + rng() * 1.15], i * 4)
  }
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
  geo.setAttribute('aTrait', new THREE.InstancedBufferAttribute(traits, 4))
  return geo
}

export function buildWindEffects(
  light: boolean,
  fogUniforms: HeightFogUniforms,
  windUniforms: Required<WindUniforms>,
): WindEffects {
  const group = new THREE.Group()

  const mistGeo = buildMistGeometry(light)
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    // The snow sheet lies almost on the ground, or it would cut stones like a water line. The
    // offset keeps the finer land mesh from poking through it.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -150,
    uniforms: {
      uTime: windUniforms.uTime,
      uFogColor: { value: fogUniforms.uFogColor.value.clone() },
      uSunColor: { value: fogUniforms.uSunScatterColor.value.clone() },
      uSunDir: fogUniforms.uSunDir,
      uStorm: { value: 0 },
      uSaddle: { value: 0 },
      uSummitClear: { value: 0 },
      uGust: windUniforms.uGust,
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRibbonMeta;
      uniform float uStorm;
      uniform float uSaddle;
      uniform float uGust;
      varying vec2 vUv;
      varying vec4 vMeta;
      varying vec3 vWPos;
      varying float vFade;
      void main() {
        vUv = uv;
        vMeta = aRibbonMeta;
        vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
        float camDist = distance(vWPos, cameraPosition);
        float zone = aRibbonMeta.w;
        float boost = 1.0;
        // Near the lens the sheet would paint a pale, level band across the foot of every stone.
        if (zone > 2.5) boost = smoothstep(16.0, 38.0, camDist) * (1.0 - smoothstep(55.0, 100.0, camDist));
        else if (zone > 1.5) boost = 0.72 + uSaddle * 0.68;
        else if (zone > 0.5) boost = 0.65 + uStorm * 0.65;
        vFade = aRibbonMeta.z * boost * (0.85 + 0.15 * uGust) * smoothstep(5.0, 22.0, camDist);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSummitClear;
      varying vec2 vUv;
      varying vec4 vMeta;
      varying vec3 vWPos;
      varying float vFade;

      float jRHash(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x * 97.0);
      }
      float jRNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(jRHash(i), jRHash(i + vec2(1.0, 0.0)), f.x),
          mix(jRHash(i + vec2(0.0, 1.0)), jRHash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 edge = smoothstep(vec2(0.0), vec2(0.26, 0.34), vUv) * (1.0 - smoothstep(vec2(0.74, 0.62), vec2(1.0), vUv));
        float density;
        if (vMeta.w > 2.5) {
          // Blown snow hugging the ground: broad gust fronts, softly combed along the wind.
          vec2 p = vec2(dot(vWPos.xz, vec2(0.94, 0.34)), dot(vWPos.xz, vec2(-0.34, 0.94)));
          p.y += sin(p.x * 0.09 + uTime * 0.2) * 1.4;
          float front = jRNoise(vec2(p.x * 0.055 - uTime * 0.34, p.y * 0.075));
          float veil = jRNoise(vec2(p.x * 0.17 - uTime * 1.25, p.y * 0.42)) * 0.65
            + jRNoise(vec2(p.x * 0.42 - uTime * 2.3, p.y * 0.95 + 9.0)) * 0.35;
          density = smoothstep(0.34, 0.86, front) * (0.25 + 0.75 * smoothstep(0.2, 0.85, veil));
          edge.y = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        } else {
          vec2 p = vec2(vUv.x * 3.8 - uTime * vMeta.y + vMeta.x, vUv.y * 1.9 + sin(vMeta.x + uTime * 0.14) * 0.35);
          float n = jRNoise(p) * 0.6 + jRNoise(p * vec2(2.3, 1.9) - vec2(uTime * vMeta.y * 0.6, 3.1)) * 0.4;
          density = smoothstep(0.2, 0.86, n);
        }
        float alpha = min(vFade * density * edge.x * edge.y, 0.34);
        if (alpha < 0.004) discard;

        float mie = pow(max(dot(normalize(vWPos - cameraPosition), uSunDir), 0.0), 4.0);
        vec3 tint = mix(uFogColor, uSunColor, mie * 0.46 + 0.08 * uSummitClear);
        // Mist is mostly grey: warm light on it reads as pink smoke otherwise.
        tint = mix(vec3(dot(tint, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.0, 1.0, 1.04), tint, 0.4);
        if (vMeta.w > 2.5) tint = mix(tint, vec3(0.86, 0.89, 0.96), 0.62);
        gl_FragColor = vec4(tint, alpha);
      }
    `,
  })
  const mistMesh = new THREE.Mesh(mistGeo, mistMat)
  mistMesh.frustumCulled = false
  mistMesh.renderOrder = 4
  group.add(mistMesh)

  // Needles and leaf scraps torn off the trees; gone by the snow line. All motion is in the shader.
  const needleGeo = buildNeedleGeometry(light ? 60 : 150)
  const drift = new THREE.Vector2()
  const needleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: windUniforms.uTime,
      uDrift: { value: drift },
      uOpacity: { value: 0.6 },
      uFogColor: { value: fogUniforms.uFogColor.value.clone() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      attribute vec4 aTrait;
      uniform float uTime;
      uniform vec2 uDrift;
      varying float vKind;
      varying float vCamFade;
      void main() {
        vKind = aTrait.y;
        float ph = aSeed.w;
        vec3 at = aSeed.xyz;
        at.xz += uDrift * aTrait.x;
        at.x += sin(uTime * aTrait.w + ph) * 1.1;
        at.z += cos(uTime * aTrait.w * 0.83 + ph) * 1.1;
        at.y += cos(uTime * aTrait.w * 0.72 + ph * 1.3) * 0.9 - uTime * (0.35 + aTrait.y * 0.3);
        vec3 box = vec3(${NEEDLE_BOX.map((side) => side.toFixed(1)).join(', ')});
        at = cameraPosition + mod(at - cameraPosition + box * 0.5, box) - box * 0.5;

        float a = uTime * (1.2 + aTrait.w * 2.0) + ph;
        float b = uTime * (0.9 + aTrait.y * 2.4) + ph * 0.7;
        vec3 p = position * aTrait.z;
        p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
        p.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xz;
        float d = distance(at, cameraPosition);
        vCamFade = smoothstep(2.0, 5.0, d) * (1.0 - smoothstep(11.0, 17.0, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uFogColor;
      varying float vKind;
      varying float vCamFade;
      void main() {
        vec3 organic = mix(vec3(0.055, 0.07, 0.03), vec3(0.17, 0.09, 0.04), smoothstep(0.42, 0.85, vKind));
        gl_FragColor = vec4(mix(organic, uFogColor, 0.2), uOpacity * vCamFade);
      }
    `,
  })
  const needleMesh = new THREE.Mesh(needleGeo, needleMat)
  needleMesh.frustumCulled = false
  needleMesh.renderOrder = 5
  group.add(needleMesh)

  return {
    group,
    update(dt, _clock, _cameraPos, progress, storm, saddle, summitClear, windDirX, windDirZ, gustStrength, fogColor, sunColor) {
      const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0
      const safeGust = Number.isFinite(gustStrength) ? clamp(gustStrength, 0.4, 2.2) : 1
      const at = Number.isFinite(progress) ? progress : 0

      mistMat.uniforms.uFogColor.value.copy(fogColor)
      mistMat.uniforms.uSunColor.value.copy(sunColor)
      mistMat.uniforms.uStorm.value = storm
      mistMat.uniforms.uSaddle.value = saddle
      mistMat.uniforms.uSummitClear.value = summitClear

      // Travel is accumulated as a vector, so a turning wind never drags old distance sideways.
      const travel = safeDt * (4 + safeGust * 3.4 + storm * 6)
      const length = Math.hypot(windDirX, windDirZ) || 1
      drift.x += (windDirX / length) * travel
      drift.y += (windDirZ / length) * travel
      const opacity = (0.34 + storm * 0.36) * (1 - smoothstep(5.1, 5.8, at))
      needleMat.uniforms.uOpacity.value = opacity
      needleMat.uniforms.uFogColor.value.copy(fogColor)
      needleMesh.visible = opacity > 0.02
    },
    dispose() {
      mistGeo.dispose()
      mistMat.dispose()
      needleGeo.dispose()
      needleMat.dispose()
    },
  }
}
