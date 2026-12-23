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
 * Adds to the painted program a share of the plain look (`uPainted` 0 to 1), so the paint fades in instead of
 * popping. The cache key keeps the one of the paint: two paints must not share a program.
 */
export function fadeIn(material: THREE.Material, painted: { value: number }): void {
  const paint = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => "faded " + key;
  material.onBeforeCompile = (shader, renderer) => {
    paint.call(material, shader, renderer);
    shader.uniforms.uPainted = painted;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uPainted;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n  vec3 plainColor = diffuseColor.rgb;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  vec3 plainNormal = normal;")
      .replace("#include <lights_phong_fragment>", "diffuseColor.rgb = mix(plainColor, diffuseColor.rgb, uPainted);\n  normal = normalize(mix(plainNormal, normal, uPainted));\n  totalEmissiveRadiance = mix(emissive, totalEmissiveRadiance, uPainted);\n#include <lights_phong_fragment>");
  };
}

/** How long the paint takes to fade in, and in how many steps. */
export const FADE_MS = 900, FADE_STEPS = 18;

/**
 * Gives `material` its paint (`paint` sets its `onBeforeCompile`) once the
 * program is ready, fading it in. Meanwhile it is drawn plain and matte. Without the
 * extension that tells when a link is done, the paint is given at once.
 * `later`: the clock (a test gives its own).
 */
export function paintWhenReady<M extends THREE.MeshPhongMaterial>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, material: M, paint: (m: M) => void, later: (run: () => void, ms: number) => unknown = setTimeout): void {
  const gl = renderer.getContext();
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel) return paint(material);
  const shine = material.specular.getHex();
  material.specular.setHex(0);
  const painted = { value: 0 };
  const dress = (m: M) => {
    paint(m);
    fadeIn(m, painted);
  };
  const fade = (step: number) => {
    painted.value = step / FADE_STEPS;
    material.specular.setHex(shine).multiplyScalar(painted.value);
    if (step < FADE_STEPS) later(() => fade(step + 1), FADE_MS / FADE_STEPS);
  };
  const done = () => {
    dress(material);
    material.needsUpdate = true;
    fade(0);
  };
  // a moment first: the page sets the shadows, which are part of the program, when it starts
  later(() => {
    const twin = material.clone() as M;
    twin.specular.setHex(shine);
    dress(twin);
    const program = startLink(renderer, scene, camera, twin);
    if (!program) return done();
    const ask = () => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) || gl.isContextLost() ? done() : later(ask, 100);
    ask();
  }, 300);
}
