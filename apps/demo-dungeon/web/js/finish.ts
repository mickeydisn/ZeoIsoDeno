/**
 * The picture behind the player, finished: its edges are softened while it is drawn (four samples a px), then what is in a
 * corner or at the foot of something gets darker, an edge that stands out a little lighter, and the colours stronger. In
 * pixel art the palette (pixels.ts) comes last. All of it reads the depths of the picture: nothing is drawn twice.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { NEAREST_COLOUR, overAll, paletteTexture } from "./pixels.ts";

/** Tiles about a point that darken it, and how much at most; how much an edge lightens. */
const ABOUT = 0.4, DARK = 0.5, LIGHT = 0.16;

const VERTEX = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAGMENT = `
precision highp float;
uniform sampler2D uPicture; uniform highp sampler2D uDepth; uniform sampler2D uTable; uniform vec2 uSize; uniform vec2 uRange; uniform float uTall; uniform float uArt;
${NEAREST_COLOUR}
float depth(vec2 px) { return texture2D(uDepth, (gl_FragCoord.xy + px) / uSize).r; }
void main() {
  vec3 c = texture2D(uPicture, gl_FragCoord.xy / uSize).rgb;
  float d = depth(vec2(0.0));
  if (d < 1.0) {
    float n = uRange.x, f = uRange.y, z = n * f / (f - (f - n) * d);
    // a flat face is flat in these depths too: only a bend is left between a point and two on its sides. In tiles
    float tiles = z * z * (f - n) / (n * f), reach = clamp(${ABOUT} * uTall / z, 2.0, 0.08 * uSize.y), dark = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.3927 + 0.2, far = reach * (mod(float(i), 2.0) < 0.5 ? 1.0 : 0.45);
      vec2 way = floor(vec2(cos(a), sin(a)) * far + 0.5);
      float bend = (d - 0.5 * (depth(way) + depth(-way))) * tiles;
      dark += smoothstep(0.015, 0.22, bend) * (1.0 - smoothstep(0.2, 0.5, bend));
    }
    float away = 1.0 - smoothstep(14.0, 32.0, z);
    c *= 1.0 - ${DARK} * away * min(1.0, dark / 5.0);
    vec2 x = vec2(1.0, 0.0), y = vec2(0.0, 1.0);
    float ridge = (max(depth(x) + depth(-x), depth(y) + depth(-y)) * 0.5 - d) * tiles * uTall / z;
    c *= 1.0 + ${LIGHT} * away * smoothstep(0.25, 0.6, ridge) * (1.0 - smoothstep(4.0, 10.0, ridge));
  }
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  c = clamp(mix(vec3(grey), c, 1.14), 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.25);
  gl_FragColor = vec4(uArt > 0.5 ? nearestColour(uTable, c) : c, 1.0);
}`;

export class Finish {
  private picture = new THREE.WebGLMultisampleRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: false });
  private size = new THREE.Vector2();
  private range = new THREE.Vector2();
  private material: THREE.ShaderMaterial;
  private all: THREE.Scene;
  private flat = new THREE.Camera();

  constructor() {
    const { picture } = this, depth = picture.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, uniforms: {
      uPicture: { value: picture.texture }, uDepth: { value: depth }, uTable: { value: paletteTexture() }, uSize: { value: this.size }, uRange: { value: this.range }, uTall: { value: 1 }, uArt: { value: 0 },
    } });
    this.all = overAll(this.material);
  }

  /** `art`: in the colours of pixel art. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, art: boolean): void {
    const { size, picture, range, material: { uniforms } } = this;
    renderer.getDrawingBufferSize(size);
    if (picture.width !== size.x || picture.height !== size.y) picture.setSize(size.x, size.y);
    range.set(camera.near, camera.far), uniforms.uArt.value = Number(art);
    // px of the picture for a tile one tile away
    uniforms.uTall.value = size.y / 2 / Math.tan(camera.fov * Math.PI / 360);
    renderer.setRenderTarget(picture), renderer.render(scene, camera);
    renderer.setRenderTarget(null), renderer.render(this.all, this.flat);
  }
}
