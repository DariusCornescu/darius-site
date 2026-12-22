import * as THREE from 'three'
import { makeRng, visualLandHeight } from './journeyKit.ts'
import { depthOf, pathPoint } from './journeyTerrain.ts'

// Rain and airborne particles. Every particle lives in a box that repeats through the world
// around the camera, so walking the trail moves past them, and all motion runs on the GPU.

const viewport = new THREE.Vector2()

// Pixels per metre at one metre away, so sizes hold at any resolution and device ratio.
function pixelScale(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
  const target = renderer.getRenderTarget()
  const height = target ? target.height : renderer.getDrawingBufferSize(viewport).y
  return camera.projectionMatrix.elements[5] * height * 0.5
}

const RAIN_VERTEX = /* glsl */ `
#define CURTAIN 26.0
attribute vec4 aSeed;
attribute float aKind;
uniform float uTime;
uniform vec2 uDrift;
uniform vec2 uWind;
uniform float uPx;
varying vec2 vUv;
varying float vAlpha;
varying float vKind;

void main() {
  vUv = position.xy;
  vKind = aKind;
  vAlpha = 0.0;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

  if (aKind > 3.5) {
    // The curtain: one sheet across the whole view, far enough to stand behind the near trees.
    // Its pattern is drawn in metres and tied to the compass, so turning the head leaves it still.
    vec4 far = vec4((position.xy * 2.0 - 1.0) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.0, 0.0);
    far.x += projectionMatrix[2][0] / projectionMatrix[0][0];
    far.y += projectionMatrix[2][1] / projectionMatrix[1][1];
    vec3 at = transpose(mat3(viewMatrix)) * far.xyz * CURTAIN;
    vUv = vec2(atan(at.x, -at.z) * CURTAIN, at.y);
    vAlpha = 1.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + at, 1.0);
    return;
  }

  if (aKind > 2.5) {
    // aSeed.xyz is a spot on the ground; each hit lands a little away from the last one.
    float beat = uTime * (1.3 + aSeed.w * 0.9) + aSeed.w * 37.0;
    float age = fract(beat) * 3.6;
    if (age > 1.0) return;
    float roll = fract(sin(floor(beat) * 12.9898 + aSeed.w * 78.233) * 43758.5453);
    vec3 ground = aSeed.xyz + vec3(roll - 0.5, 0.0, fract(roll * 17.0) - 0.5) * 0.7;
    vec4 view = viewMatrix * vec4(ground, 1.0);
    float dist = -view.z;
    if (dist < 1.5) return;
    float size = (0.05 + 0.06 * roll) * (0.55 + 0.45 * age);
    // A ring lying on the ground is a flat ellipse from where the walker stands.
    view.xy += (position.xy - 0.5) * vec2(2.4, 0.85) * size;
    vAlpha = (1.0 - age) * 0.42 * (1.0 - smoothstep(12.0, 26.0, dist));
    gl_Position = projectionMatrix * view;
    return;
  }

  vec3 box = aKind < 0.5 ? vec3(7.0, 8.0, 7.0) : aKind < 1.5 ? vec3(16.0, 13.0, 16.0) : vec3(34.0, 20.0, 34.0);
  float speed = 10.5 + aSeed.w * 4.5;
  float carry = 0.82 + 0.36 * fract(aSeed.w * 7.31);
  vec3 drop = aSeed.xyz * box + vec3(uDrift.x * carry, -speed * uTime, uDrift.y * carry);
  drop = mod(drop - cameraPosition, box) - box * 0.5;
  vec3 view = (viewMatrix * vec4(drop, 0.0)).xyz;
  float dist = -view.z;
  if (dist < 0.7) return;

  // A drop draws the path it falls while the shutter is open.
  float shutter = 0.034 + 0.034 * fract(aSeed.w * 13.7);
  vec3 trail = (viewMatrix * vec4(vec3(uWind.x * carry, -speed, uWind.y * carry) * shutter, 0.0)).xyz;
  vec3 side = normalize(cross(trail, view));

  // Drops close to the lens are out of focus: wider and fainter. Far ones never go under a
  // pixel, they lose opacity instead, which keeps them from flickering.
  float px = uPx / dist;
  float sharp = 0.0035 * (0.7 + 0.6 * fract(aSeed.w * 5.3)) * px;
  float blur = 0.017 * uPx * max(0.0, 1.0 / dist - 0.17);
  float wide = max(sharp + blur, 1.5);
  view += trail * (position.y - 0.5) + side * (position.x - 0.5) * (wide * 1.6 / px);

  // Many faint drops rather than a few bright ones: rain is a veil first and lines second.
  float cover = aKind < 0.5 ? 0.30 : aKind < 1.5 ? 0.34 : 0.46;
  float reach = length(drop.xz) / (box.x * 0.5);
  vAlpha = cover * (0.35 + 0.65 * fract(aSeed.w * 23.9)) * clamp((sharp + 0.55) / wide, 0.12, 1.0);
  vAlpha *= smoothstep(1.1, 3.2, dist) * (1.0 - smoothstep(0.75, 1.0, reach));
  gl_Position = projectionMatrix * vec4(view, 1.0);
}
`

const RAIN_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
uniform float uFlash;
uniform float uTime;
uniform float uSlant;
varying vec2 vUv;
varying float vAlpha;
varying float vKind;

float rHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Far drops as falling columns: each column has its own speed and its own gaps.
float rStreaks(vec2 p, vec2 cell, float speed) {
  p.x += p.y * uSlant;
  float column = floor(p.x / cell.x);
  float own = rHash(vec2(column, 3.7));
  float fall = p.y / cell.y + uTime * speed * (0.85 + 0.3 * own) / cell.y + own * 57.0;
  float row = floor(fall);
  float drop = rHash(vec2(column, row));
  float x = fract(p.x / cell.x) - 0.25 - 0.5 * rHash(vec2(row, column));
  float y = fract(fall);
  return exp(-x * x * 46.0) * smoothstep(0.0, 0.35, y) * (1.0 - smoothstep(0.35, 0.95, y)) * drop * drop;
}

void main() {
  float x = vUv.x * 2.0 - 1.0;
  float a;
  if (vKind > 3.5) {
    // Gusts carry the rain in broad, slow curtains, never in one even wash.
    float gust = 0.62 + 0.38 * sin(vUv.x * 0.21 + vUv.y * 0.05 - uTime * 0.55) * sin(vUv.x * 0.083 + uTime * 0.21 + 1.7);
    float streaks = rStreaks(vUv, vec2(0.17, 1.9), 11.0) * 0.25 + rStreaks(vUv + 41.0, vec2(0.10, 1.25), 8.0) * 0.20;
    // The sheet crosses the ground some way ahead, so it is thinned out well before
    // it gets there, or the meadow behind it starts at a level line.
    float foot = smoothstep(-3.5, 4.5, vUv.y);
    a = (streaks * (0.06 + 0.94 * foot) + 0.13 * foot * (1.0 - smoothstep(6.0, 21.0, vUv.y))) * gust;
  } else if (vKind > 2.5) {
    float ring = length(vUv * 2.0 - 1.0);
    a = exp(-(ring - 0.7) * (ring - 0.7) * 34.0) * (1.0 - smoothstep(0.88, 1.0, ring));
  } else {
    a = exp(-x * x * 3.6) * (1.0 - x * x) * smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
  }
  a *= vAlpha * uStrength * (1.0 + uFlash * 0.7);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor * (1.0 + uFlash * 1.4), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

// Rain for the 2022 storm chapter: drops at three depths, the grey curtain behind them and
// rings where they land, all in one draw call.
export function buildRain(light: boolean) {
  const layers = light ? [30, 800, 1700] : [44, 1100, 2700]
  const splashes = light ? 220 : 520
  const count = 1 + layers[0] + layers[1] + layers[2] + splashes
  const seeds = new Float32Array(count * 4)
  const kinds = new Float32Array(count)
  const rng = makeRng(555)
  // The curtain comes first, so the nearer drops are drawn over it.
  kinds[0] = 4
  let at = 1
  layers.forEach((amount, kind) => {
    for (let i = 0; i < amount; i++, at++) {
      for (let k = 0; k < 4; k++) seeds[at * 4 + k] = rng()
      kinds[at] = kind
    }
  })
  // The ground does not move, so its height is read once here instead of in the shader.
  for (let i = 0; i < splashes; i++, at++) {
    const s = 2.45 + rng() * 1.45
    const z = depthOf(s)
    const x = pathPoint(s)[0] + (rng() - 0.5) * (rng() < 0.6 ? 4 : 14)
    seeds.set([x, visualLandHeight(x, z) + 0.1, z, rng()], at * 4)
    kinds[at] = 3
  }

  const geometry = new THREE.InstancedBufferGeometry()
  geometry.instanceCount = count
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
  geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 1))

  const uniforms = {
    uTime: { value: 0 },
    uDrift: { value: new THREE.Vector2() },
    uWind: { value: new THREE.Vector2(3.2, 2.2) },
    uPx: { value: 800 },
    uStrength: { value: 0 },
    uFlash: { value: 0 },
    uSlant: { value: 0 },
    uColor: { value: new THREE.Color('#8d969f') },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RAIN_VERTEX,
    fragmentShader: RAIN_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const lines = new THREE.Mesh(geometry, material)
  lines.frustumCulled = false
  lines.visible = false

  lines.onBeforeRender = (renderer, _scene, camera) => {
    uniforms.uPx.value = pixelScale(renderer, camera)
    // How far the wind pushes the curtain sideways across this view for each metre of fall.
    const across = camera.matrixWorld.elements
    uniforms.uSlant.value = (uniforms.uWind.value.x * across[0] + uniforms.uWind.value.y * across[2]) / 13
    material.uniformsNeedUpdate = true
  }

  // Call once per frame: strength 0..1, wind as a unit direction plus gust, lightning 0..1.
  const update = (dt: number, strength: number, windX: number, windZ: number, gust: number, flash = 0) => {
    lines.visible = strength > 0.02
    if (!lines.visible) return
    const push = 2.2 + gust * 2.4
    uniforms.uWind.value.set(windX * push, windZ * push)
    uniforms.uStrength.value = strength
    uniforms.uFlash.value = flash
    uniforms.uTime.value += dt
    // Summed step by step, so a change of wind bends the rain instead of making it jump.
    uniforms.uDrift.value.addScaledVector(uniforms.uWind.value, dt)
  }

  return { lines, material, update }
}

const MOTE_VERTEX = /* glsl */ `
uniform float uTime;
uniform vec2 uDrift;
uniform vec3 uBox;
uniform float uFall;
uniform float uSway;
uniform float uSize;
uniform float uSunlit;
uniform vec3 uSunDir;
uniform float uPx;
attribute float aSeed;
varying float vAlpha;
varying float vSoft;

void main() {
  float r2 = fract(aSeed * 17.13);
  float r3 = fract(aSeed * 41.7);
  float t = uTime * (0.5 + r2 * 0.9) + aSeed * 60.0;
  vec3 p = position * uBox;
  p.xz += uDrift * (0.65 + 0.7 * r3);
  p.y -= uFall * uTime * (0.6 + 0.8 * r2);
  p += vec3(sin(t), sin(t * 0.63 + 2.0) * 0.6, cos(t * 0.81)) * uSway;
  p = mod(p - cameraPosition, uBox) - uBox * 0.5;
  vec4 view = viewMatrix * vec4(p, 0.0);
  float dist = -view.z;
  vAlpha = 0.0;
  vSoft = 0.0;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = 1.0;
  if (dist < 0.55) return;

  // Focus sits about nine metres out; nearer specks open into a faint disc.
  float grain = uSize * (0.45 + 1.1 * r3 * r3) * uPx / dist;
  float blur = 0.022 * uPx * max(0.0, 1.0 / dist - 0.11);
  // Snow stays small: against a dusk sky a wide pale disc reads as a star.
  float size = clamp(grain + blur, 1.6, uPx * mix(0.0065, 0.03, uSunlit));
  vSoft = clamp(blur / size, 0.0, 1.0);
  vAlpha = clamp((grain + 0.8) / size, 0.07, 1.0) * (0.4 + 0.6 * r2);

  // Dust shows when it stands between the eye and the sun, and glints as it turns.
  float toSun = max(0.0, dot(normalize(p), uSunDir));
  float lit = 0.4 + 1.1 * pow(toSun, 5.0);
  float glint = 0.65 + 0.35 * sin(t * 2.3);
  vAlpha *= mix(1.0, lit * glint, uSunlit);

  vec2 edge = abs(p.xz) / (uBox.xz * 0.5);
  vAlpha *= (1.0 - smoothstep(0.7, 1.0, max(edge.x, edge.y))) * mix(smoothstep(1.6, 4.5, dist), smoothstep(0.55, 1.4, dist), uSunlit);
  gl_PointSize = size * 1.5;
  gl_Position = projectionMatrix * vec4(view.xyz, 1.0);
}
`

const MOTE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying float vAlpha;
varying float vSoft;

void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float dot0 = exp(-r * r * 5.0) * (1.0 - smoothstep(0.8, 1.0, r));
  float disc = 0.7 * (1.0 - smoothstep(0.45, 0.95, r));
  float a = mix(dot0, disc, vSoft) * vAlpha * uStrength;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

type FieldLook = {
  count: number
  box: [number, number, number]
  color: string
  size: number
  fall: number
  sway: number
  wind: number
  sunlit: number
  blending: THREE.Blending
}

// Pollen in the valley light (2004-2013) and wind-carried snow on the ridge (2025-2027+).
// Both use the same shader program.
export function buildAtmosphere(light: boolean) {
  const rng = makeRng(991)
  // One reading of the sun's side in journeyWorld.ts; it barely turns while pollen is visible.
  const sunDir = new THREE.Vector3(140, 55, -80).normalize()

  const makeField = (look: FieldLook) => {
    const pos = new Float32Array(look.count * 3)
    const seeds = new Float32Array(look.count)
    for (let i = 0; i < look.count; i++) {
      pos[i * 3] = rng()
      pos[i * 3 + 1] = rng()
      pos[i * 3 + 2] = rng()
      seeds[i] = rng()
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    const uniforms = {
      uTime: { value: 0 },
      uDrift: { value: new THREE.Vector2() },
      uBox: { value: new THREE.Vector3(...look.box) },
      uFall: { value: look.fall },
      uSway: { value: look.sway },
      uSize: { value: look.size },
      uSunlit: { value: look.sunlit },
      uSunDir: { value: sunDir },
      uPx: { value: 800 },
      uStrength: { value: 0 },
      uColor: { value: new THREE.Color(look.color) },
    }
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: MOTE_VERTEX,
      fragmentShader: MOTE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: look.blending,
    })
    const points = new THREE.Points(geo, mat)
    points.frustumCulled = false
    points.visible = false

    const wind = new THREE.Vector2()
    points.onBeforeRender = (renderer, _scene, camera) => {
      uniforms.uPx.value = pixelScale(renderer, camera)
      mat.uniformsNeedUpdate = true
    }
    const update = (dt: number, strength: number, windX: number, windZ: number, gust: number) => {
      points.visible = strength > 0.02
      if (!points.visible) return
      const push = look.wind * (0.6 + gust * 0.5)
      wind.set(windX * push, windZ * push)
      uniforms.uStrength.value = strength
      uniforms.uTime.value += dt
      uniforms.uDrift.value.addScaledVector(wind, dt)
    }
    return { points, mat, update }
  }

  const pollen = makeField({
    count: light ? 140 : 320,
    box: [26, 14, 26],
    color: '#ffe0ae',
    size: 0.028,
    fall: -0.05,
    sway: 0.35,
    wind: 0.22,
    sunlit: 1,
    blending: THREE.AdditiveBlending,
  })
  const spindrift = makeField({
    count: light ? 420 : 1100,
    box: [30, 18, 30],
    color: '#e9edf2',
    size: 0.03,
    fall: 0.85,
    sway: 0.28,
    wind: 2.6,
    sunlit: 0,
    blending: THREE.NormalBlending,
  })

  // Call once per frame. Strengths run 0..1; wind is a unit direction plus gust.
  const update = (dt: number, pollenStrength: number, snowStrength: number, windX: number, windZ: number, gust: number) => {
    pollen.update(dt, pollenStrength, windX, windZ, gust)
    spindrift.update(dt, snowStrength, windX, windZ, gust)
  }
  return { pollen, spindrift, update }
}
