import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  GRADE_FRAG_GLSL,
  HEIGHT_FOG_GLSL,
  TERRAIN_SPLAT_FRAG_GLSL,
  applyHeightFog,
  computeAtmosphereParams,
  createHeightFogUniforms,
  createTerrainSplatMaterial,
  createWeatherUniforms,
  enhanceFoliageMaterial,
} from './journeyShaders.ts'
import { buildVolumetricSky } from './journeySky.ts'
import {
  buildWindEffects,
  buildWindGrassField,
  computeWindState,
  createWindUniforms,
} from './journeyWind.ts'
import * as THREE from 'three'

test('computeAtmosphereParams returns finite, bounded values across 0..7 in 0.1 steps', () => {
  for (let i = 0; i <= 70; i++) {
    const p = i / 10
    const a = computeAtmosphereParams(p, i * 0.37)
    for (const [key, val] of Object.entries(a)) {
      assert.ok(Number.isFinite(val), `${key} not finite at p=${p}: ${val}`)
    }
    assert.ok(a.fogDensity > 0 && a.fogDensity < 0.02, `fogDensity out of range at p=${p}: ${a.fogDensity}`)
    assert.ok(a.fogFalloff >= 0.04 && a.fogFalloff <= 0.08, `fogFalloff out of range at p=${p}: ${a.fogFalloff}`)
    assert.ok(a.fogMax >= 0.9 && a.fogMax <= 0.94, `fogMax out of range at p=${p}: ${a.fogMax}`)
    assert.ok(a.wetness >= 0.08 && a.wetness <= 0.95, `wetness out of range at p=${p}: ${a.wetness}`)
    assert.ok(a.exposure >= 0.82 && a.exposure <= 1.18, `exposure out of range at p=${p}: ${a.exposure}`)
    assert.ok(a.bloomStrength >= 0.26 && a.bloomStrength <= 0.42, `bloomStrength out of range at p=${p}: ${a.bloomStrength}`)
    assert.ok(a.bloomThreshold >= 0.76 && a.bloomThreshold <= 0.84, `bloomThreshold out of range at p=${p}: ${a.bloomThreshold}`)
    assert.ok(a.envIntensity >= 0.62 && a.envIntensity <= 1.05, `envIntensity out of range at p=${p}: ${a.envIntensity}`)
    assert.ok(a.warmth >= -0.14 && a.warmth <= 0.14, `warmth out of range at p=${p}: ${a.warmth}`)
    assert.ok(a.snowLine >= 32 && a.snowLine <= 36, `snowLine out of range at p=${p}: ${a.snowLine}`)
    assert.ok(a.day >= 0 && a.day <= 1)
    assert.ok(a.storm >= 0 && a.storm <= 1)
    assert.ok(a.saddle >= 0 && a.saddle <= 1)
    assert.ok(a.summitClear >= 0 && a.summitClear <= 1)
  }

  // Clamps out-of-range and NaN inputs safely.
  assert.deepEqual(computeAtmosphereParams(-3), computeAtmosphereParams(0))
  assert.deepEqual(computeAtmosphereParams(12), computeAtmosphereParams(7))
  assert.deepEqual(computeAtmosphereParams(Number.NaN), computeAtmosphereParams(0))
})

test('atmosphere narrative peaks: storm wetness at 3, saddle fog at 5, summit clarity & fogBaseY at 7', () => {
  const stops = [0, 1, 2, 3, 4, 5, 6, 7].map((s) => computeAtmosphereParams(s, 0))

  // Storm wetness peaks strictly at Stop 3 (2022).
  const maxWetness = Math.max(...stops.map((s) => s.wetness))
  assert.equal(stops[3].wetness, maxWetness)
  assert.ok(stops[3].wetness > 0.8, `expected wet storm >= 0.8, got ${stops[3].wetness}`)
  assert.ok(stops[3].storm > 0.99)
  assert.ok(stops[3].warmth < -0.1)

  // Saddle fog density peaks strictly at Stop 5 (2023-24).
  const maxFog = Math.max(...stops.map((s) => s.fogDensity))
  assert.equal(stops[5].fogDensity, maxFog)
  assert.ok(stops[5].saddle > 0.99)
  assert.ok(stops[5].fogBaseY >= 13 && stops[5].fogBaseY <= 16, `unexpected saddle fogBaseY: ${stops[5].fogBaseY}`)

  // Cabin glow softens bloom gently at Stop 1 (2004).
  assert.ok(stops[1].bloomStrength > stops[0].bloomStrength)
  assert.ok(stops[1].bloomStrength > stops[3].bloomStrength)

  // Summit opens up above the abyss mist sea at Stop 7 (2027+).
  assert.equal(stops[7].summitClear, 1)
  assert.equal(stops[7].snowLine, 32)
  assert.ok(stops[7].fogBaseY >= 21 && stops[7].fogBaseY <= 23, `unexpected summit fogBaseY: ${stops[7].fogBaseY}`)
  assert.ok(stops[7].fogBaseY > stops[5].fogBaseY)
  assert.ok(stops[7].fogDensity < stops[5].fogDensity)
  assert.ok(stops[7].fogDensity < stops[3].fogDensity)
  assert.ok(stops[7].fogFalloff > stops[0].fogFalloff)
  assert.ok(stops[7].warmth > 0.1)
  assert.ok(stops[7].wetness < 0.15)
})

test('GLSL snippets expose expected uniforms, guards, and no USE_FOG dependency', () => {
  for (const token of ['uFogFalloff', 'uFogBaseY', 'uFogDensity', 'uFogMax', 'uFogColor', 'uSunScatterColor', 'uSunDir', 'uTime']) {
    assert.ok(HEIGHT_FOG_GLSL.includes(token), `HEIGHT_FOG_GLSL missing ${token}`)
  }
  assert.ok(HEIGHT_FOG_GLSL.includes('clamp('), 'HEIGHT_FOG_GLSL should clamp exponent range')
  assert.ok(!HEIGHT_FOG_GLSL.includes('USE_FOG'), 'HEIGHT_FOG_GLSL must not depend on USE_FOG')

  for (const token of ['vJBiome', 'vJWorldNormal', 'uWetness', 'uSnowLine', 'uRockMap', 'uForestMap', 'uSnowMap']) {
    assert.ok(TERRAIN_SPLAT_FRAG_GLSL.includes(token), `TERRAIN_SPLAT_FRAG_GLSL missing ${token}`)
  }
  assert.ok(TERRAIN_SPLAT_FRAG_GLSL.includes('2.2'), 'TERRAIN_SPLAT_FRAG_GLSL should decode sRGB albedo explicitly')
  assert.ok(!TERRAIN_SPLAT_FRAG_GLSL.includes('USE_FOG'), 'TERRAIN_SPLAT_FRAG_GLSL must not depend on USE_FOG')

  for (const token of ['uWarmth', 'uExposure', 'uTime', 'tDiffuse', 'tBloom', '0.0007', '0.015']) {
    assert.ok(GRADE_FRAG_GLSL.includes(token), `GRADE_FRAG_GLSL missing ${token}`)
  }
  assert.ok(!GRADE_FRAG_GLSL.includes('USE_FOG'), 'GRADE_FRAG_GLSL must not depend on USE_FOG')
})

test('material factories patch shaders cleanly without USE_FOG and declare aBiomeWeights', () => {
  const fogUniforms = createHeightFogUniforms()
  const weatherUniforms = createWeatherUniforms()
  const tex = new THREE.Texture()
  const layer = { map: tex, normalMap: tex, armMap: tex }

  const splatMat = createTerrainSplatMaterial(
    { forest: layer, trail: layer, rock: layer, snow: layer },
    fogUniforms,
    weatherUniforms,
  )
  assert.equal(splatMat.fog, false)
  assert.equal(splatMat.customProgramCacheKey(), 'journey-terrain-splat-v1')

  const splatShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }
  splatMat.onBeforeCompile(splatShader as never, null as never)
  assert.ok(splatShader.vertexShader.includes('attribute vec4 aBiomeWeights;'))
  assert.ok(splatShader.fragmentShader.includes('uWetness'))
  assert.ok(splatShader.fragmentShader.includes('uFogFalloff'))
  assert.ok(splatShader.fragmentShader.indexOf(TERRAIN_SPLAT_FRAG_GLSL) < splatShader.fragmentShader.indexOf(HEIGHT_FOG_GLSL))

  const foliageMat = new THREE.MeshStandardMaterial()
  const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } }
  enhanceFoliageMaterial(foliageMat, fogUniforms, windUniforms, 0.2, 4.0, 0.14, 'journey-foliage-test')
  const foliageShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }
  foliageMat.onBeforeCompile(foliageShader as never, null as never)
  assert.ok(foliageShader.vertexShader.includes('uWindTime'))
  assert.ok(!foliageShader.vertexShader.includes('uniform float uTime;'))
  assert.ok(
    foliageShader.fragmentShader.indexOf('jSss') > -1 &&
      foliageShader.fragmentShader.indexOf('jSss') < foliageShader.fragmentShader.indexOf('jFogAmt'),
    'foliage SSS must run before height fog attenuation',
  )
})

test('upgraded foliage mipmap alpha preservation and 16-unit terrain splat fallback compile cleanly', () => {
  const fogUniforms = createHeightFogUniforms()
  const weatherUniforms = createWeatherUniforms()
  const windUniforms = createWindUniforms()
  const tex = new THREE.Texture()
  const layer = { map: tex, normalMap: tex, armMap: tex }

  const alphaMat = new THREE.MeshStandardMaterial({ alphaTest: 0.45 })
  enhanceFoliageMaterial(alphaMat, fogUniforms, windUniforms, 0.2, 4.0, 0.14, 'journey-foliage-alpha-test')
  const alphaShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }
  alphaMat.onBeforeCompile(alphaShader as never, null as never)
  assert.ok(alphaShader.vertexShader.includes('uWindDir'))
  assert.ok(alphaShader.vertexShader.includes('uWindGust'))
  assert.ok(alphaShader.vertexShader.includes('jGustWave'))
  assert.ok(!alphaShader.vertexShader.includes('uniform float uTime;'))
  assert.ok(alphaShader.fragmentShader.includes('0.0055'))

  const solidMat = new THREE.MeshStandardMaterial({ alphaTest: 0 })
  enhanceFoliageMaterial(solidMat, fogUniforms, windUniforms, 0.2, 4.0, 0.14, 'journey-foliage-solid-test')
  const solidShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }
  solidMat.onBeforeCompile(solidShader as never, null as never)
  assert.ok(!solidShader.fragmentShader.includes('0.0055'))

  for (const maxTex of [16, 32]) {
    const splatMat = createTerrainSplatMaterial(
      { forest: layer, trail: layer, rock: layer, snow: layer, meadow: layer, cliff: layer },
      fogUniforms,
      weatherUniforms,
    )
    const splatShader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    }
    splatMat.onBeforeCompile(splatShader as never, { capabilities: { maxTextures: maxTex } } as never)
    assert.ok(splatShader.fragmentShader.includes('uMeadowMap'))
    assert.ok(splatShader.fragmentShader.includes('uRockMap'))
    assert.ok(!splatShader.fragmentShader.includes('#define J_SPLAT_FULL_EXTRA'))
    const customSamplers = splatShader.fragmentShader.match(/uniform\s+sampler2D\s+u\w+\s*;/g) ?? []
    assert.ok(
      customSamplers.length <= 12,
      `terrain splat fragment shader must stay <= 12 custom samplers (got ${customSamplers.length} for maxTextures=${maxTex})`,
    )
    const uniformTexCount = Object.keys(splatShader.uniforms).filter((k) => /Map|Normal|Arm$/.test(k)).length
    assert.ok(
      uniformTexCount <= 12,
      `terrain splat shader.uniforms must bind <= 12 textures (got ${uniformTexCount} for maxTextures=${maxTex})`,
    )
  }
})

test('computeWindState returns finite, bounded, normalized alpine wind across 0..7', () => {
  for (let i = 0; i <= 70; i++) {
    const p = i / 10
    const w = computeWindState(p, i * 0.43)
    for (const [key, val] of Object.entries(w)) {
      assert.ok(Number.isFinite(val), `${key} not finite at p=${p}: ${val}`)
    }
    assert.ok(w.windStrength >= 0.55 && w.windStrength <= 2.9, `windStrength out of range at p=${p}: ${w.windStrength}`)
    assert.ok(w.gustStrength >= 0.4 && w.gustStrength <= 1.8, `gustStrength out of range at p=${p}: ${w.gustStrength}`)
    const mag = Math.hypot(w.windDirX, w.windDirZ)
    assert.ok(Math.abs(mag - 1) < 1e-6, `windDir not normalized at p=${p}: ${mag}`)
  }

  // Storm squalls surge above the valley breeze; high ridge wind is brisker than 2004 valley.
  const valley = computeWindState(0.8, 0)
  const storm = computeWindState(3.0, 0)
  const ridge = computeWindState(6.8, 0)
  assert.ok(storm.windStrength > valley.windStrength)
  assert.ok(storm.gustStrength > valley.gustStrength)
  assert.ok(ridge.windStrength > valley.windStrength)

  // Clamps out-of-range and NaN inputs safely.
  assert.deepEqual(computeWindState(-5, 0), computeWindState(0, 0))
  assert.deepEqual(computeWindState(15, 0), computeWindState(7, 0))
  assert.deepEqual(computeWindState(Number.NaN, Number.NaN), computeWindState(0, 0))
})

test('buildVolumetricSky, buildWindGrassField, and buildWindEffects construct and patch shaders cleanly', () => {
  const sky = buildVolumetricSky()
  const skyMat = sky.mesh.material as THREE.ShaderMaterial
  assert.equal(skyMat.side, THREE.BackSide)
  assert.equal(skyMat.depthWrite, false)
  assert.equal(skyMat.fog, false)
  for (const key of ['top', 'low', 'sunCol', 'sunDir', 'time', 'uStorm', 'uDay', 'uSummitClear', 'uLightning', 'uWindDir']) {
    assert.ok(key in sky.uniforms, `volumetric sky missing uniform ${key}`)
  }
  for (const token of ['jCloudFbm4', 'sunMarch', 'cirrusMask', 'uWindDir', 'uLightning']) {
    assert.ok(skyMat.fragmentShader.includes(token), `volumetric sky shader missing ${token}`)
  }
  assert.ok(!skyMat.fragmentShader.includes('USE_FOG'))
  sky.mesh.geometry.dispose()
  skyMat.dispose()

  const fogUniforms = createHeightFogUniforms()
  const windUniforms = createWindUniforms()
  const grassGroup = buildWindGrassField(true, fogUniforms, windUniforms)
  assert.equal(grassGroup.children.length, 1)
  const grassMesh = grassGroup.children[0] as THREE.InstancedMesh
  assert.ok(grassMesh instanceof THREE.InstancedMesh)
  assert.equal(grassMesh.castShadow, false)
  assert.equal(grassMesh.receiveShadow, true)
  assert.ok(grassMesh.count > 0 && grassMesh.count <= 7500)

  const grassMat = grassMesh.material as THREE.MeshStandardMaterial
  const grassShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }
  grassMat.onBeforeCompile(grassShader as never, null as never)
  assert.ok(grassShader.vertexShader.includes('uWindTime'))
  assert.ok(grassShader.vertexShader.includes('uWindDir'))
  assert.ok(grassShader.vertexShader.includes('uWindGust'))
  assert.ok(grassShader.vertexShader.includes('aBladeTip'))
  assert.ok(!grassShader.vertexShader.includes('uniform float uTime;'))
  assert.ok(
    grassShader.fragmentShader.indexOf('jSss') > -1 &&
      grassShader.fragmentShader.indexOf('jSss') < grassShader.fragmentShader.indexOf('jFogAmt'),
    'grass SSS must run before height fog attenuation',
  )
  grassMesh.geometry.dispose()
  grassMat.dispose()

  const fx = buildWindEffects(true, fogUniforms, windUniforms)
  assert.equal(fx.group.children.length, 2)
  const cam = new THREE.Vector3(0, 10, -20)
  const fogCol = new THREE.Color('#7d8fa3')
  const sunCol = new THREE.Color('#ffdbb8')
  for (const s of [0, 1, 3, 5, 6.8]) {
    const w = computeWindState(s, s * 2.1)
    fx.update(0.016, s * 2.1, cam, s, s === 3 ? 1 : 0, s === 5 ? 1 : 0, s > 6 ? 1 : 0, w.windDirX, w.windDirZ, w.gustStrength, fogCol, sunCol)
  }
  fx.dispose()
})

test('materials with the same shader share one program key', () => {
  const fog = createHeightFogUniforms()
  const wind = createWindUniforms()
  const plain = [0, 1].map((i) => {
    const mat = new THREE.MeshStandardMaterial()
    applyHeightFog(mat, fog, `journey-anything-${i}`)
    return mat.customProgramCacheKey()
  })
  assert.equal(plain[0], plain[1])

  // Different sway must not mean different source, or sharing the program would be wrong.
  const plants = [0.1, 0.3].map((amp, i) => {
    const mat = new THREE.MeshStandardMaterial({ alphaTest: 0.4 })
    enhanceFoliageMaterial(mat, fog, wind, amp, 2 + amp, amp, `journey-plant-${i}`)
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    }
    mat.onBeforeCompile(shader as never, null as never)
    return { key: mat.customProgramCacheKey(), shader }
  })
  assert.equal(plants[0].key, plants[1].key)
  assert.equal(plants[0].shader.vertexShader, plants[1].shader.vertexShader)
  assert.equal(plants[0].shader.fragmentShader, plants[1].shader.fragmentShader)
  assert.notDeepEqual(plants[0].shader.uniforms.uWindFlex.value, plants[1].shader.uniforms.uWindFlex.value)

  const solid = new THREE.MeshStandardMaterial()
  enhanceFoliageMaterial(solid, fog, wind, 0, 1, 0.1, 'journey-plant-0')
  assert.notEqual(solid.customProgramCacheKey(), plants[0].key)
})
