import * as THREE from 'three'
import { LAST_STOP, cameraAt, smoothstep } from './journeyTerrain.ts'
import { loadEnvironmentMap, loadJourneyPbrSuite, loadScannedModel } from './journeyAssets.ts'
import { LOWEST, createPacer, createResolutionScaler, follow } from './journeyPacing.ts'
import { computeAtmosphereParams, createCinemaPostFx, createHeightFogUniforms, createWeatherUniforms } from './journeyShaders.ts'
import { buildWindEffects, buildWindGrassField, computeWindState, createWindUniforms } from './journeyWind.ts'
import { buildWildlife } from './journeyWildlife.ts'
import { PALETTE, makeContactShadowTexture, makeCloudTexture, makeGlowTexture } from './journeyKit.ts'
import { buildLand, buildTrailSteps } from './journeyLand.ts'
import { buildRocks, buildCliffOutcrops } from './journeyRocks.ts'
import { buildForest } from './journeyForest.ts'
import { buildWildflowers } from './journeyFlowers.ts'
import { buildCabins, buildSummitBeacon, buildMarkers } from './journeyBuildings.ts'
import { buildClouds, buildHorizonRanges, buildCloudSea, buildGodRays, buildStars, buildVolumetricSky } from './journeySky.ts'
import { buildRain, buildAtmosphere } from './journeyWeather.ts'

// The 3D world behind The Journey: one trail from a valley with a log chalet, through spruce
// forest, a storm in 2022 and mist in 2023-24, up to a snowy summit above a sea of clouds.

export type World = {
  setProgress: (stop: number) => void
  setActive: (active: boolean) => void
  setPointer: (nx: number, ny: number) => void
  resize: () => void
  dispose: () => void
}

type Options = {
  background: string
  signal: string
  light: boolean
  // Called once, when the finished first frame is on screen.
  onReady?: () => void
  // Called instead when the scene cannot be built, or when the device cannot keep up with it.
  onFail?: () => void
}

type Drawable = THREE.Object3D & { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }

// Longest the still picture waits for downloads before the scene is shown without them.
const ASSET_WAIT = 20000
const COMPILE_WAIT = 15000
const CALM_AFTER = 7000
// A finished frame that takes this long, twice, means the page would freeze as soon as it runs.
const FRAME_LIMIT = 400
// Shadow box half-width, and how far the eye may walk before the shadows are drawn again.
const SHADOW_REACH = 36
const SHADOW_STEP = 1.5
const SHADOW_FRAMES = 12

// The light of the hard year: one grey lid from the zenith to the horizon, no sunset behind it,
// and rain thick enough to take the far trees. Linear colours.
const STORM = {
  low: new THREE.Color(0.075, 0.092, 0.115),
  haze: new THREE.Color(0.085, 0.102, 0.124),
  light: new THREE.Color(0.62, 0.74, 0.92),
  fog: 0.011,
}

const nap = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// Gives the main thread back between two pieces of work, at most once per 8 ms. The promise of
// a disposed world never settles, which ends its loading right there.
function createBreather(stopped: () => boolean) {
  const channel = new MessageChannel()
  let release: (() => void) | null = null
  let since = performance.now()
  channel.port1.onmessage = () => {
    since = performance.now()
    if (!stopped()) release?.()
  }
  return {
    breathe(force = false) {
      if (stopped()) return new Promise<void>(() => {})
      if (!force && performance.now() - since < 8) return Promise.resolve()
      return new Promise<void>((resolve) => {
        release = resolve
        channel.port2.postMessage(0)
      })
    },
    close: () => channel.port1.close(),
  }
}

const isDrawable = (object: THREE.Object3D): object is Drawable => {
  const o = object as THREE.Object3D & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean }
  return Boolean(o.isMesh || o.isPoints || o.isLine || o.isSprite)
}

const materialsOf = (object: Drawable) => (Array.isArray(object.material) ? object.material : [object.material])

// renderer.compile() walks an object for meshes and for lights. The lights are already in the
// scene, so this hands it the meshes alone; otherwise they would be counted twice.
function compileOnly(renderer: THREE.WebGLRenderer, objects: THREE.Object3D[], camera: THREE.Camera, scene: THREE.Scene) {
  const list = { traverse: (visit: (object: THREE.Object3D) => void) => objects.forEach(visit), traverseVisible: () => {} }
  renderer.compile(list as unknown as THREE.Object3D, camera, scene)
}

// Runs a piece of drawing code with every draw replaced by a compile, so each shader is started
// with exactly the target and tone mapping it will be used with.
function compileInstead(renderer: THREE.WebGLRenderer, work: () => void, skip?: THREE.Object3D) {
  const render = renderer.render
  renderer.render = (part, view) => {
    if (part !== skip) renderer.compile(part, view)
  }
  try {
    work()
  } finally {
    renderer.render = render
  }
}

// Shaders are compiled by the browser on other threads; polling is what keeps this one free.
async function shadersReady(renderer: THREE.WebGLRenderer) {
  const giveUp = performance.now() + COMPILE_WAIT
  const pending = () => renderer.info.programs?.some((program) => !(program as unknown as { isReady: () => boolean }).isReady())
  while (pending() && performance.now() < giveUp) await nap(16)
}

// Waits until the GPU has worked through what it was given. A full queue would otherwise stop
// the main thread at some later, unrelated call.
async function gpuDone(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!fence) return
  gl.flush()
  const giveUp = performance.now() + 3000
  while (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED && performance.now() < giveUp) await nap(2)
  gl.deleteSync(fence)
}

// Compiles the shaders that turn the sky photo into lighting, using an empty picture of the
// same size (it is part of the shader code). Keep the result alive until the real one is made.
function warmEnvironment(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const blank = new THREE.DataTexture(null, 256, 128)
  let target: THREE.WebGLRenderTarget | null = null
  compileInstead(renderer, () => {
    target = pmrem.fromEquirectangular(blank)
  })
  return () => {
    target?.dispose()
    blank.dispose()
    pmrem.dispose()
  }
}

const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }

// The same depth material the shadow pass will pick, so its shader can compile ahead of time.
function depthTwin(object: Drawable, material: THREE.Material): THREE.Material {
  if (object.customDepthMaterial) return object.customDepthMaterial
  const cutout = material as THREE.MeshStandardMaterial
  const twin = new THREE.MeshDepthMaterial({ side: material.shadowSide ?? SHADOW_SIDE[material.side] })
  if (cutout.alphaTest > 0 && cutout.map) {
    twin.map = cutout.map
    twin.alphaTest = cutout.alphaTest
  }
  return twin
}

function texturesOf(objects: Drawable[]) {
  const found = new Set<THREE.Texture>()
  const keep = (value: unknown) => {
    if (value instanceof THREE.Texture && !value.isRenderTargetTexture) found.add(value)
  }
  for (const object of objects) {
    for (const material of materialsOf(object)) {
      Object.values(material).forEach(keep)
      const { uniforms } = material as THREE.ShaderMaterial
      if (uniforms) for (const uniform of Object.values(uniforms)) keep(uniform?.value)
    }
  }
  return found
}

// Returns at once; the scene is then loaded, built, compiled and uploaded in small steps while
// the still picture stays on screen, and shown complete through onReady.
export function createWorld(canvas: HTMLCanvasElement, options: Options): World {
  // Sized before the context exists: resizing a live one makes the browser wait for the GPU.
  const maxRatio = options.light ? 1.35 : 1.75
  canvas.width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, maxRatio)))
  canvas.height = Math.max(1, Math.round(canvas.clientHeight * Math.min(devicePixelRatio, maxRatio)))
  // The canvas itself only ever receives one full-screen pass, so it needs no antialiasing.
  // Drawn by the processor this world would hold the whole page at a frame or two a second, so
  // without graphics hardware the renderer refuses to start and the still pictures take over.
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  })
  // Reading shader logs forces the browser to finish each compile on the spot.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = !options.light
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(options.background)
  scene.fog = null // Replaced globally by analytical world-space height fog + Mie scatter
  const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 3200)

  const walk = { at: 0, speed: 0 }
  let wanted = 0
  let ptrX = 0
  let ptrY = 0
  let ptrWantX = 0
  let ptrWantY = 0
  let active = true
  let disposed = false
  let live = false
  let frame = 0
  let last = 0
  let lastInput = 0
  let sizeDirty = true
  let width = 0
  let height = 0
  let drawScene: ((dt: number) => void) | null = null
  let sizePost: ((width: number, height: number) => void) | null = null
  const pacer = createPacer()
  // A phone keeps about one canvas pixel per CSS pixel: its screen shows a lower one as steps.
  const scaler = createResolutionScaler(
    options.light ? Math.min(0.85, Math.max(LOWEST, 1 / Math.min(devicePixelRatio, maxRatio))) : LOWEST,
  )
  let work = 0
  const cleanups: (() => void)[] = []
  const breather = createBreather(() => disposed)
  const { breathe } = breather

  const load = async () => {
    const windUniforms = createWindUniforms()
    const fogUniforms = createHeightFogUniforms()
    const weatherUniforms = createWeatherUniforms()
    const pbr = loadJourneyPbrSuite(renderer, undefined, options.light)
    cleanups.push(pbr.dispose)
    const cinemaPostFx = createCinemaPostFx(renderer, scene, camera, options.light)
    cleanups.push(() => cinemaPostFx.dispose())
    sizePost = (w, h) => cinemaPostFx.resize(w, h, 1)

    // Downloads run while the land is built. What is late or missing is left out for good, so
    // nothing pops in after the reveal.
    let accepting = true
    const deadline = nap(ASSET_WAIT)
    const wait = <T extends { dispose: () => void }>(download: Promise<T>): Promise<T | null> => {
      const kept = download.then(
        (item) => {
          if (accepting && !disposed) {
            cleanups.push(item.dispose)
            return item
          }
          item.dispose()
          return null
        },
        () => null,
      )
      return Promise.race([kept, deadline.then(() => null)])
    }
    const scan = (name: string) => wait(loadScannedModel(`/about/models/${name}/${name}_1k.gltf`))
    const coolEnvironment = warmEnvironment(renderer)
    const environment = wait(shadersReady(renderer).then(() => loadEnvironmentMap(renderer, '/about/pbr/env-dusk.hdr')))
    void environment.then(coolEnvironment)
    const boulder = scan('rock_07')
    const faces = Promise.all([scan('rock_face_01'), scan('rock_face_02')])
    const plants = Promise.all([scan('fern_02'), scan('moss_01')])

    const textures: THREE.Texture[] = []
    cleanups.push(() => textures.forEach((t) => t.dispose()))
    await breathe()
    const contactShadowTex = makeContactShadowTexture(textures)
    await breathe()
    const cloudTex = makeCloudTexture(textures)
    await breathe()
    const glowTex = makeGlowTexture(textures)

    await breathe()
    const sky = buildVolumetricSky()
    await breathe()
    const stars = buildStars(options.light)
    await breathe()
    const land = buildLand(options.light, pbr.terrainSplat, fogUniforms, weatherUniforms)
    await breathe()
    const trailSteps = buildTrailSteps(options.light, pbr.planks, fogUniforms)
    await breathe()
    const rocks = buildRocks(options.light, contactShadowTex, fogUniforms)
    await breathe()
    const cliffOutcrops = buildCliffOutcrops(options.light, fogUniforms)
    await breathe()
    const forest = buildForest(options.light, pbr.bark, pbr.spruceBough, fogUniforms, windUniforms)
    await breathe()
    const windGrass = buildWindGrassField(options.light, fogUniforms, windUniforms)
    await breathe()
    const wildflowers = buildWildflowers(options.light, fogUniforms, windUniforms)
    await breathe()
    const windEffects = buildWindEffects(options.light, fogUniforms, windUniforms)
    await breathe()
    const wildlife = buildWildlife(options.light, fogUniforms)
    cleanups.push(() => windEffects.dispose(), () => wildlife.dispose())
    await breathe()
    const cabins = buildCabins(options.light, pbr.planks, pbr.slate, glowTex, cloudTex, fogUniforms)
    await breathe()
    const markers = buildMarkers(options.signal, pbr.planks, pbr.slate, glowTex, fogUniforms)
    await breathe()
    const summitBeacon = buildSummitBeacon(options.light, options.signal, pbr.slate, fogUniforms, pbr.planks)
    await breathe()
    const horizonRanges = buildHorizonRanges()
    await breathe()
    const godRays = buildGodRays()
    await breathe()
    const { group: clouds, puffs } = buildClouds(options.light)
    await breathe()
    const cloudSea = buildCloudSea()
    await breathe()
    const rain = buildRain(options.light)
    await breathe()
    const atmosphere = buildAtmosphere(options.light)

    // 3-Light Cinema Rig: golden Key Sun with crisp shadows, sky/earth Hemisphere bounce, warm Rim Backlight
    const sun = new THREE.DirectionalLight('#ffdfb8', 2.9)
    sun.castShadow = !options.light
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.035
    sun.shadow.camera.left = -SHADOW_REACH
    sun.shadow.camera.right = SHADOW_REACH
    sun.shadow.camera.top = SHADOW_REACH
    sun.shadow.camera.bottom = -SHADOW_REACH
    sun.shadow.camera.near = 20
    sun.shadow.camera.far = 240
    const rim = new THREE.DirectionalLight('#ffb27a', 1.15)
    const ambient = new THREE.HemisphereLight('#89a2de', '#1e2422', 1.1)
    scene.add(
      sky.mesh,
      stars,
      sun,
      sun.target,
      rim,
      rim.target,
      ambient,
      land,
      trailSteps,
      rocks.group,
      cliffOutcrops.group,
      windGrass,
      wildflowers,
      forest.group,
      wildlife.group,
      cabins,
      markers,
      summitBeacon.group,
      horizonRanges.group,
      cloudSea.mesh,
      clouds,
      windEffects.group,
      godRays.group,
      atmosphere.pollen.points,
      atmosphere.spindrift.points,
      rain.lines,
    )

    const skyUniforms = sky.uniforms
    const starMaterial = stars.material as THREE.PointsMaterial
    const haze = new THREE.Color()
    const duskHaze = new THREE.Color(0.42, 0.36, 0.38)
    const sunDirVec = new THREE.Vector3()
    const ribbonPos = summitBeacon.ribbon.geometry.getAttribute('position') as THREE.BufferAttribute
    const eyeAt = new THREE.Vector3()
    const lookAt = new THREE.Vector3()
    const shadowAt = new THREE.Vector3(Infinity, 0, 0)
    const shadowSun = new THREE.Vector3()
    let placedAt = -1
    let shadowAge = 0
    let clock = 0

    drawScene = (dt) => {
      clock += dt
      const current = walk.at
      if (current !== placedAt) {
        placedAt = current
        const { eye, target } = cameraAt(current)
        eyeAt.set(eye[0], eye[1], eye[2])
        lookAt.set(target[0], target[1], target[2])
      }
      // A held camera is never perfectly still: a few centimetres of slow drift.
      const swayX = Math.sin(clock * 0.53) * 0.6 + Math.sin(clock * 1.17 + 1.3) * 0.4
      const swayY = Math.sin(clock * 0.71 + 0.8) * 0.65 + Math.sin(clock * 1.43) * 0.35
      camera.position.set(eyeAt.x + swayX * 0.035, eyeAt.y + swayY * 0.025, eyeAt.z)
      camera.lookAt(lookAt.x + ptrX * 1.6 + swayX * 0.05, lookAt.y + ptrY * 0.6 + swayY * 0.04, lookAt.z)
      sky.mesh.position.copy(camera.position)
      stars.position.copy(camera.position)

      // Continuous atmospheric, wind & weather arc across the journey
      const atmo = computeAtmosphereParams(current, clock)
      const { day, storm, saddle, summitClear } = atmo
      // The sky closes before the rain and opens after it. Following the rain itself would leave
      // a sunset on the horizon for most of the storm.
      const gloom = smoothstep(0.08, 0.8, storm)
      const lightning = Math.pow(Math.max(0, Math.sin(clock * 0.9) * Math.sin(clock * 2.3)), 18) * storm
      const windState = computeWindState(current, clock)

      windUniforms.uTime.value = clock
      windUniforms.uWind.value = windState.windStrength
      windUniforms.uGust.value = windState.gustStrength
      windUniforms.uWindDir.value.set(windState.windDirX, windState.windDirZ)

      skyUniforms.top.value.copy(PALETTE.dawnTop).lerp(PALETTE.duskTop, day).lerp(PALETTE.stormTop, gloom * 0.9)
      skyUniforms.low.value.copy(PALETTE.dawnLow).lerp(PALETTE.duskLow, day).lerp(STORM.low, gloom).lerp(PALETTE.mistLow, saddle * 0.45)
      skyUniforms.sunCol.value.copy(PALETTE.sunDawn).lerp(PALETTE.sunDusk, day)
      skyUniforms.time.value = clock
      skyUniforms.uStorm.value = gloom
      skyUniforms.uDay.value = day
      skyUniforms.uSummitClear.value = summitClear
      skyUniforms.uLightning.value = lightning
      skyUniforms.uWindDir.value.set(windState.windDirX, windState.windDirZ)

      haze.copy(skyUniforms.low.value).lerp(skyUniforms.top.value, 0.56).lerp(duskHaze, day * 0.6 * (1 - gloom)).lerp(STORM.haze, gloom)
      fogUniforms.uFogColor.value.copy(haze)
      fogUniforms.uSunScatterColor.value.copy(skyUniforms.sunCol.value).lerp(PALETTE.duskLow, day * 0.3).lerp(haze, gloom)
      fogUniforms.uFogDensity.value = atmo.fogDensity + gloom * STORM.fog
      fogUniforms.uFogFalloff.value = atmo.fogFalloff
      fogUniforms.uFogBaseY.value = atmo.fogBaseY
      fogUniforms.uFogMax.value = atmo.fogMax
      fogUniforms.uTime.value = clock

      weatherUniforms.uWetness.value = atmo.wetness
      weatherUniforms.uSnowLine.value = atmo.snowLine
      scene.environmentIntensity = atmo.envIntensity * 0.54

      starMaterial.opacity = smoothstep(0.52, 0.96, day) * (1 - storm * 0.9) * (0.86 + Math.sin(clock * 1.4) * 0.14)

      // Light from a closed sky is cool and comes from everywhere, so the sun hands over to the fill.
      sun.color.copy(PALETTE.sunDawn).lerp(PALETTE.sunDusk, day).lerp(STORM.light, gloom)
      sun.intensity = 2.85 - gloom * 2.2 - saddle * 0.85 + lightning * 1.5
      // The shadow box sits ahead of the eye and stays put between two shadow draws.
      sunDirVec.set(140, 62 - day * 28, -80)
      shadowAge++
      const strayed = Math.hypot(eyeAt.x - shadowAt.x, eyeAt.y - shadowAt.y, eyeAt.z - shadowAt.z) > SHADOW_STEP
      if (strayed || shadowAge >= SHADOW_FRAMES || shadowSun.distanceToSquared(sunDirVec) > 0.04) {
        shadowAge = 0
        if (strayed) shadowAt.copy(eyeAt)
        shadowSun.copy(sunDirVec)
        renderer.shadowMap.needsUpdate = true
      }
      sun.target.position.set(shadowAt.x, shadowAt.y, shadowAt.z - SHADOW_REACH * 0.5)
      sun.position.copy(sun.target.position).add(sunDirVec)
      sunDirVec.normalize()
      skyUniforms.sunDir.value.copy(sunDirVec)
      fogUniforms.uSunDir.value.copy(sunDirVec)

      // Warm rim light kissing far ridges & tree tops from ahead/left
      rim.intensity = 1.25 * (1 - gloom * 0.95) + summitClear * 0.45
      rim.position.set(camera.position.x - 110, camera.position.y + 42, camera.position.z - 190)
      rim.target.position.copy(camera.position)

      ambient.intensity = 0.42 + gloom * 0.3 + summitClear * 0.12 + lightning * 0.55

      // Live wind-driven ridge ribbon on 2027+ summit cairn
      const ribWind = 0.72 + windState.windStrength * 0.46
      for (let i = 0; i < ribbonPos.count; i++) {
        const rx = ribbonPos.getX(i)
        const f = rx / 0.92
        const ry = ribbonPos.getY(i)
        const flutter = Math.sin(clock * (5.6 + windState.windStrength * 1.8) - rx * 7.5) * 0.085 * f * ribWind
        const lift = Math.cos(clock * 3.9 - rx * 4.2) * 0.036 * f * ribWind
        ribbonPos.setZ(i, flutter + windState.windDirZ * 0.14 * f * windState.gustStrength)
        ribbonPos.setY(i, (ry > 0 ? 0.07 : -0.07) + lift)
      }
      ribbonPos.needsUpdate = true

      // Living wind mist ribbons, tumbling forest needles/leaves & Carpathian wildlife
      windEffects.update(
        dt,
        clock,
        camera.position,
        current,
        storm,
        saddle,
        summitClear,
        windState.windDirX,
        windState.windDirZ,
        windState.gustStrength,
        fogUniforms.uFogColor.value,
        fogUniforms.uSunScatterColor.value,
      )
      wildlife.update(dt, clock, current, storm, saddle, summitClear)

      cloudSea.uniforms.time.value = clock
      cloudSea.uniforms.alphaBoost.value = 0.8 + summitClear * 0.16

      const horizonReveal = smoothstep(3.6, LAST_STOP - 0.15, current)
      // Reaching the first peak is what shows the high chain behind it for the first time.
      const rangeReveal = smoothstep(3.35, 3.95, current)
      horizonRanges.group.visible = rangeReveal > 0.01
      horizonRanges.reveal.value = rangeReveal

      // Soft twilight volumetric light shafts
      const valleyRayAlpha = (1 - smoothstep(1.8, 2.8, current)) * (1 - storm)
      for (const sh of godRays.shafts) {
        const k = sh.mode === 'valley' ? valleyRayAlpha : horizonReveal
        sh.mat.uniforms.opacity.value = sh.baseOp * k
        sh.mesh.visible = k > 0.02
      }

      // Pollen in the valley, snowfall on the last climb that thins out above the clouds
      const { windDirX, windDirZ, gustStrength } = windState
      const pollenStrength = 1 - smoothstep(1.7, 2.7, current)
      const snowStrength = smoothstep(5.2, 6, current) * (1 - 0.55 * smoothstep(6.3, LAST_STOP, current))
      atmosphere.update(dt, pollenStrength, snowStrength, windDirX, windDirZ, gustStrength)

      // Storm clouds and saddle mist
      for (const p of puffs) {
        p.sprite.position.x = p.baseX + Math.sin(clock * p.driftSpeed + p.phase) * p.driftAmp
        p.sprite.position.y = p.baseY + Math.cos(clock * p.driftSpeed * 0.7 + p.phase) * 0.85
        const mat = p.sprite.material as THREE.SpriteMaterial
        if (p.role === 'storm') {
          mat.color.copy(PALETTE.cloudStorm).lerp(PALETTE.snow, lightning * 0.28)
          mat.opacity = p.baseOpacity * (0.28 + storm * 0.72)
        } else {
          mat.color.copy(PALETTE.mistLow).lerp(PALETTE.dawnLow, 0.25)
          mat.opacity = p.baseOpacity * (0.35 + saddle * 0.65)
        }
      }

      // Rain only in the 2022 storm; dry again by the 2023 summit
      rain.update(dt, smoothstep(0.24, 0.82, storm), windDirX, windDirZ, gustStrength, lightning)

      cinemaPostFx.render(dt, atmo)
    }

    await breathe()
    const environmentMap = await environment
    if (environmentMap) scene.environment = environmentMap.envMap
    const rock = await boulder
    await breathe()
    if (rock) rocks.swapScannedRocks(rock)
    const [faceA, faceB] = await faces
    await breathe()
    if (faceA && faceB) cliffOutcrops.attachOutcrops(faceA, faceB)
    const [fern, moss] = await plants
    await breathe()
    if (fern) forest.swapScannedFern(fern)
    await breathe()
    if (moss) forest.swapScannedMoss(moss)
    accepting = false
    await breathe()

    // Nothing in these groups moves on its own, so their matrices are worked out once.
    for (const group of [land, trailSteps, rocks.group, cliffOutcrops.group, windGrass, wildflowers, forest.group, horizonRanges.group]) {
      group.traverse((object) => {
        object.updateMatrix()
        object.matrixAutoUpdate = false
      })
    }

    await prepare(pbr, deadline)
  }

  // Compiles every shader, uploads every texture and mesh, and draws everything once out of
  // sight, a little at a time. After this no part of the trail costs extra when it is first seen.
  const prepare = async (pbr: ReturnType<typeof loadJourneyPbrSuite>, deadline: Promise<void>) => {
    if (!drawScene) return
    applySize()
    const drawables: Drawable[] = []
    scene.traverse((object) => {
      if (isDrawable(object)) drawables.push(object)
    })

    // Same kind of target as the film pass, because it decides the colour code in the shaders.
    const probe = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType })
    cleanups.push(() => probe.dispose())
    const twins: THREE.Material[] = []
    const seen = new Set<string>()
    renderer.setRenderTarget(probe)
    for (const object of drawables) {
      const { isInstancedMesh, instanceColor } = object as unknown as THREE.InstancedMesh
      const shape = `${Boolean(isInstancedMesh)}${Boolean(instanceColor)}${Object.keys(object.geometry.attributes)}`
      for (const material of materialsOf(object)) {
        const jobs: THREE.Object3D[] = []
        if (!seen.has(material.uuid + shape)) jobs.push(object)
        if (renderer.shadowMap.enabled && object.castShadow && !seen.has(`shadow${material.uuid}${shape}`)) {
          const twin = depthTwin(object, material)
          if (twin !== object.customDepthMaterial) twins.push(twin)
          jobs.push(Object.create(object, { material: { value: twin } }) as THREE.Object3D)
          seen.add(`shadow${material.uuid}${shape}`)
        }
        seen.add(material.uuid + shape)
        if (!jobs.length) continue
        renderer.setRenderTarget(probe)
        compileOnly(renderer, jobs, camera, scene)
        await breathe()
      }
    }

    // The film passes; the scene itself is done.
    compileInstead(renderer, () => drawScene?.(0), scene)
    await breathe(true)

    await shadersReady(renderer)
    const uploads = texturesOf(drawables)
    // The terrain maps live in uniforms that only exist once its shader is compiled.
    for (const texture of pbr.textures) uploads.add(texture)
    let late = false
    void deadline.then(() => (late = true))
    for (const texture of uploads) {
      while (!texture.image && !late) await nap(16)
      if (!texture.image) continue
      renderer.initTexture(texture)
      await gpuDone(renderer)
      await breathe()
    }

    await breathe(true)

    // First draw of each object, in small groups picked through a spare layer.
    const hidden: THREE.Object3D[] = []
    scene.traverse((object) => {
      if (!object.visible) hidden.push(object)
      object.visible = true
    })
    const before = drawables.map(({ layers, frustumCulled }) => [layers.mask, frustumCulled] as const)
    for (const object of drawables) {
      object.layers.set(1)
      object.frustumCulled = false
    }
    for (let i = 0; i < drawables.length; ) {
      const from = i
      i = Math.min(drawables.length, i + 6)
      for (let k = from; k < i; k++) drawables[k].layers.set(0)
      renderer.shadowMap.needsUpdate = true
      renderer.setRenderTarget(probe)
      renderer.render(scene, camera)
      for (let k = from; k < i; k++) drawables[k].layers.set(1)
      await gpuDone(renderer)
      await breathe()
    }
    renderer.setRenderTarget(null)
    drawables.forEach((object, i) => {
      object.layers.mask = before[i][0]
      object.frustumCulled = before[i][1]
    })
    for (const object of hidden) object.visible = false
    twins.forEach((twin) => twin.dispose())
    await breathe(true)

    walk.at = wanted
    renderer.shadowMap.needsUpdate = true
    applySize()
    let took = Infinity
    for (let tries = 0; tries < 2 && took > FRAME_LIMIT; tries++) {
      const began = performance.now()
      drawScene(0)
      await gpuDone(renderer)
      await breathe(true)
      took = performance.now() - began
    }
    if (took > FRAME_LIMIT) {
      options.onFail?.()
      return
    }
    // The reveal starts once that frame has really reached the screen.
    await Promise.race([new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))), nap(400)])
    await breathe(true)
    live = true
    ensureRunning()
    options.onReady?.()
  }

  const applySize = () => {
    sizeDirty = false
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const ratio = Math.min(devicePixelRatio, maxRatio) * scaler.scale
    const w = Math.max(1, Math.round(width * ratio))
    const h = Math.max(1, Math.round(height * ratio))
    if (w !== canvas.width || h !== canvas.height) renderer.setSize(w, h, false)
    // Real buffer pixels, so the film pass can also go below one pixel per CSS pixel.
    sizePost?.(w, h)
    camera.aspect = width / height
    camera.fov = width > height ? 56 : 70
    if (width > 900) camera.setViewOffset(width, height, -width * 0.16, 0, width, height)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    // Someone reading a chapter does not need the full rate for drifting clouds and grass.
    const calm = walk.at === wanted && now - lastInput > CALM_AFTER
    const interval = pacer.interval(calm)
    if (!pacer.due(now, calm) && !sizeDirty) return
    const gap = now - last
    last = now
    if (scaler.sample(gap, interval, work, calm)) sizeDirty = true
    if (scaler.hopeless) {
      halt()
      options.onFail?.()
      return
    }
    // Resizing clears the canvas, so it only ever happens right before a draw.
    if (sizeDirty) applySize()
    const dt = Math.min(0.05, Math.max(0.001, gap / 1000))
    follow(walk, wanted, dt)
    const ease = 1 - Math.exp(-dt * 4)
    ptrX += (ptrWantX - ptrX) * ease
    ptrY += (ptrWantY - ptrY) * ease
    const began = performance.now()
    drawScene?.(dt)
    work = performance.now() - began
  }

  const halt = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const ensureRunning = () => {
    if (frame || !live || disposed || !active || document.hidden) return
    last = lastInput = performance.now()
    pacer.rest()
    frame = requestAnimationFrame(loop)
  }

  const onVisibility = () => (document.hidden ? halt() : ensureRunning())
  document.addEventListener('visibilitychange', onVisibility)

  // One turn later, so a build error reaches the console instead of the caller.
  load().catch((error: unknown) => {
    if (disposed) return
    console.error('The journey scene could not be built.', error)
    options.onFail?.()
  })

  return {
    setProgress(stop) {
      const next = Math.min(LAST_STOP, Math.max(0, stop))
      if (next !== wanted) lastInput = performance.now()
      wanted = next
      ensureRunning()
    },
    setActive(next) {
      active = next
      if (active) {
        // Coming back from far away is a cut, not a flight over the whole trail.
        if (!frame && Math.abs(walk.at - wanted) > 1) {
          walk.at = wanted
          walk.speed = 0
        }
        ensureRunning()
      } else halt()
    },
    setPointer(nx, ny) {
      lastInput = performance.now()
      ptrWantX = Math.max(-1, Math.min(1, nx))
      ptrWantY = Math.max(-1, Math.min(1, ny))
    },
    resize() {
      if (canvas.clientWidth === width && canvas.clientHeight === height) return
      sizeDirty = true
      scaler.reset()
    },
    dispose() {
      if (disposed) return
      disposed = true
      halt()
      breather.close()
      document.removeEventListener('visibilitychange', onVisibility)
      cleanups.forEach((clean) => clean())
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        mesh.geometry?.dispose()
        const material = mesh.material
        if (Array.isArray(material)) material.forEach((one) => one.dispose())
        else material?.dispose()
        // Instance buffers and shadow maps are freed by the objects that own them.
        ;(object as Partial<THREE.InstancedMesh>).dispose?.()
      })
      renderer.dispose()
      // Frees whatever is left at once; browsers also allow only a few open contexts.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}
