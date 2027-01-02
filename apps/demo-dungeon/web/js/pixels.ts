/**
 * The picture in pixel art: drawn small and without any softened edge, then each px takes the nearest colour of the
 * game's own palette (asset/pixelPalette.ts), those of the night with them, as in the game (render/scene/effects/palette.ts).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEVELS as N, PALETTE, paletteTable } from "@iso-engine/asset/pixelPalette.ts";
import { NIGHT_COLOURS } from "@iso-engine/asset/pixelNight.ts";

/** The colour cube in one square picture: the tiles of a blue, so many across. */
const ACROSS = 8, SIDE = N * ACROSS;

/** Px drawn for one of the page, at most `ratio`'s fineness: such that each takes whole px of the screen, all as large. */
export const artRatio = (ratio: number, screen: number): number => (screen || 1) / Math.max(1, Math.round((screen || 1) / ratio));

const VERTEX = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** In a shader: the colour of the palette nearest to one. */
export const NEAREST_COLOUR = `
vec3 nearestColour(sampler2D table, vec3 of) {
  vec3 c = floor(of * ${N - 1}.0 + 0.5);
  return texture2D(table, (vec2(c.r + mod(c.b, ${ACROSS}.0) * ${N}.0, c.g + floor(c.b / ${ACROSS}.0) * ${N}.0) + 0.5) / ${SIDE}.0).rgb;
}`;
const FRAGMENT = `
precision highp float;
uniform sampler2D uPicture; uniform sampler2D uTable; uniform vec2 uSize;
${NEAREST_COLOUR}
void main() { gl_FragColor = vec4(nearestColour(uTable, texture2D(uPicture, gl_FragCoord.xy / uSize).rgb), 1.0); }`;

export function paletteTexture(): THREE.DataTexture {
  const cube = new Uint32Array(paletteTable([...PALETTE, ...NIGHT_COLOURS]).buffer), laid = new Uint32Array(SIDE * SIDE);
  cube.forEach((c, i) => {
    const b = Math.floor(i / (N * N));
    laid[(Math.floor(i / N) % N + Math.floor(b / ACROSS) * N) * SIDE + b % ACROSS * N + i % N] = c;
  });
  const t = new THREE.DataTexture(new Uint8Array(laid.buffer), SIDE, SIDE, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter, t.needsUpdate = true;
  return t;
}

/** One triangle over the whole window. */
export function overAll(material: THREE.Material): THREE.Scene {
  const g = new THREE.BufferGeometry(), all = new THREE.Mesh(g, material), scene = new THREE.Scene();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  all.frustumCulled = false, scene.add(all);
  return scene;
}

export class Pixels {
  /** (a picture drawn aside has no softened edges, whatever the canvas does; with a stencil its depths are of 24 bits, not 16: behind the player what lies on the ground would flicker) */
  private picture = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true });
  private size = new THREE.Vector2();
  private material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, uniforms: { uPicture: { value: this.picture.texture }, uTable: { value: paletteTexture() }, uSize: { value: this.size } } });
  private scene = overAll(this.material);
  private camera = new THREE.Camera();

  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const { size, picture } = this;
    renderer.getDrawingBufferSize(size);
    if (picture.width !== size.x || picture.height !== size.y) picture.setSize(size.x, size.y);
    renderer.setRenderTarget(picture), renderer.render(scene, camera);
    renderer.setRenderTarget(null), renderer.render(this.scene, this.camera);
  }
}
