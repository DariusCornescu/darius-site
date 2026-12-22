import * as THREE from 'three'
import { landHeight, pathPoint, stopAt } from './journeyTerrain.ts'
import { enhanceFoliageMaterial, type HeightFogUniforms, type WindUniforms } from './journeyShaders.ts'
import { makeRng } from './journeyKit.ts'

// Alpine wildflowers standing in the meadow, a few drifts of one kind each.

// Petals carry white so the instance colour shows; stems and hearts are darker so the same
// colour multiplies down to a dull green and an ochre.
const PETAL = [1, 1, 1]
const PETAL_BASE = [0.62, 0.6, 0.56]
const HEART = [0.62, 0.4, 0.08]
const STEM = [0.1, 0.17, 0.06]

// Three stems with a ring of petals each, as one flat-shaded mesh: one draw for the whole meadow.
function buildSprigGeometry() {
  const rng = makeRng(83)
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const triangle = (points: number[][], tones: number[][]) => {
    for (let i = 0; i < 3; i++) {
      positions.push(...points[i])
      normals.push(0, 1, 0)
      colors.push(...tones[i])
    }
  }
  const heads: [number, number, number, number][] = [
    [0.02, 0.45, -0.02, 0.062],
    [0.12, 0.38, 0.07, 0.055],
    [-0.09, 0.34, 0.08, 0.049],
  ]
  for (const [x, y, z, radius] of heads) {
    const foot = [x * 0.3, 0, z * 0.3]
    triangle([[foot[0] - 0.008, 0, foot[2]], [foot[0] + 0.008, 0, foot[2]], [x, y, z]], [STEM, STEM, STEM])
    triangle([[foot[0], 0, foot[2] - 0.008], [foot[0], 0, foot[2] + 0.008], [x, y, z]], [STEM, STEM, STEM])
    // Each head faces a little away from straight up, so they catch the light differently.
    const tiltX = (rng() - 0.5) * 0.9
    const tiltZ = (rng() - 0.5) * 0.9
    const at = (angle: number, reach: number, lift: number) => {
      const px = Math.cos(angle) * reach
      const pz = Math.sin(angle) * reach
      return [x + px, y + lift + px * tiltX + pz * tiltZ, z + pz]
    }
    const petals = 6
    const turn = rng() * Math.PI
    for (let p = 0; p < petals; p++) {
      const angle = turn + (p / petals) * Math.PI * 2
      const reach = radius * (0.88 + rng() * 0.24)
      const middle = [x, y, z]
      const left = at(angle - 0.4, reach * 0.68, 0.012)
      const right = at(angle + 0.4, reach * 0.68, 0.012)
      triangle([middle, right, left], [PETAL_BASE, PETAL, PETAL])
      triangle([left, right, at(angle, reach, 0.006)], [PETAL, PETAL, PETAL])
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2
      triangle([at(a, radius * 0.26, 0.009), [x, y + 0.018, z], at(a + Math.PI / 2, radius * 0.26, 0.009)], [HEART, HEART, HEART])
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function buildWildflowers(light: boolean, fogUniforms: HeightFogUniforms, windUniforms: WindUniforms) {
  const group = new THREE.Group()
  const rng = makeRng(709)
  const drifts = light ? 12 : 20
  const perDrift = light ? 10 : 15

  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
  enhanceFoliageMaterial(material, fogUniforms, windUniforms, 0.02, 0.5, 0.09, 'journey-flower-sss-fog')
  const flowers = new THREE.InstancedMesh(buildSprigGeometry(), material, drifts * perDrift)
  flowers.receiveShadow = true

  // Arnica, edelweiss, gentian.
  const kinds = [new THREE.Color('#d9a436'), new THREE.Color('#ddd8ca'), new THREE.Color('#8478cf')]
  const tint = new THREE.Color()
  const place = new THREE.Object3D()
  let placed = 0
  for (let drift = 0; drift < drifts; drift++) {
    const [px, , z] = pathPoint(0.12 + ((drift + rng() * 0.8) / drifts) * 2.5)
    const cx = px + (rng() < 0.5 ? -1 : 1) * (3 + rng() * 9)
    const spread = 1 + rng() * 1.6
    const kind = kinds[Math.floor(rng() * kinds.length)]
    for (let i = 0; i < perDrift; i++) {
      const angle = rng() * Math.PI * 2
      // Dense in the middle, a few strays outside.
      const reach = spread * Math.pow(rng(), 1.1) * 1.5
      const x = cx + Math.cos(angle) * reach
      const fz = z + Math.sin(angle) * reach
      const s = stopAt(fz)
      const lateral = x - pathPoint(s)[0]
      const y = landHeight(x, fz)
      const onChaletPad = s > 1.12 && s < 1.46 && lateral > 3.6 && lateral < 14.8
      if (y > 14 || Math.abs(lateral) < 1.9 || onChaletPad) continue
      place.position.set(x, y - 0.02, fz)
      place.rotation.set((rng() - 0.5) * 0.24, rng() * Math.PI * 2, (rng() - 0.5) * 0.24)
      place.scale.setScalar(0.75 + rng() * 0.5)
      place.updateMatrix()
      flowers.setMatrixAt(placed, place.matrix)
      flowers.setColorAt(placed, tint.copy(kind).multiplyScalar(0.8 + rng() * 0.3))
      placed++
    }
  }
  flowers.count = placed
  group.add(flowers)
  return group
}
