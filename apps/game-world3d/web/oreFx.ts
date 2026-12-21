/// <reference lib="dom" />
/**
 * The look of the ores on the ground, computed in the shader (no image to load): each lump has the grain
 * of broken stone, dark cracks, earth in its hollows and flecks of its metal that catch the sun.
 * The pattern follows the lump's place in the world; it fades out where a pixel is larger than it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { BUMP_GLSL } from "../../../libs/3d-web/look/light.ts";

const GLSL = /* glsl */ `
varying vec3 vOre;
float orHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float orNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(orHash(i), orHash(i + vec3(1, 0, 0)), u.x), mix(orHash(i + vec3(0, 1, 0)), orHash(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(orHash(i + vec3(0, 0, 1)), orHash(i + vec3(1, 0, 1)), u.x), mix(orHash(i + vec3(0, 1, 1)), orHash(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
float orH = 0.0, orShine = 0.0;
`;

export function oreMaterial(): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 48, specular: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    // the instance colour is the items' colour filter: not a colour, left out
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOre;")
      .replace("#include <color_vertex>", "vColor = color;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vOre = position;
#ifdef USE_INSTANCING
  vOre = (instanceMatrix * vec4(position, 1.0)).xyz;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${BUMP_GLSL}\n${GLSL}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  {
    float px = length(fwidth(vOre));
    float mid = 1.0 - smoothstep(0.03, 0.1, px), fine = 1.0 - smoothstep(0.008, 0.03, px);
    float big = orNoise(vOre * 9.0), grain = orNoise(vOre * 34.0), dust = orNoise(vOre * 90.0);
    vec3 c = diffuseColor.rgb;
    c *= 0.78 + 0.44 * big;
    c *= 1.0 + ((grain - 0.5) * 0.5 + (dust - 0.5) * 0.3 * fine) * mid;
    // cracks: where two bands of noise meet
    float crack = 1.0 - smoothstep(0.0, 0.07, abs(orNoise(vOre * 13.0 + 7.0) - 0.5));
    c *= 1.0 - 0.55 * crack * mid;
    // earth in the hollows
    c = mix(c, vec3(0.36, 0.27, 0.18), smoothstep(0.58, 0.8, orNoise(vOre * 6.0 + 21.0)) * 0.45);
    // flecks of the metal itself
    float fleck = smoothstep(0.74, 0.84, orNoise(vOre * 26.0 + 40.0)) * mid;
    c = mix(c, min(vec3(1.0), diffuseColor.rgb * 1.9 + 0.07), fleck);
    diffuseColor.rgb = c;
    orH = (grain * 0.012 - crack * 0.016 + fleck * 0.006) * mid;
    orShine = 0.05 + 0.75 * fleck;
  }`)
      .replace("#include <specularmap_fragment>", "float specularStrength = orShine;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, orH);");
  };
  return mat;
}
