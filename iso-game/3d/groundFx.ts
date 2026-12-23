/// <reference lib="dom" />
/**
 * The look of the ground, computed in the shader (no texture to load), on its
 * three materials:
 * - the grain: value noise of the world position (strength `uGrain`, 0 = off);
 * - painted grass: soft patches of sage, olive, ochre and bare earth over the
 *   map's own colours, blades and small stones from near; brown ground (a camp)
 *   is trodden earth with a ragged grassy edge;
 * - roads: trodden earth with ruts and pebbles, or cobbles (`PALETTE.road.paved`),
 *   with a crisp, uneven edge;
 * - water: deep blue-green, soft reflections, a light line along the bank.
 *
 * Roads and water come from the mesh's attribute `aMask` (chunks.ts): (road,
 * water, light of the occlusion, depth). Between a road tile and a grass tile
 * it passes 0.5, where the shader cuts it, moved a little by a noise. Colours:
 * `look/palette.ts`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { GROUND_PACK, LAND_PACK, PACK_SAMPLE } from "./groundPack.ts";
import { BUMP_GLSL } from "../../libs/3d/look/light.ts";
import { PALETTE } from "./look/palette.ts";
import { SEASON } from "../../libs/3d/look/season.ts";
import { WEATHER } from "./weather.ts";

/** Strength (0 = off) and size of the grain, tiles per 3D unit and time, shared by the materials. */
export interface GroundUniforms {
  uGrain: { value: number };
  uGrainScale: { value: number };
  /** Tiles per 3D unit (the world's grain): the patterns stay the same from far. */
  uTiles: { value: number };
  /** Seconds, for the water. */
  uTime: { value: number };
}

/** The colours, from the palette. */
const color = (hex: number) => ({ value: new THREE.Color(hex) });
const PAINT = {
  uSauge: color(PALETTE.grass.sauge),
  uOlive: color(PALETTE.grass.olive),
  uOcre: color(PALETTE.grass.ocre),
  uTerre: color(PALETTE.grass.terre),
  uRefLight: { value: PALETTE.grass.refLight },
  uSeasonGrass: SEASON.grass,
  uSnow: SEASON.snow,
  uAutumn: SEASON.autumn,
  uRoadStone: color(PALETTE.road.stone),
  uRoadMortar: color(PALETTE.road.mortar),
  uRoadEarth: color(PALETTE.road.earth),
  uPaved: { value: PALETTE.road.paved },
  uWShallow: color(PALETTE.water.shallow),
  uWDeep: color(PALETTE.water.deep),
  uWFoam: color(PALETTE.water.foam),
  uWSky: color(PALETTE.water.sky),
  uWSand: color(PALETTE.water.sand),
  uWet: WEATHER.uWet,
  uCover: WEATHER.uCover,
};

/** The sky the water mirrors: the scene sets it from the hour of the light. */
export const WATER_SKY = PAINT.uWSky.value;

const VERTEX = /* glsl */ `
  {
    vec4 gw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    gw = instanceMatrix * gw;
#endif
    vGroundWorld = (modelMatrix * gw).xyz;
    vMask = aMask;
  }
`;

const NOISE = /* glsl */ `
uniform float uGrain;
uniform float uGrainScale;
uniform float uTiles;
uniform float uTime;
uniform vec3 uSauge, uOlive, uOcre, uTerre;
uniform float uRefLight;
uniform vec3 uSeasonGrass;
uniform float uSnow;
uniform float uAutumn;
uniform float uWet, uCover;
uniform float uPaved;
uniform vec3 uRoadStone, uRoadMortar, uRoadEarth;
uniform vec3 uWShallow, uWDeep, uWFoam, uWSky, uWSand;
varying vec3 vGroundWorld;
varying vec4 vMask;
/** Height of the pattern, lit as relief, and how much it shines (water). */
float gBump = 0.0, gShine = 0.0;
${BUMP_GLSL}
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Trodden earth: stains, ruts, pebbles
vec3 gEarth(vec3 c, vec2 t, float px) {
  float fine = 1.0 - smoothstep(0.008, 0.03, px), mid = 1.0 - smoothstep(0.05, 0.16, px);
  c *= 0.82 + 0.36 * (gNoise(t * 1.3) * 0.6 + gNoise(t * 4.7 + 3.0) * 0.4);
  c *= 1.0 + (gNoise(t * 26.0) - 0.5) * 0.26 * fine;
  // footworn patches
  float worn = gNoise(t * 2.3 + 40.0) * 0.6 + gNoise(t * 6.1 + 13.0) * 0.4;
  c *= 1.0 - 0.16 * smoothstep(0.55, 0.75, worn) * mid;
  float eh = (gNoise(t * 4.7 + 3.0) * 0.05 + worn * 0.03) * mid + gNoise(t * 26.0) * 0.008 * fine;
  vec2 q = t / 0.055, id = floor(q), f = fract(q) - 0.5;
  float h = gHash(id + 2.3);
  vec2 o = (vec2(gHash(id + 7.1), gHash(id + 4.9)) - 0.5) * 0.5;
  float peb = step(0.8, h) * (1.0 - smoothstep(0.1 + 0.16 * gHash(id), 0.18 + 0.16 * gHash(id), length((f - o) * vec2(1.0, 1.35))));
  gBump = eh + peb * fine * 0.016;
  // seen from above: crumbs and scuffs, darker than dry sand
  float on = 1.0 - smoothstep(0.035, 0.11, px);
  float crumbs = gNoise(t * 7.0 + 51.0) * 0.35 + gNoise(t * 18.0 + 8.0) * 0.35 + gNoise(t * 41.0 + 3.0) * 0.3;
  c *= 0.8 * (1.0 + (crumbs - 0.5) * 0.95 * on);
  float grit = step(0.8, gHash(floor(t / 0.075) + 11.0)) * smoothstep(0.5, 0.62, gNoise(t * 1.9 + 77.0)) * on;
  c = mix(c, vec3(0.47, 0.42, 0.34) * (0.7 + 0.5 * crumbs), grit * 0.5);
  gBump += crumbs * 0.022 * on;
  return mix(c, vec3(0.56, 0.53, 0.47) * (0.75 + 0.5 * gHash(id + 1.0)), peb * fine * 0.85);
}

// Rock: strata, ridges and cracks from the mountain down to the stone in front of the eyes
vec3 gRock(vec3 c, vec3 p, vec3 n, float px) {
  vec2 side = normalize(vec2(-n.z, n.x) + 1e-4);
  vec2 q = mix(vec2(dot(p.xz, side), p.y * 1.3), p.xz, smoothstep(0.75, 0.95, n.y));
  float h = 0.0, light = 0.0, a = 1.0, f = 0.045;
  for (int i = 0; i < 6; i++) {
    // an octave smaller than a pixel is left out
    float seen = 1.0 - smoothstep(0.25, 0.7, px * f * 2.0);
    float r = 1.0 - abs(gNoise(q * f + float(i) * 7.7) * 2.0 - 1.0);
    h += r * a * seen * 0.16 / f * 0.22;
    light += (r - 0.5) * a * seen;
    a *= 0.72; f *= 2.35;
  }
  float strata = gNoise(vec2(dot(p.xz, side) * 0.03, p.y * 0.55 + gNoise(p.xz * 0.05) * 4.0));
  c *= 0.84 + 0.42 * light + 0.3 * (strata - 0.5);
  c = mix(c, c * vec3(1.14, 1.0, 0.84), smoothstep(0.45, 0.75, gNoise(q * 0.09 + 3.0)) * 0.7);
  // grass and moss hold on the ledges
  float ledge = smoothstep(0.72, 0.9, n.y) * smoothstep(0.45, 0.65, gNoise(p.xz * 0.14) * 0.6 + gNoise(p.xz * 0.9) * 0.4);
  gBump = h * (1.0 - 0.6 * ledge);
  return mix(c, uOlive * (0.55 + 0.35 * gNoise(p.xz * 2.0)), ledge * 0.62);
}

// What lies on the land, by areas: stones, dark clumps, small flowers, dead leaves
vec3 gLitter(vec3 c, vec2 t, float px, inout float h) {
  float area = gNoise(t * 0.09 + 61.0), wet = gNoise(t * 0.13 + 23.0);
  // clumps: soft dark tufts with a lit top
  vec2 q = t / 1.15, id = floor(q), f = fract(q) - 0.5;
  vec2 o = (vec2(gHash(id + 1.7), gHash(id + 8.3)) - 0.5) * 0.5;
  float r = 0.16 + 0.2 * gHash(id + 5.5), d = length(f - o) + (gNoise(t * 7.0) - 0.5) * 0.16;
  float clump = step(0.42, gHash(id + 3.3) * (0.5 + wet)) * (1.0 - smoothstep(r * 0.6, r, d));
  c = mix(c, c * mix(vec3(0.6, 0.7, 0.54), vec3(1.08, 1.12, 0.9), smoothstep(-0.1, 0.16, (f - o).x - (f - o).y)), clump * 0.3);
  h += clump * 0.012;
  // stones: a lit side, a shadow beside them
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? 1.7 : 0.62, fade = 1.0 - smoothstep(0.08 * s, 0.22 * s, px);
    q = t / s + float(i) * 13.7; id = floor(q); f = fract(q) - 0.5;
    o = (vec2(gHash(id + 2.9), gHash(id + 6.1)) - 0.5) * 0.55;
    r = 0.07 + 0.1 * gHash(id + 4.7);
    float turn = gHash(id + 7.7) * 3.14;
    vec2 g = f - o, e = vec2(g.x * cos(turn) + g.y * sin(turn), (g.y * cos(turn) - g.x * sin(turn)) * 1.5);
    float on = step(0.93 - 0.4 * smoothstep(0.45, 0.75, area), gHash(id + 9.9)) * fade;
    float dist = length(e) + (gNoise(t * 11.0 / s) - 0.5) * 0.04;
    float dark = 1.0 - smoothstep(r * 0.8, r * 1.5, length(g + vec2(-0.025, -0.03)));
    c *= 1.0 - 0.3 * dark * on;
    float stone = (1.0 - smoothstep(r * 0.86, r, dist)) * on;
    vec3 grey = mix(vec3(0.50, 0.49, 0.45), vec3(0.60, 0.55, 0.46), gHash(id + 12.0)) * (0.85 + 0.9 * dot(g, vec2(0.7, 0.7)) / r * 0.3 + 0.2 * gNoise(t * 24.0));
    c = mix(c, grey, stone);
    h += stone * 0.022 * s * (1.0 - dist / r * 0.8);
  }
  // flowers and dead leaves, a few pixels each
  q = t / 0.3; id = floor(q); f = fract(q) - 0.5;
  o = (vec2(gHash(id + 31.0), gHash(id + 37.0)) - 0.5) * 0.5;
  float dotOn = (1.0 - smoothstep(0.09, 0.15, length(f - o))) * (1.0 - smoothstep(0.03, 0.09, px));
  float bloom = step(0.9, gHash(id + 41.0)) * smoothstep(0.6, 0.7, gNoise(t * 0.16 + 90.0));
  float leaf = step(0.86, gHash(id + 47.0)) * smoothstep(0.55, 0.7, 1.0 - wet);
  vec3 petal = mix(vec3(0.78, 0.74, 0.62), vec3(0.72, 0.52, 0.22), step(0.6, gNoise(t * 0.05 + 7.0)));
  c = mix(c, petal, dotOn * bloom * 0.85);
  return mix(c, vec3(0.42, 0.29, 0.16), dotOn * leaf * (1.0 - bloom) * 0.6);
}

// Autumn: drifts of russet and ochre leaves, tufts of yellowed grass
vec3 gAutumn(vec3 c, vec2 t, float px, inout float h) {
  float drift = gNoise(t * 0.45 + 33.0) * 0.72 + gNoise(t * 1.9 + 4.0) * 0.28;
  float heap = smoothstep(0.45, 0.55, drift) * uAutumn;
  vec3 bed = mix(vec3(0.55, 0.17, 0.03), vec3(0.82, 0.50, 0.08), smoothstep(0.35, 0.65, gNoise(t * 1.3 + 71.0)));
  c = mix(c, bed * (0.7 + 0.6 * gNoise(t * 7.0)), heap * 0.82);
  float fade = 1.0 - smoothstep(0.05, 0.14, px);
  for (int i = 0; i < 2; i++) {
    vec2 q = t / 0.15 + float(i) * 7.37, id = floor(q), f = fract(q) - 0.5;
    f -= (vec2(gHash(id + 3.1), gHash(id + 8.9)) - 0.5) * 0.35;
    float a = gHash(id + 5.3) * 6.28;
    vec2 g = vec2(f.x * cos(a) + f.y * sin(a), (f.y * cos(a) - f.x * sin(a)) * 1.9);
    float on = step(0.93 - 0.8 * smoothstep(0.46, 0.66, drift), gHash(id + 1.9)) * uAutumn;
    float leaf = (1.0 - smoothstep(0.3, 0.38, length(g))) * on * fade;
    float k = gHash(id + 6.7);
    vec3 tint = k < 0.4 ? vec3(0.66, 0.26, 0.05) : k < 0.75 ? vec3(0.80, 0.52, 0.10) : vec3(0.52, 0.14, 0.04);
    c = mix(c, tint * (0.85 + 0.6 * g.y), leaf);
    h += leaf * 0.008;
  }
  // straw tufts, away from the drifts
  vec2 q = t / 0.8, id = floor(q), f = fract(q) - 0.5;
  f -= (vec2(gHash(id + 13.0), gHash(id + 17.0)) - 0.5) * 0.45;
  float blades = gNoise(vec2(atan(f.y, f.x) * 7.0, id.x * 3.1 + id.y));
  float r = length(f) * (1.5 - blades);
  float tuft = (1.0 - smoothstep(0.18, 0.34, r)) * step(0.3, gHash(id + 19.0)) * uAutumn * (1.0 - heap);
  c = mix(c, vec3(0.95, 0.76, 0.22) * (0.7 + 0.7 * blades), tuft);
  h += tuft * 0.02;
  return c;
}

// Land: t = place in tiles, px = tiles per screen pixel
vec3 gLand(vec3 c, vec2 t, float px, vec3 n) {
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  // sand, rock and snow keep their colour, a little softer
  vec3 muted = mix(vec3(L), c, 0.82) * vec3(1.02, 1.0, 0.96);
  float leafy = smoothstep(0.03, 0.16, c.g - c.b) * smoothstep(-0.10, 0.02, c.g - c.r);
  float dry = smoothstep(0.0, 0.14, c.r - c.g * 0.82);
  float A = gNoise(t * 0.035), B = gNoise(t * 0.11 + 17.0), C = gNoise(t * 0.3 + 41.0);
  float mid = 1.0 - smoothstep(0.10, 0.30, px);
  float fine = 1.0 - smoothstep(0.03, 0.07, px);
  vec3 target = mix(uSauge, uOlive, smoothstep(0.30, 0.70, A));
  float oc = clamp(dry * 0.85 + smoothstep(0.62, 0.80, B) * 0.5, 0.0, 1.0);
  target = mix(target, uOcre, oc);
  target = mix(target, uTerre, smoothstep(0.78, 0.9, C) * 0.55);
  float F1 = gNoise(t * 1.7 + 5.0), F2 = gNoise(t * 6.0 + 9.0);
  target *= 1.0 + (F1 - 0.5) * 0.14 * mid + (F2 - 0.5) * 0.14 * fine;
  target = mix(target, uOlive * 0.85, smoothstep(0.7, 0.9, F2) * 0.15 * fine);
  // blades: short strokes that lean here and there, a darker foot between tufts
  float near = 1.0 - smoothstep(0.005, 0.02, px);
  vec2 b = t + (vec2(gNoise(t * 3.0), gNoise(t * 3.0 + 9.0)) - 0.5) * 0.16;
  float blade = gNoise(vec2(b.x * 120.0, b.y * 27.0)) * 0.55 + gNoise(vec2(b.x * 66.0 + b.y * 18.0 + 5.0, b.y * 44.0 - b.x * 15.0)) * 0.45;
  target *= 1.0 + (blade - 0.5) * 0.4 * near;
  target = mix(target, target * vec3(1.22, 1.2, 0.9), smoothstep(0.66, 0.8, blade) * near * 0.7);
  target *= 1.0 - 0.1 * smoothstep(0.5, 0.9, gNoise(t * 3.4 + 31.0)) * mid;
  // seen from above: a rough turf, dark between its tufts, and dry soil showing through in patches
  float turfOn = 1.0 - smoothstep(0.035, 0.11, px);
  float g1 = gNoise(t * 8.0 + 2.0), g2 = gNoise(t * 19.0 + 5.0), g3 = gNoise(t * 43.0 + 9.0);
  float turf = g1 * 0.4 + g2 * 0.36 + g3 * 0.24;
  target *= 1.0 + (turf - 0.52) * 1.5 * turfOn;
  target = mix(target, target * vec3(1.3, 1.34, 0.9), smoothstep(0.6, 0.74, g2 * 0.55 + g3 * 0.45) * turfOn * 0.55);
  float soil = smoothstep(0.5, 0.64, gNoise(t * 0.21 + 70.0) * 0.55 + gNoise(t * 1.1 + 11.0) * 0.25 + (g1 * 0.6 + g2 * 0.4) * 0.2);
  vec3 dirt = vec3(0.35, 0.265, 0.18) * (0.62 + 0.76 * turf);
  dirt = mix(dirt, vec3(0.52, 0.42, 0.30) * (0.8 + 0.4 * g3), step(0.78, gHash(floor(t / 0.07) + 3.0)) * step(0.55, g2) * turfOn * 0.6);
  target = mix(target * 0.86, dirt, soil * 0.86);
  // the biome's light stays: a forest floor is darker than a meadow
  target *= mix(1.0, L / uRefLight, 0.85);
  // the map's own green counts for half; brown ground is earth, its edge eaten by tufts
  target = mix(target, muted * (target / max(vec3(0.05), vec3(dot(target, vec3(0.299, 0.587, 0.114))))) * 0.5 + target * 0.5, 0.35);
  float brown = smoothstep(0.02, 0.10, c.r - c.g) * smoothstep(0.08, 0.2, c.r - c.b) * (1.0 - smoothstep(0.62, 0.75, L));
  float tuft = (gNoise(t * 5.0) - 0.5) * 0.7 + (gNoise(t * 17.0) - 0.5) * 0.4;
  float grassy = smoothstep(0.35, 0.65, leafy + tuft * (1.0 - abs(leafy * 2.0 - 1.0)) * 1.4);
  // grey ground, and any slope too steep for grass, is rock (snow stays snow)
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float grey = (1.0 - smoothstep(0.05, 0.13, mx - mn)) * (1.0 - smoothstep(0.72, 0.84, L));
  float rock = max(grey, (1.0 - smoothstep(0.5, 0.68, n.y)) * (1.0 - smoothstep(0.72, 0.84, L)));
  vec3 bare = mix(muted, gEarth(c, t, px), brown);
  float earthBump = gBump * brown;
  target *= uSeasonGrass;
  vec3 land = mix(bare, target, grassy);
  float litter = 0.0;
  land = mix(land, gLitter(land, t, px, litter), smoothstep(0.4, 0.8, max(grassy, brown * 0.8)));
  float landBump = litter + mix(earthBump, blade * 0.006 * near + gNoise(t * 1.7 + 5.0) * 0.06 * mid + turf * 0.03 * turfOn, grassy);
  if (rock > 0.0) {
    vec3 stone = gRock(mix(vec3(0.46, 0.44, 0.41), c, grey), vGroundWorld * uTiles, n, px);
    land = mix(land, stone, rock);
    landBump = mix(landBump, gBump, rock);
  }
  gBump = landBump;
  return land;
}

// Cobbles (22 cm when a tile is 3 m) in broken rows, slabs of one metre from farther
vec3 gCobbles(vec2 t, float px) {
  vec2 q = t / 0.33;
  float rowS = floor(q.y);
  q.x += rowS * 0.37;
  vec2 fq = fract(q);
  float hs = gHash(vec2(floor(q.x), rowS) + 3.1);
  vec3 slab = uRoadStone * (0.9 + 0.2 * hs) * vec3(1.0 + (hs - 0.5) * 0.06, 1.0, 1.0 - (hs - 0.5) * 0.08);
  float lineS = min(min(fq.x, 1.0 - fq.x), min(fq.y, 1.0 - fq.y));
  float fadeS = 1.0 - smoothstep(0.04, 0.12, px);
  slab = mix(slab, uRoadMortar * 0.95, (1.0 - smoothstep(0.02, 0.055, lineS)) * fadeS);

  float fadeC = 1.0 - smoothstep(0.015, 0.042, px);
  if (fadeC <= 0.0) return slab;
  vec2 p = t / 0.075;
  float row = floor(p.y);
  float rh = gHash(vec2(row, 1.7));
  p.x = p.x * (0.8 + 0.4 * rh) + rh * 31.0 + row * 0.5;
  vec2 id = vec2(floor(p.x), row);
  vec2 f = fract(p);
  float h = gHash(id + 0.5);
  vec2 d2 = abs(f - 0.5) * 2.0;
  float e = max(d2.x, d2.y);
  vec3 stone = uRoadStone * (0.80 + 0.32 * h) * mix(vec3(1.0), vec3(1.06, 0.99, 0.90), gHash(id + 9.1));
  stone *= 1.0 - 0.22 * smoothstep(0.45, 0.85, e);
  stone *= 1.0 - 0.18 * step(0.9, gHash(id + 4.4));
  vec3 cob = mix(stone, uRoadMortar * 0.9, smoothstep(0.82, 0.95, e));
  return mix(slab, cob, fadeC);
}

// Rings of rain drops at t: at each fall a cell draws again whether a drop comes, where and how big,
// each cell at its own pace; most cells stay empty. life: how much of the fall the ring is seen
float gDrops(vec2 t, float life) {
  vec2 id = floor(t), f = fract(t) - 0.5;
  float c = uTime / (0.7 + 0.9 * gHash(id + 0.7)) + gHash(id + 3.7);
  vec2 k = id + mod(floor(c), 61.0) * vec2(17.3, 5.9);
  float age = fract(c) / life, size = 0.09 + 0.17 * gHash(k + 9.2);
  vec2 o = (vec2(gHash(k + 2.1), gHash(k + 8.4)) - 0.5) * (0.9 - 2.0 * size);
  float ring = 1.0 - smoothstep(0.0, 0.035, abs(length(f - o) - age * size));
  return ring * max(0.0, 1.0 - age) * step(0.7, gHash(k + 1.3));
}
// two sheets of drops, of other sizes and turned, so that no rows show
float gRain(vec2 t, float life) {
  return max(gDrops(t * 1.7, life), gDrops(mat2(0.8, 0.6, -0.6, 0.8) * t * 2.9 + 31.7, life));
}

// Water: depth d, place t in tiles, direction to the camera v
vec3 gWater(vec2 t, float d, vec3 v) {
  vec3 w = mix(uWShallow, uWDeep, d);
  float rip = gNoise(t * 3.0 + vec2(uTime * 0.12, uTime * 0.07)) * 0.6 + gNoise(t * 7.0 - vec2(uTime * 0.09, uTime * 0.11)) * 0.4;
  w *= 0.93 + 0.14 * smoothstep(0.35, 0.75, rip);
  float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  w = mix(w, uWSky, 0.03 + 0.34 * fres);
  float glint = smoothstep(0.80, 0.95, gNoise(t * 14.0 + vec2(uTime * 0.3, uTime * 0.2)));
  return w + uWSky * glint * (0.04 + 0.1 * fres);
}
`;

const FRAGMENT = /* glsl */ `
  {
    vec2 gt = vGroundWorld.xz * uTiles;
    // a screen pixel in tiles and the masks' slopes: before any branch
    float gpx = fwidth(gt.x) + fwidth(gt.y);
    float rv = vMask.x + (gNoise(gt * 2.7) - 0.5) * 0.20 + (gNoise(gt * 9.0) - 0.5) * 0.09;
    float wv = vMask.y + (gNoise(gt * 0.8 + 11.0) - 0.5) * 0.14 + (gNoise(gt * 3.0 + 3.0) - 0.5) * 0.035;
    float aaR = fwidth(rv) * 0.7 + 0.01, aaW = fwidth(wv) * 0.7 + 0.01;

    vec3 gn = normalize(cross(dFdy(vGroundWorld), dFdx(vGroundWorld)));
    vec3 col = gLand(diffuseColor.rgb, gt, gpx, gn.y < 0.0 ? -gn : gn);
    float landBump = gBump;
    // under a group of trees (chunkGround.ts puts how thick it is in aMask.w, negative): dead leaves,
    // a ragged edge, the colour browner than the meadow's
    float wood = smoothstep(0.10, 0.34, -vMask.w + (gNoise(gt * 0.9 + 27.0) - 0.5) * 0.16 + (gNoise(gt * 3.3) - 0.5) * 0.08);
    col = mix(col, dot(col, vec3(0.299, 0.587, 0.114)) * vec3(0.98, 0.86, 0.68), wood * 0.7);
    col *= mix(vec3(1.0), packLand(diffuseColor.rgb, gt, abs(gn.y), wood), 0.85);
    float roadKeep = 0.0;
    if (vMask.x > 0.25) {
      float road = smoothstep(0.5 - aaR, 0.5 + aaR, rv);
      float rim = road * (1.0 - smoothstep(0.58 - aaR, 0.58 + aaR, rv));
      vec3 rc = mix(gEarth(uRoadEarth * 1.12, gt, gpx), gCobbles(gt, gpx), uPaved);
      rc = mix(rc, uRoadEarth, smoothstep(0.62, 0.82, gNoise(gt * 0.9 + 3.0)) * 0.35);
      rc = mix(rc, uRoadEarth * 0.8, rim * 0.85);
      rc *= packAt(uPaved > 0.5 ? uGround[9] : uGround[5], gt, 0.9);
      col = mix(col, rc * vMask.z, road);
      landBump = mix(landBump, gBump + 0.03, road);
      // trodden earth keeps less snow
      roadKeep = road * 0.55;
    }
    // autumn leaves lie over the grown and the trodden ground, hardly on the roads
    if (uAutumn > 0.0) col = mix(col, gAutumn(col, gt, gpx, landBump), smoothstep(0.55, 0.85, abs(gn.y)) * (1.0 - roadKeep));
    // snow on the flat ground (not under water), patchy at its edges, thinner on the trodden roads
    {
      float snowFlat = smoothstep(0.55, 0.85, abs(gn.y));
      float snowPatch = smoothstep(0.15, 0.55, 0.5 + (gNoise(gt * 0.4 + 3.0) - 0.5) * 0.9 + uSnow * 0.5);
      float snowOn = uSnow * snowFlat * snowPatch * (1.0 - roadKeep);
      col = mix(col, vec3(0.88, 0.91, 0.96) * (0.94 + 0.06 * gNoise(gt * 9.0)), snowOn);
      landBump = mix(landBump, 0.0, snowOn * 0.7);
    }
    if (vMask.y > 0.02) {
      float wm = smoothstep(0.5 - aaW, 0.5 + aaW, wv);
      // the bank: grass, then a strip of sand of uneven width, wet along the water
      float strip = 0.36 - 0.24 * smoothstep(0.3, 0.75, gNoise(gt * 0.17 + 71.0));
      float sandy = smoothstep(strip - 0.05, strip + 0.05, wv + (gNoise(gt * 1.3 + 4.0) - 0.5) * 0.12);
      vec3 sand = uWSand * (0.86 + 0.2 * gNoise(gt * 2.1) + 0.12 * (gNoise(gt * 21.0) - 0.5));
      sand *= 1.0 - 0.36 * smoothstep(0.4, 0.5, wv);
      col = mix(col, sand * vMask.z, sandy * (1.0 - wm));
      vec3 view = normalize(cameraPosition - vGroundWorld);
      // shallow and clear by the bank, dark in the middle, with sand banks here and there
      float deep = smoothstep(0.52, 0.98, wv + (gNoise(gt * 0.35 + 8.0) - 0.5) * 0.3);
      vec3 wc = gWater(gt, deep, view);
      wc = mix(mix(sand, uWShallow, 0.62), wc, smoothstep(0.5, 0.72, wv));
      // a thin foam that comes and goes, broken along the bank
      float lap = wv - 0.525 - 0.012 * sin(uTime * 0.9 + gNoise(gt * 0.6) * 9.0);
      float foam = (1.0 - smoothstep(0.0, 0.016 + aaW, abs(lap))) * smoothstep(0.35, 0.7, gNoise(gt * 1.9 + uTime * 0.05));
      // a second, fainter line that rolls in towards the bank
      float roll = fract(uTime * 0.16 + gNoise(gt * 0.25 + 4.0) * 0.6);
      float swell = (1.0 - smoothstep(0.0, 0.012 + aaW, abs(wv - mix(0.74, 0.54, roll)))) * sin(roll * 3.14159) * smoothstep(0.45, 0.75, gNoise(gt * 1.3 - uTime * 0.07));
      wc = mix(wc, uWFoam, max(foam * 0.5, swell * 0.35));
      // rain: rings that open on the water
      if (uWet > 0.001) wc += uWSky * uWet * gRain(gt, 1.0) * 0.55 * (1.0 - smoothstep(0.03, 0.12, gpx));
      col = mix(col, wc * vMask.z, wm);
      float wave = gNoise(gt * 1.6 + vec2(uTime * 0.35, uTime * 0.22)) * 0.05 + gNoise(gt * 5.0 - vec2(uTime * 0.5, uTime * 0.38)) * 0.02;
      landBump = mix(landBump * (1.0 - sandy * 0.7), wave * deep * (1.0 - smoothstep(0.1, 0.5, gpx)), wm);
      gShine = wm * (0.3 + 0.7 * deep);
    }
    diffuseColor.rgb = col;
    gBump = landBump / uTiles;
  }
  if (uGrain > 0.0) {
    vec2 gp = vGroundWorld.xz * uGrainScale;
    float g = gNoise(gp * 0.25) * 0.35 + gNoise(gp) * 0.4 + gNoise(gp * 4.0) * 0.25;
    diffuseColor.rgb *= 1.0 + (g - 0.5) * uGrain;
  }
  // the weather: wet ground is darker, snow lies in patches that close up
  if (uWet + uCover > 0.001) {
    vec2 wp = vGroundWorld.xz * uTiles;
    diffuseColor.rgb *= 1.0 - 0.3 * uWet;
    // drops that burst on the ground: smaller and shorter than on the water
    float wpx = fwidth(wp.x) + fwidth(wp.y);
    diffuseColor.rgb += vec3(0.20, 0.23, 0.27) * uWet * gRain(wp * 2.1 + 5.3, 0.35) * (1.0 - smoothstep(0.02, 0.09, wpx)) * (1.0 - step(0.3, vMask.y));
    float patchy = gNoise(wp * 0.35) * 0.6 + gNoise(wp * 1.7 + 9.0) * 0.4;
    float white = smoothstep(1.0 - uCover * 1.25, 1.25 - uCover * 1.25, patchy) * (1.0 - step(0.3, vMask.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.94), white * 0.85);
  }
`;

/** Adds the painted ground to a ground material (Lambert or Phong). */
export function addGrain(mat: THREE.Material, u: GroundUniforms): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = u.uGrain;
    shader.uniforms.uGrainScale = u.uGrainScale;
    shader.uniforms.uTiles = u.uTiles;
    shader.uniforms.uTime = u.uTime;
    Object.assign(shader.uniforms, PAINT, GROUND_PACK);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGroundWorld;\nattribute vec4 aMask;\nvarying vec4 vMask;")
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}\n${PACK_SAMPLE}\n${LAND_PACK}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT}`)
      .replace("#include <specularmap_fragment>", "float specularStrength = gShine * 0.55;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, gBump);");
  };
}
