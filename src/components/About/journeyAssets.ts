// CC0 PBR texture suite, HDRI environment and glTF scan loader for the 3D journey scene.
// Images are decoded off the main thread, each file is fetched and uploaded once, and a
// failed download leaves a neutral surface instead of breaking the scene.

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'

export type PbrMapSet = {
  readonly map: THREE.Texture
  readonly normalMap: THREE.Texture
  readonly armMap: THREE.Texture
}

export type JourneyPbrSuite = {
  terrainSplat: {
    forest: PbrMapSet
    meadow: PbrMapSet
    trail: PbrMapSet
    cliff: PbrMapSet
    snow: PbrMapSet
  }
  bark: PbrMapSet
  planks: PbrMapSet
  slate: PbrMapSet
  spruceBough: PbrMapSet
  // Resolves once every texture, model and environment requested so far has loaded or failed,
  // and the callbacks waiting on them have run. Never rejects.
  ready?: Promise<void>
  // Live list of the textures materials have asked for, for uploading them ahead of the first
  // draw. Reading the sets instead would download maps nothing uses.
  textures: readonly THREE.Texture[]
  dispose: () => void
}

export type LoadedModel = {
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
  dispose: () => void
}

const PBR_BASE = '/about/pbr'
const ANISOTROPY = 4

// The terrain shader reads its maps only when it compiles, so these start downloading up front.
// A map left off this list still loads, just later.
const TERRAIN_FILES = [
  'forest-diff',
  'forest-nor',
  'forest-arm',
  'meadow-diff',
  'trail-diff',
  'cliff-diff',
  'cliff-nor',
  'cliff-arm',
  'snow-diff',
  'snow-nor',
] as const

const NEUTRAL = '#77756f'
const FLAT = '#8080ff'
const ROUGH = '#ffe000'

// Everything still downloading or decoding, shared by textures, models and the environment.
const pending = new Set<Promise<unknown>>()

function track<T>(task: Promise<T>): Promise<T> {
  const settled: Promise<unknown> = task.then(
    () => pending.delete(settled),
    () => pending.delete(settled),
  )
  pending.add(settled)
  return task
}

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

async function whenSettled(): Promise<void> {
  // The first wait lets the caller queue its models; the later ones let their callbacks run.
  await nextTask()
  while (pending.size) {
    await Promise.all(pending)
    await nextTask()
  }
}

// Older Safari and Firefox ignore the createImageBitmap options and would flip the picture.
function canDecodeOffThread(): boolean {
  if (typeof createImageBitmap === 'undefined') return false
  const agent = navigator.userAgent
  const firefox = /Firefox\/(\d+)/.exec(agent)
  if (firefox) return Number(firefox[1]) >= 98
  const safari = /Version\/(\d+)[\d.]* .*Safari/.exec(agent)
  return !safari || Number(safari[1]) >= 17
}

async function fetchBitmap(url: string, signal: AbortSignal): Promise<ImageBitmap> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return createImageBitmap(await response.blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  })
}

function solidPixel(color: string): HTMLCanvasElement {
  const pixel = document.createElement('canvas')
  pixel.width = 1
  pixel.height = 1
  const context = pixel.getContext('2d')
  if (context) {
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
  }
  return pixel
}

type TextureImage = ImageBitmap | HTMLImageElement | HTMLCanvasElement
type SharedImage = { source: THREE.Texture<TextureImage | null>['source']; users: THREE.Texture[]; settled: boolean }

export function loadJourneyPbrSuite(
  renderer: THREE.WebGLRenderer,
  onProgress?: (loaded: number, total: number) => void,
  // Small screens get half-size copies; matches the light flag of the journey world.
  light: boolean = innerWidth < 800,
): JourneyPbrSuite {
  const anisotropy = Math.min(ANISOTROPY, renderer.capabilities.getMaxAnisotropy())
  const base = light ? `${PBR_BASE}/small` : PBR_BASE
  const offThread = canDecodeOffThread()
  const fallbackLoader = offThread ? null : new THREE.ImageLoader()
  const abort = new AbortController()
  const images = new Map<string, SharedImage>()
  const textures: THREE.Texture[] = []
  let loaded = 0
  let disposed = false

  const requestImage = (file: string, fallbackColor: string): SharedImage => {
    const known = images.get(file)
    if (known) return known
    const shared: SharedImage = { source: new THREE.Texture<TextureImage | null>(null).source, users: [], settled: false }
    images.set(file, shared)

    const url = `${base}/${file}.webp`
    const settle = (data: TextureImage) => {
      if (disposed) {
        if ('close' in data) data.close()
        return
      }
      shared.source.data = data
      shared.settled = true
      for (const texture of shared.users) texture.needsUpdate = true
      loaded += 1
      onProgress?.(loaded, images.size)
    }
    const download: Promise<ImageBitmap | HTMLImageElement> = fallbackLoader
      ? fallbackLoader.loadAsync(url)
      : fetchBitmap(url, abort.signal)
    void track(
      download.then(settle, () => {
        if (!disposed) settle(solidPixel(fallbackColor))
      }),
    )
    return shared
  }

  // Textures that share a file also share its Source, so the GPU holds one copy per colour space.
  const loadTex = (
    file: string,
    colorSpace: THREE.ColorSpace,
    fallbackColor: string,
    repeat?: readonly [number, number],
    wrapping: THREE.Wrapping = THREE.RepeatWrapping,
  ): THREE.Texture => {
    const shared = requestImage(file, fallbackColor)
    const tex: THREE.Texture<TextureImage | null> = new THREE.Texture()
    tex.source = shared.source
    tex.name = file
    tex.wrapS = wrapping
    tex.wrapT = wrapping
    tex.anisotropy = anisotropy
    tex.colorSpace = colorSpace
    // Bitmaps arrive already flipped
    tex.flipY = !offThread
    if (repeat) tex.repeat.set(repeat[0], repeat[1])
    if (shared.settled) tex.needsUpdate = true
    shared.users.push(tex)
    textures.push(tex)
    return tex
  }

  // Maps are requested on first use, so a map no material reads is never downloaded.
  const loadSet = (
    alias: string,
    mapColorSpace: THREE.ColorSpace,
    repeat?: readonly [number, number],
    wrapping: THREE.Wrapping = THREE.RepeatWrapping,
    fallbackColor = NEUTRAL,
  ): PbrMapSet => {
    let map: THREE.Texture | undefined
    let normalMap: THREE.Texture | undefined
    let armMap: THREE.Texture | undefined
    return {
      get map() {
        return (map ??= loadTex(`${alias}-diff`, mapColorSpace, fallbackColor, repeat, wrapping))
      },
      get normalMap() {
        return (normalMap ??= loadTex(`${alias}-nor`, THREE.NoColorSpace, FLAT, repeat, wrapping))
      },
      get armMap() {
        return (armMap ??= loadTex(`${alias}-arm`, THREE.NoColorSpace, ROUGH, repeat, wrapping))
      },
    }
  }

  for (const file of TERRAIN_FILES) {
    requestImage(file, file.endsWith('-nor') ? FLAT : file.endsWith('-arm') ? ROUGH : NEUTRAL)
  }

  // Custom terrain splat shader decodes sRGB albedo explicitly via pow(rgb, vec3(2.2)),
  // so every map in terrainSplat stays in NoColorSpace.
  const terrainSplat = {
    forest: loadSet('forest', THREE.NoColorSpace),
    meadow: loadSet('meadow', THREE.NoColorSpace),
    trail: loadSet('trail', THREE.NoColorSpace),
    cliff: loadSet('cliff', THREE.NoColorSpace),
    snow: loadSet('snow', THREE.NoColorSpace),
  }

  // Bough cards clamp UV edges so alpha borders never streak, and vanish if they fail to load.
  const clear = 'rgba(0, 0, 0, 0)'
  const boughSet = (alias: string) =>
    loadSet(alias, THREE.SRGBColorSpace, undefined, THREE.ClampToEdgeWrapping, clear)

  return {
    terrainSplat,
    bark: loadSet('bark', THREE.SRGBColorSpace),
    planks: loadSet('planks', THREE.SRGBColorSpace),
    slate: loadSet('slate', THREE.SRGBColorSpace),
    spruceBough: boughSet('spruce-bough'),
    ready: whenSettled(),
    textures,
    dispose: () => {
      if (disposed) return
      disposed = true
      abort.abort()
      for (const tex of textures) tex.dispose()
      for (const { source } of images.values()) {
        const data: unknown = source.data
        if (typeof ImageBitmap !== 'undefined' && data instanceof ImageBitmap) data.close()
      }
      textures.length = 0
      images.clear()
    },
  }
}

export function loadEnvironmentMap(
  renderer: THREE.WebGLRenderer,
  url: string,
): Promise<{ envMap: THREE.Texture; dispose: () => void }> {
  return track(buildEnvironment(renderer, url))
}

async function buildEnvironment(renderer: THREE.WebGLRenderer, url: string) {
  const hdrTex = await new HDRLoader().loadAsync(url)
  const pmrem = new THREE.PMREMGenerator(renderer)
  let rt: THREE.WebGLRenderTarget
  try {
    rt = pmrem.fromEquirectangular(hdrTex)
  } finally {
    hdrTex.dispose()
    pmrem.dispose()
  }

  let disposed = false
  return {
    envMap: rt.texture,
    dispose: () => {
      if (disposed) return
      disposed = true
      rt.dispose()
    },
  }
}

let gltfLoader: GLTFLoader | null = null

function collectMaterialTextures(material: THREE.Material, out: Set<THREE.Texture>): void {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) out.add(value)
  }
}

// Centers X/Z on 0, grounds minY at 0 and scales the longest side to 1. The scans in
// public/about/models already ship in that frame, so their packed vertices stay untouched.
function normalizeGeometry(geometry: THREE.BufferGeometry, world: THREE.Matrix4): void {
  const measure = () => {
    geometry.computeBoundingBox()
    const box = geometry.boundingBox ?? new THREE.Box3()
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const longest = Math.max(size.x, size.y, size.z)
    return { center, floor: box.min.y, scale: longest > 0 ? 1 / longest : 1 }
  }
  const raw = measure()
  const drift = Math.max(Math.abs(raw.center.x), Math.abs(raw.center.z), Math.abs(raw.floor), Math.abs(raw.scale - 1))
  if (drift < 0.002 && world.equals(new THREE.Matrix4())) return

  const position = geometry.getAttribute('position')
  if (position.normalized) {
    // Integer positions cannot leave the -1..1 range
    const wide = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      wide[i * 3] = position.getX(i)
      wide[i * 3 + 1] = position.getY(i)
      wide[i * 3 + 2] = position.getZ(i)
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(wide, 3))
  }
  geometry.applyMatrix4(world)
  const placed = measure()
  geometry.translate(-placed.center.x, -placed.floor, -placed.center.z)
  geometry.scale(placed.scale, placed.scale, placed.scale)
  geometry.computeBoundingBox()
}

// Loads a glTF scan and hands over its first mesh and material.
export function loadScannedModel(url: string): Promise<LoadedModel> {
  return track(buildScannedModel(url))
}

async function buildScannedModel(url: string): Promise<LoadedModel> {
  gltfLoader ??= new GLTFLoader()
  const gltf = await gltfLoader.loadAsync(url)
  gltf.scene.updateMatrixWorld(true)

  const meshes: THREE.Mesh[] = []
  gltf.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj)
  })
  const chosen = meshes.at(0)
  if (!chosen) throw new Error(`No mesh found in glTF model: ${url}`)

  const geometry = chosen.geometry
  normalizeGeometry(geometry, chosen.matrixWorld)
  geometry.computeBoundingSphere()

  const first = Array.isArray(chosen.material) ? chosen.material[0] : chosen.material
  const material = first instanceof THREE.MeshStandardMaterial ? first : new THREE.MeshStandardMaterial()
  const kept = new Set<THREE.Texture>()
  collectMaterialTextures(material, kept)
  for (const tex of kept) tex.anisotropy = ANISOTROPY

  for (const mesh of meshes) {
    if (mesh.geometry !== geometry) mesh.geometry.dispose()
    for (const other of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (other === material) continue
      const unused = new Set<THREE.Texture>()
      collectMaterialTextures(other, unused)
      for (const tex of unused) if (!kept.has(tex)) tex.dispose()
      other.dispose()
    }
  }

  let disposed = false
  return {
    geometry,
    material,
    dispose: () => {
      if (disposed) return
      disposed = true
      geometry.dispose()
      material.dispose()
      for (const tex of kept) tex.dispose()
      kept.clear()
    },
  }
}
