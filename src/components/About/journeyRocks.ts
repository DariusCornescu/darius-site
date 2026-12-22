import * as THREE from 'three'
import { LAST_STOP, pathPoint, ridges, smoothstep, snowDrop, stopAt } from './journeyTerrain.ts'
import type { LoadedModel } from './journeyAssets.ts'
import { applyHeightFog, type HeightFogUniforms } from './journeyShaders.ts'
import { makeRng, visualLandHeight } from './journeyKit.ts'
import { DEER_PLACEMENTS } from './journeyWildlife.ts'

// Scree along the trail and scanned cliff outcrops. Every stone is the same photogrammetry
// scan at two levels of detail; nothing is drawn until that scan has arrived.

// The scans carry far more triangles than a trail stone needs (15-30k each). Vertices that
// fall in the same grid cell are merged; positions are averaged per cell so no cracks open,
// while UVs are averaged per UV island so the scanned texture does not smear across seams.
export function decimateGeometry(source: THREE.BufferGeometry, cells: number): THREE.BufferGeometry {
  const pos = source.getAttribute('position')
  const nor = source.getAttribute('normal')
  const uv = source.getAttribute('uv')
  const index = source.getIndex()
  if (!index || !nor || !uv) return source.clone()

  const island = new Int32Array(pos.count)
  for (let i = 0; i < pos.count; i++) island[i] = i
  const root = (i: number) => {
    while (island[i] !== i) {
      island[i] = island[island[i]]
      i = island[i]
    }
    return i
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = root(index.getX(i))
    island[root(index.getX(i + 1))] = a
    island[root(index.getX(i + 2))] = a
  }

  const cellIds = new Map<number, number>()
  const vertIds = new Map<number, number>()
  const cellSum: number[] = [] // x y z nx ny nz n
  const vertSum: number[] = [] // u v n cell
  const remap = new Uint32Array(pos.count)
  const at = (v: number) => Math.floor(v * cells) + 512
  for (let i = 0; i < pos.count; i++) {
    const key = (at(pos.getX(i)) * 1024 + at(pos.getY(i))) * 1024 + at(pos.getZ(i))
    let cell = cellIds.get(key)
    if (cell === undefined) {
      cell = cellIds.size
      cellIds.set(key, cell)
      cellSum.push(0, 0, 0, 0, 0, 0, 0)
    }
    const c = cell * 7
    cellSum[c] += pos.getX(i)
    cellSum[c + 1] += pos.getY(i)
    cellSum[c + 2] += pos.getZ(i)
    cellSum[c + 3] += nor.getX(i)
    cellSum[c + 4] += nor.getY(i)
    cellSum[c + 5] += nor.getZ(i)
    cellSum[c + 6]++
    const vertKey = cell * pos.count + root(i)
    let vert = vertIds.get(vertKey)
    if (vert === undefined) {
      vert = vertIds.size
      vertIds.set(vertKey, vert)
      vertSum.push(0, 0, 0, cell)
    }
    vertSum[vert * 4] += uv.getX(i)
    vertSum[vert * 4 + 1] += uv.getY(i)
    vertSum[vert * 4 + 2]++
    remap[i] = vert
  }

  const count = vertIds.size
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  for (let v = 0; v < count; v++) {
    const c = vertSum[v * 4 + 3] * 7
    const n = cellSum[c + 6]
    const len = Math.hypot(cellSum[c + 3], cellSum[c + 4], cellSum[c + 5]) || 1
    for (let k = 0; k < 3; k++) {
      positions[v * 3 + k] = cellSum[c + k] / n
      normals[v * 3 + k] = cellSum[c + 3 + k] / len
    }
    uvs[v * 2] = vertSum[v * 4] / vertSum[v * 4 + 2]
    uvs[v * 2 + 1] = vertSum[v * 4 + 1] / vertSum[v * 4 + 2]
  }

  const indices: number[] = []
  const seen = new Set<string>()
  for (let i = 0; i < index.count; i += 3) {
    const a = remap[index.getX(i)]
    const b = remap[index.getX(i + 1)]
    const c = remap[index.getX(i + 2)]
    const ca = vertSum[a * 4 + 3]
    const cb = vertSum[b * 4 + 3]
    const cc = vertSum[c * 4 + 3]
    if (ca === cb || cb === cc || ca === cc) continue
    const first = Math.min(ca, cb, cc)
    const key = first === ca ? `${ca},${cb},${cc}` : first === cb ? `${cb},${cc},${ca}` : `${cc},${ca},${cb}`
    if (seen.has(key)) continue
    seen.add(key)
    indices.push(a, b, c)
  }

  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  out.setIndex(indices)
  return out
}

// How white the ground is here, following the snow weights of the terrain so a stone never
// wears snow on a green slope or stays bare in a white one.
function snowAt(x: number, height: number, z: number): number {
  const y = height + snowDrop(z)
  const weight = smoothstep(34, 54, y + ridges(x * 0.085, z * 0.085) * 15 + 8)
  const altitude = smoothstep(31, 43, y)
  return smoothstep(0.14, 0.4, weight * (0.45 + 0.55 * altitude) + altitude * 0.55)
}

type Ground = { y: number; dx: number; dz: number }

function groundAt(x: number, z: number, reach: number): Ground {
  return {
    y: visualLandHeight(x, z),
    dx: (visualLandHeight(x + reach, z) - visualLandHeight(x - reach, z)) / (reach * 2),
    dz: (visualLandHeight(x, z + reach) - visualLandHeight(x, z - reach)) / (reach * 2),
  }
}

// One shader for stones and cliffs: greys the brown scans into granite, then lays snow or
// moss on what faces up and banks snow or soil against the foot, so nothing has a cut-out
// edge where it meets the ground. The bank is as deep as the stone is big, higher on the side
// the wind leaves in its lee. Where snow buries the foot the stone is simply not drawn: the real
// snow behind it shows instead, so its colour and light can never differ from the ground.
// aGround = ground height, slope x, slope z, snow.
function dressRockMaterial(mat: THREE.MeshStandardMaterial, fogUniforms: HeightFogUniforms, bankHeight: number) {
  mat.vertexColors = false
  mat.side = THREE.FrontSide
  mat.roughness = 1
  mat.metalness = 0
  applyHeightFog(mat, fogUniforms, 'journey-scanned-rock-v3', (shader) => {
    shader.uniforms.uBank = { value: bankHeight }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aGround;\nvarying vec2 vJGround;\nvarying vec4 vJBank;')
      .replace(
        'vJWorldPos = jWPos.xyz;',
        `vJWorldPos = jWPos.xyz;
        vec2 jFromCentre = jWPos.xz - instanceMatrix[3].xz;
        vJGround = vec2(jWPos.y - aGround.x - dot(aGround.yz, jFromCentre), aGround.w);
        float jSize = length(instanceMatrix[1].xyz);
        float jLee = dot(jFromCentre, vec2(0.88, 0.47)) / max(length(jFromCentre), 0.001);
        // xyz: normal of the ground. w: height of the bank, never so high that it hides the stone.
        vJBank = vec4(normalize(vec3(-aGround.y, 1.0, -aGround.z)), min(jSize * 0.17, 0.62) * (1.0 + 0.75 * jLee));`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vJGround;\nvarying vec4 vJBank;\nuniform float uBank;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 jUpN = inverseTransformDirection(normal, viewMatrix);
          float jLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          vec3 jStone = mix(diffuseColor.rgb, vec3(jLum) * vec3(1.0, 1.0, 0.98), 0.85);
          float jGrain = sin(vJWorldPos.x * 3.7 + sin(vJWorldPos.z * 5.3) * 1.4) * 0.5 + (0.14 - jLum) * 2.4;
          float jAbove = vJGround.x / uBank;
          jStone *= mix(0.42, 1.0, smoothstep(-0.1, 1.9, jAbove));

          float jMoss = smoothstep(0.30, 0.85, jUpN.y + jGrain * 0.3) * (1.0 - vJGround.y) * 0.75;
          jStone = mix(jStone, vec3(0.074, 0.092, 0.034) * (0.75 + jLum * 2.0), jMoss);

          float jCap = smoothstep(0.46, 0.70, jUpN.y + jGrain * 0.22);
          float jFoot = 1.0 - smoothstep(0.05, 0.85, jAbove + jGrain * 0.3);
          // Two sizes of waves along the drift, so it climbs into hollows and leaves corners bare.
          float jWave = sin(vJWorldPos.x * 2.1 + sin(vJWorldPos.z * 2.7) * 1.3) * 0.45
            + sin(vJWorldPos.z * 5.9 + vJWorldPos.x * 4.3) * 0.25 + (0.14 - jLum) * 2.0;
          float jBury = vJGround.x / max(vJBank.w, 0.03) + jWave * 0.6;
          if (vJGround.y > 0.5 && jBury < 0.85) discard;
          // Only a dusting above the snow, or its edge draws a white outline around the stone.
          float jDrift = 0.4 * (1.0 - smoothstep(0.85, 1.2, jBury));
          float jSnow = max(jCap, jDrift) * vJGround.y;
          float jSoil = jFoot * (1.0 - vJGround.y) * 0.8;
          jStone = mix(jStone, vec3(0.040, 0.044, 0.022), jSoil);
          diffuseColor.rgb = mix(jStone, vec3(0.60, 0.64, 0.70), jSnow);
          roughnessFactor = mix(max(roughnessFactor, 0.72), 0.85, max(jSnow, jMoss));
          normal = normalize(mix(normal, normalize(vNormal), jSnow * 0.75));
          // A drift slopes like the snow around it; lit like the wall behind, it reads as a reflection.
          normal = normalize(mix(normal, normalize(mat3(viewMatrix) * vJBank.xyz + normal * 0.35), jDrift * vJGround.y * 0.9));
        }`,
      )
  })
}

type Stone = { x: number; z: number; size: number; matrix: THREE.Matrix4; ground: Ground; snow: number; tint: THREE.Color }

function instanceStones(geometry: THREE.BufferGeometry, material: THREE.Material, stones: Stone[]) {
  // Far end of the trail first: the ones already behind the camera are then the tail of the
  // buffer and are dropped by shortening the count.
  const list = [...stones].sort((a, b) => a.z - b.z)
  const mesh = new THREE.InstancedMesh(geometry, material, list.length)
  const ground = new Float32Array(list.length * 4)
  list.forEach((stone, i) => {
    mesh.setMatrixAt(i, stone.matrix)
    mesh.setColorAt(i, stone.tint)
    ground.set([stone.ground.y, stone.ground.dx, stone.ground.dz, stone.snow], i * 4)
  })
  geometry.setAttribute('aGround', new THREE.InstancedBufferAttribute(ground, 4))
  mesh.computeBoundingSphere()
  mesh.receiveShadow = true
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const behind = camera.matrixWorld.elements[14] + 14
    let low = 0
    let high = list.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (list[mid].z < behind) low = mid + 1
      else high = mid
    }
    mesh.count = low
  }
  return mesh
}

export function buildRocks(
  light: boolean,
  contactShadowTex: THREE.Texture,
  fogUniforms: HeightFogUniforms,
) {
  const group = new THREE.Group()
  const rng = makeRng(303)
  const stones: Stone[] = []
  const place = new THREE.Object3D()
  const coolGranite = new THREE.Color(1.02, 1.08, 1.17)
  const warmGranite = new THREE.Color(1.22, 1.15, 1.06)

  const blocked = (x: number, z: number, size: number) => {
    const s = stopAt(z)
    const offset = x - pathPoint(s)[0]
    if (Math.abs(offset) < 1.75 + size * 0.55) return true
    if (s > 1.02 && s < 1.5 && offset > 0 && offset < 18) return true // chalets, fence, bench
    // Signpost and summit cairns stand beside the path here
    const fromPost = Math.abs(s - Math.floor(s) - 0.36)
    if (fromPost < 0.022 && Math.abs(offset) < 3.2) return true
    if (Math.abs(s - LAST_STOP - 0.22) < 0.022 && offset > 0 && offset < 4.6) return true
    return DEER_PLACEMENTS.some((deer) => Math.hypot(x - deer.x, z - deer.z) < 2.4 + size)
  }

  const addStone = (x: number, z: number, size: number) => {
    if (blocked(x, z, size)) return false
    const ground = groundAt(x, z, Math.max(0.6, size * 0.5))
    if (Math.hypot(ground.dx, ground.dz) > 1.1) return false
    const sx = size * (0.75 + rng() * 0.5)
    const sy = size * (0.95 + rng() * 0.55)
    const sz = size * (0.8 + rng() * 0.45)
    // Sits by its downhill edge, then sinks into it
    const drop = Math.hypot(ground.dx, ground.dz) * size * 0.26
    place.position.set(x, ground.y - drop - sy * 0.68 * (0.14 + rng() * 0.2), z)
    place.scale.set(sx, sy, sz)
    place.rotation.set((rng() - 0.5) * 0.7, rng() * Math.PI * 2, (rng() - 0.5) * 0.7)
    place.updateMatrix()
    const tint = new THREE.Color().copy(coolGranite).lerp(warmGranite, rng()).multiplyScalar(0.8 + rng() * 0.4)
    stones.push({ x, z, size, matrix: place.matrix.clone(), ground, snow: snowAt(x, ground.y, z), tint })
    return true
  }

  // Rockfall: one or two blocks, with rubble that thins out and shrinks away from them,
  // trailing downhill
  const wantedFalls = light ? 34 : 80
  let falls = 0
  for (let attempt = 0; attempt < wantedFalls * 12 && falls < wantedFalls; attempt++) {
    const s = 0.12 + rng() * (LAST_STOP + 0.75)
    const near = rng() < 0.7
    const [px, py, z] = pathPoint(s)
    // Meadow floors hold fewer blocks than the high, frost-shattered ground
    if (py < 14 && rng() < 0.5) continue
    const x = px + (rng() < 0.5 ? -1 : 1) * (near ? 2.9 + rng() * 9 : 11 + rng() * 38)
    const lead = near ? 0.7 + rng() * rng() * 1.5 : 1.1 + rng() * rng() * 2.6
    if (!addStone(x, z, lead)) continue
    falls++
    const { dx, dz } = stones[stones.length - 1].ground
    const rubble = Math.round((light ? 3 : 5) + rng() * (light ? 4 : 8))
    for (let k = 0; k < rubble; k++) {
      const far = lead * (0.45 - Math.log(1 - rng() * 0.93) * 0.75)
      const angle = rng() * Math.PI * 2
      const size = Math.max(0.15, lead * (0.1 + rng() * rng() * 0.55) * (1 - Math.min(0.5, (far / lead) * 0.16)))
      addStone(x + Math.cos(angle) * far - dx * far * 1.4, z + Math.sin(angle) * far - dz * far * 1.4, size)
    }
  }

  const swapScannedRocks = (model: LoadedModel) => {
    dressRockMaterial(model.material, fogUniforms, 0.16)

    // The scan is a long loaf; even its proportions out so turned copies read as different stones
    const box = model.geometry.boundingBox ?? new THREE.Box3().setFromBufferAttribute(model.geometry.getAttribute('position') as THREE.BufferAttribute)
    const span = box.getSize(new THREE.Vector3())
    const layer = (list: Stone[], cells: number) => {
      const geometry = decimateGeometry(model.geometry, cells)
      geometry.scale(0.86 / (span.x || 1), 0.68 / (span.y || 1), 1 / (span.z || 1))
      const mesh = instanceStones(geometry, model.material, list)
      mesh.castShadow = !light && cells > 12
      group.add(mesh)
    }
    const blocks = stones.filter((stone) => stone.size >= 0.5)
    layer(blocks, light ? 15 : 18)
    layer(stones.filter((stone) => stone.size < 0.5), light ? 7 : 9)

    // Soft occlusion in the ground under the blocks, lying on the slope and fogged with it
    const shadowMat = new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.8 })
    applyHeightFog(shadowMat as unknown as THREE.MeshStandardMaterial, fogUniforms, 'journey-rock-contact-v2')
    const shadowGeo = new THREE.PlaneGeometry(1, 1)
    shadowGeo.rotateX(-Math.PI / 2)
    const shadowed = stones.filter((stone) => stone.size >= 0.28)
    const contact = new THREE.InstancedMesh(shadowGeo, shadowMat, shadowed.length)
    const up = new THREE.Vector3(0, 1, 0)
    const slope = new THREE.Vector3()
    shadowed.forEach((stone, i) => {
      const { ground, size } = stone
      slope.set(-ground.dx, 1, -ground.dz).normalize()
      // Pushed a little away from the low sun, to where the stone keeps the light off the ground.
      const px = stone.x - size * 0.16
      const pz = stone.z + size * 0.1
      place.position.set(px, visualLandHeight(px, pz), pz).addScaledVector(slope, 0.05)
      place.quaternion.setFromUnitVectors(up, slope)
      place.scale.set(size * 1.75, 1, size * 1.75)
      place.updateMatrix()
      contact.setMatrixAt(i, place.matrix)
    })
    contact.computeBoundingSphere()
    group.add(contact)
  }

  return { group, swapScannedRocks }
}

// Scanned cliff faces embedded into steep valley walls, the 2022 storm crags and the high
// ridge flanks.
export function buildCliffOutcrops(light: boolean, fogUniforms: HeightFogUniforms) {
  const group = new THREE.Group()
  const maxOutcrops = light ? 10 : 20
  const rng = makeRng(1409)
  const specs: Stone[] = []

  const zones: [number, number, number, number][] = [
    // [sMin, sMax, targetCount, minOffset]; skip s < 0.9 so the valley opening skyline stays clean
    [0.95, 2.35, light ? 3 : 6, 30],
    [2.55, 3.85, light ? 4 : 7, 24],
    [5.45, 7.1, light ? 3 : 7, 26],
  ]

  const coolCliff = new THREE.Color(0.9, 0.95, 1.03)
  const warmCliff = new THREE.Color(1.2, 1.06, 0.93)
  const place = new THREE.Object3D()

  for (const [sMin, sMax, count, minOff] of zones) {
    let placed = 0
    for (let attempt = 0; attempt < count * 36 && placed < count && specs.length < maxOutcrops; attempt++) {
      const s = sMin + rng() * (sMax - sMin)
      const [px, py, z] = pathPoint(s)
      const side = rng() < 0.5 ? -1 : 1
      const offset = side * (minOff + rng() * 30)
      // Keep deer clearings and chalet sightline clear
      if (s > 0.8 && s < 1.56 && offset > 0 && offset < 34) continue
      const x = px + offset
      const ground = groundAt(x, z, 3)
      const { y, dx, dz } = ground
      const slopeMag = Math.hypot(dx, dz)
      if (slopeMag < 0.34 || y - py < 6) continue

      const baseScale = 6.5 + rng() * 6.0
      const sx = baseScale * (0.9 + rng() * 0.4)
      const sy = baseScale * (0.78 + rng() * 0.36)
      const sz = baseScale * (0.85 + rng() * 0.4)

      // Needs higher ground behind it, so no slab stands against the sky
      const dirX = -dx / slopeMag
      const dirZ = -dz / slopeMag
      const backY = visualLandHeight(x - dirX * 8, z - dirZ * 8)
      if (backY < y + sy * 0.45) continue

      place.position.set(x, y - sy * 0.52, z)
      place.scale.set(sx, sy, sz)
      place.rotation.set((rng() - 0.5) * 0.14, Math.atan2(dirX, dirZ) + (rng() - 0.5) * 0.25, (rng() - 0.5) * 0.14)
      place.updateMatrix()
      const tint = new THREE.Color().copy(coolCliff).lerp(warmCliff, rng())
      specs.push({ x, z, size: baseScale, matrix: place.matrix.clone(), ground, snow: snowAt(x, y, z), tint })
      placed++
    }
  }

  const attachOutcrops = (modelA: LoadedModel, modelB: LoadedModel) => {
    ;[modelA, modelB].forEach((model, which) => {
      const list = specs.filter((_, i) => i % 2 === which)
      if (!list.length) return
      dressRockMaterial(model.material, fogUniforms, 0.9)
      group.add(instanceStones(decimateGeometry(model.geometry, light ? 30 : 42), model.material, list))
    })
  }

  return { group, attachOutcrops }
}
