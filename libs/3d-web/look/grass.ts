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

/** Distance between two tufts, and tufts along a side of the window. */
const CELL = 0.135, SIDE = 128;
/** The camera's distance over which the grass is gone (tiles). */
const FAR = 15;
/** Blades of a tuft. */
const BLADES = 8;

export interface GrassGround {
  /** Height and colour (0-255) of green ground at (x, z), or null where no grass grows. */
  grassAt(x: number, z: number): { y: number; r: number; g: number; b: number } | null;
  grain: number;
}

const hash = (a: number, b: number): number => {
  const h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  return (Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 0x100000000;
};

/** A tuft: bent blades of 3 triangles, dark at the root and light at the tip, one unit high. */
function tuft(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const a = i * 2.4, out = 0.12 + 0.75 * hash(i, 5), h = 0.55 + 0.45 * hash(i, 9), w = 0.075;
    const x = Math.cos(a) * out * 0.9, z = Math.sin(a) * out * 0.9, lx = Math.cos(a + hash(i, 3)) * 0.45 * h, lz = Math.sin(a + hash(i, 3)) * 0.45 * h;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w, v = pos.length / 3;
    pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz);
    pos.push(x + lx * 0.35 - sx * 0.8, h * 0.58, z + lz * 0.35 - sz * 0.8, x + lx * 0.35 + sx * 0.8, h * 0.58, z + lz * 0.35 + sz * 0.8);
    pos.push(x + lx, h, z + lz);
    for (const [k, warm] of [[0.5, 0], [0.5, 0], [0.92, 0.03], [0.92, 0.03], [1.25, 0.1]]) col.push(k + warm, k, k - warm);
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
  private u = { uTime: { value: 0 }, uCentre: { value: new THREE.Vector3() }, uReach: { value: 0 } };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);
  private c = new THREE.Color();
  on = true;

  constructor() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.u);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime, uReach;\nuniform vec3 uCentre;")
        // both faces of a blade take the ground's light
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  {
    vec3 at = instanceMatrix[3].xyz;
    float d = length(at.xz - uCentre.xz) / uReach;
    transformed *= 1.0 - smoothstep(0.62, 1.0, d);
    float gust = sin(uTime * 1.6 + at.x * 0.9 + at.z * 0.7) + 0.5 * sin(uTime * 3.1 + at.x * 2.3 - at.z * 1.9);
    transformed.xz += gust * 0.1 * transformed.y * transformed.y;
  }`);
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
      const s = g ? 0.075 + 0.075 * hash(x + 13, z) : 0;
      this.q.setFromAxisAngle(this.up, a * 6.28);
      this.m.compose(new THREE.Vector3(wx, (g?.y ?? 0) - 0.004, wz), this.q, new THREE.Vector3(s, s * (0.75 + 0.7 * b), s));
      this.mesh.setMatrixAt(i, this.m);
      if (g) {
        const l = (0.86 + 0.3 * hash(x, z + 31)) / 255, dry = 0.12 * hash(x + 5, z + 9);
        this.mesh.setColorAt(i, this.c.setRGB(g.r * l * (1 + dry), g.g * l, g.b * l * (1 - dry)));
      }
    }
    if (changed) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
  }
}
