/**
 * The visor of the survivor's helmet: one smooth bulging surface, black and polished, the face never shows; the sky
 * is mirrored on its upper half, with one sharp highlight and a thin light edge. It follows the head (or the pack) by the same pose texture as the body.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** The tint that marks the pieces of glass among the pieces of a person (they are split apart, see merge.ts). */
export const GLASS = 0xeaf2fd;

export function glassMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: 0xffffff });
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
  vec3 r = reflect(-v, n);
  // the sky mirrored: a cool band over the upper half, its lower limit clean like a horizon
  float sky = smoothstep(0.05, 0.2, r.y) * (1.0 - 0.7 * smoothstep(0.35, 1.0, r.y));
  // one highlight, up and to the left of the eye
  float spot = smoothstep(0.975, 0.992, dot(n, normalize(v + vec3(-0.5, 0.6, 0.0))));
  vec3 black = mix(vec3(0.012, 0.014, 0.02), vec3(0.10, 0.15, 0.21), 0.55 * sky + 0.45 * edge);
  gl_FragColor = vec4(mix(black, vec3(0.85, 0.92, 0.98), 0.9 * spot), 1.0);
  #include <fog_fragment>`);
}
