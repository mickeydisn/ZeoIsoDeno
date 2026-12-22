/// <reference lib="dom" />
/**
 * The unrevealed land under one soft sheet of clouds: two large planes with a
 * moving noise, cut by a mask read from `revealed(x, y)` (tiles) round the point
 * looked at. The mask is blurred (soft edge) and glides to its new values, so a
 * place just revealed opens slowly. The sheet is far wider than the view, so the
 * outside of the map is the same mist. Drawn over everything, so no mountain
 * pokes through from the unknown.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

export type Revealed = (x: number, y: number) => boolean;

/** Samples per side of the mask, its smallest side in tiles, seconds for a cloud to open. */
const N = 96, SIDE = 384, OPEN = 1.2;

const VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uMask;
uniform vec2 uCentre;
uniform float uSide, uTime, uLayer, uScale;
uniform vec3 uColor;
varying vec3 vAt;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return ns(p) * 0.55 + ns(p * 2.1 + 7.0) * 0.3 + ns(p * 4.3 + 13.0) * 0.15; }
void main() {
  vec2 p = vAt.xz / uScale + vec2(uTime * 0.11, uTime * 0.05) * (1.0 + uLayer) + uLayer * 17.0;
  float n = fbm(p);
  // the edge of the mask is torn by the noise, so it is never a straight line
  vec2 uv = (vAt.xz - uCentre) / uSide + 0.5 + (vec2(n, fbm(p + 31.0)) - 0.5) * 18.0 / uSide;
  float cloud = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 1.0 : texture2D(uMask, uv).r;
  float a = smoothstep(0.08, 0.92, cloud + (n - 0.5) * 0.5 * cloud * (1.0 - cloud) * 4.0);
  // below: the full veil; above: lighter wisps that drift faster
  a *= uLayer < 0.5 ? 0.97 : smoothstep(0.45, 0.8, n) * 0.55;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor * (0.93 + 0.14 * n + uLayer * 0.05), a);
}
`;

export class FogOfWar {
  readonly mesh = new THREE.Group();
  /** The mist's colour: the scene gives it the sky's, so the void round the map matches. */
  readonly color = new THREE.Color(0xc9d3de);
  private revealed: Revealed | null = null;
  private now = new Float32Array(N * N);
  private want = new Float32Array(N * N);
  private pixels = new Uint8Array(N * N * 4);
  private mask = new THREE.DataTexture(this.pixels, N, N, THREE.RGBAFormat);
  private u = { uMask: { value: this.mask }, uCentre: { value: new THREE.Vector2() }, uSide: { value: SIDE }, uTime: { value: 0 }, uScale: { value: 14 }, uColor: { value: this.color } };
  private key = "";
  private last = 0;

  constructor() {
    this.mask.magFilter = this.mask.minFilter = THREE.LinearFilter;
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const layer of [0, 1]) {
      const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: { ...this.u, uLayer: { value: layer } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
      m.renderOrder = 30 + layer;
      m.frustumCulled = false;
      this.mesh.add(m);
    }
    this.mesh.visible = false;
  }

  get active(): boolean {
    return !!this.revealed;
  }

  /** Null: no fog of war. */
  set(revealed: Revealed | null): void {
    if (!revealed !== !this.revealed) this.key = "";
    this.revealed = revealed;
  }

  /** Once per frame: `at` the point looked at, `height` the ground there, `dist` of the camera, `now` in seconds. */
  update(at: THREE.Vector3, height: number, dist: number, now: number): void {
    const dt = Math.min(0.1, now - this.last);
    this.last = now;
    this.mesh.visible = !!this.revealed;
    if (!this.revealed) return;
    // from high above, a wider mask (powers of 2, so it does not crawl)
    const side = SIDE * 2 ** Math.max(0, Math.ceil(Math.log2(dist * 4 / SIDE))), cell = side / N;
    const cx = Math.round(at.x / (cell * 8)) * cell * 8, cz = Math.round(at.z / (cell * 8)) * cell * 8;
    const moved = `${cx},${cz},${side}`;
    // the rules may reveal at any time: looked at again twice a second
    const key = `${moved},${Math.floor(now * 2)}`;
    if (key !== this.key) {
      const jump = !this.key.startsWith(`${moved},`);
      this.key = key;
      this.read(cx, cz, cell);
      if (jump) this.now.set(this.want);
      this.u.uCentre.value.set(cx, cz);
      this.u.uSide.value = side;
      this.u.uScale.value = side / 28;
    }
    const k = Math.min(1, dt / OPEN);
    for (let i = 0; i < N * N; i++) {
      this.now[i] += (this.want[i] - this.now[i]) * k;
      this.pixels[i * 4] = this.now[i] * 255;
    }
    this.mask.needsUpdate = true;
    this.u.uTime.value = now % 3600;
    // the planes are far wider than the mask: the void round the map is mist too
    for (const m of this.mesh.children) {
      m.scale.set(side * 12, 1, side * 12);
      m.position.set(cx, height + (m.renderOrder === 30 ? 2.5 : 5), cz);
    }
  }

  /** The clouds wanted on each sample, blurred so their edge is soft. */
  private read(cx: number, cz: number, cell: number): void {
    const raw = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) raw[j * N + i] = this.revealed!(cx + (i + 0.5 - N / 2) * cell, cz + (j + 0.5 - N / 2) * cell) ? 0 : 1;
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let sum = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) sum += raw[Math.min(N - 1, Math.max(0, j + b)) * N + Math.min(N - 1, Math.max(0, i + a))];
        this.want[j * N + i] = sum / 9;
      }
    }
  }
}
