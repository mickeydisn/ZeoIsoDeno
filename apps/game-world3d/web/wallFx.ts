/// <reference lib="dom" />
/**
 * The patterns of the buildings' materials, computed in the shader from the
 * world position, the normal and the material of the face (no texture to load).
 * The material comes from the kit (@iso-engine/asset/voxelBuilding/materials.ts)
 * through the vertex attribute `aFx` (its number, a random number of the face,
 * where the face looks).
 * A face with no material (0), and the preview blocks, keep the first look:
 * bricks on the walls, rows of tiles on the sloped roofs, a grain on flat tops.
 * Sizes are in tiles (1 tile = 3 m). A pattern fades out where a pixel is bigger
 * than its details, so far buildings do not shimmer. Each one also gives a
 * height (`wH`), lit as relief.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { BUMP_GLSL } from "../../../libs/3d-web/look/light.ts";
import { MATERIALS } from "@iso-engine/asset/voxelBuilding/materials.ts";

const VARYINGS = /* glsl */ `
varying vec3 vWallWorld;
varying vec3 vWallNormal;
varying vec4 vWallFx;
varying float vWallUp;
`;

const VERTEX = /* glsl */ `
  {
    vec4 ww = vec4(transformed, 1.0);
    vec3 wn = objectNormal;
    vWallUp = transformed.y;
#ifdef USE_INSTANCING
    ww = instanceMatrix * ww;
    wn = mat3(instanceMatrix) * wn;
    vWallUp = 1.0;
#endif
    vWallWorld = (modelMatrix * ww).xyz;
    vWallNormal = mat3(modelMatrix) * wn;
    vWallFx = aFx;
  }
`;

const COMMON = /* glsl */ `
${VARYINGS}
${BUMP_GLSL}
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float wFbm(vec2 p) { return wNoise(p) * 0.55 + wNoise(p * 2.1 + 7.3) * 0.3 + wNoise(p * 4.3 + 1.7) * 0.15; }
/** Thin dark cracks where a noise crosses its middle. */
float wCrack(vec2 p, float w) { return 1.0 - smoothstep(0.0, w, abs(wFbm(p) - 0.5)); }
`;

const DEFINES = MATERIALS.map((m, i) => `#define M_${m.toUpperCase()} ${i}`).join("\n");

const FRAGMENT = /* glsl */ `
  vec3 wGlow = vec3(0.0);
  float wH = 0.0, wShine = 0.0;
  {
    int kind = int(floor(vWallFx.x + 0.5));
    float roll = vWallFx.y;
    // the face's own direction (the light's may be rounded over several faces)
    vec3 n = vWallFx.w > 1.5 ? normalize(vWallNormal) : vec3(cos(vWallFx.z) * sqrt(max(0.0, 1.0 - vWallFx.w * vWallFx.w)), vWallFx.w, sin(vWallFx.z) * sqrt(max(0.0, 1.0 - vWallFx.w * vWallFx.w)));
    vec3 p = vWallWorld;
    float px = length(fwidth(p));
    float fine = 1.0 - smoothstep(0.006, 0.022, px), mid = 1.0 - smoothstep(0.03, 0.09, px);
    // place on the face: along it and up it (its slope measured on the face), or the ground plane on a flat top
    bool flatTop = abs(n.y) > 0.92;
    vec2 side = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));
    float rise = sqrt(max(0.05, 1.0 - n.y * n.y));
    vec2 uv = flatTop ? p.xz : vec2(dot(p.xz, side), p.y / rise);
    float foot = 1.0 - smoothstep(0.0, 0.2, vWallUp + 0.05 * wNoise(uv * 9.0));
    vec3 c = diffuseColor.rgb;

    if (kind == M_NONE) {
      float shade = 1.0;
      if (abs(n.y) < 0.4) {
        // wall: bricks of 0.25 x 0.1, every other row shifted by half a brick
        float row = floor(p.y / 0.1);
        float u = dot(p.xz, side) / 0.25 + mod(row, 2.0) * 0.5;
        vec2 f = vec2(fract(u), fract(p.y / 0.1));
        float joint = max(1.0 - smoothstep(0.0, 0.05, min(f.x, 1.0 - f.x)), 1.0 - smoothstep(0.0, 0.1, min(f.y, 1.0 - f.y)));
        shade = (0.97 + 0.06 * wHash(vec2(floor(u), row))) * (1.0 - 0.13 * joint);
        wH = -0.008 * joint * mid;
      } else if (n.y < 0.97) {
        // sloped roof: rows of tiles 0.09 high, darker at their lower edge, cut every 0.16
        vec2 down = normalize(n.xz + 1e-5);
        float row = floor(p.y / 0.09);
        float f = fract(p.y / 0.09);
        float u = dot(p.xz, vec2(-down.y, down.x)) / 0.16 + mod(row, 2.0) * 0.5;
        float seam = 1.0 - smoothstep(0.0, 0.06, min(fract(u), 1.0 - fract(u)));
        shade = (0.8 + 0.2 * smoothstep(0.0, 0.7, f)) * (1.0 - 0.1 * seam) * (0.97 + 0.06 * wHash(vec2(floor(u), row)));
      } else {
        shade = 0.97 + 0.06 * wHash(floor(p.xz / 0.2));
      }
      c *= shade;
    } else if (kind == M_HIDE) {
      // hide: large stains, lighter worn places, short fur lying down the slope, a dirty foot
      vec2 q = uv + roll * 13.0;
      float stain = wFbm(q * 3.2), worn = wFbm(q * 7.0 + 4.0);
      c *= 0.74 + 0.5 * stain;
      c = mix(c, c * vec3(0.62, 0.55, 0.5), smoothstep(0.58, 0.72, wFbm(q * 5.0 + 21.0)) * 0.75);
      c = mix(c, c * 1.28 + 0.03, smoothstep(0.56, 0.7, worn) * 0.6);
      // tufts of fur: short hairs, each tuft lying its own way
      vec2 tuft = floor(q * 26.0 + wNoise(q * 9.0) * 1.5);
      float way = (wHash(tuft) - 0.5) * 1.5;
      float fur = wNoise(vec2((q.x + q.y * way) * 170.0, q.y * 42.0)) * 0.6 + wHash(tuft + 3.0) * 0.4;
      c *= 1.0 + (fur - 0.5) * 0.46 * fine;
      c *= 1.0 - 0.14 * wCrack(q * 4.0 + 9.0, 0.012) * mid;
      c = mix(c, vec3(0.23, 0.17, 0.11), foot * 0.6);
      wH = 0.028 * stain * mid + 0.0022 * fur * fine;
    } else if (kind == M_BONE) {
      // bone: long streaks, thin cracks, brown in the hollows and near the ground
      float streak = wNoise(vec2(uv.x * 85.0, uv.y * 6.0));
      c *= 0.9 + 0.16 * streak * mid;
      c = mix(c, c * vec3(0.72, 0.6, 0.42), smoothstep(0.5, 0.75, wFbm(uv * 11.0 + roll * 5.0)) * 0.55);
      c *= 1.0 - 0.45 * wCrack(vec2(uv.x * 16.0, uv.y * 4.0) + roll * 9.0, 0.022) * fine;
      c = mix(c, vec3(0.42, 0.33, 0.21), foot * 0.5);
      wH = (0.003 * streak - 0.004 * wCrack(vec2(uv.x * 16.0, uv.y * 4.0) + roll * 9.0, 0.03)) * fine;
      wShine = 0.25;
    } else if (kind == M_ROCK) {
      // rock: speckles, veins, moss on what looks up
      vec2 q = (flatTop ? p.xz : uv) + roll * 3.0;
      c *= 0.78 + 0.42 * wFbm(q * 13.0);
      c *= 1.0 + (wHash(floor(q / 0.008)) - 0.5) * 0.22 * fine;
      c *= 1.0 - 0.4 * wCrack(q * 9.0, 0.02) * mid;
      wH = (0.05 * wFbm(q * 9.0) - 0.012 * wCrack(q * 9.0, 0.03)) * mid + 0.012 * wFbm(q * 38.0) * fine;
      float moss = smoothstep(0.25, 0.8, n.y) * smoothstep(0.44, 0.62, wFbm(p.xz * 8.0 + 3.0));
      c = mix(c, vec3(0.31, 0.38, 0.17) * (0.8 + 0.4 * wNoise(q * 60.0)), moss * 0.7);
    } else if (kind == M_BARK) {
      // round wood: furrows along it, knots
      float along = wNoise(vec2(uv.x * 70.0 + wNoise(uv * 9.0) * 4.0, uv.y * 7.0));
      c *= 0.72 + 0.5 * mix(0.5, along, mid);
      c *= 1.0 - 0.35 * smoothstep(0.72, 0.8, wNoise(uv * vec2(20.0, 9.0) + roll * 7.0)) * mid;
      wH = 0.012 * along * mid;
    } else if (kind == M_WOOD) {
      // sawn wood: fibres, soft rings, worn grey places
      float fibre = wNoise(vec2(uv.x * 110.0 + wNoise(uv * 6.0) * 6.0, uv.y * 5.0));
      float ring = 0.5 + 0.5 * sin((uv.x + 0.12 * wNoise(uv * vec2(4.0, 1.5) + roll * 11.0)) * 150.0);
      c *= 0.84 + 0.2 * mix(0.5, fibre, fine) + 0.1 * mix(0.5, ring, fine);
      c = mix(c, vec3(dot(c, vec3(0.34))) * 1.05, smoothstep(0.5, 0.75, wFbm(uv * 4.0 + roll * 5.0)) * 0.35);
      c = mix(c, c * 0.6, foot * 0.6);
      wH = (0.0035 * fibre + 0.002 * ring) * fine;
    } else if (kind == M_THATCH) {
      // thatch: straws down the slope, thick layers each one over the next, darker old places
      float lay = uv.y / 0.17 + 0.25 * wNoise(vec2(uv.x * 5.0, uv.y * 2.0));
      float f = fract(lay);
      float straw = wNoise(vec2(uv.x * 130.0 + floor(lay) * 31.0, uv.y * 7.0));
      c *= 0.7 + 0.5 * mix(0.5, straw, fine);
      c *= mix(1.0, 0.62 + 0.42 * smoothstep(0.0, 0.32, f + (straw - 0.5) * 0.25), mid);
      c = mix(c, c * vec3(0.68, 0.66, 0.6), smoothstep(0.5, 0.72, wFbm(uv * 2.6)) * 0.7);
      wH = (0.03 * smoothstep(0.0, 0.3, f) * (1.0 - 0.6 * f) + 0.008 * straw * fine) * mid;
    } else if (kind == M_PLASTER) {
      // plaster: trowel marks, stains, some thin cracks, a dirty foot
      c *= 0.93 + 0.14 * wFbm(uv * 4.5) + 0.03 * mix(0.0, wHash(floor(uv / 0.012)) - 0.5, fine);
      c *= 1.0 - 0.22 * wCrack(uv * 2.4 + 5.0, 0.007) * mid;
      c = mix(c, c * vec3(0.72, 0.66, 0.55), foot * 0.6);
      wH = (0.012 * wFbm(uv * 7.0) + 0.004 * wFbm(uv * 26.0) * fine) * mid;
    } else if (kind == M_MASONRY) {
      // rough stones in rows, none of the same width nor grey, sunk joints
      float row = floor(uv.y / 0.062);
      float u = uv.x / (0.1 + 0.05 * wHash(vec2(row, 2.0))) + wHash(vec2(row, 5.0)) * 9.0;
      vec2 id = vec2(floor(u), row), f = vec2(fract(u), fract(uv.y / 0.062)) + (vec2(wNoise(uv * 40.0), wNoise(uv * 40.0 + 9.0)) - 0.5) * 0.18;
      float edge = min(min(f.x, 1.0 - f.x) * 1.7, min(f.y, 1.0 - f.y));
      vec3 stone = c * (0.72 + 0.5 * wHash(id)) * (0.88 + 0.24 * wFbm(uv * 22.0));
      c = mix(c * 0.9, mix(c * 0.5, stone, smoothstep(0.03, 0.16, edge)), mid);
      wH = (0.02 * smoothstep(0.0, 0.22, edge) + 0.01 * wFbm(uv * 30.0) * fine) * mid;
    } else if (kind == M_TILES) {
      // roof tiles of 0.11 x 0.08 with a rounded lower edge, each one of its own colour
      float row = floor(uv.y / 0.08);
      float u = uv.x / 0.11 + mod(row, 2.0) * 0.5, fx = fract(u) - 0.5;
      float f = fract(uv.y / 0.08) - fx * fx * 0.9;
      vec2 id = vec2(floor(u), row);
      vec3 tile = c * (0.76 + 0.44 * wHash(id)) * mix(vec3(1.0), vec3(1.1, 0.96, 0.86), wHash(id + 3.0));
      tile *= 0.55 + 0.5 * smoothstep(-0.08, 0.28, f);
      tile *= 1.0 - 0.3 * smoothstep(0.42, 0.5, abs(fx));
      tile = mix(tile, vec3(0.34, 0.38, 0.2), smoothstep(0.62, 0.75, wFbm(uv * 5.0 + 3.0)) * 0.45);
      c = mix(c * 0.86, tile, mid);
      wH = (0.022 * (1.0 - clamp(f, 0.0, 1.0)) * smoothstep(-0.02, 0.06, f) - 0.012 * smoothstep(0.4, 0.5, abs(fx)) + 0.006 * wHash(id)) * mid;
    } else if (kind == M_LEAF) {
      c *= 0.78 + 0.44 * wFbm((p.xz + p.y) * 12.0);
    } else if (kind == M_FIRE) {
      wGlow = pow(c, vec3(2.2)) * (2.2 + 1.6 * wNoise(uv * 24.0));
    } else if (kind == M_GLASS) {
      c = mix(c, vec3(0.5, 0.6, 0.68), 0.35 * smoothstep(0.3, 0.8, wNoise(uv * 3.0 + roll * 5.0)));
      wShine = 1.0;
    } else if (kind == M_LIT) {
      wGlow = pow(c, vec3(2.2)) * 0.9;
    }
    diffuseColor.rgb = c;
  }
`;

/** Adds the materials' patterns to a building material (Phong, instanced or not). */
export function addWallTexture(mat: THREE.Material): void {
  // a mesh with no `aFx` (the preview blocks) has no material, and its own normals
  (mat as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = { aFx: [0, 0, 0, 2] };
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 aFx;\n${VARYINGS}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DEFINES}\n${COMMON}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENT}`)
      .replace("#include <specularmap_fragment>", "float specularStrength = 1.0 + wShine * 24.0;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, wH);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += wGlow;");
  };
}
