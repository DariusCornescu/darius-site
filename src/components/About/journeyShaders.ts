// Shaders shared by the 3D journey on /about: fog and air, terrain, swaying
// foliage, and the final film pass.

import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { SNOW_DROP } from './journeyTerrain.ts'

export type HeightFogUniforms = {
  uFogColor: { value: THREE.Color }
  uSunScatterColor: { value: THREE.Color }
  uSunDir: { value: THREE.Vector3 }
  uFogDensity: { value: number }
  uFogFalloff: { value: number }
  uFogBaseY: { value: number }
  uFogMax: { value: number }
  uTime: { value: number }
}

export type WeatherUniforms = {
  uWetness: { value: number }
  uSnowLine: { value: number }
}

export type WindUniforms = {
  uTime: { value: number }
  uWind: { value: number }
  uWindDir?: { value: THREE.Vector2 }
  uGust?: { value: number }
}

export type AtmosphereParams = {
  fogDensity: number
  fogFalloff: number
  fogBaseY: number
  fogMax: number
  wetness: number
  snowLine: number
  exposure: number
  bloomStrength: number
  bloomThreshold: number
  warmth: number
  envIntensity: number
  storm: number
  saddle: number
  summitClear: number
  day: number
}

export type TerrainSplatLayer = {
  map: THREE.Texture
  normalMap: THREE.Texture
  armMap: THREE.Texture
}

// Only the maps the shader samples are required, so the others need not be downloaded.
export type TerrainSplatMaps = {
  forest: TerrainSplatLayer
  trail: { map: THREE.Texture }
  rock?: TerrainSplatLayer
  snow: Omit<TerrainSplatLayer, 'armMap'> & { armMap?: THREE.Texture }
  meadow?: { map: THREE.Texture }
  cliff?: TerrainSplatLayer
}

export type CinemaPostFx = {
  render: (dt: number, params: AtmosphereParams) => void
  resize: (width: number, height: number, pixelRatio: number) => void
  dispose: () => void
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

const smoothstep = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low), 0, 1)
  return t * t * (3 - 2 * t)
}

const bump = (center: number, width: number, x: number) => {
  const d = (x - center) / width
  return Math.exp(-(d * d))
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function createHeightFogUniforms(): HeightFogUniforms {
  return {
    uFogColor: { value: new THREE.Color(0x7d8fa3) },
    uSunScatterColor: { value: new THREE.Color(0xf2bd87) },
    uSunDir: { value: new THREE.Vector3(140, 62, -80).normalize() },
    uFogDensity: { value: 0.0028 },
    uFogFalloff: { value: 0.045 },
    uFogBaseY: { value: 3.2 },
    uFogMax: { value: 0.92 },
    uTime: { value: 0 },
  }
}

export function createWeatherUniforms(): WeatherUniforms {
  return {
    uWetness: { value: 0.24 },
    uSnowLine: { value: 36 },
  }
}

export function computeAtmosphereParams(progress: number, clock = 0): AtmosphereParams {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 7)
  const t = Number.isFinite(clock) ? clock : 0

  const day = smoothstep(0, 7, p)
  const cabinGlow = bump(1, 0.55, p)
  const storm = bump(3, 0.55, p)
  const saddle = bump(5, 0.65, p)
  const summitClear = smoothstep(6.0, 7.0, p)

  // Stop down once the ground turns white, as a photographer would, or the snow clips.
  const onSnow = smoothstep(5.4, 6.6, p)

  const mistBreath = Math.sin(t * 0.21) * 0.00012

  const rawWetness = 0.24 + 0.04 * smoothstep(0.5, 2.5, p) + storm * 0.6 + saddle * 0.16
  const wetness = clamp(lerp(rawWetness, 0.12, summitClear), 0.08, 0.95)

  const fogDensity = clamp(0.0028 + storm * 0.0068 + saddle * 0.0072 - summitClear * 0.0005 + mistBreath, 0.0018, 0.012)
  const fogFalloff = clamp(0.045 + storm * 0.008 + saddle * 0.009 + summitClear * 0.023, 0.04, 0.075)
  const fogBaseY = 3.2 + day * 9.5 + saddle * 3.4 + summitClear * 9.3
  const fogMax = clamp(0.92 + storm * 0.02 + saddle * 0.015 - summitClear * 0.02, 0.9, 0.94)

  const exposure = clamp(1.1 - storm * 0.02 - saddle * 0.02 - onSnow * 0.2 - summitClear * 0.07, 0.82, 1.18)
  const bloomStrength = clamp(0.28 + cabinGlow * 0.14 + summitClear * 0.06 - storm * 0.02, 0.26, 0.42)
  const bloomThreshold = clamp(0.82 - cabinGlow * 0.05 - summitClear * 0.02 + storm * 0.02, 0.76, 0.84)
  const envIntensity = clamp(0.88 - storm * 0.26 - saddle * 0.1 + summitClear * 0.17, 0.62, 1.05)
  const warmth = clamp(0.03 + cabinGlow * 0.04 - storm * 0.16 - saddle * 0.11 + summitClear * 0.16, -0.14, 0.14)
  const snowLine = 36 - summitClear * 4

  return {
    fogDensity,
    fogFalloff,
    fogBaseY,
    fogMax,
    wetness,
    snowLine,
    exposure,
    bloomStrength,
    bloomThreshold,
    warmth,
    envIntensity,
    storm,
    saddle,
    summitClear,
    day,
  }
}

// World-space height fog plus a thin layer of air. The air takes blue first, so distant ridges
// turn cool and pale the way they do in a photograph, whatever colour the sky has.
// Runs independently of Three.js scene.fog.
export const HEIGHT_FOG_GLSL = /* glsl */ `
{
  vec3 jToFrag = vJWorldPos - cameraPosition;
  float jDist = length(jToFrag);
  float jMistWarp =
    sin(vJWorldPos.x * 0.018 + uTime * 0.06) *
    cos(vJWorldPos.z * 0.018 - uTime * 0.045);
  float jHA = clamp(uFogFalloff * (cameraPosition.y - uFogBaseY), -4.0, 12.0);
  float jHB = clamp(uFogFalloff * (vJWorldPos.y - uFogBaseY), -4.0, 12.0);
  float jDk = jHB - jHA;
  float jAvgExp = abs(jDk) < 0.01
    ? exp(-0.5 * (jHA + jHB))
    : (exp(-jHA) - exp(-jHB)) / jDk;
  float jMistTau = uFogDensity * min(jDist * jAvgExp * (1.0 + jMistWarp * 0.2), 4000.0);
  vec3 jTau = jMistTau * vec3(0.92, 1.0, 1.1) + jDist * vec3(0.0005, 0.0009, 0.0016);
  vec3 jFogAmt = clamp(1.0 - exp(-jTau), 0.0, uFogMax);
  float jSunSide = max(dot(jToFrag, uSunDir) / max(jDist, 0.0001), 0.0);
  float jSun2 = jSunSide * jSunSide;
  vec3 jAirCol = mix(vec3(dot(uFogColor, vec3(0.2126, 0.7152, 0.0722))) * vec3(0.9, 1.0, 1.14), uFogColor, 0.4);
  vec3 jFogCol = mix(jAirCol, mix(jAirCol, uSunScatterColor * vec3(0.9, 1.12, 1.1), 0.45), jSun2 * jSun2 * 0.5);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, jFogCol, jFogAmt);
}
`

const NOISE_HELPERS_GLSL = /* glsl */ `
float jHash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}
// Value noise with its slope: x = value, yz = derivative.
vec3 jNoiseD(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = jHash21(i);
  float b = jHash21(i + vec2(1.0, 0.0));
  float c = jHash21(i + vec2(0.0, 1.0));
  float d = jHash21(i + vec2(1.0, 1.0));
  float k = a - b - c + d;
  return vec3(
    a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y,
    6.0 * f * (1.0 - f) * (vec2(b - a, c - a) + k * u.yx)
  );
}
float jNoise2(vec2 p) {
  return jNoiseD(p).x;
}
vec3 jFbmD(vec2 p) {
  vec3 n = 0.5 * jNoiseD(p);
  vec3 o = jNoiseD(p * 2.07);
  n += vec3(0.25 * o.x, 0.5175 * o.yz);
  o = jNoiseD(p * 4.285);
  return n + vec3(0.125 * o.x, 0.5356 * o.yz);
}
float jFbm2(vec2 p) {
  return jFbmD(p).x;
}
`

// Terrain splat over three biomes, 10 custom samplers (Windows GPUs stop at 16 units and the
// shadow and environment maps need theirs). A layer is only sampled where it shows: gradients
// are taken up front so the reads can sit inside branches without breaking mip selection.
export const TERRAIN_SPLAT_FRAG_GLSL = /* glsl */ `
vec3 jNW = normalize(vJWorldNormal);
vec2 jWpXZ = vJWorldPos.xz;
vec3 jPdx = dFdx(vJWorldPos);
vec3 jPdy = dFdy(vJWorldPos);
float jViewDist = length(vJWorldPos - cameraPosition);
vec3 jMacro = jFbmD(jWpXZ * 0.037);
float jMacroN = jMacro.x;
vec3 jMacroSlope = vec3(-jMacro.y, 0.0, -jMacro.z) * 0.159;
vec3 jDetail = jFbmD(jWpXZ * 0.19 + vec2(17.3, -9.1));
float jDetailN = jDetail.x;
float jMicroN = jNoise2(jWpXZ * 1.35 + vec2(-5.4, 8.2));
float jEdgePerturb = (jMacroN - 0.5) * 0.34 + (jDetailN - 0.5) * 0.26 + (jMicroN - 0.5) * 0.12;

float jFlat = max(jNW.y, 0.0);
float jSlopeRock = smoothstep(0.42, 0.72, 1.0 - jFlat + jEdgePerturb * 0.35);
float jSnowCap = smoothstep(0.54, 0.76, jFlat + jEdgePerturb * 0.5);
// The fourth weight says how far the snow line has come down here (journeyTerrain.ts, snowDrop).
float jSnowAlt = smoothstep(uSnowLine - 5.0, uSnowLine + 7.0, vJWorldPos.y + vJBiome.w * ${SNOW_DROP.toFixed(1)} + jEdgePerturb * 14.0);

float jWForest = max(0.0, vJBiome.x + jEdgePerturb * 0.42);
float jWRock = max(0.0, vJBiome.y + jSlopeRock * 0.85 + (jDetailN - 0.5) * 0.24);
float jWSnow = max(0.0, vJBiome.z * (0.45 + 0.55 * jSnowAlt) + jSnowCap * jSnowAlt * 0.55 + jEdgePerturb * 0.34) * jSnowCap;

// On white slopes the rock shows as broken ledges with snow lying between them. The mesh is too
// coarse to say more than "steep here", which alone would paint one soft grey patch.
if (jSnowAlt > 0.01) {
  float jLedges = jNoise2(vec2((vJWorldPos.x + vJWorldPos.z * 0.7) * 0.21 + jDetailN * 2.5, vJWorldPos.y * 0.8 + jMacroN * 4.0));
  float jCrags = jLedges * 0.55 + jDetailN * 0.3 + jMicroN * 0.25;
  jWRock = mix(jWRock, 1.2 * smoothstep(0.33, 0.38, (1.0 - jFlat) * 1.6 + (jCrags - 0.5) * 1.1 - 0.1 * (1.0 - smoothstep(25.0, 60.0, jViewDist))), jSnowAlt);
}

// Squared weights: snow and turf end in a broken edge instead of a long airbrushed fade
jWForest *= jWForest;
jWRock *= jWRock;
jWSnow *= jWSnow * 1.5;
float jWSum = jWForest + jWRock + jWSnow;
if (jWSum < 0.0001) {
  jWForest = 1.0;
  jWSum = 1.0;
}
jWForest /= jWSum;
jWRock /= jWSum;
jWSnow /= jWSum;

float jLedge = smoothstep(0.60, 0.88, jFlat) * smoothstep(0.26, 0.62, jDetailN * 0.5 + jMacroN * 0.5) * (1.0 - jSnowAlt * 0.85);

// Turf and spruce floor. The second read is turned and larger, and takes over with distance,
// which is what hides the repeat across the valley.
vec3 jFCol = vec3(0.0);
vec3 jFArm = vec3(1.0, 0.9, 0.0);
vec3 jFNor = vec3(0.0);
if (jWForest + jWRock * jLedge > 0.01) {
  const mat2 jTurn = mat2(0.80, 0.60, -0.60, 0.80);
  vec2 jUvA = jWpXZ * 0.14;
  vec2 jUvB = jTurn * jWpXZ * 0.037 + vec2(0.37, 0.71);
  vec2 jAx = jPdx.xz * 0.14;
  vec2 jAy = jPdy.xz * 0.14;
  vec2 jBx = jTurn * jPdx.xz * 0.037;
  vec2 jBy = jTurn * jPdy.xz * 0.037;
  float jFar = clamp(smoothstep(0.28, 0.72, jMacroN) * 0.34 + smoothstep(18.0, 110.0, jViewDist) * 0.5, 0.0, 0.8);
  float jMeadowMask =
    (1.0 - smoothstep(26.0, 42.0, vJWorldPos.y + (jMacroN - 0.5) * 10.0)) *
    smoothstep(0.24, 0.62, jMacroN * 0.75 + 0.25) *
    smoothstep(0.45, 0.82, jFlat);
  vec3 jForestCol = mix(textureGrad(uForestMap, jUvA, jAx, jAy).rgb, textureGrad(uForestMap, jUvB, jBx, jBy).rgb, jFar);
  vec3 jMeadowCol = mix(textureGrad(uMeadowMap, jUvA, jAx, jAy).rgb, textureGrad(uMeadowMap, jUvB, jBx, jBy).rgb, jFar);
  jForestCol = pow(jForestCol, vec3(2.2)) * vec3(0.52, 0.72, 0.52);
  // Lower slopes are green, higher ones turn to dry alpine grass, in patches
  float jDry = clamp(smoothstep(8.0, 32.0, vJWorldPos.y) * 0.5 + (jDetailN - 0.4) * 0.7, 0.0, 1.0);
  jMeadowCol = pow(jMeadowCol, vec3(2.2)) * mix(vec3(0.34, 0.66, 0.50), vec3(0.56, 0.74, 0.66), jDry);
  jFCol = mix(jForestCol, jMeadowCol, jMeadowMask) * mix(0.80, 1.18, jDetailN);
  jFArm = textureGrad(uForestArm, jUvA, jAx, jAy).rgb;
  jFArm = mix(jFArm, vec3(jFArm.r, 0.88, 0.0), jMeadowMask * 0.6);
  jFNor = textureGrad(uForestNormal, jUvA, jAx, jAy).rgb * 2.0 - 1.0;
}

// Rock: triplanar, but an axis that faces away is not read. The scan is a red-brown cliff, so
// most of its hue is dropped in favour of the grey limestone of these mountains.
vec3 jRCol = vec3(0.0);
vec3 jRArm = vec3(1.0, 0.9, 0.0);
vec3 jRDeltaW = vec3(0.0);
if (jWRock > 0.01) {
  vec3 jTriW = max(abs(jNW) - 0.22, 0.0);
  jTriW *= jTriW * jTriW;
  jTriW /= max(jTriW.x + jTriW.y + jTriW.z, 0.0001);
  float jRockFar = 0.25 + 0.45 * smoothstep(20.0, 130.0, jViewDist);
  vec3 jRTex = vec3(0.0);
  jRArm = vec3(0.0);
  for (int jAxis = 0; jAxis < 3; jAxis++) {
    float jAw = jTriW[jAxis];
    if (jAw < 0.02) continue;
    vec2 jUv = jAxis == 0 ? vJWorldPos.zy : (jAxis == 1 ? vJWorldPos.xz : vJWorldPos.xy);
    vec2 jUx = jAxis == 0 ? jPdx.zy : (jAxis == 1 ? jPdx.xz : jPdx.xy);
    vec2 jUy = jAxis == 0 ? jPdy.zy : (jAxis == 1 ? jPdy.xz : jPdy.xy);
    vec3 jFine = textureGrad(uRockMap, jUv * 0.082, jUx * 0.082, jUy * 0.082).rgb;
    vec3 jBroad = textureGrad(uRockMap, jUv * 0.019 + vec2(0.19, 0.43), jUx * 0.019, jUy * 0.019).rgb;
    jRTex += mix(jFine, jBroad, jRockFar) * jAw;
    jRArm += textureGrad(uRockArm, jUv * 0.082, jUx * 0.082, jUy * 0.082).rgb * jAw;
    vec2 jRn = textureGrad(uRockNormal, jUv * 0.082, jUx * 0.082, jUy * 0.082).rg * 2.0 - 1.0;
    jRDeltaW += (jAxis == 0 ? vec3(0.0, jRn.y, jRn.x) : (jAxis == 1 ? vec3(jRn.x, 0.0, jRn.y) : vec3(jRn, 0.0))) * jAw;
  }
  jRTex = pow(jRTex, vec3(2.2));
  float jRLuma = dot(jRTex, vec3(0.2126, 0.7152, 0.0722));
  float jBeds = sin(vJWorldPos.y * 0.62 + jMacroN * 7.0 + jDetailN * 5.0);
  jRCol = mix(vec3(jRLuma) * vec3(0.90, 1.0, 1.08), jRTex, 0.10) * 1.6;
  jRCol *= (0.96 + 0.04 * jBeds) * mix(0.72, 1.2, jDetailN);
  jRCol = mix(jRCol, jFCol, jLedge * 0.85);
  // Wet from the melting snow around it, so it stays dark beside the white.
  jRCol *= 1.0 - 0.4 * jSnowAlt;
  jRArm = mix(jRArm, jFArm, jLedge * 0.6);
}

// Snow: mostly its own clean white, the scan only adds a little texture
vec3 jSCol = vec3(0.0);
vec3 jSArm = vec3(1.0, 0.7, 0.0);
vec3 jSNor = vec3(0.0);
if (jWSnow > 0.01) {
  vec2 jSUv = jWpXZ * 0.11;
  vec2 jSx = jPdx.xz * 0.11;
  vec2 jSy = jPdy.xz * 0.11;
  float jSTex = textureGrad(uSnowMap, jSUv, jSx, jSy).g;
  jSCol = vec3(0.55, 0.59, 0.635) * mix(0.80, 1.06, smoothstep(0.35, 0.8, jSTex)) * mix(0.92, 1.05, jMacroN);
  float jSparkle = smoothstep(0.80, 0.98, jNoise2(jWpXZ * 9.5 + vec2(3.7, -6.1))) * (1.0 - smoothstep(8.0, 30.0, jViewDist));
  jSArm.g = mix(0.74, 0.36, jSparkle);
  jSNor = (textureGrad(uSnowNormal, jSUv, jSx, jSy).rgb * 2.0 - 1.0) * 0.6;
}

vec3 jAlbedo = jFCol * jWForest + jRCol * jWRock + jSCol * jWSnow;
vec3 jArm = jFArm * jWForest + jRArm * jWRock + jSArm * jWSnow;
vec2 jFlatDelta = jFNor.xy * jWForest + jSNor.xy * jWSnow;
vec3 jSplatNormalW = normalize(
  jNW +
  vec3(jFlatDelta.x, 0.0, jFlatDelta.y) * 1.15 +
  jRDeltaW * jWRock * 1.5 +
  jMacroSlope * mix(0.28, 0.85, clamp(jWRock + jWForest * 0.35, 0.0, 1.0)) -
  // Slopes too far away for the snow and rock maps to be seen keep some relief from the noise.
  vec3(jDetail.y, 0.0, jDetail.z) * 0.19 * (jWRock * 1.8 + jWSnow * 1.4) * smoothstep(20.0, 70.0, jViewDist)
);

// Wetness darkens and polishes rock most; the trail handles its own in journeyLand.ts
float jWetLocal = clamp(uWetness * (0.4 + 0.6 * jWRock) * (1.0 - jWSnow), 0.0, 1.0);
jAlbedo *= mix(1.0, mix(0.76, 0.62, jWRock), jWetLocal);

float jAo = mix(0.62, 1.0, clamp(jArm.r, 0.0, 1.0));
diffuseColor.rgb *= jAlbedo * jAo;

float jBaseRough = clamp(jArm.g, 0.12, 1.0);
float jWetRoughTarget = mix(0.36, 0.24, jWRock);
float jSplatRoughness = mix(jBaseRough, min(jBaseRough, jWetRoughTarget), jWetLocal * (0.35 + 0.65 * jWRock));
float jSplatMetalness = 0.0;
`

// The one full-size pass: bloom, tone mapping and grade together, straight to the canvas.
// AgX instead of ACES: strong light fades towards white as film does, so a sunset stays gold
// rather than turning into flat orange. J_LIGHT leaves out the lens fringe.
export const GRADE_FRAG_GLSL = /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uTime;
uniform float uExposure;
uniform float uWarmth;
varying vec2 vUv;

vec3 jAgx(vec3 c) {
  // sRGB > Rec.2020 > AgX inset, folded into one matrix
  c = mat3(
    0.544812, 0.140419, 0.088817,
    0.373797, 0.754108, 0.178860,
    0.081381, 0.105397, 0.732315
  ) * c;
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 c2 = c * c;
  vec3 c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  c = mat3(
    1.1271005818, -0.1413297635, -0.1413297635,
    -0.1106066431, 1.1578237022, -0.1106066431,
    -0.0164939387, -0.0164939387, 1.2519364066
  ) * c;
  c = pow(max(c, vec3(0.0)), vec3(2.2));
  c = mat3(
    1.6605, -0.1246, -0.0182,
    -0.5876, 1.1329, -0.1006,
    -0.0728, -0.0083, 1.1187
  ) * c;
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec2 centered = vUv - 0.5;
  float edge2 = dot(centered, centered) * 4.0;
  vec3 col = texture2D(tDiffuse, vUv).rgb;
  #ifndef J_LIGHT
    vec2 fringe = centered * (0.0007 * edge2);
    col.r = texture2D(tDiffuse, vUv + fringe).r;
    col.b = texture2D(tDiffuse, vUv - fringe).b;
  #endif
  col += texture2D(tBloom, vUv).rgb * uBloom;

  col = sRGBTransferOETF(vec4(jAgx(col * uExposure), 1.0)).rgb;

  // AgX is flat on purpose; this puts the contrast back without closing the blacks
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.75);

  // White balance as a gain, so black stays neutral
  col *= 1.0 + uWarmth * vec3(0.3, 0.05, -0.32);

  // Purple and pink do not belong in this landscape: more green turns them to slate and gold
  float purple = max(min(col.r, col.b * 1.04) - col.g, 0.0);
  col += purple * vec3(-0.1, 0.5, -0.02);

  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float chroma = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  col = mix(vec3(luma), col, 1.18 - 0.36 * smoothstep(0.22, 0.75, chroma));

  col *= 1.0 - 0.15 * smoothstep(0.35, 1.5, edge2);

  // Film grain at 24 fps; it also hides banding in the sky
  float frame = mod(floor(uTime * 24.0), 512.0);
  vec3 g = fract((gl_FragCoord.xyx + frame * 7.31) * 0.1031);
  g += dot(g, g.yzx + 33.33);
  float grain = fract((g.x + g.y) * g.z) - 0.5;
  col += grain * 0.015 * (1.0 - 0.5 * luma);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

const QUAD_VERT_GLSL = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

// First bloom step: 4x4 pixels down to one, keeping what is above the threshold. Each read is
// weighted by its brightness so a single sparkling pixel cannot flicker the whole glow.
const BLOOM_BRIGHT_FRAG_GLSL = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0);
    vec3 c = min(texture2D(tDiffuse, vUv + o * uTexel).rgb, vec3(24.0));
    float l = max(c.r, max(c.g, c.b));
    float knee = max(l - uThreshold, 0.0);
    float w = 1.0 / (1.0 + l);
    sum += vec4(c * (knee / max(l, 0.0001)), 1.0) * w;
  }
  gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
}
`

// Dual-filter blur: each step halves the size on the way down and adds itself back going up.
const BLOOM_BLUR_FRAG_GLSL = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform float uGain;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb * 4.0;
  c += texture2D(tDiffuse, vUv + uTexel).rgb;
  c += texture2D(tDiffuse, vUv - uTexel).rgb;
  c += texture2D(tDiffuse, vUv + vec2(uTexel.x, -uTexel.y)).rgb;
  c += texture2D(tDiffuse, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(c * 0.125 * uGain, 1.0);
}
`

export function applyHeightFog(
  mat: THREE.MeshStandardMaterial,
  fogUniforms: HeightFogUniforms,
  cacheKey: string,
  extraHook?: (shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) => void,
): void {
  mat.fog = false
  // Without a hook the source is always the same, so every such material shares one key and the
  // GPU compiles it once per feature set instead of once per material.
  const programKey = extraHook ? cacheKey : 'journey-fog'
  mat.customProgramCacheKey = () => programKey
  mat.onBeforeCompile = (shader, renderer) => {
    shader.uniforms.uFogColor = fogUniforms.uFogColor
    shader.uniforms.uSunScatterColor = fogUniforms.uSunScatterColor
    shader.uniforms.uSunDir = fogUniforms.uSunDir
    shader.uniforms.uFogDensity = fogUniforms.uFogDensity
    shader.uniforms.uFogFalloff = fogUniforms.uFogFalloff
    shader.uniforms.uFogBaseY = fogUniforms.uFogBaseY
    shader.uniforms.uFogMax = fogUniforms.uFogMax
    shader.uniforms.uTime = fogUniforms.uTime

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vJWorldPos;`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 jWPos = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          jWPos = batchingMatrix * jWPos;
        #endif
        #ifdef USE_INSTANCING
          jWPos = instanceMatrix * jWPos;
        #endif
        jWPos = modelMatrix * jWPos;
        vJWorldPos = jWPos.xyz;`,
      )

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vJWorldPos;
uniform vec3 uFogColor;
uniform vec3 uSunScatterColor;
uniform vec3 uSunDir;
uniform float uFogDensity;
uniform float uFogFalloff;
uniform float uFogBaseY;
uniform float uFogMax;
uniform float uTime;`,
    )

    // Run chained hooks BEFORE appending HEIGHT_FOG_GLSL so extras like foliage SSS
    // get attenuated properly by fog.
    extraHook?.(shader, renderer)

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `${HEIGHT_FOG_GLSL}\n#include <dithering_fragment>`,
    )
  }
}

// The normal maps know nothing of the slope they lie on. On a slope that faces away from a low sun
// single bumps would still catch it, as hard bright flecks, so each light is faded by the slope.
const TERRAIN_LIGHTS_GLSL = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
  directLight.color *= smoothstep( - 0.02, 0.2, dot( nonPerturbedNormal, directLight.direction ) );`,
)

export function createTerrainSplatMaterial(
  maps: TerrainSplatMaps,
  fogUniforms: HeightFogUniforms,
  weatherUniforms: WeatherUniforms,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0,
    color: 0xffffff,
  })
  const meadowLayer = maps.meadow ?? maps.forest
  const cliffLayer = maps.cliff ?? maps.rock ?? maps.forest

  applyHeightFog(mat, fogUniforms, 'journey-terrain-splat-v1', (shader) => {
    shader.uniforms.uWetness = weatherUniforms.uWetness
    shader.uniforms.uSnowLine = weatherUniforms.uSnowLine

    shader.uniforms.uForestMap = { value: maps.forest.map }
    shader.uniforms.uForestNormal = { value: maps.forest.normalMap }
    shader.uniforms.uForestArm = { value: maps.forest.armMap }

    shader.uniforms.uMeadowMap = { value: meadowLayer.map }

    // Read by the footpath that journeyLand.ts adds to this material
    shader.uniforms.uTrailMap = { value: maps.trail.map }

    // Bind steep rock/cliff triplanar slots directly to cliff_side PBR (with rock fallback)
    shader.uniforms.uRockMap = { value: cliffLayer.map }
    shader.uniforms.uRockNormal = { value: cliffLayer.normalMap }
    shader.uniforms.uRockArm = { value: cliffLayer.armMap }

    shader.uniforms.uSnowMap = { value: maps.snow.map }
    shader.uniforms.uSnowNormal = { value: maps.snow.normalMap }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aBiomeWeights;
varying vec4 vJBiome;
varying vec3 vJWorldNormal;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vJBiome = aBiomeWeights;
        vec3 jLocalN = objectNormal;
        #ifdef USE_INSTANCING
          jLocalN = mat3(instanceMatrix) * jLocalN;
        #endif
        vJWorldNormal = normalize(mat3(modelMatrix) * jLocalN);`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vJBiome;
varying vec3 vJWorldNormal;
uniform float uWetness;
uniform float uSnowLine;
uniform sampler2D uForestMap;
uniform sampler2D uForestNormal;
uniform sampler2D uForestArm;
uniform sampler2D uMeadowMap;
uniform sampler2D uTrailMap;
uniform sampler2D uRockMap;
uniform sampler2D uRockNormal;
uniform sampler2D uRockArm;
uniform sampler2D uSnowMap;
uniform sampler2D uSnowNormal;
${NOISE_HELPERS_GLSL}`,
      )
      .replace('#include <lights_fragment_begin>', TERRAIN_LIGHTS_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${TERRAIN_SPLAT_FRAG_GLSL}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = jSplatRoughness;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor = jSplatMetalness;`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 jNView = normalize((viewMatrix * vec4(jSplatNormalW, 0.0)).xyz);
          #ifdef DOUBLE_SIDED
            jNView *= faceDirection;
          #endif
          normal = jNView;
        }`,
      )
  })

  return mat
}

export function enhanceFoliageMaterial(
  mat: THREE.MeshStandardMaterial,
  fogUniforms: HeightFogUniforms,
  windUniforms: WindUniforms,
  minY: number,
  maxY: number,
  amp: number,
  cacheKey: string,
): void {
  const defaultWindDir = { value: new THREE.Vector2(0.86, 0.51) }
  const defaultGust = { value: 1.0 }

  const flex = { value: new THREE.Vector3(minY, maxY, amp) }

  applyHeightFog(mat, fogUniforms, cacheKey, (shader) => {
    shader.uniforms.uWindFlex = flex
    // Use dedicated vertex uniform names so fogUniforms.uTime and windUniforms.uTime never collide.
    shader.uniforms.uWindTime = windUniforms.uTime
    shader.uniforms.uWind = windUniforms.uWind
    shader.uniforms.uWindDir = windUniforms.uWindDir ?? defaultWindDir
    shader.uniforms.uWindGust = windUniforms.uGust ?? defaultGust

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWind;
uniform vec2 uWindDir;
uniform float uWindGust;
uniform vec3 uWindFlex;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float jWFlex = smoothstep(uWindFlex.x, uWindFlex.y, position.y);
        vec2 jWAnchor = vec2(0.0);
        #ifdef USE_INSTANCING
          jWAnchor = instanceMatrix[3].xz;
        #else
          jWAnchor = modelMatrix[3].xz;
        #endif
        float jWSeed = jWAnchor.x * 0.34 + jWAnchor.y * 0.27;
        vec2 jWindDir = length(uWindDir) > 0.0001 ? normalize(uWindDir) : vec2(0.86, 0.51);
        float jAlong = dot(jWAnchor, jWindDir);
        float jCross = dot(jWAnchor, vec2(-jWindDir.y, jWindDir.x));
        float jGustWave = 0.55 + 0.45 * sin(jAlong * 0.068 - uWindTime * 1.45 + sin(jCross * 0.045) * 1.6);
        float jFlutter = sin(uWindTime * 3.1 + jWSeed * 1.9) * 0.24 + sin(uWindTime * 1.35 + jWSeed) * 0.76;
        float jPush = (0.38 * jGustWave * uWindGust + jFlutter * 0.62) * uWindFlex.z * uWind * jWFlex;
        transformed.xz += jWindDir * jPush;
        transformed.y -= abs(jPush) * 0.14;`,
      )

    if (mat.alphaTest > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `diffuseColor.a = clamp(diffuseColor.a * (1.0 + clamp(length(vJWorldPos - cameraPosition) * 0.0055, 0.0, 0.65)), 0.0, 1.0);
#include <alphatest_fragment>`,
      )
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `{
        vec3 jViewDirW = normalize(cameraPosition - vJWorldPos);
        float jSss = clamp(dot(-jViewDirW, uSunDir), 0.0, 1.0);
        jSss *= jSss * jSss;
        gl_FragColor.rgb += diffuseColor.rgb * uSunScatterColor * jSss * 0.42;
      }\n#include <dithering_fragment>`,
    )
  })
  // The sway numbers are uniforms, so all plants share one program per alpha mode.
  mat.customProgramCacheKey = () => (mat.alphaTest > 0 ? 'journey-foliage-cutout' : 'journey-foliage')
}

// Scene at full size, glow at a quarter and below, then one pass to the canvas.
export function createCinemaPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  light: boolean,
): CinemaPostFx {
  const levels = light ? 4 : 5
  let failed = !renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')
  let elapsed = 0

  // Depth is never read back, so resolving it would be a wasted full-size copy.
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: light || isSoftwareRenderer(renderer) ? 0 : 2,
    resolveDepthBuffer: false,
  })
  const glow = Array.from(
    { length: levels },
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }),
  )

  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT_GLSL,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      ...extra,
    })
  const bright = pass(BLOOM_BRIGHT_FRAG_GLSL, {
    tDiffuse: { value: sceneTarget.texture },
    uTexel: { value: new THREE.Vector2() },
    uThreshold: { value: 0.8 },
  })
  const blurUniforms = () => ({ tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } })
  const down = pass(BLOOM_BLUR_FRAG_GLSL, blurUniforms())
  const up = pass(BLOOM_BLUR_FRAG_GLSL, blurUniforms(), { blending: THREE.AdditiveBlending, transparent: true })
  up.uniforms.uGain.value = 0.85
  const grade = pass(
    GRADE_FRAG_GLSL,
    {
      tDiffuse: { value: sceneTarget.texture },
      tBloom: { value: glow[0].texture },
      uBloom: { value: 0 },
      uTime: { value: 0 },
      uExposure: { value: 1 },
      uWarmth: { value: 0 },
    },
    light ? { defines: { J_LIGHT: '' } } : {},
  )
  const quad = new FullScreenQuad(bright)

  const draw = (material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }
  const blur = (material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget) => {
    material.uniforms.tDiffuse.value = from.texture
    material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height)
    draw(material, to)
  }

  const setSize = (width: number, height: number, pixelRatio: number) => {
    const w = Math.max(1, Math.floor(width * pixelRatio))
    const h = Math.max(1, Math.floor(height * pixelRatio))
    sceneTarget.setSize(w, h)
    bright.uniforms.uTexel.value.set(1 / w, 1 / h)
    glow.forEach((target, i) => target.setSize(Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))))
  }
  const size = renderer.getSize(new THREE.Vector2())
  setSize(size.x, size.y, renderer.getPixelRatio())

  return {
    render(dt: number, params: AtmosphereParams) {
      if (Number.isFinite(dt) && dt > 0) elapsed += Math.min(dt, 0.1)
      renderer.toneMappingExposure = params.exposure
      if (failed) {
        renderer.render(scene, camera)
        return
      }

      const autoClear = renderer.autoClear
      try {
        renderer.setRenderTarget(sceneTarget)
        renderer.render(scene, camera)

        // Every pass covers its whole target, so clearing first would be wasted work.
        renderer.autoClear = false
        bright.uniforms.uThreshold.value = params.bloomThreshold
        draw(bright, glow[0])
        for (let i = 1; i < levels; i++) blur(down, glow[i - 1], glow[i])
        for (let i = levels - 1; i > 0; i--) blur(up, glow[i], glow[i - 1])

        grade.uniforms.uBloom.value = params.bloomStrength * 0.6
        grade.uniforms.uTime.value = elapsed
        grade.uniforms.uExposure.value = params.exposure * AGX_EXPOSURE
        grade.uniforms.uWarmth.value = params.warmth
        draw(grade, null)
        renderer.autoClear = autoClear
      } catch {
        failed = true
        renderer.autoClear = autoClear
        renderer.setRenderTarget(null)
        renderer.render(scene, camera)
      }
    },

    resize: setSize,

    dispose() {
      failed = true
      sceneTarget.dispose()
      glow.forEach((target) => target.dispose())
      for (const material of [bright, down, up, grade]) material.dispose()
      quad.dispose()
    },
  }
}

// AgX places middle grey lower than ACES does; this brings the picture back to the same level.
const AGX_EXPOSURE = 1.22

function isSoftwareRenderer(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return /swiftshader|llvmpipe|software|subzero/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
}
