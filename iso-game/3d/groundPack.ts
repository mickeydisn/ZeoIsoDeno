/**
 * The pictures of the texture pack on the ground and on the paths. A picture is neutral (mid grey
 * on average): it only adds matter, the colour stays the map's. Without the pack, or in WebGL1,
 * nothing changes.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The layers the ground asks for, in the order of `uGround`. */
export const GROUND_LAYERS = ["grass", "dry_grass", "forest_floor", "sand", "rock", "path_earth", "gravel", "flagstone", "deck", "cobbles", "asphalt"] as const;
export type GroundLayer = (typeof GROUND_LAYERS)[number];

/** Shared by the ground and the paths: the pack's albedos, and for each layer above its place in the pack (-1: none). */
export const GROUND_PACK = {
  uGroundOn: { value: 0 },
  uGroundAlbedo: { value: null as THREE.Texture | null },
  uGround: { value: GROUND_LAYERS.map(() => -1) },
};

/** Called when the pack has loaded. */
export function groundKinds(ids: string[], albedo: THREE.Texture | null): void {
  GROUND_PACK.uGround.value = GROUND_LAYERS.map((id) => ids.indexOf(id));
  GROUND_PACK.uGroundAlbedo.value = albedo;
  GROUND_PACK.uGroundOn.value = 1;
}

const at = (id: GroundLayer) => `uGround[${GROUND_LAYERS.indexOf(id)}]`;

/** GLSL call of `packAt` for a layer at the point `t`. */
export const packAtLayer = (id: GroundLayer, t: string, scale: number) => `packAt(${at(id)}, ${t}, ${scale.toFixed(2)})`;

/**
 * `packAt(layer, t)`: what the picture multiplies a colour by at `t` (in tiles). Two sizes, the
 * larger one turned, are mixed by areas so that no repeat shows from above.
 */
export const PACK_SAMPLE = /* glsl */ `
#if __VERSION__ >= 300
precision highp sampler2DArray;
uniform sampler2DArray uGroundAlbedo;
#endif
uniform float uGroundOn;
uniform float uGround[${GROUND_LAYERS.length}];
float pkHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 17853.17); }
float pkNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pkHash(i), pkHash(i + vec2(1.0, 0.0)), u.x), mix(pkHash(i + vec2(0.0, 1.0)), pkHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec3 packAt(float layer, vec2 t, float scale) {
#if __VERSION__ >= 300
  if (uGroundOn < 0.5 || layer < -0.5) return vec3(1.0);
  vec3 near = texture(uGroundAlbedo, vec3(t * scale, layer)).rgb;
  vec3 far = texture(uGroundAlbedo, vec3(mat2(0.8, 0.6, -0.6, 0.8) * t * scale * 0.23 + 0.37, layer)).rgb;
  return mix(near, far, smoothstep(0.35, 0.65, pkNoise(t * 0.21))) * 2.0;
#else
  return vec3(1.0);
#endif
}
`;

/** The land: grass, dry grass, sand and rock, blended from the map's colour `c` and the slope; the forest floor where `forest` says trees stand. */
export const LAND_PACK = /* glsl */ `
vec3 packLand(vec3 c, vec2 t, float up, float forest) {
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float rock = max(1.0 - smoothstep(0.05, 0.13, mx - mn), 1.0 - smoothstep(0.5, 0.68, up));
  float sand = smoothstep(0.5, 0.62, l) * smoothstep(0.02, 0.1, c.r - c.b) * (1.0 - rock);
  float dry = smoothstep(0.0, 0.14, c.r - c.g * 0.82) * (1.0 - sand) * (1.0 - rock);
  forest *= (1.0 - sand) * (1.0 - rock);
  dry *= 1.0 - forest;
  float grass = max(0.0, 1.0 - rock - sand - dry - forest);
  vec3 sum = packAt(${at("grass")}, t, 0.55) * grass + packAt(${at("dry_grass")}, t, 0.55) * dry
    + packAt(${at("forest_floor")}, t, 0.5) * forest + packAt(${at("sand")}, t, 0.6) * sand + packAt(${at("rock")}, t, 0.35) * rock;
  return sum / max(grass + dry + forest + sand + rock, 0.001);
}
`;

/**
 * A material of the laid paths (planks, paving, asphalt) with its picture over its colours.
 * `scale`: repeats of the picture in a tile.
 */
export function packedPath(layer: GroundLayer, scale: number): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GROUND_PACK);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLaid;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  vec4 laid = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  laid = instanceMatrix * laid;
#endif
  vLaid = (modelMatrix * laid).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vLaid;\n${PACK_SAMPLE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  diffuseColor.rgb *= packAt(${at(layer)}, vLaid.xz, ${scale.toFixed(2)});`);
  };
  material.customProgramCacheKey = () => `${layer} ${scale}`;
  return material;
}
