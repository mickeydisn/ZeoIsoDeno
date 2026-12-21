/// <reference lib="dom" />
/**
 * The characters' material: the colours of their parts, with the grain of a
 * worn cloth or leather, soft folds lit as relief, and a little dirt towards
 * the feet. The pattern sits on the part (its own frame), so it moves with it.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { BUMP_GLSL } from "./light.ts";

const NOISE_GLSL = `float clHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float clNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clHash(i), clHash(i + vec3(1, 0, 0)), f.x), mix(clHash(i + vec3(0, 1, 0)), clHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(clHash(i + vec3(0, 0, 1)), clHash(i + vec3(1, 0, 1)), f.x), mix(clHash(i + vec3(0, 1, 1)), clHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

/** The curved visor of a helmet: nearly clear in front, the sky on its edges. */
export function visorMaterial(): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({
    vertexColors: true, transparent: true, depthWrite: false, shininess: 160, specular: 0x202020, skinning: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <tonemapping_fragment>", `
  float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
  vec3 up = normalize((vec4(reflect(-normalize(vViewPosition), normal), 0.0) * viewMatrix).xyz);
  vec3 sky = mix(vec3(0.30, 0.26, 0.20), mix(vec3(0.95, 0.72, 0.45), vec3(0.30, 0.48, 0.72), smoothstep(0.05, 0.7, up.y)), smoothstep(-0.12, 0.08, up.y));
  gl_FragColor.rgb = gl_FragColor.rgb * 0.35 + sky * (0.35 + 0.65 * rim);
  gl_FragColor.a = clamp(0.2 + 0.7 * rim + dot(reflectedLight.directSpecular, vec3(0.6)), 0.0, 1.0);
#include <tonemapping_fragment>`);
  };
  return mat;
}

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
${NOISE_GLSL}`)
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

/**
 * For the skinned characters of `character/sculpt`, whose vertices say their
 * material (aMat, the order of MATS in sculpt.py). `shells`: the layers of fur
 * round them (aShell, 0 on the skin to 1 at the tips).
 *
 * 0 cloth, 1 fur, 2 skin, 3 metal, 4 leather, 5 hair, 6 eye, 7 bone.
 */
export function sculptedMaterial(iris = "#5b3a22", shells = false): THREE.MeshPhongMaterial {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 20, specular: 0x222222, skinning: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShell = { value: shells ? 1 : 0 };
    shader.uniforms.uIris = { value: new THREE.Color(iris) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aMat;\nattribute float aShell;\nuniform float uShell;\nvarying vec3 vCloth;\nvarying float vMat;\nvarying float vShell;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vCloth = position;\n  vMat = aMat;\n  vShell = aShell;\n  // the layers of fur stand off the skin and fall\n  transformed += (objectNormal + vec3(0.0, -0.75 * aShell, 0.0)) * aShell * uShell * (aMat > 3.0 ? 0.17 : 0.3);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vCloth;
varying float vMat;
varying float vShell;
uniform float uShell;
uniform vec3 uIris;
const vec2 EYE = vec2(0.43, 19.93);
${BUMP_GLSL}
${NOISE_GLSL}
bool isMat(float m) { return abs(vMat - m) < 0.5; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
  float px = length(fwidth(vCloth));
  float fine = 1.0 - smoothstep(0.03, 0.12, px), mid = 1.0 - smoothstep(0.15, 0.6, px);
  vec3 q = vCloth;
  float worn = clNoise(q * 1.3 + 11.0) * 0.5 + clNoise(q.yzx * 3.1) * 0.3 + clNoise(q * 7.0) * 0.2;
  float grain = clNoise(q * 14.0), clH = 0.0, gloss = 0.25;
  vec3 tint = vec3(1.0);
  if (uShell > 0.5) { // a layer of fur: only the hairs that reach this high
    vec3 c = q * (isMat(5.0) ? vec3(17.0, 4.0, 17.0) : vec3(15.0, 7.0, 15.0)) + clNoise(q * 1.9) * 2.6;
    if (clNoise(c) < 0.34 + 0.44 * vShell) discard;
  }
  if (isMat(0.0)) { // cloth: weave, small creases, dust
    float crease = clNoise(q * vec3(2.2, 4.6, 2.2) + clNoise(q * 1.7) * 2.0);
    float weave = clNoise(q * vec3(40.0, 26.0, 40.0));
    tint = vec3(0.84 + 0.2 * crease * mid + 0.05 * (weave - 0.5) * fine);
    tint *= mix(vec3(1.0), vec3(0.74, 0.65, 0.54), smoothstep(0.55, 0.8, worn) * 0.3);
    clH = crease * 0.0045 * mid + weave * 0.0002 * fine; gloss = 0.08;
  } else if (isMat(1.0) || isMat(5.0)) { // fur and hair: strands, falling
    bool h = isMat(5.0);
    vec3 s = q * (h ? vec3(15.0, 2.0, 15.0) : vec3(13.0, 4.5, 13.0)) + clNoise(q * 1.9) * 2.6;
    float strand = clNoise(s) * 0.6 + clNoise(s * 2.3 + 7.0) * 0.4;
    float tuft = clNoise(q * vec3(2.6, 1.3, 2.6) + 3.0);
    tint = vec3(0.66 + 0.6 * (strand - 0.15) * mix(0.6, 1.0, mid) + (h ? 0.1 : 0.3) * (tuft - 0.5)) * mix(0.55, 1.0, smoothstep(0.0, 0.5, vShell + (1.0 - uShell)));
    if (!h) tint *= mix(vec3(1.0), vec3(1.22, 1.12, 0.96), smoothstep(0.55, 0.85, tuft));
    clH = (strand * 0.004 + tuft * 0.004) * mid; gloss = h ? 0.12 : 0.04;
  } else if (isMat(2.0)) { // skin: redder in places, pores
    tint = mix(vec3(1.0), vec3(1.02, 0.86, 0.80), smoothstep(0.35, 0.8, worn) * 0.45) * (0.96 + 0.08 * grain * fine);
    clH = grain * 0.0003 * fine; gloss = 0.2;
  } else if (isMat(3.0)) { // painted metal: chips and scratches
    float chip = smoothstep(0.74, 0.79, clNoise(q * 4.2) * 0.7 + grain * 0.3);
    tint = vec3(0.92 + 0.14 * worn) * mix(vec3(1.0), vec3(0.62, 0.57, 0.5), chip * 0.6 * mid);
    clH = -chip * 0.0008 * mid; gloss = 1.1;
  } else if (isMat(4.0)) { // leather: grain, lighter where it rubs
    float skin = clNoise(q * 9.0) * 0.6 + grain * 0.4;
    tint = vec3(0.72 + 0.35 * skin * mid + 0.3 * smoothstep(0.5, 0.75, worn));
    clH = skin * 0.0016 * mid; gloss = 0.22;
  } else if (isMat(6.0)) { // the eyes: iris and pupil drawn here, shaded under the lid
    float r = length(vec2(abs(q.x) - EYE.x, q.y - EYE.y + 0.012));
    vec3 iris = uIris * (0.7 + 0.6 * clNoise(vec3(atan(q.y - EYE.y, abs(q.x) - EYE.x) * 9.0, r * 8.0, 0.0)));
    diffuseColor.rgb = mix(iris, vec3(0.50, 0.46, 0.42), smoothstep(0.105, 0.125, r));
    diffuseColor.rgb = mix(vec3(0.012), diffuseColor.rgb, smoothstep(0.042, 0.055, r));
    tint = vec3(0.45 + 0.55 * smoothstep(0.09, -0.02, q.y - EYE.y)); gloss = 0.12;
  }
  else { tint = vec3(0.85 + 0.25 * worn); gloss = 0.6; }
  diffuseColor.rgb *= tint;`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = bumpNormal(-vViewPosition, normal, clH);")
      .replace("#include <specularmap_fragment>", "float specularStrength = gloss;")
      // light goes through the edges of skin, fur and hair
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
  float edge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  if (isMat(1.0) || isMat(5.0)) reflectedLight.indirectDiffuse *= 1.0 + 1.5 * edge;
  if (isMat(2.0)) reflectedLight.indirectDiffuse *= 1.0 + vec3(0.7, 0.3, 0.2) * edge;`);
  };
  return mat;
}
