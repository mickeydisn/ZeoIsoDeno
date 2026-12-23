/// <reference lib="dom" />
/**
 * Compiles a slow shader behind the game. On Windows the painted ground and the
 * walls take 5 to 15 seconds each: drawn directly, the page freezes that long.
 * Here the material is first drawn plain; the same program as the painted one is
 * linked aside, the graphics driver keeps it, and when it is done the material
 * takes its paint (three then finds the program ready, in a few milliseconds).
 *
 * three 0.128 waits for a program as soon as it makes it (`renderer.compile`
 * too), so it is stopped right after `linkProgram`: the sources are its own.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** Thrown to stop three once the link is started. */
const LINKING = Symbol("linking");

/** Asks the driver to link the program that drawing `material` in `scene` needs. Null: it could not be started. */
function startLink(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, material: THREE.Material): WebGLProgram | null {
  const gl = renderer.getContext();
  // the same lights and fog as the game: they are part of the program
  const lights: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight) lights.push(o);
  });
  const probe = new THREE.Scene();
  probe.fog = scene.fog;
  // `children` and not `add`, which would take the lights away from the game's scene
  probe.children = [...lights, new THREE.Mesh(new THREE.BufferGeometry(), material)];
  const link = gl.linkProgram;
  let started: WebGLProgram | null = null;
  gl.linkProgram = (program: WebGLProgram) => {
    link.call(gl, program);
    started = program;
    throw LINKING;
  };
  try {
    renderer.compile(probe, camera);
  } catch (e) {
    if (e !== LINKING) throw e;
  } finally {
    gl.linkProgram = link;
  }
  return started;
}

/**
 * Gives `material` its paint (`paint` sets its `onBeforeCompile`) once the
 * program is ready. Meanwhile it is drawn plain and matte. Without the
 * extension that tells when a link is done, the paint is given at once.
 * `later`: the clock (a test gives its own).
 */
export function paintWhenReady<M extends THREE.MeshPhongMaterial>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, material: M, paint: (m: M) => void, later: (run: () => void, ms: number) => unknown = setTimeout): void {
  const gl = renderer.getContext();
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel) return paint(material);
  const shine = material.specular.getHex();
  material.specular.setHex(0);
  const done = () => {
    material.specular.setHex(shine);
    paint(material);
    material.needsUpdate = true;
  };
  // a moment first: the page sets the shadows, which are part of the program, when it starts
  later(() => {
    const twin = material.clone() as M;
    twin.specular.setHex(shine);
    paint(twin);
    const program = startLink(renderer, scene, camera, twin);
    if (!program) return done();
    const ask = () => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) || gl.isContextLost() ? done() : later(ask, 100);
    ask();
  }, 300);
}
