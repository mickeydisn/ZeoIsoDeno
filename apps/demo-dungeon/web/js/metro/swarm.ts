/// <reference lib="dom" />
/** Many of one thing drawn at once: solids, arrows, lights in the air. Their places are written anew at each picture, nothing is made. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { ARROW_FRAGMENT, ARROW_VERTEX, GLOW_FRAGMENT, GLOW_VERTEX, SOLID_FRAGMENT, SOLID_VERTEX } from "./looks.ts";

export type Uniforms = Record<string, THREE.IUniform>;
type RGB = readonly [number, number, number];
/** The beat of what has always stood there, and of what spins. */
export const STANDS = -100, SPINS = -300;

function given(array: Float32Array, size: number, each: boolean): THREE.BufferAttribute {
  const a = each ? new THREE.InstancedBufferAttribute(array, size) : new THREE.BufferAttribute(array, size);
  a.setUsage(THREE.DynamicDrawUsage);
  return a;
}
/** Only what is used is sent to the graphics card. */
function sent(a: THREE.BufferAttribute, n: number): void {
  a.updateRange.offset = 0, a.updateRange.count = n * a.itemSize, a.needsUpdate = true;
}

export const solidMaterial = (uniforms: Uniforms) => new THREE.ShaderMaterial({ vertexShader: SOLID_VERTEX, fragmentShader: SOLID_FRAGMENT, uniforms });
export interface Shapely { position: Float32Array; color: Uint8Array; index: Uint32Array }

export class Swarm {
  readonly mesh: THREE.Mesh;
  private g = new THREE.InstancedBufferGeometry();
  private pos: THREE.BufferAttribute;
  private size: THREE.BufferAttribute;
  private tint: THREE.BufferAttribute;
  private n = 0;

  constructor(shape: Shapely, material: THREE.Material, private most: number) {
    const { g } = this;
    g.setAttribute("position", new THREE.BufferAttribute(shape.position, 3)), g.setAttribute("aColor", new THREE.BufferAttribute(shape.color, 4, true)), g.setIndex(new THREE.BufferAttribute(shape.index, 1));
    g.setAttribute("aPos", this.pos = given(new Float32Array(most * 4), 4, true)), g.setAttribute("aSize", this.size = given(new Float32Array(most * 4), 4, true)), g.setAttribute("aTint", this.tint = given(new Float32Array(most * 4), 4, true));
    g.instanceCount = 0, this.mesh = new THREE.Mesh(g, material), this.mesh.frustumCulled = false;
  }
  begin(): void {
    this.n = 0;
  }
  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, rgb: RGB, shine = 0, rise = STANDS, seed = 0): void {
    if (this.n >= this.most) return;
    const i = this.n++ * 4, p = this.pos.array as Float32Array, s = this.size.array as Float32Array, t = this.tint.array as Float32Array;
    p[i] = x, p[i + 1] = y, p[i + 2] = z, p[i + 3] = seed, s[i] = sx, s[i + 1] = sy, s[i + 2] = sz, s[i + 3] = rise, t[i] = rgb[0], t[i + 1] = rgb[1], t[i + 2] = rgb[2], t[i + 3] = shine;
  }
  end(): void {
    const { n } = this;
    this.g.instanceCount = n, this.mesh.visible = n > 0;
    if (n) sent(this.pos, n), sent(this.size, n), sent(this.tint, n);
  }
  dispose(): void {
    this.g.dispose();
  }
}

/** A box of one tile on its foot, white. */
export function box(): Shapely {
  const position: number[] = [], color: number[] = [], index: number[] = [];
  const side = (light: number, ...pts: number[]) => { const n = position.length / 3; position.push(...pts); for (let i = 0; i < 4; i++) color.push(light, light, light, 0); index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const a = -0.5, b = 0.5;
  side(255, a, a, 1, b, a, 1, b, b, 1, a, b, 1), side(205, a, a, 0, b, a, 0, b, a, 1, a, a, 1), side(170, a, b, 0, a, a, 0, a, a, 1, a, b, 1), side(170, b, a, 0, b, b, 0, b, b, 1, b, a, 1), side(120, a, b, 0, b, b, 0, b, a, 0, a, a, 0);
  return { position: new Float32Array(position), color: new Uint8Array(color), index: new Uint32Array(index) };
}
/** A coin that stands: eight sides, a lighter middle. */
export function coin(): Shapely {
  const position: number[] = [], color: number[] = [], index: number[] = [], N = 8;
  const ring = (r: number, y: number, light: number, way: number) => {
    const n = position.length / 3;
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2; position.push(Math.cos(a) * r, y, 0.5 + Math.sin(a) * r), color.push(light, light, light, 0); }
    for (let i = 1; i < N - 1; i++) way > 0 ? index.push(n, n + i, n + i + 1) : index.push(n, n + i + 1, n + i);
  };
  ring(0.5, -0.09, 200, 1), ring(0.5, 0.09, 200, -1), ring(0.32, -0.1, 255, 1), ring(0.32, 0.1, 255, -1);
  for (let i = 0; i < N; i++) index.push(i, N + i, N + (i + 1) % N, i, N + (i + 1) % N, (i + 1) % N);
  return { position: new Float32Array(position), color: new Uint8Array(color), index: new Uint32Array(index) };
}

export class Arrows {
  readonly mesh: THREE.Mesh;
  private g = new THREE.InstancedBufferGeometry();
  private pos: THREE.BufferAttribute;
  private tint: THREE.BufferAttribute;
  private n = 0;
  constructor(uniforms: Uniforms, private most: number) {
    const { g } = this;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)), g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("aPos", this.pos = given(new Float32Array(most * 4), 4, true)), g.setAttribute("aTint", this.tint = given(new Float32Array(most * 4), 4, true)), g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ARROW_VERTEX, fragmentShader: ARROW_FRAGMENT, uniforms, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false, this.mesh.renderOrder = 2;
  }
  begin(): void {
    this.n = 0;
  }
  /** `turn`: quarter turns to the right from straight on. */
  put(x: number, y: number, z: number, turn: number, rgb: RGB, strong: number): void {
    if (this.n >= this.most) return;
    const i = this.n++ * 4, p = this.pos.array as Float32Array, t = this.tint.array as Float32Array;
    p[i] = x, p[i + 1] = y, p[i + 2] = z, p[i + 3] = turn, t[i] = rgb[0], t[i + 1] = rgb[1], t[i + 2] = rgb[2], t[i + 3] = strong;
  }
  end(): void {
    this.g.instanceCount = this.n, this.mesh.visible = this.n > 0;
    if (this.n) sent(this.pos, this.n), sent(this.tint, this.n);
  }
  dispose(): void {
    this.g.dispose(), (this.mesh.material as THREE.Material).dispose();
  }
}

/** Halos, written at each picture, and sparks, that fly by themselves. Places are those of the picture: the hero is at y = 0. */
export class Glows {
  readonly points: THREE.Points;
  private g = new THREE.BufferGeometry();
  private pos: THREE.BufferAttribute;
  private tint: THREE.BufferAttribute;
  private n = 0;
  /** x, y (along the line), z, their speeds, seconds left, seconds in all, colour, size. */
  private sparks: Float32Array;
  private next = 0;
  constructor(uniforms: Uniforms, private most: number, private flying: number) {
    const { g } = this;
    this.sparks = new Float32Array(flying * 12);
    g.setAttribute("position", this.pos = given(new Float32Array(most * 3), 3, false)), g.setAttribute("aTint", this.tint = given(new Float32Array(most * 4), 4, false));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, uniforms, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false, this.points.renderOrder = 3;
  }
  begin(): void {
    this.n = 0;
  }
  put(x: number, y: number, z: number, rgb: RGB, size: number, strong = 1): void {
    if (this.n >= this.most) return;
    const i = this.n++, p = this.pos.array as Float32Array, t = this.tint.array as Float32Array;
    p[i * 3] = x, p[i * 3 + 1] = y, p[i * 3 + 2] = z, t[i * 4] = rgb[0] * strong, t[i * 4 + 1] = rgb[1] * strong, t[i * 4 + 2] = rgb[2] * strong, t[i * 4 + 3] = size;
  }
  spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, long: number, rgb: RGB, size: number): void {
    const i = this.next * 12, s = this.sparks;
    this.next = (this.next + 1) % this.flying;
    s[i] = x, s[i + 1] = y, s[i + 2] = z, s[i + 3] = vx, s[i + 4] = vy, s[i + 5] = vz, s[i + 6] = s[i + 7] = long, s[i + 8] = rgb[0], s[i + 9] = rgb[1], s[i + 10] = rgb[2], s[i + 11] = size;
  }
  /** Many from one place, all ways. */
  burst(n: number, x: number, y: number, z: number, fast: number, long: number, rgb: RGB, size: number, up = 0): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, k = Math.random() * 2 - 1, r = Math.sqrt(1 - k * k), v = fast * (0.5 + Math.random() * 0.6);
      this.spark(x, y, z, Math.cos(a) * r * v, Math.sin(a) * r * v, k * v + up, long * (0.6 + Math.random() * 0.6), rgb, size);
    }
  }
  fly(dt: number, at: number): void {
    const s = this.sparks;
    for (let i = 0; i < s.length; i += 12) {
      if (s[i + 6] <= 0) continue;
      s[i + 6] -= dt, s[i + 5] -= 5 * dt, s[i] += s[i + 3] * dt, s[i + 1] += s[i + 4] * dt, s[i + 2] += s[i + 5] * dt;
      const u = Math.max(0, s[i + 6] / s[i + 7]);
      rgbOf[0] = s[i + 8], rgbOf[1] = s[i + 9], rgbOf[2] = s[i + 10], this.put(s[i], s[i + 1] - at, s[i + 2], rgbOf, s[i + 11] * (0.4 + 0.6 * u), u);
    }
  }
  clear(): void {
    this.sparks.fill(0);
  }
  end(): void {
    this.g.setDrawRange(0, this.n), sent(this.pos, this.n), sent(this.tint, this.n);
  }
  dispose(): void {
    this.g.dispose(), (this.points.material as THREE.Material).dispose();
  }
}
const rgbOf: [number, number, number] = [0, 0, 0];
