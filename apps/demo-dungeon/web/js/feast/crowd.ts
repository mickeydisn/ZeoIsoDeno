/**
 * Many people at once: the player of the game in other clothes, its movements made once into still figures of coarse cubes
 * (some 1000 triangles, a player has 28 000), and each figure drawn for all who stand so.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Player } from "../player.ts";

/** How each is dressed: top, legs, hair. The last one wears a nightshirt. */
const LOOKS = [["#c0563b", "#4a3a2c", "#5a3a24"], ["#3f7cc0", "#2f3548", "#d9b05a"], ["#e0a63a", "#5a4630", "#2b2320"], ["#5a9a56", "#3b3a44", "#a8552c"], ["#8a62b0", "#3a2f4a", "#d8d4cc"], ["#d97f9c", "#5b4a5c", "#3a2a20"], ["#f1ecdc", "#f1ecdc", "#b9b5b0"],
  // of the town of « Les Mauvais Coups »: a gendarme, a guard, a gang, its chief, the one followed, a buyer
  ["#2b4a9a", "#1f2a52", "#2b2320"], ["#4a5058", "#23262c", "#2b2320"], ["#7a2c2c", "#231d22", "#1c1614"], ["#5b2a6a", "#1d1a24", "#d8d4cc"], ["#e8d44a", "#4a3a2c", "#5a3a24"], ["#6a5a3a", "#3a3226", "#a8552c"],
  // a bodyguard
  ["#22202a", "#141319", "#1c1614"]] as const;
export const NIGHTSHIRT = 6, GENDARME = 7, GUARD = 8, GANG = 9, CHIEF = 10, MARK = 11, BUYER = 12, BODYGUARD = 13;
/** The movements, and the still figures made of each turn of them. */
const MOVES = { Walk: 8, Run: 8, Dance: 8, Cheer: 8, Idle: 2, Yawn: 4 } as const;
export type Move = keyof typeof MOVES;
const MOST = 200;
/** The side of the cubes a figure is made of: some two pixels of a phone. */
const CELL = 0.05;
/** The clothes while a figure is made: told apart by their colours, then changed for those of each dress. */
const PARTS = [0x010000, 0x000100, 0x000001];
interface Figure { position: Float32Array; normal: Float32Array; /** By corner: a part of the dress (-1, -2, -3), or a colour. */ hue: Int32Array }
/** Made once for all games. */
const figures = new Map<string, Figure>();
let model: Player | null = null;

/** A figure of coarse cubes: a cell is there where the surface of the body goes through, in the colour most seen in it. */
function coarse(body: THREE.Object3D): Figure {
  const cells = new Map<number, Map<number, number>>(), N = 64, at = (x: number, y: number, z: number) => (z * N + y) * N + x, v = [0, 1, 2].map(() => new THREE.Vector3());
  body.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshLambertMaterial)) return;
    const { index, attributes: { position } } = o.geometry as THREE.BufferGeometry, hex = o.material.color.getHex(), part = PARTS.indexOf(hex), hue = part < 0 ? hex : -1 - part;
    for (let i = 0; i < (index ?? position).count; i += 3) {
      v.forEach((p, k) => p.fromBufferAttribute(position as THREE.BufferAttribute, index ? index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
      const [a, b, c] = v, n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (CELL * 0.7)));
      for (let s = 0; s < n; s++) for (let t = 0; t < n - s; t++) {
        const u = (s + 1 / 3) / n, w = (t + 1 / 3) / n, q = 1 - u - w, cell = at(...([a.x * q + b.x * u + c.x * w, a.y * q + b.y * u + c.y * w, a.z * q + b.z * u + c.z * w].map((d, k) => Math.max(1, Math.min(N - 2, Math.floor(d / CELL) + (k < 2 ? N / 2 : 4)))) as [number, number, number])), had = cells.get(cell) ?? new Map<number, number>();
        cells.set(cell, had.set(hue, (had.get(hue) ?? 0) + 1 / (n * n)));
      }
    }
  });
  // (only what the air about it touches is drawn)
  const lo = [N, N, N], hi = [0, 0, 0];
  for (const c of cells.keys()) [c % N, Math.floor(c / N) % N, Math.floor(c / N / N)].forEach((d, k) => (lo[k] = Math.min(lo[k], d - 1), hi[k] = Math.max(hi[k], d + 1)));
  const air = new Set([at(lo[0], lo[1], lo[2])]), position: number[] = [], normal: number[] = [], hue: number[] = [];
  for (const c of air) {
    const p = [c % N, Math.floor(c / N) % N, Math.floor(c / N / N)];
    for (let k = 0; k < 3; k++) for (const d of [-1, 1]) {
      const q = [...p];
      if ((q[k] += d) < lo[k] || q[k] > hi[k]) continue;
      const next = at(q[0], q[1], q[2]), seen = cells.get(next);
      if (!seen) { air.add(next); continue; }
      const h = [...seen].reduce((m, e) => e[1] > m[1] ? e : m)[0], i = (k + 1) % 3, j = (k + 2) % 3;
      for (const [s, t] of d < 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
        const r = [...q];
        if (d < 0) r[k]++;
        r[i] += s, r[j] += t, position.push((r[0] - N / 2) * CELL, (r[1] - N / 2) * CELL, (r[2] - 4) * CELL), normal.push(k === 0 ? -d : 0, k === 1 ? -d : 0, k === 2 ? -d : 0), hue.push(h);
      }
    }
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), hue: new Int32Array(hue) };
}
function figureOf(move: Move, i: number): Figure {
  const key = `${move} ${i}`, had = figures.get(key);
  if (had) return had;
  const [top, legs, hair] = PARTS.map((c) => `#${c.toString(16).padStart(6, "0")}`);
  model ??= new Player({ orange: top, belly: top, sleeve: top, pad: top, padD: top, greyL: top, trim: top, grey: legs, hair });
  model.pose(move, i / MOVES[move] * 4), model.body.updateMatrixWorld(true);
  const made = coarse(model.body);
  figures.set(key, made);
  return made;
}

/** The figures of some movements, one at each `next`: made ahead by who cannot stop for all of them (shared/slices.ts). */
export function* figuresOf(moves: readonly Move[] = Object.keys(MOVES) as Move[]): Generator<void, void> {
  for (const move of moves) for (let i = 0; i < MOVES[move]; i++) figureOf(move, i), yield;
}

export class Crowd {
  readonly group = new THREE.Group();
  private meshes = new Map<string, THREE.InstancedMesh>();
  private material = new THREE.MeshLambertMaterial({ vertexColors: true });
  private shades = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 12), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false }), MOST);
  private n = 0;
  private m = new THREE.Matrix4();
  private at = new THREE.Vector3();
  private size = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private z = new THREE.Vector3(0, 0, 1);
  private flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

  /** `moves`: those it will make. */
  constructor(moves?: readonly Move[]) {
    this.shades.frustumCulled = false, this.group.add(this.shades);
    // (all are made before one starts: nothing stops while one plays)
    for (const _ of figuresOf(moves));
  }
  private mesh(look: number, move: Move, i: number): THREE.InstancedMesh {
    const key = `${look} ${move} ${i}`, had = this.meshes.get(key);
    if (had) return had;
    const { position, normal, hue } = figureOf(move, i), dress = LOOKS[look].map((c) => new THREE.Color(c)), own = new THREE.Color(), color = new Float32Array(position.length), g = new THREE.BufferGeometry();
    hue.forEach((h, k) => (h < 0 ? dress[-1 - h] : own.setHex(h)).toArray(color, k * 3));
    g.setAttribute("position", new THREE.BufferAttribute(position, 3)), g.setAttribute("normal", new THREE.BufferAttribute(normal, 3)), g.setAttribute("color", new THREE.BufferAttribute(color, 3));
    const mesh = new THREE.InstancedMesh(g, this.material, MOST);
    mesh.frustumCulled = false, mesh.count = 0, this.meshes.set(key, mesh), this.group.add(mesh);
    return mesh;
  }

  start(): void {
    this.n = 0;
    for (const f of this.meshes.values()) f.count = 0;
  }
  /** `look`: the way it looks, radians on the ground; `turn`: turns of its movement. */
  add(dress: number, move: Move, turn: number, x: number, y: number, z: number, look: number, size = 1, lies = false): void {
    const n = MOVES[move], mesh = this.mesh(dress, move, Math.floor((turn - Math.floor(turn)) * n) % n);
    if (mesh.count >= MOST) return;
    this.m.compose(this.at.set(x, y, z), this.turn.setFromAxisAngle(this.z, look + Math.PI / 2), this.size.setScalar(size));
    // on its back, on the ground
    if (lies) this.turn.multiply(this.flat), this.at.z += 0.14 * size, this.m.compose(this.at, this.turn, this.size);
    mesh.setMatrixAt(mesh.count++, this.m), mesh.visible = true;
    if (this.n < MOST) this.at.z += 0.03, this.m.compose(this.at, this.turn, this.size), this.shades.setMatrixAt(this.n++, this.m);
  }
  end(): void {
    for (const f of this.meshes.values()) if (f.visible = f.count > 0) f.instanceMatrix.needsUpdate = true;
    this.shades.count = this.n, this.shades.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    for (const f of this.meshes.values()) f.geometry.dispose(), f.dispose();
    this.shades.geometry.dispose(), this.shades.dispose(), this.material.dispose();
  }
}
