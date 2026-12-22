/**
 * The paths drawn on the ground: the earth sheet, and the planks and cobbles laid on it. The camp is cut
 * in blocks of 16 tiles: only the blocks whose paths (or ground) changed are built again, a few at a
 * time each frame, so a big town never freezes.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { PALETTE } from "@iso-game/3d/look/palette.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { ChunkWorld } from "../../../iso-game/3d/chunks.ts";
import { packedPath, GROUND_PACK, PACK_SAMPLE, SHEET_KINDS, SHEET_PACK } from "../../../iso-game/3d/groundPack.ts";
import { pathStrength } from "../../../libs/web/gameUi/trails.ts";
import { ASPHALT_AGE } from "../../../libs/web/gameUi/build/eraLook.ts";
import { woodPaths, woodStyle } from "./logPath.ts";

const FINE = 5;
export const BLOCK = 16;
/** Time given to the blocks in one frame (milliseconds); at least one block is built. */
const BUDGET = 6;

/**
 * What each block shows: block key -> signature. A path tile counts for every block within two tiles,
 * since the sheet of a tile looks at its neighbours and theirs. Pure.
 */
export function blockSignatures(paths: Record<string, unknown>, bridges: Record<string, unknown> = {}): Map<string, string> {
  const out = new Map<string, string>();
  for (const k of Object.keys(paths)) {
    if (!paths[k]) continue;
    const [x, y] = k.split(",").map(Number), entry = `${k}:${paths[k]}${bridges[k] ? "~" : ""};`;
    for (let by = Math.floor((y - 2) / BLOCK); by <= Math.floor((y + 2) / BLOCK); by++) {
      for (let bx = Math.floor((x - 2) / BLOCK); bx <= Math.floor((x + 2) / BLOCK); bx++) {
        const b = `${bx},${by}`;
        out.set(b, (out.get(b) ?? "") + entry);
      }
    }
  }
  return out;
}

interface Block {
  sig: string;
  epoch: number;
  at: number;
  meshes: THREE.Mesh[];
}

export class PathSheet {
  private blocks = new Map<string, Block>();
  private wanted = new Map<string, string>();
  private queue = new Set<string>();
  private state?: GameState;

  constructor(private group: THREE.Group, private world: ChunkWorld, private shadows: boolean) {}

  /** Finds the blocks to build again (cheap: called a few times a second). */
  sync(s: GameState): void {
    this.state = s;
    this.wanted = blockSignatures(s.paths, s.bridges ?? {});
    const style = lookOf(s), epoch = this.world.groundEpoch, now = performance.now();
    for (const [b, block] of this.blocks) if (!this.wanted.has(b)) this.drop(b, block);
    for (const [b, sig] of this.wanted) {
      const block = this.blocks.get(b);
      // the paths changed: at once; only the ground: not more than every two seconds
      if (!block || block.sig !== style + sig || (block.epoch !== epoch && now - block.at > 2000)) this.queue.add(b);
    }
  }

  /** Builds some of the waiting blocks (each frame). */
  step(): void {
    const t = performance.now();
    for (const b of this.queue) {
      this.queue.delete(b);
      this.build(b);
      if (performance.now() - t > BUDGET) return;
    }
  }

  clear(): void {
    for (const [b, block] of this.blocks) this.drop(b, block);
    this.queue.clear();
  }

  private drop(key: string, block: Block): void {
    for (const m of block.meshes) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.blocks.delete(key);
  }

  private build(key: string): void {
    const s = this.state, sig = this.wanted.get(key);
    const old = this.blocks.get(key);
    if (old) this.drop(key, old);
    if (!s || sig === undefined) return;
    const [bx, by] = key.split(",").map(Number);
    const meshes: THREE.Mesh[] = [];
    const sheet = this.earthSheet(s, bx * BLOCK, by * BLOCK);
    if (sheet) meshes.push(sheet);
    meshes.push(...this.wood(s, bx * BLOCK, by * BLOCK));
    for (const m of meshes) this.group.add(m);
    this.blocks.set(key, { sig: lookOf(s) + sig, epoch: this.world.groundEpoch, at: performance.now(), meshes });
  }

  private earthSheet(s: GameState, x0: number, y0: number): THREE.Mesh | null {
    // the earth stops at the banks; each tile is asked once
    const known = new Map<number, boolean>();
    const earth = (x: number, y: number) => {
      const at = x * 1e6 + y;
      let v = known.get(at);
      if (v === undefined) known.set(at, v = !!s.paths[tileKey(x, y)] && !s.bridges?.[tileKey(x, y)]);
      return v;
    };
    // neighbour tiles share their edges: each height is asked once
    const heights = new Map<number, number>();
    const height = (x: number, z: number) => {
      const at = Math.round(x * FINE) * 1e6 + Math.round(z * FINE);
      let y = heights.get(at);
      if (y === undefined) heights.set(at, y = (this.world.groundAt(x, z)?.y ?? 0) + 0.035);
      return y;
    };
    const pos: number[] = [], col: number[] = [], kinds: number[] = [], index: number[] = [];
    // gravel and flagstones are this sheet with their own picture; the soft edge takes its neighbour's
    const kindAt = (x: number, y: number) => SHEET_KINDS[String(s.paths[tileKey(x, y)])] ?? 0;
    for (let y = y0; y < y0 + BLOCK; y++) {
      for (let x = x0; x < x0 + BLOCK; x++) {
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) near = earth(x + dx, y + dy);
        if (!near) continue;
        const first = pos.length / 3, a: number[] = [];
        for (let j = 0; j <= FINE; j++) for (let i = 0; i <= FINE; i++) a.push(pathStrength(x + i / FINE, y + j / FINE, earth));
        if (!a.some((v) => v > 0)) continue;
        for (let j = 0; j <= FINE; j++) {
          for (let i = 0; i <= FINE; i++) {
            const px = x + i / FINE, pz = y + j / FINE;
            pos.push(px, height(px, pz), pz);
          }
        }
        for (const v of a) col.push(1, 1, 1, v);
        let kind = kindAt(x, y);
        for (let dy = -1; dy <= 1 && !earth(x, y); dy++) for (let dx = -1; dx <= 1 && !kind; dx++) kind = kindAt(x + dx, y + dy);
        for (let v = 0; v < a.length; v++) kinds.push(kind);
        for (let j = 0; j < FINE; j++) {
          for (let i = 0; i < FINE; i++) {
            const v = first + j * (FINE + 1) + i;
            index.push(v, v + FINE + 1, v + 1, v + 1, v + FINE + 1, v + FINE + 2);
          }
        }
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(kinds, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, PATH_MATERIAL);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Wood over the trodden earth; over water, a bridge (no earth under it). The dirt track is the earth alone. */
  private wood(s: GameState, x0: number, y0: number): THREE.Mesh[] {
    const tiles: { x: number; y: number }[] = [];
    for (let y = y0; y < y0 + BLOCK; y++) for (let x = x0; x < x0 + BLOCK; x++) if (s.paths[tileKey(x, y)]) tiles.push({ x, y });
    const over = (x: number, y: number) => !!s.bridges?.[tileKey(x, y)];
    const out: THREE.Mesh[] = [];
    for (const stone of [false, true]) {
      const laid = (x: number, y: number) => {
        const v = s.paths[tileKey(x, y)];
        return !!v && (stone ? v === "stone" : v === true || (v === "earth" && over(x, y)));
      };
      const part = woodPaths(tiles.filter((t) => laid(t.x, t.y)), laid, (x, z) => this.world.groundAt(x, z)?.y ?? 0, over, this.shadows, stone ? "paves" : undefined);
      if (!part) continue;
      const meshes = [...part.children] as unknown as THREE.Mesh[];
      const asphalt = s.age >= ASPHALT_AGE;
      for (const o of meshes) {
        if (stone) greyed(o.geometry, asphalt ? 0.45 : 1.9);
        o.material = !stone ? DECK : asphalt ? ASPHALT : COBBLES;
      }
      out.push(...meshes);
    }
    return out;
  }
}

const DECK = packedPath("deck", 0.9), COBBLES = packedPath("cobbles", 1.1), ASPHALT = packedPath("asphalt", 0.6);

/** What changes how a block is drawn besides its paths: the wood style chosen, and the asphalt of the last ages. */
const lookOf = (s: GameState) => `${woodStyle()}${s.age >= ASPHALT_AGE ? " asphalt" : ""} `;

/** The cobbles are the slices of wood, turned to stone: pale (`light` 1.9), or dark asphalt. */
function greyed(g: THREE.BufferGeometry, light: number): void {
  const col = g.getAttribute("color") as THREE.BufferAttribute | undefined;
  for (let i = 0; col && i < col.count; i++) {
    const l = Math.min(1, (col.getX(i) * 0.3 + col.getY(i) * 0.59 + col.getZ(i) * 0.11) * light);
    col.setXYZ(i, l, l * 1.01, l * 1.02);
  }
}

/** The gesture of a citizen at its post. */
const WORK = "Pickup";
const LOAD_GEO = new THREE.IcosahedronGeometry(0.2, 1);
/** The camp's trodden earth: stains, worn patches, pebbles, and a ragged darker edge (as the roads of groundFx.ts). */
const PATH_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
PATH_MATERIAL.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, GROUND_PACK);
  sh.uniforms.uEarth = { value: new THREE.Color(PALETTE.road.earth) };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlace;\nattribute float aKind;\nvarying float vKind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlace = position.xz;\nvKind = aKind;");
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", `#include <common>
varying vec2 vPlace;
uniform vec3 uEarth;
varying float vKind;
${PACK_SAMPLE}
${SHEET_PACK}
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`)
    .replace("#include <color_fragment>", `
  vec2 t = vPlace;
  float edge = vColor.a + (pNoise(t * 5.0) - 0.5) * 0.22 + (pNoise(t * 17.0) - 0.5) * 0.12;
  vec3 e = uEarth * (0.82 + 0.36 * (pNoise(t * 1.3) * 0.6 + pNoise(t * 4.7 + 3.0) * 0.4));
  e *= 1.0 + (pNoise(t * 26.0) - 0.5) * 0.26;
  e *= 1.0 - 0.16 * smoothstep(0.55, 0.75, pNoise(t * 2.3 + 40.0) * 0.6 + pNoise(t * 6.1 + 13.0) * 0.4);
  e = mix(e, uEarth * 0.6, (1.0 - smoothstep(0.53, 0.6, edge)) * 0.85);
  diffuseColor.rgb = packSheet(e, t, vKind);
  diffuseColor.a = smoothstep(0.47, 0.52, edge);`);
};
