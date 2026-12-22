import * as THREE from 'three'
import { LAST_STOP, depthOf, landHeight, pathPoint, ridges, smoothstep } from './journeyTerrain.ts'
import { makeRng } from './journeyKit.ts'

// Sky dome, clouds, stars, light shafts, distant ranges and the sea of clouds.
// Everything far away reads one shared set of sky uniforms, so ranges and clouds dissolve into
// exactly the colour of the sky behind them.

const skyUniforms = {
  top: { value: new THREE.Color('#354b84') },
  low: { value: new THREE.Color('#eab495') },
  sunCol: { value: new THREE.Color('#ffdbb8') },
  sunDir: { value: new THREE.Vector3(0.7, 0.28, 0.3).normalize() },
  time: { value: 0 },
  uStorm: { value: 0 },
  uDay: { value: 0 },
  uSummitClear: { value: 0 },
  uLightning: { value: 0 },
  uWindDir: { value: new THREE.Vector2(0.88, 0.47).normalize() },
}

const SKY_UNIFORMS_GLSL = /* glsl */ `
  uniform vec3 top;
  uniform vec3 low;
  uniform vec3 sunCol;
  uniform vec3 sunDir;
  uniform float uStorm;
  uniform float uDay;
`

// Clear-air colour in a direction: pale band at the horizon, cooler away from the sun, slate blue
// overhead. The palette is pulled towards measured twilight tones, its raw oranges clip to red.
const SKY_BASE_GLSL = /* glsl */ `
  // The sunset goes out well before the storm peaks, or the rain falls in front of an orange sky.
  float jStormy() {
    return smoothstep(0.05, 0.78, uStorm);
  }
  vec3 jSunTint() {
    return mix(sunCol, vec3(1.0, 0.74, 0.50), 0.65) * (1.0 - jStormy() * 0.92);
  }
  vec3 jSkyBase(vec3 dir) {
    float stormy = jStormy();
    float clear = 1.0 - stormy;
    vec3 lowC = mix(low, mix(vec3(0.80, 0.58, 0.42), vec3(0.74, 0.46, 0.30), uDay), 0.78 * clear);
    vec3 topC = mix(top, mix(vec3(0.10, 0.19, 0.36), vec3(0.035, 0.070, 0.155), uDay), 0.8 * clear);
    lowC = mix(lowC, vec3(0.066, 0.076, 0.090), stormy * 0.92);
    topC = mix(topC, vec3(0.018, 0.022, 0.029), stormy * 0.8);
    float az = dot(normalize(dir.xz + vec2(1e-4)), normalize(sunDir.xz)) * 0.5 + 0.5;
    lowC *= mix(vec3(1.0), mix(vec3(0.60, 0.72, 0.98), vec3(1.06, 1.0, 0.94), smoothstep(0.1, 0.95, az)), clear);
    vec3 midC = mix(lowC, topC, 0.55) * mix(vec3(1.0), vec3(0.86, 1.02, 1.24), clear);
    float y = max(dir.y, 0.0);
    vec3 col = mix(lowC, midC, smoothstep(0.0, 0.30, y));
    col = mix(col, topC, smoothstep(0.12, 0.72, y));
    float mu = max(dot(dir, sunDir), 0.0);
    float mu4 = mu * mu * mu * mu;
    return col + jSunTint() * (mu4 * mu4 * 0.16 + pow(mu, 40.0) * 0.30);
  }
`

const NOISE_SIZE = 256
let noiseTexture: THREE.DataTexture | null = null

// One small tiling texture replaces the per-pixel noise of the whole sky.
// r: soft fractal noise, g: cauliflower billows (round lumps, sharp creases).
function getNoiseTexture() {
  if (noiseTexture) return noiseTexture
  const size = NOISE_SIZE
  const rng = makeRng(4177)
  const soft = new Float32Array(size * size)
  const billow = new Float32Array(size * size)
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

  for (let octave = 0, cells = 4, amp = 0.5; octave < 5; octave++, cells *= 2, amp *= 0.5) {
    const lattice = Float32Array.from({ length: cells * cells }, rng)
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells
      const iy = Math.floor(gy)
      const wy = ease(gy - iy)
      const row = iy * cells
      const next = ((iy + 1) % cells) * cells
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells
        const ix = Math.floor(gx)
        const wx = ease(gx - ix)
        const jx = (ix + 1) % cells
        const a = lattice[row + ix] + (lattice[row + jx] - lattice[row + ix]) * wx
        const b = lattice[next + ix] + (lattice[next + jx] - lattice[next + ix]) * wx
        soft[y * size + x] += (a + (b - a) * wy) * amp
      }
    }
  }

  for (let octave = 0, cells = 5, amp = 0.62; octave < 2; octave++, cells *= 2, amp *= 0.5) {
    const points = Float32Array.from({ length: cells * cells * 2 }, rng)
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells
      const iy = Math.floor(gy)
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells
        const ix = Math.floor(gx)
        let nearest = 4
        for (let oy = -1; oy <= 1; oy++) {
          const cy = (iy + oy + cells) % cells
          for (let ox = -1; ox <= 1; ox++) {
            const c = (cy * cells + ((ix + ox + cells) % cells)) * 2
            const dx = ix + ox + points[c] - gx
            const dy = iy + oy + points[c + 1] - gy
            const d = dx * dx + dy * dy
            if (d < nearest) nearest = d
          }
        }
        billow[y * size + x] += Math.max(0, 1 - nearest) * amp
      }
    }
  }

  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = Math.min(255, Math.max(0, (soft[i] - 0.5) * 1.7 + 0.5) * 255)
    data[i * 4 + 1] = Math.min(255, billow[i] * 255)
    data[i * 4 + 3] = 255
  }
  const tex = new THREE.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  noiseTexture = tex
  return tex
}

// The world disposes materials, not their textures. A disposed texture uploads again if reused.
function withNoise(material: THREE.ShaderMaterial) {
  const tex = getNoiseTexture()
  material.uniforms.uNoise = { value: tex }
  material.addEventListener('dispose', () => tex.dispose())
  return material
}

type CloudPuff = {
  sprite: THREE.Mesh
  baseX: number
  baseY: number
  baseZ: number
  driftAmp: number
  driftSpeed: number
  phase: number
  baseOpacity: number
  role: 'storm' | 'mist'
}

// Storm deck over 2022 and mist in the 2023-24 saddle: one merged mesh each. The camera always
// travels towards -z, so the banks can face +z and carry their height above the ground per vertex,
// which lets them thin out before they touch land instead of being cut by it.
export function buildClouds(light: boolean) {
  const group = new THREE.Group()
  const puffs: CloudPuff[] = []
  const rng = makeRng(909)
  const COLS = 10
  const ROWS = 5

  const addBank = (
    role: 'storm' | 'mist',
    count: number,
    from: number,
    span: number,
    spread: number,
    lift: [number, number],
    size: [number, number, number, number],
    opacity: number,
  ) => {
    const banks = Array.from({ length: count }, () => {
      const [px, py, z] = pathPoint(from + rng() * span)
      return {
        x: px + (rng() - 0.5) * spread,
        y: py + lift[0] + rng() * lift[1],
        z,
        w: size[0] + rng() * size[1],
        h: size[2] + rng() * size[3],
        seed: rng(),
        strength: 0.7 + rng() * 0.3,
      }
    }).sort((a, b) => a.z - b.z)

    const position: number[] = []
    const shape: number[] = []
    const extra: number[] = []
    const index: number[] = []
    for (const bank of banks) {
      const first = position.length / 3
      for (let row = 0; row <= ROWS; row++) {
        for (let col = 0; col <= COLS; col++) {
          const u = col / COLS
          const v = row / ROWS
          const x = bank.x + (u - 0.5) * bank.w
          const y = bank.y + (v - 0.5) * bank.h
          position.push(x, y, bank.z)
          shape.push(u, v)
          extra.push(bank.seed, bank.strength * smoothstep(0, 7, y - landHeight(x, bank.z)))
        }
      }
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const a = first + row * (COLS + 1) + col
          const c = a + COLS + 1
          index.push(a, a + 1, c, a + 1, c + 1, c)
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(shape, 2))
    geometry.setAttribute('aBank', new THREE.Float32BufferAttribute(extra, 2))
    geometry.setIndex(index)

    const material = withNoise(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: { ...skyUniforms, uColor: { value: new THREE.Color('#8b93a8') }, uOpacity: { value: opacity } },
        vertexShader: /* glsl */ `
          attribute vec2 aBank;
          varying vec2 vUv;
          varying vec2 vBank;
          varying vec3 vToFrag;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vToFrag = wp.xyz - cameraPosition;
            float dist = length(vToFrag);
            // Banks dissolve before the lens reaches them, and far ones belong to the haze.
            vBank = vec2(aBank.x, aBank.y * smoothstep(7.0, 34.0, dist) * (1.0 - smoothstep(110.0, 200.0, dist)));
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uNoise;
          uniform float time;
          uniform vec3 uColor;
          uniform float uOpacity;
          ${SKY_UNIFORMS_GLSL}
          varying vec2 vUv;
          varying vec2 vBank;
          varying vec3 vToFrag;
          ${SKY_BASE_GLSL}
          void main() {
            vec2 q = vUv * 2.0 - 1.0;
            float body = 1.0 - dot(q, q);
            if (body <= 0.0 || vBank.y <= 0.003) discard;
            float n = texture2D(uNoise, vUv * vec2(0.55, 0.24) + vec2(vBank.x * 7.0 + time * 0.0045, vBank.x * 3.0)).r;
            // The noise alone can keep a bank opaque up to its rim, which then shows as a hard arc
            // across the sky, so the rim always takes it down to nothing.
            float a = smoothstep(0.12, 0.95, body * 0.75 + (n - 0.42) * 1.1) * smoothstep(0.0, 0.45, body) * vBank.y * uOpacity;
            vec3 air = jSkyBase(normalize(vec3(vToFrag.x, max(vToFrag.y, 0.0) + 2.0, vToFrag.z)));
            vec3 col = mix(uColor, air, 0.42 * (1.0 - uStorm)) * (0.78 + 0.34 * vUv.y + 0.22 * (n - 0.5));
            // Water droplets scatter all colours alike, so a bank only takes a hint of the sunset.
            col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))) * vec3(0.99, 1.0, 1.04), col, 0.35);
            gl_FragColor = vec4(col, a);
          }
        `,
      }),
    )
    const mesh = new THREE.Mesh(geometry, material)
    mesh.renderOrder = 20
    // The world tints each bank through these two fields, as it would a sprite material.
    Object.defineProperty(material, 'color', { value: material.uniforms.uColor.value })
    Object.defineProperty(material, 'opacity', {
      get: () => material.uniforms.uOpacity.value,
      set: (value: number) => {
        material.uniforms.uOpacity.value = value
      },
    })
    group.add(mesh)
    puffs.push({ sprite: mesh, baseX: 0, baseY: 0, baseZ: 0, driftAmp: 2.2, driftSpeed: 0.09, phase: rng() * 6.28, baseOpacity: opacity, role })
  }

  addBank('storm', light ? 7 : 12, 2.45, 1.15, 90, [15, 14], [52, 40, 15, 11], 0.6)
  addBank('mist', light ? 8 : 14, 4.45, 1.35, 70, [3, 8], [46, 34, 9, 8], 0.62)

  return { group, puffs }
}

// Polar fan around a point of the trail: vertices are dense where the eye is close, sparse far out.
function buildFan(centreZ: number, inner: number, outer: number, halfAngle: number, columns: number, rows: number, curve: number, farFirst: boolean) {
  const position = new Float32Array((columns + 1) * (rows + 1) * 3)
  for (let row = 0; row <= rows; row++) {
    const r = inner + (outer - inner) * Math.pow(row / rows, curve)
    for (let col = 0; col <= columns; col++) {
      const angle = (col / columns - 0.5) * 2 * halfAngle
      const i = (row * (columns + 1) + col) * 3
      position[i] = Math.sin(angle) * r
      position[i + 2] = centreZ - Math.cos(angle) * r
    }
  }
  const index = new Uint32Array(columns * rows * 6)
  let k = 0
  for (let step = 0; step < rows; step++) {
    const row = farFirst ? rows - 1 - step : step
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col
      const c = a + columns + 1
      index.set([a, a + 1, c, a + 1, c + 1, c], k)
      k += 6
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  return geometry
}

const SEA_LEVEL = 40
const RANGE_NEAR = 330
const RANGE_HALF_ANGLE = 1.3

// Height of the distant mountains: low foothills first, then a high chain with a few massifs.
function rangeHeight(x: number, z: number) {
  const r = Math.hypot(x, z - depthOf(LAST_STOP))
  const warp = (ridges(x * 0.0011 + 5.1, z * 0.0011) - 0.5) * 150
  const crest = ridges((x + warp) * 0.0019 + 2.7, (z - warp) * 0.0019 + 9.4)
  const massif = 0.62 + 0.3 * Math.sin(x * 0.0052 + 0.9) + 0.2 * Math.sin(x * 0.0117 + 2.4)
  const foothills = smoothstep(RANGE_NEAR, 560, r) * 62
  const chain = smoothstep(600, 1180, r) * 250 * massif
  // The chain runs out into low hills at both ends: from the first peak those ends are in view.
  const angle = Math.abs(Math.atan2(x, depthOf(LAST_STOP) - z)) / RANGE_HALF_ANGLE
  const ends = 1 - smoothstep(0.7, 0.97, angle)
  // Crags: they break the long smooth flanks and the skyline into spurs and notches.
  const crags = (ridges((x + warp * 0.3) * 0.0105 + 3.3, z * 0.0105 + 1.8) - 0.52) * (10 * smoothstep(400, 700, r) + chain * 0.34)
  return 6 + ((foothills + chain) * (0.05 + 1.22 * Math.pow(crest, 2.1)) + crags) * ends - smoothstep(1300, 1430, r) * 420
}

// The mountains past the last summit: one continuous eroded relief, so ridges, valleys and
// overlaps are real. Blended over the sky while it is revealed, with depth writes on so near
// ridges hide far ones and no pixel is shaded twice.
export function buildHorizonRanges() {
  const group = new THREE.Group()
  const geometry = buildFan(depthOf(LAST_STOP), RANGE_NEAR, 1430, RANGE_HALF_ANGLE, 236, 56, 1, false)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < position.count; i++) position.setY(i, rangeHeight(position.getX(i), position.getZ(i)))
  geometry.computeVertexNormals()

  const material = withNoise(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      fog: false,
      uniforms: {
        ...skyUniforms,
        reveal: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vN = normal;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float reveal;
        ${SKY_UNIFORMS_GLSL}
        varying vec3 vN;
        varying vec3 vW;
        ${SKY_BASE_GLSL}
        void main() {
          vec3 toFrag = vW - cameraPosition;
          float dist = length(toFrag);
          vec3 dir = toFrag / dist;
          // Relief too fine for the mesh, read twice: as it is, and one step towards the sun. Height
          // is added to depth so the two never cancel on a slope that faces the trail; when they
          // did, every face was combed into parallel streaks like draped cloth.
          vec2 p = vec2(vW.x + vW.z * 0.25, vW.z * 0.85 - vW.y * 0.75) * 0.0062;
          vec2 sunStep = vec2(0.73, -0.56) * 0.011;
          float broad = texture2D(uNoise, p).r;
          float broadSun = texture2D(uNoise, p + sunStep).r;
          vec2 q = p * 4.3 + vec2(broad * 0.35, 0.21);
          float fine = texture2D(uNoise, q).r;
          float fineSun = texture2D(uNoise, q + sunStep * 1.4).r;
          // Beds of harder rock, tilted and bent, so a face is broken across as well as down.
          float ledge = texture2D(uNoise, vec2((vW.x + vW.z * 0.6) * 0.0056, vW.y * 0.017 + vW.x * 0.0032 + broad * 0.4)).r;
          float crest = 1.0 - abs(broad * 2.0 - 1.0);
          float crestSun = 1.0 - abs(broadSun * 2.0 - 1.0);
          vec3 n = normalize(vN);
          float relief = (crest - crestSun) * 0.85 + (fine - fineSun) * 0.8;
          float sunlit = clamp(dot(n, sunDir) * 1.15 + relief + 0.08, 0.0, 1.0);
          // Snow fills the gullies and gentle ground; ribs and walls stay bare in broken patches.
          float hold = n.y + (fine - 0.5) * 0.75 + (ledge - 0.5) * 0.42 + (0.62 - crest) * 0.42;
          float snow = smoothstep(0.58, 0.78, hold + smoothstep(90.0, 230.0, vW.y) * 0.05);
          vec3 rock = vec3(0.060, 0.074, 0.104) * (0.7 + 0.6 * fine);
          vec3 albedo = mix(rock, vec3(0.66, 0.68, 0.74), snow);
          vec3 skyFill = mix(top, vec3(0.16, 0.22, 0.36), 0.7) * (0.55 + 0.45 * n.y + relief * 0.4);
          vec3 col = albedo * (skyFill * 1.15 + jSunTint() * sunlit * 1.25);
          // Aerial perspective: distance, plus haze pooled in the valleys.
          vec3 air = jSkyBase(normalize(vec3(dir.x, max(dir.y, 0.0) * 0.6 + 0.015, dir.z)));
          air *= mix(vec3(0.62, 0.82, 1.14), vec3(1.0), smoothstep(0.35, 1.0, exp(-max(vW.y - 40.0, 0.0) * 0.012)));
          float haze = 1.0 - exp(-dist * 0.00062);
          float pool = exp(-max(vW.y - ${SEA_LEVEL.toFixed(1)}, 0.0) * 0.024);
          col = mix(col, air, clamp(max(haze, pool), 0.0, 1.0));
          gl_FragColor = vec4(col, reveal);
        }
      `,
    }),
  )
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 6
  group.add(mesh)
  return { group, reveal: material.uniforms.reveal }
}

// The sea of clouds under the last summit: a displaced sheet out to the horizon, thinned wherever
// land comes close to its surface so the shore is always soft.
export function buildCloudSea() {
  // Centred well behind the summit and wide open: a fan that starts at the summit has its side
  // edges in view on the way there, and the sea ends in a straight cut above a green valley.
  const geometry = buildFan(depthOf(6.1), 6, 1500, 1.42, 96, 58, 2.3, true)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const groundY = new Float32Array(position.count)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const r = Math.hypot(x, z - depthOf(LAST_STOP))
    const onLand = Math.abs(x) < 158 && z > -778
    groundY[i] = Math.max(onLand ? landHeight(x, z) : -40, r > RANGE_NEAR ? rangeHeight(x, z) : -40)
    position.setY(i, SEA_LEVEL)
  }
  geometry.setAttribute('aGround', new THREE.BufferAttribute(groundY, 1))

  const material = withNoise(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { ...skyUniforms, alphaBoost: { value: 0.92 } },
      vertexShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float time;
        attribute float aGround;
        varying vec3 vW;
        varying float vClear;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 uv0 = wp.xz * 0.0042 + vec2(time * 0.0011, time * 0.0004);
          float lump = textureLod(uNoise, uv0, 2.0).g;
          float swell = textureLod(uNoise, uv0 * 0.23, 2.0).r;
          wp.y += (lump - 0.60) * 17.0 + (swell - 0.5) * 11.0;
          vW = wp.xyz;
          vClear = wp.y - aGround;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float time;
        uniform float alphaBoost;
        ${SKY_UNIFORMS_GLSL}
        varying vec3 vW;
        varying float vClear;
        ${SKY_BASE_GLSL}
        void main() {
          // Only a sea when seen from above: it fades out as the camera sinks to its level.
          float above = smoothstep(1.0, 9.0, cameraPosition.y - ${SEA_LEVEL.toFixed(1)});
          if (above <= 0.0) discard;
          vec3 toFrag = vW - cameraPosition;
          float dist = length(toFrag);
          vec2 uv0 = vW.xz * 0.0042 + vec2(time * 0.0011, time * 0.0004);
          vec2 uv1 = uv0 * 3.1 + vec2(time * 0.0016, 0.37);
          vec2 toSun = normalize(sunDir.xz);
          float big = texture2D(uNoise, uv0).g;
          float fine = texture2D(uNoise, uv1).g;
          float h = big + fine * 0.34;
          float hSun = texture2D(uNoise, uv0 + toSun * 0.030).g + texture2D(uNoise, uv1 + toSun * 0.045).g * 0.34;
          float swell = texture2D(uNoise, uv0 * 0.23).r;
          float lit = clamp(0.34 + (h - hSun) * 2.6 + (swell - 0.5) * 0.9, 0.0, 1.0);
          float crease = smoothstep(0.35, 1.05, h);
          vec3 shade = mix(vec3(0.105, 0.150, 0.275), low, 0.10) * (0.40 + 0.95 * crease);
          vec3 sunny = jSunTint() * 0.80 + vec3(0.06, 0.05, 0.07);
          vec3 col = mix(shade, sunny, lit * (0.25 + 0.75 * crease));
          vec3 dir = toFrag / dist;
          vec3 air = jSkyBase(normalize(vec3(dir.x, 0.012, dir.z)));
          col = mix(col, air, 1.0 - exp(-dist * dist * 0.0000022 - dist * 0.0005));
          // Opaque only where the cloud is deeper than a spruce is tall, so trees either sink out of
          // sight or stand in thin mist, and never show a cut line.
          float shore = smoothstep(2.0, 13.0, vClear + (h - 0.75) * 6.0);
          float lens = smoothstep(6.0, 40.0, dist);
          gl_FragColor = vec4(col, shore * lens * above * min(1.0, alphaBoost * 1.04));
        }
      `,
    }),
  )
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 17
  return { mesh, uniforms: material.uniforms }
}

// Faint shafts of low sun: one mesh for the 2004 valley, one for the last summit, one material each.
export function buildGodRays() {
  const group = new THREE.Group()
  const makeShafts = (planes: [number, number, number, number, number, number][], col: string, baseOp: number, mode: 'valley' | 'summit') => {
    const position: number[] = []
    const uv: number[] = []
    const index: number[] = []
    for (const [x, y, z, w, h, rot] of planes) {
      const first = position.length / 3
      const cos = Math.cos(rot)
      const sin = Math.sin(rot)
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const lx = (u - 0.5) * w
        const ly = (v - 0.5) * h
        position.push(x + lx * cos - ly * sin, y + lx * sin + ly * cos, z)
        uv.push(u, v)
      }
      index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geometry.setIndex(index)
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color(col) }, opacity: { value: baseOp } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vNear;
        void main() {
          vUv = uv;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          // Gone before the walker reaches it, or it would cut through the trees around him.
          vNear = smoothstep(24.0, 70.0, -view.z);
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float opacity;
        varying vec2 vUv;
        varying float vNear;
        void main() {
          float across = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5));
          float len = smoothstep(0.0, 0.4, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
          gl_FragColor = vec4(color, across * across * len * opacity * vNear);
        }
      `,
    })
    const mesh = new THREE.Mesh(geometry, mat)
    mesh.renderOrder = 19
    group.add(mesh)
    return { mesh, mat, baseOp, mode }
  }

  const shafts = [
    makeShafts([[14, 24, -105, 26, 72, 0.42], [-8, 22, -142, 30, 80, 0.36]], '#ffd3a6', 0.08, 'valley'),
    makeShafts([[70, 112, -700, 90, 240, 0.52], [8, 104, -770, 70, 230, 0.46]], '#f2b48c', 0.05, 'summit'),
  ]
  return { group, shafts }
}

// Stars only high up, where dusk is already dark, with a natural spread of brightness: many faint,
// few bright. The fade is baked in the colours, which additive blending turns into transparency.
export function buildStars(light: boolean) {
  const count = light ? 260 : 520
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const rng = makeRng(11)
  const palette = [new THREE.Color('#fff5e4'), new THREE.Color('#cfe3ff'), new THREE.Color('#ffe6d0')]
  for (let i = 0; i < count; i++) {
    const around = rng() * Math.PI * 2
    const up = 0.34 + rng() * 0.66
    const flat = Math.sqrt(1 - up * up)
    positions.set([Math.cos(around) * flat * 1700, up * 1700, Math.sin(around) * flat * 1700], i * 3)
    const c = palette[Math.floor(rng() * palette.length)]
    const glow = (0.04 + 0.4 * Math.pow(rng(), 6)) * smoothstep(0.38, 0.75, up)
    colors.set([c.r * glow, c.g * glow, c.b * glow], i * 3)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      vertexColors: true,
      size: 1.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
}

export type VolumetricSky = {
  mesh: THREE.Mesh
  uniforms: typeof skyUniforms
}

export function buildVolumetricSky(): VolumetricSky {
  const material = withNoise(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { ...skyUniforms },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float time;
        uniform float uSummitClear;
        uniform float uLightning;
        uniform vec2 uWindDir;
        ${SKY_UNIFORMS_GLSL}
        varying vec3 vDir;
        ${SKY_BASE_GLSL}

        // Two scales of the baked fractal noise stand in for a four-octave loop.
        float jCloudFbm4(float mass, float puffs) {
          return mass * 0.64 + puffs * 0.36;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float mu = max(dot(dir, sunDir), 0.0);
          vec3 sunTint = jSunTint();
          vec3 base = jSkyBase(dir);
          // A sun of true size, with the glare of the air around it, both gone behind the storm.
          vec3 col = base + sunTint * (smoothstep(0.99985, 0.99996, mu) * 2.4 + pow(mu, 420.0) * 0.32) * (1.0 - jStormy());

          if (dir.y > 0.008) {
            float horizonFade = smoothstep(0.008, 0.14, dir.y);
            vec2 wDir = uWindDir;
            vec2 wPerp = vec2(-wDir.y, wDir.x);

            // Cloud deck, flattened towards the horizon. Its grid is turned away from the wind and
            // each read bends the next one, so no bank ends in a ruler-straight diagonal.
            float stormy = jStormy();
            vec2 deck = dir.xz / (dir.y + 0.16) * mix(vec2(0.13, 0.215), vec2(0.17), stormy) - wDir * (time * 0.0024);
            deck = mat2(0.809, 0.588, -0.588, 0.809) * deck;
            float mass = texture2D(uNoise, deck).r;

            // Cirrus: one stretched fetch, combed along the wind.
            vec2 high = dir.xz / (dir.y + 0.30);
            float along = dot(high, wDir) - time * 0.0016;
            float cross2 = dot(high, wPerp);
            float wisp = texture2D(uNoise, vec2(along * 0.12 + mass * 0.10, cross2 * 0.42 + along * 0.05 + mass * 0.20)).r;
            float cirrusMask = smoothstep(0.42, 0.95, wisp) * horizonFade * (1.0 - stormy);
            col = mix(col, base * 0.72 + sunTint * mix(0.34, 0.24, uDay), cirrusMask * 0.5);

            float puffs = texture2D(uNoise, deck * 3.3 + vec2(wisp * 0.30 + 0.31, 0.17 - wisp * 0.22)).r;
            float density = jCloudFbm4(mass, puffs);
            float coverage = mix(0.50, 0.10, stormy);
            float cloudAlpha = smoothstep(coverage, coverage + mix(0.36, 0.34, stormy), density) * horizonFade;
            if (cloudAlpha > 0.004) {
              float toward = texture2D(uNoise, deck + normalize(sunDir.xz) * 0.022).r;
              float sunMarch = clamp(0.46 + (mass - toward) * 1.8 + (puffs - 0.5) * 0.5 - (density - coverage) * mix(0.75, 0.35, stormy), 0.0, 1.0);
              float glow = mu * mu * mu;
              vec3 cloudShadow = mix(base * vec3(0.58, 0.63, 0.68), vec3(0.017, 0.021, 0.027), stormy);
              vec3 cloudLit = mix(base * 0.55 + sunTint * (0.42 + glow * 0.45), vec3(0.082, 0.094, 0.110), stormy);
              vec3 cloudCol = mix(cloudShadow, cloudLit, sunMarch);
              cloudCol += vec3(0.75, 0.86, 1.0) * uLightning * uStorm * smoothstep(0.45, 0.9, density) * 0.9;
              col = mix(col, cloudCol, cloudAlpha * mix(0.70 - uSummitClear * 0.12, 0.97, stormy));
            }
          }
          col += vec3(0.24, 0.30, 0.42) * uLightning * uStorm * 0.35;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  )

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 14), material)
  mesh.frustumCulled = false
  // Last of the opaque pass, so pixels already covered by land and trees are never shaded as sky.
  mesh.renderOrder = 5
  return { mesh, uniforms: skyUniforms }
}
