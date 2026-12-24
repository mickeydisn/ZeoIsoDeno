/// <reference lib="dom" />
/**
 * No frame ever waits for a shader. On Windows a lit program takes seconds to
 * link, and three 0.128 asks for its uniforms at the first draw: the page
 * freezes until the driver is done, one program after the other. Here a draw
 * whose program is still linking is left out; it comes back in a later frame,
 * once the driver says it is done. The links then also run side by side.
 *
 * Only the materials of three are held back: the game's own `ShaderMaterial`
 * (colour grading, sky) are small, and a screen pass must never be left out.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Thrown in the middle of a draw: the program is not linked yet. */
const NOT_LINKED = Symbol("not linked");

export interface ShaderGate {
  /** Programs asked for and still linking. */
  pending(): number;
  /** Programs asked for since the start. */
  asked(): number;
}

/** Holds back the draws of `renderer` whose program is still linking. Without the driver extension, changes nothing. */
export function gateShaders(renderer: THREE.WebGLRenderer): ShaderGate {
  const gl = renderer.getContext();
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel) return { pending: () => 0, asked: () => 0 };
  const waiting = new Set<WebGLProgram>(), seen = new WeakSet<WebGLProgram>();
  let asked = 0, drawing = false;
  const ask = gl.getProgramParameter.bind(gl);
  const linked = (p: WebGLProgram) => !!ask(p, parallel.COMPLETION_STATUS_KHR) || gl.isContextLost();
  gl.getProgramParameter = (program: WebGLProgram, what: number) => {
    // the first question of three about a program: its uniforms
    if (drawing && what === gl.ACTIVE_UNIFORMS && !linked(program)) {
      if (!seen.has(program)) {
        seen.add(program);
        waiting.add(program);
        asked++;
      }
      throw NOT_LINKED;
    }
    return ask(program, what);
  };
  const draw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    // three links the program even for an empty set (the heaps of a world with no belt yet: 14 s of nothing)
    if ((object as THREE.InstancedMesh).isInstancedMesh && (object as THREE.InstancedMesh).count === 0) return;
    drawing = !(material as THREE.ShaderMaterial).isShaderMaterial;
    try {
      draw.call(renderer, camera, scene, geometry, material, object, group);
    } catch (e) {
      if (e !== NOT_LINKED) throw e;
      // three believes the material is ready: it must look again at the next frame
      material.needsUpdate = true;
    } finally {
      drawing = false;
    }
  };
  return {
    pending() {
      // a program deleted while it linked is never linked: it is forgotten, not asked about
      for (const p of waiting) if (!gl.isProgram(p) || linked(p)) waiting.delete(p);
      return waiting.size;
    },
    asked: () => asked,
  };
}
