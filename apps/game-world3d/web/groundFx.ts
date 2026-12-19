/// <reference lib="dom" />
/**
 * A grain on the ground, so a biome is not one flat colour: value noise of
 * the world position, in three sizes (a few tiles, one tile, a quarter of a
 * tile), that lightens or darkens the colour by up to ± strength / 2. Computed
 * in the shader (no texture to load), on the ground's three materials.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Strength (0 = off) and size (cycles per unit) of the grain, shared by the materials. */
export interface GroundUniforms {
  uGrain: { value: number };
  uGrainScale: { value: number };
}

const VERTEX = /* glsl */ `
  {
    vec4 gw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
    gw = instanceMatrix * gw;
#endif
    vGroundWorld = (modelMatrix * gw).xyz;
  }
`;

const NOISE = /* glsl */ `
uniform float uGrain;
uniform float uGrainScale;
varying vec3 vGroundWorld;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), u.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

const FRAGMENT = /* glsl */ `
  if (uGrain > 0.0) {
    vec2 gp = vGroundWorld.xz * uGrainScale;
    float g = gNoise(gp * 0.25) * 0.35 + gNoise(gp) * 0.4 + gNoise(gp * 4.0) * 0.25;
    diffuseColor.rgb *= 1.0 + (g - 0.5) * uGrain;
  }
`;

/** Adds the grain to a ground material (Lambert or Phong). */
export function addGrain(mat: THREE.Material, u: GroundUniforms): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = u.uGrain;
    shader.uniforms.uGrainScale = u.uGrainScale;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGroundWorld;")
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT}`);
  };
}
