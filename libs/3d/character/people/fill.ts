/**
 * The one touch of light people have more than the buildings: a soft sky fill, so a face or a chest in shade still
 * reads, and a thin rim on their edges, so they stand out of the ground at the game's distance. The sun, the sky,
 * the film curve and the grade are the game's (libs/3d/look/light.ts).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const FILL = 0.56, RIM = 0.42;

export function lift<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <envmap_fragment>", `#include <envmap_fragment>
      float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
      outgoingLight += diffuseColor.rgb * (vec3(0.8, 0.86, 0.95) * ${FILL} + vec3(1.0, 0.9, 0.75) * rim * ${RIM * 4}) + rim * ${RIM * 0.06};`);
  };
  return material;
}
