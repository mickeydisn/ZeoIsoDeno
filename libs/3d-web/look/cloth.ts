/// <reference lib="dom" />
/**
 * The characters' material: the colours of their parts, with the grain of a
 * worn cloth or leather, soft folds lit as relief, and a little dirt towards
 * the feet. The pattern sits on the part (its own frame), so it moves with it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { BUMP_GLSL } from "./light.ts";

export function clothMaterial(): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 14, specular: 0x0c0c0c });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCloth;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vCloth = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vCloth;
${BUMP_GLSL}
float clHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float clNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clHash(i), clHash(i + vec3(1, 0, 0)), f.x), mix(clHash(i + vec3(0, 1, 0)), clHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(clHash(i + vec3(0, 0, 1)), clHash(i + vec3(1, 0, 1)), f.x), mix(clHash(i + vec3(0, 1, 1)), clHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  // the parts are drawn in boxes of a character ~22 units high
  float clPx = length(fwidth(vCloth));
  float clFine = 1.0 - smoothstep(0.05, 0.2, clPx), clMid = 1.0 - smoothstep(0.25, 0.9, clPx);
  vec3 clQ = vec3(vCloth.x * 0.8 + vCloth.z * 0.6, vCloth.y, vCloth.z * 0.8 - vCloth.x * 0.6);
  float fold = clNoise(clQ * vec3(1.1, 2.3, 1.1) + clNoise(vCloth * 0.8) * 2.0) * 0.6 + clNoise(vCloth.zxy * 2.9 + 5.0) * 0.4;
  float worn = clNoise(clQ * 1.3 + 11.0) * 0.5 + clNoise(vCloth.yzx * 3.1) * 0.3 + clNoise(clQ * 7.0) * 0.2;
  float weave = clNoise(vCloth * 13.0);
  diffuseColor.rgb *= 0.86 + 0.2 * fold + 0.12 * (worn - 0.5) * clMid + 0.14 * (weave - 0.5) * clFine;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.62, 0.5), smoothstep(0.52, 0.72, worn) * 0.4 * clMid);
  float clH = fold * 0.0055 * clMid + weave * 0.0004 * clFine;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, clH);");
  };
  return mat;
}
