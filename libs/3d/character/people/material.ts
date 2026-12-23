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

function patch(material: THREE.Material, uniforms: Record<string, THREE.IUniform>, edit?: (s: THREE.Shader) => void): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SKIN}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = (vec4(normal, 0.0) * pose()).xyz;");
    edit?.(shader);
  };
}

const moved = (from: string, hide: string) => `vec3 transformed = (vec4(${from}, 1.0) * pose()).xyz;\n  if (${hide}) transformed = vec3(0.0);`;

export function peopleMaterials(atlas: THREE.Texture, relief: THREE.Texture, poses: THREE.Texture, bold = false) {
  const uniforms = { uPose: { value: poses }, uWet: PEOPLE_WEATHER.uWet };
  const body = new THREE.MeshPhongMaterial({ map: atlas, normalMap: relief, vertexColors: true, shininess: 2, specular: 0x020202, side: THREE.DoubleSide });
  patch(body, uniforms, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "attribute vec3 aTint;\nvarying float vTile, vLift;\nvarying vec3 vRest;\n#include <common>")
      .replace("#include <begin_vertex>", moved("position", "hiddenLoad()") + "\n  vRest = position;\n  vTile = aTile;\n  vLift = aKind > 15.5 ? 0.0 : 1.0;\n  if (mod(aKind, 8.0) > 2.5) vColor.xyz *= aTint;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `varying float vTile, vLift;\n#include <common>\n${MATTER_PARS}`)
      .replace("#include <map_fragment>", `
        float cell = floor(vTile + 0.5);
        vec2 st = (vec2(mod(cell, 4.0), floor(cell / 4.0)) + 0.008 + fract(vUv) * 0.984) * vec2(0.25, ${1 / ROWS});
        vec4 texel = texture2DGradEXT(map, st, dFdx(vUv) * vec2(0.246, ${0.985 / ROWS}), dFdy(vUv) * vec2(0.246, ${0.985 / ROWS}));
        if (abs(cell - 16.0) < 0.5 && texel.a < 0.5) discard;
        diffuseColor.rgb *= texel.rgb;
        ${MATTER_COLOUR}`)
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
        ${MATTER_LIGHT}`);
  });
  const line = new THREE.MeshBasicMaterial({ color: 0x261509, side: THREE.BackSide });
  patch(line, uniforms, (shader) => {
    // thinner when the person is small on the screen
    const thin = "float seen = length(instanceMatrix[0].xyz) * projectionMatrix[1][1] / (projectionMatrix * modelViewMatrix * instanceMatrix * vec4(0.0, 1.0, 0.0, 1.0)).w;";
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", `${thin}\n  ${moved(`position + normal * max(${LINE} * clamp(seen * 6.0, 0.4, 1.0), ${bold ? "0.0028" : "0.0"} / seen)`, "hiddenLoad() || aKind > 7.5")}`);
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
