/**
 * The plain drawn looks of the paths laid flat (used by pathSheet.ts): trodden earth, gravel,
 * flagstone, asphalt. One material each, keyed by the id
 * of its picture in the texture pack (none: the drawn look alone).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { PALETTE } from "@iso-game/3d/look/palette.ts";
import { GROUND_PACK, PACK_SAMPLE, packAtLayer, packedPath } from "../../../iso-game/3d/groundPack.ts";

/** The kinds drawn as their own flat sheet over the earth. */
export const LAID = ["gravel", "asphalt"] as const;

const NOISE = `
varying vec2 vPlace;
uniform vec3 uBase;
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

/** The colour of a point of the ground at `t` (tiles), in GLSL; `e` is what comes out. */
const GRAIN = {
  // stains, worn patches, pebbles (as the roads of groundFx.ts)
  path_earth: `vec3 e = uBase * (0.82 + 0.36 * (pNoise(t * 1.3) * 0.6 + pNoise(t * 4.7 + 3.0) * 0.4));
  e *= 1.0 + (pNoise(t * 26.0) - 0.5) * 0.26;
  e *= 1.0 - 0.16 * smoothstep(0.55, 0.75, pNoise(t * 2.3 + 40.0) * 0.6 + pNoise(t * 6.1 + 13.0) * 0.4);`,
  // small stones, light and dark
  gravel: `vec3 e = uBase * (0.62 + 0.75 * pHash(floor(t * 14.0 + pNoise(t * 9.0) * 1.6)));
  e *= 0.92 + 0.16 * pNoise(t * 2.0);`,
  // tar with a fine pale speckle
  asphalt: `vec3 e = uBase * (0.9 + 0.2 * pNoise(t * 3.0));
  e += 0.07 * step(0.82, pHash(floor(t * 40.0)));`,
};

/** Repeats of the picture in a tile. */
const SCALE = { path_earth: 0.9, gravel: 1.1, asphalt: 0.6 };

function material(id: keyof typeof GRAIN, color: THREE.Color): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: id === "path_earth" ? -2 : -3, polygonOffsetUnits: -2 });
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GROUND_PACK);
    sh.uniforms.uBase = { value: color };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position.xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${PACK_SAMPLE}${NOISE}`)
      .replace("#include <color_fragment>", `
  vec2 t = vPlace;
  float edge = vColor.a + (pNoise(t * 5.0) - 0.5) * 0.22 + (pNoise(t * 17.0) - 0.5) * 0.12;
  ${GRAIN[id]}
  e = mix(e, uBase * 0.6, (1.0 - smoothstep(0.53, 0.6, edge)) * 0.85);
  diffuseColor.rgb = e * ${packAtLayer(id, "t", SCALE[id])};
  diffuseColor.a = smoothstep(0.47, 0.52, edge);`);
  };
  return m;
}

export const PATH_MATERIALS = {
  path_earth: material("path_earth", new THREE.Color(PALETTE.road.earth)),
  gravel: material("gravel", new THREE.Color(0x837d72)),
  asphalt: material("asphalt", new THREE.Color(0x35353a)),
};

/** The paths laid as solid pieces: cobbles, flagstones, planks of a bridge. */
export const LAID_MATERIALS = { paves: packedPath("cobbles", 1.1), flagstone: packedPath("flagstone", 0.7), deck: packedPath("deck", 0.9) };
