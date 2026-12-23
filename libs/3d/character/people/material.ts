/**
 * The materials of the people: the joints come from the pose texture (a row a frame), so a thousand of them cost one
 * draw a look. Per figure: `aInst` (frame, next frame, share, load: 0 none, 1 log, 2 sack) and `aTint` (the sack).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { MATTER_COLOUR, MATTER_LIGHT, MATTER_PARS, MATTER_RELIEF, MATTER_SHINE, PEOPLE_WEATHER } from "./matter.ts";
import { ROWS } from "./atlas.ts";
import { glassMaterial, glassShader } from "./survivorGlass.ts";

/** Thickness of the dark line around a person, in metres. */
const LINE = 0.007;
/** The touch of light people have more than the buildings: a soft sky fill and a thin rim. */
const FILL = 0.48, RIM = 0.4;
/** Seen from the game's camera (few pixels a metre) a person is drawn lighter than the ground, its lit side rimmed. */
export const PEOPLE_VIEW = { uHalfH: { value: 360 } };
/** How many screen pixels one metre of this person takes, then 0 close .. 1 far. */
const SEEN = `
uniform float uHalfH;
float pixelsAMetre() {
  float w = (projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 1.0)).w;
  return length(instanceMatrix[0].xyz) * projectionMatrix[1][1] * uHalfH / w;
}
float farness(float px) { return 1.0 - smoothstep(55.0, 130.0, px); }
`;

const SKIN = `
attribute vec4 aJoint, aWeight, aInst;
attribute float aTile, aKind;
uniform highp sampler2D uPose;
mat4 joint(float j, int row) {
  int x = int(j) * 3;
  return mat4(texelFetch(uPose, ivec2(x, row), 0), texelFetch(uPose, ivec2(x + 1, row), 0), texelFetch(uPose, ivec2(x + 2, row), 0), vec4(0.0, 0.0, 0.0, 1.0));
}
/** The joints of this vertex, as rows (a transposed matrix: multiply with the vector first). */
mat4 pose() {
  int a = int(aInst.x), b = int(aInst.y);
  mat4 m = mat4(0.0);
  for (int k = 0; k < 4; k++) {
    if (aWeight[k] > 0.0) m += (joint(aJoint[k], a) * (1.0 - aInst.z) + joint(aJoint[k], b) * aInst.z) * aWeight[k];
  }
  return m;
}
bool hiddenLoad() {
  float kind = mod(aKind, 8.0);
  return kind > 1.5 && abs(aInst.w - (kind - 1.0)) > 0.5;
}
`;

export function patch(material: THREE.Material, uniforms: Record<string, THREE.IUniform>, edit?: (s: THREE.Shader) => void): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SKIN}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = (vec4(normal, 0.0) * pose()).xyz;");
    edit?.(shader);
  };
}

export const moved = (from: string, hide: string) => `vec3 transformed = (vec4(${from}, 1.0) * pose()).xyz;\n  if (${hide}) transformed = vec3(0.0);`;

export function peopleMaterials(atlas: THREE.Texture, relief: THREE.Texture, poses: THREE.Texture, bold = false) {
  const uniforms = { uPose: { value: poses }, uWet: PEOPLE_WEATHER.uWet, uHalfH: PEOPLE_VIEW.uHalfH };
  const body = new THREE.MeshPhongMaterial({ map: atlas, normalMap: relief, vertexColors: true, shininess: 2, specular: 0x020202, side: THREE.DoubleSide });
  patch(body, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `attribute vec3 aTint;\nvarying float vTile, vLift, vFar;\nvarying vec3 vRest;\n#include <common>\n${SEEN}`)
      .replace("#include <begin_vertex>", moved("position", "hiddenLoad()") + "\n  vRest = position;\n  vFar = farness(pixelsAMetre());\n  vTile = aTile;\n  vLift = aKind > 15.5 ? 0.0 : 1.0;\n  if (mod(aKind, 8.0) > 2.5) vColor.xyz *= aTint;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `varying float vTile, vLift, vFar;\n#include <common>\n${MATTER_PARS}`)
      .replace("#include <map_fragment>", `
        float cell = floor(vTile + 0.5);
        vec2 st = (vec2(mod(cell, 4.0), floor(cell / 4.0)) + 0.008 + fract(vUv) * 0.984) * vec2(0.25, ${1 / ROWS});
        vec4 texel = texture2DGradEXT(map, st, dFdx(vUv) * vec2(0.246, ${0.985 / ROWS}), dFdy(vUv) * vec2(0.246, ${0.985 / ROWS}));
        if (abs(cell - 16.0) < 0.5 && texel.a < 0.5) discard;
        diffuseColor.rgb *= texel.rgb;
        ${MATTER_COLOUR}
        // from far: lighter in the dark tones and a little more colour, so nobody melts into the ground
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        vec3 bright = pow(max(mix(vec3(grey), diffuseColor.rgb, 1.12), 0.0), vec3(0.76)) * 1.04;
        diffuseColor.rgb = mix(diffuseColor.rgb, bright, vFar * vLift);`)
      .replace("#include <normal_fragment_maps>", `
        vec3 mapN = texture2DGradEXT(normalMap, st, dFdx(vUv) * vec2(0.246, ${0.985 / ROWS}), dFdy(vUv) * vec2(0.246, ${0.985 / ROWS})).xyz * 2.0 - 1.0;
        if (abs(cell - 12.0) < 0.5) normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);
        ${MATTER_RELIEF}`)
      // each matter shines its own way, the metal of the tools most
      .replace("#include <lights_phong_fragment>", `#include <lights_phong_fragment>
        ${MATTER_SHINE}`)
      .replace("#include <envmap_fragment>", `#include <envmap_fragment>
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
        outgoingLight += vLift * (diffuseColor.rgb * (vec3(0.8, 0.86, 0.95) * ${FILL} + vec3(1.0, 0.9, 0.75) * rim * ${RIM * 4}) + rim * ${RIM * 0.06});
        ${MATTER_LIGHT}
        // the thin light edge on the side of the sun (up and left of the screen), and a floor of light at night
        float edgeLit = smoothstep(0.35, 0.75, 1.0 - abs(dot(normal, normalize(vViewPosition)))) * max(dot(normal, normalize(vec3(-0.6, 0.7, 0.35))), 0.0);
        outgoingLight += vFar * vLift * ((diffuseColor.rgb * 0.6 + vec3(0.07, 0.06, 0.045)) * edgeLit + diffuseColor.rgb * 0.1);`);
  });
  const line = new THREE.MeshBasicMaterial({ color: 0x261509, side: THREE.BackSide });
  patch(line, uniforms, (shader) => {
    // near: a thin line that thins out; from far: a little more than one screen pixel, whatever the zoom
    const thick = `float px = pixelsAMetre();
  float thick = max(${LINE} * clamp(px / 60.0, 0.4, 1.0), min(${bold ? "1.6" : "1.1"} / px, 0.045) * farness(px));`;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SEEN}`)
      .replace("#include <begin_vertex>", `${thick}\n  ${moved("position + normal * thick", "hiddenLoad() || aKind > 7.5")}`);
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  patch(depth, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", moved("position", "hiddenLoad()"));
  });
  // the bubble of the survivor's helmet
  const glass = glassMaterial();
  patch(glass, uniforms, glassShader);
  return { body, line, depth, glass };
}
