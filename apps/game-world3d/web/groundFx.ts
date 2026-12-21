/// <reference lib="dom" />
/**
 * L'aspect du sol, calculé dans le shader (aucune texture à charger), sur les
 * trois matériaux du sol :
 * - le grain d'origine : bruit de la position monde qui éclaircit ou assombrit
 *   la couleur (force `uGrain`, 0 = éteint) ;
 * - l'herbe peinte : les verts fluo des biomes deviennent des taches douces
 *   sauge / olive / ocre / terre, plus fines de près (la clarté et les biomes
 *   non verts restent reconnaissables) ;
 * - les routes : pavés clairs (motif en position monde, pavés de 22 cm) et
 *   bord de terre net mais irrégulier ;
 * - l'eau : bleu-vert profond, reflets doux, liseré clair à la rive.
 *
 * Routes et eau viennent d'un attribut `aMask` du maillage (chunks.ts) :
 * (route, eau, lumière de l'occlusion, profondeur). Interpolé sur le triangle,
 * il vaut 0,5 à mi-chemin entre une case de route et une case d'herbe : le
 * shader coupe à 0,5, avec un bruit qui rend le bord irrégulier (écart max
 * 0,23 case). Les couleurs viennent de `look/palette.ts`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { PALETTE } from "./look/palette.ts";

/** Force (0 = éteint) et taille du grain, cases par unité 3D et heure, partagées par les matériaux. */
export interface GroundUniforms {
  uGrain: { value: number };
  uGrainScale: { value: number };
  /** Cases par unité 3D (le grain du monde) : le décor reste le même quand on s'éloigne. */
  uTiles: { value: number };
  /** Secondes, pour l'eau. */
  uTime: { value: number };
}

/** Les uniformes de couleur, lus dans la palette une fois pour toutes. */
const color = (hex: number) => ({ value: new THREE.Color(hex) });
const PAINT = {
  uSauge: color(PALETTE.grass.sauge),
  uOlive: color(PALETTE.grass.olive),
  uOcre: color(PALETTE.grass.ocre),
  uTerre: color(PALETTE.grass.terre),
  uRefLight: { value: PALETTE.grass.refLight },
  uRoadStone: color(PALETTE.road.stone),
  uRoadMortar: color(PALETTE.road.mortar),
  uRoadEarth: color(PALETTE.road.earth),
  uWShallow: color(PALETTE.water.shallow),
  uWDeep: color(PALETTE.water.deep),
  uWFoam: color(PALETTE.water.foam),
  uWSky: color(PALETTE.water.sky),
};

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
uniform vec3 uRoadStone, uRoadMortar, uRoadEarth;
uniform vec3 uWShallow, uWDeep, uWFoam, uWSky;
varying vec3 vGroundWorld;
varying vec4 vMask;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Sol en terre et herbe : t = position en cases, px = cases par pixel de l'écran
vec3 gLand(vec3 c, vec2 t, float px) {
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  // les biomes non verts (sable, roche, neige) gardent leur teinte, un peu moins criarde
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
  target *= 1.0 + (F1 - 0.5) * 0.22 * mid + (F2 - 0.5) * 0.26 * fine;
  target = mix(target, uOlive * 0.85, smoothstep(0.7, 0.9, F2) * 0.3 * fine);
  // la clarté du biome reste : une forêt reste plus sombre qu'un pré
  target *= mix(1.0, L / uRefLight, 0.85);
  return mix(muted, target, leafy);
}

// Pavés (22 cm quand une case fait 3 m) en appareil décalé, dalles d'un mètre de plus loin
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

// Eau : profondeur d, position en cases t, direction vers la caméra v
vec3 gWater(vec2 t, float d, vec3 v) {
  vec3 w = mix(uWShallow, uWDeep, d);
  float rip = gNoise(t * 3.0 + vec2(uTime * 0.12, uTime * 0.07)) * 0.6 + gNoise(t * 7.0 - vec2(uTime * 0.09, uTime * 0.11)) * 0.4;
  w *= 0.93 + 0.14 * smoothstep(0.35, 0.75, rip);
  float fres = pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  w = mix(w, uWSky, 0.1 + 0.5 * fres);
  float glint = smoothstep(0.80, 0.95, gNoise(t * 14.0 + vec2(uTime * 0.3, uTime * 0.2)));
  return w + uWSky * glint * (0.06 + 0.2 * fres);
}
`;

const FRAGMENT = /* glsl */ `
  {
    vec2 gt = vGroundWorld.xz * uTiles;
    // pixel d'écran en cases, et pente du masque : calculés avant tout branchement
    float gpx = fwidth(gt.x) + fwidth(gt.y);
    float rv = vMask.x + (gNoise(gt * 2.7) - 0.5) * 0.34 + (gNoise(gt * 9.0) - 0.5) * 0.12;
    float wv = vMask.y + (gNoise(gt * 2.3 + 11.0) - 0.5) * 0.30 + (gNoise(gt * 7.0 + 3.0) - 0.5) * 0.10;
    float aaR = fwidth(rv) * 0.7 + 0.01, aaW = fwidth(wv) * 0.7 + 0.01;

    vec3 col = gLand(diffuseColor.rgb, gt, gpx);
    if (vMask.x > 0.25) {
      float road = smoothstep(0.5 - aaR, 0.5 + aaR, rv);
      float rim = road * (1.0 - smoothstep(0.58 - aaR, 0.58 + aaR, rv));
      vec3 rc = gCobbles(gt, gpx);
      rc = mix(rc, uRoadEarth, smoothstep(0.62, 0.82, gNoise(gt * 0.9 + 3.0)) * 0.35);
      rc = mix(rc, uRoadEarth * 0.8, rim * 0.85);
      col = mix(col, rc * vMask.z, road);
    }
    if (vMask.y > 0.2) {
      float wm = smoothstep(0.5 - aaW, 0.5 + aaW, wv);
      // rive : terre mouillée plus sombre côté terre, liseré clair côté eau
      float wet = smoothstep(0.3, 0.5, wv) * (1.0 - wm);
      col = mix(col, col * 0.78, wet * 0.6);
      vec3 view = normalize(cameraPosition - vGroundWorld);
      vec3 wc = gWater(gt, vMask.w, view);
      float shore = wm * (1.0 - smoothstep(0.56, 0.74, wv));
      wc = mix(wc, uWFoam, shore * 0.6);
      col = mix(col, wc * vMask.z, wm);
    }
    diffuseColor.rgb = col;
  }
  if (uGrain > 0.0) {
    vec2 gp = vGroundWorld.xz * uGrainScale;
    float g = gNoise(gp * 0.25) * 0.35 + gNoise(gp) * 0.4 + gNoise(gp * 4.0) * 0.25;
    diffuseColor.rgb *= 1.0 + (g - 0.5) * uGrain;
  }
`;

/** Ajoute le grain, l'herbe peinte, les routes et l'eau à un matériau du sol (Lambert ou Phong). */
export function addGrain(mat: THREE.Material, u: GroundUniforms): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = u.uGrain;
    shader.uniforms.uGrainScale = u.uGrainScale;
    shader.uniforms.uTiles = u.uTiles;
    shader.uniforms.uTime = u.uTime;
    Object.assign(shader.uniforms, PAINT);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGroundWorld;\nattribute vec4 aMask;\nvarying vec4 vMask;")
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT}`);
  };
}
