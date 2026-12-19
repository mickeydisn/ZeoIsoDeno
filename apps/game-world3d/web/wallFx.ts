/// <reference lib="dom" />
/**
 * A clean texture on the buildings, computed in the shader from the world
 * position and the normal (no texture to load): on the walls (faces standing
 * up) rows of bricks with thin joints, each brick a hair lighter or darker;
 * on the sloped roofs rows of tiles, each row darker at its lower edge where
 * it overlaps the next; on the flat tops a faint grain. Sizes are in tiles.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const VERTEX = /* glsl */ `
  {
    vec4 ww = vec4(transformed, 1.0);
    vec3 wn = objectNormal;
#ifdef USE_INSTANCING
    ww = instanceMatrix * ww;
    wn = mat3(instanceMatrix) * wn;
#endif
    vWallWorld = (modelMatrix * ww).xyz;
    vWallNormal = mat3(modelMatrix) * wn;
  }
`;

const COMMON = /* glsl */ `
varying vec3 vWallWorld;
varying vec3 vWallNormal;
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const FRAGMENT = /* glsl */ `
  {
    vec3 n = normalize(vWallNormal);
    vec3 p = vWallWorld;
    float shade = 1.0;
    if (abs(n.y) < 0.4) {
      // wall: bricks of 0.25 x 0.1, every other row shifted by half a brick
      vec2 side = normalize(vec2(-n.z, n.x) + 1e-5);
      float row = floor(p.y / 0.1);
      float u = dot(p.xz, side) / 0.25 + mod(row, 2.0) * 0.5;
      vec2 f = vec2(fract(u), fract(p.y / 0.1));
      float joint = max(1.0 - smoothstep(0.0, 0.05, min(f.x, 1.0 - f.x)), 1.0 - smoothstep(0.0, 0.1, min(f.y, 1.0 - f.y)));
      shade = (0.97 + 0.06 * wHash(vec2(floor(u), row))) * (1.0 - 0.13 * joint);
    } else if (n.y < 0.97) {
      // sloped roof: rows of tiles 0.09 high, darker at their lower edge, cut every 0.16
      vec2 down = normalize(n.xz + 1e-5);
      float row = floor(p.y / 0.09);
      float f = fract(p.y / 0.09);
      float u = dot(p.xz, vec2(-down.y, down.x)) / 0.16 + mod(row, 2.0) * 0.5;
      float seam = 1.0 - smoothstep(0.0, 0.06, min(fract(u), 1.0 - fract(u)));
      shade = (0.8 + 0.2 * smoothstep(0.0, 0.7, f)) * (1.0 - 0.1 * seam) * (0.97 + 0.06 * wHash(vec2(floor(u), row)));
    } else {
      // flat top: a faint grain
      shade = 0.97 + 0.06 * wHash(floor(p.xz / 0.2));
    }
    diffuseColor.rgb *= shade;
  }
`;

/** Adds the bricks and roof tiles to a building material (Lambert or Phong, instanced or not). */
export function addWallTexture(mat: THREE.Material): void {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT}`);
  };
}
