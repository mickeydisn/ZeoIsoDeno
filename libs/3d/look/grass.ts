/// <reference lib="dom" />
/**
 * Real blades of grass round the camera's target, when it is near: one
 * instanced mesh of tufts on a world-anchored grid that wraps round the view
 * (a slot is moved only when its place leaves the window), a few milliseconds
 * at most per frame. They stand on green ground only: no road, water, rock
 * nor trodden earth (`ChunkWorld.grassAt`).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { SEASON } from "./season.ts";

/** Distance between two tufts, and tufts along a side of the window. */
const CELL = 0.145, SIDE = 144;
/** The camera's distance over which the grass is gone (tiles). */
const FAR = 15;
/** Blades of a tuft. */
const BLADES = 9;

export interface GrassGround {
  /** Height and colour (0-255) of green ground at (x, z), or null where no grass grows. */
  grassAt(x: number, z: number): { y: number; r: number; g: number; b: number } | null;
  grain: number;
}

const hash = (a: number, b: number): number => {
  const h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 0x100000000;
};

/** Smooth noise, 0 to 1: the tall and the short patches. */
function patch(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
}

const WIND = /* glsl */ `
varying float vGust;
float grHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grHash(i), grHash(i + vec2(1.0, 0.0)), f.x), mix(grHash(i + vec2(0.0, 1.0)), grHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

/** A tuft: bent blades of 3 triangles, dark at the root and light at the tip, one unit high. */
function tuft(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = i * 2.4, out = 0.12 + 0.75 * hash(i, 5), h = 0.55 + 0.45 * hash(i, 9), w = 0.055;
    const x = Math.cos(a) * out * 0.9, z = Math.sin(a) * out * 0.9, lx = Math.cos(a + hash(i, 3)) * 0.45 * h, lz = Math.sin(a + hash(i, 3)) * 0.45 * h;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w, v = pos.length / 3;
    pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz);
    pos.push(x + lx * 0.35 - sx * 0.8, h * 0.58, z + lz * 0.35 - sz * 0.8, x + lx * 0.35 + sx * 0.8, h * 0.58, z + lz * 0.35 + sz * 0.8);
    pos.push(x + lx, h, z + lz);
    for (const [k, warm] of [[0.42, 0], [0.42, 0], [0.88, 0.02], [0.88, 0.02], [1.3, 0.1]]) col.push(k + warm, k, k - warm);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  // lit as the ground they grow from
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setIndex(idx);
  return g;
}

export class Grass {
  readonly mesh: THREE.InstancedMesh;
  /** The world cell each slot stands on (NaN: none yet). */
  private cells = new Float64Array(SIDE * SIDE * 2).fill(Number.NaN);
  private next = 0;
  private u = { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uReach: { value: 0 }, uFeet: { value: new THREE.Vector3(0, -1e4, 0) } };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private c = new THREE.Color();
  on = true;

  constructor() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.u);
      shader.uniforms.uSeason = SEASON.grass;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime, uReach;\nuniform vec3 uCentre, uFeet;\n" + WIND)
        // both faces of a blade take the ground's light
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  {
    vec3 at = instanceMatrix[3].xyz;
    float d = length(at.xz - uCentre.xz) / uReach;
    transformed *= 1.0 - smoothstep(0.62, 1.0, d);
    // the wind crosses the meadow in waves; the blades lie down under it and show their light side
    vec2 wind = vec2(0.83, 0.56);
    float wave = grNoise(at.xz * 0.16 - wind * uTime * 0.55) * 0.7 + grNoise(at.xz * 0.5 - wind * uTime * 1.1) * 0.3;
    wave = smoothstep(0.32, 0.78, wave);
    float y = transformed.y, own = at.x * 7.3 + at.z * 5.1;
    vec2 bend = wind * (0.1 + 0.42 * wave) + vec2(sin(uTime * 3.3 + own), cos(uTime * 2.7 + own * 1.3)) * (0.05 + 0.09 * wave);
    // it parts round the feet that walk in it
    vec2 off = at.xz - uFeet.xz;
    float push = (1.0 - smoothstep(0.08, 0.42, length(off))) * (1.0 - smoothstep(0.15, 0.5, abs(at.y - uFeet.y)));
    bend += normalize(off + 1e-4) * push * 1.5;
    float lie = min(length(bend) * y * y, 0.95);
    // the instance turns the blade: the world's bend is brought back into its frame
    mat3 im = mat3(instanceMatrix);
    float sc = length(im[0]);
    vec3 local = vec3(dot(im[0], vec3(bend.x, 0.0, bend.y)), 0.0, dot(im[2], vec3(bend.x, 0.0, bend.y))) / (sc * sc) * length(im[1]);
    transformed.xz += local.xz * y * y;
    transformed.y *= 1.0 - 0.35 * lie;
    vGust = wave * y;
  }`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGust;\nuniform vec3 uSeason;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= uSeason * (1.0 + vGust * vec3(0.42, 0.36, 0.2));");
      shader.fragmentShader = shader.fragmentShader.replace("gl_FrontFacing", "true");
    };
    this.mesh = new THREE.InstancedMesh(tuft(), mat, SIDE * SIDE);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SIDE * SIDE; i++) this.mesh.setMatrixAt(i, none), this.mesh.setColorAt(i, this.c.setRGB(1, 1, 1));
  }

  /** Every tuft again (a new world, another height). */
  reset(): void {
    this.cells.fill(Number.NaN);
  }

  /** Where the player stands (the blades part round it). */
  feet(p: THREE.Vector3): void {
    this.u.uFeet.value.copy(p);
  }

  /** Each frame: the window follows `target`; gone when the camera is farther than `FAR`. */
  update(world: GrassGround, target: THREE.Vector3, distance: number, seconds: number): void {
    this.mesh.visible = this.on && world.grain === 1 && distance < FAR;
    if (!this.mesh.visible) return;
    this.u.uTime.value = seconds;
    this.u.uCentre.value.copy(target);
    this.u.uReach.value = (SIDE / 2) * CELL * (1 - 0.5 * Math.max(0, distance / FAR - 0.5));
    const cx = Math.round(target.x / CELL), cz = Math.round(target.z / CELL), half = SIDE / 2, n = SIDE * SIDE;
    const t0 = performance.now();
    let changed = false;
    for (let k = 0; k < n; k++) {
      if ((k & 63) === 63 && performance.now() - t0 > 3) break;
      const i = this.next;
      this.next = (this.next + 1) % n;
      // the cell of the window that falls on slot (sx, sz)
      const sx = i % SIDE, sz = Math.floor(i / SIDE);
      const x = cx - half + ((((sx - cx + half) % SIDE) + SIDE) % SIDE), z = cz - half + ((((sz - cz + half) % SIDE) + SIDE) % SIDE);
      if (this.cells[i * 2] === x && this.cells[i * 2 + 1] === z) continue;
      const a = hash(x, z), b = hash(z, x + 77);
      const wx = (x + a - 0.5) * CELL, wz = (z + b - 0.5) * CELL, g = world.grassAt(wx, wz);
      this.cells[i * 2] = x, this.cells[i * 2 + 1] = z;
      changed = true;
      // tall patches and short ones, and bare spots between them
      const tall = patch(wx * 0.22, wz * 0.22), thin = patch(wx * 0.9 + 50, wz * 0.9);
      const s = g && hash(x + 3, z + 41) < 0.55 + 0.9 * thin ? 0.07 + 0.05 * hash(x + 13, z) + 0.11 * tall * tall : 0;
      this.q.setFromAxisAngle(this.up, a * 6.28);
      this.m.compose(new THREE.Vector3(wx, (g?.y ?? 0) - 0.004, wz), this.q, new THREE.Vector3(s, s * (0.75 + 0.7 * b), s));
      this.mesh.setMatrixAt(i, this.m);
      if (g) {
        const l = (0.86 + 0.3 * hash(x, z + 31)) / 255, dry = 0.12 * hash(x + 5, z + 9);
        this.mesh.setColorAt(i, this.c.setRGB(g.r * l * (0.9 + dry), g.g * l * 1.03, g.b * l * (0.92 - dry)));
      }
    }
    if (changed) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
  }
}
