/**
 * The glass of the survivor's helmet: one smooth bulging surface, nearly clear in the middle so that the face shows,
 * a thin light edge and one soft highlight. It follows the head (or the pack) by the same pose texture as the body.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The tint that marks the pieces of glass among the pieces of a person (they are split apart, see merge.ts). */
export const GLASS = 0xeaf2fd;

export function glassMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
}

/** Added to the shader of the glass, after the joints (`pose()`) of the people. */
export function glassShader(shader: THREE.Shader): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vGlassN, vGlassV;")
    .replace("#include <begin_vertex>", "vec3 transformed = (vec4(position, 1.0) * pose()).xyz;")
    .replace("#include <project_vertex>", `#include <project_vertex>
  vGlassN = normalize(mat3(modelViewMatrix) * (mat3(instanceMatrix) * (vec4(normal, 0.0) * pose()).xyz));
  vGlassV = -mvPosition.xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vGlassN, vGlassV;")
    .replace("#include <fog_fragment>", `
  vec3 n = normalize(vGlassN), v = normalize(vGlassV);
  float edge = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.0);
  // one soft highlight, up and to the left of the eye
  vec3 sun = normalize(v + vec3(-0.45, 0.55, 0.0));
  float spot = smoothstep(0.945, 0.995, abs(dot(n, sun)));
  gl_FragColor = vec4(mix(vec3(0.72, 0.84, 0.92), vec3(1.0, 0.98, 0.94), max(spot, edge)), clamp(0.07 + 0.6 * edge + 0.55 * spot, 0.0, 0.85));
  #include <fog_fragment>`);
}
