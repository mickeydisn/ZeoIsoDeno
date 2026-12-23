/**
 * The paths drawn on the ground: the earth sheet; over it gravel, flagstone or asphalt (their names
 * are the texture ids); the planks and cobbles laid on it. The camp is cut
 * in blocks of 16 tiles: only the blocks whose paths (or ground) changed are built again, a few at a
 * time each frame, so a big town never freezes.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { ChunkWorld } from "../../../iso-game/3d/chunks.ts";
import { pathStrength } from "../../../libs/web/gameUi/trails.ts";
import { LAID, LAID_MATERIALS, PATH_MATERIALS } from "./pathLooks.ts";
import { woodPaths, woodStyle } from "./logPath.ts";
import { pavementThings, streetMeshes, streetTiles } from "./streetSheet.ts";
import { isBelt } from "@iso-engine/game/roads.ts";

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
  private style = "";

  constructor(private group: THREE.Group, private world: ChunkWorld, private shadows: boolean, private material: THREE.Material) {}

  /** Finds the blocks to build again (cheap: called a few times a second). */
  sync(s: GameState): void {
    this.state = s;
    // a thing put on a pavement or taken away draws its street again
    this.wanted = blockSignatures({ ...s.paths, ...Object.fromEntries(pavementThings(s)) }, s.bridges ?? {});
    // the rank and the blocks of flats change what the paved streets show
    const life = `${s.city?.rank ?? 0}.${s.placed.filter((p) => p.built && /block|tower/.test(p.build)).length}`;
    this.style = lookOf() + life;
    const epoch = this.world.groundEpoch, now = performance.now();
    for (const [b, block] of this.blocks) if (!this.wanted.has(b)) this.drop(b, block);
    for (const [b, sig] of this.wanted) {
      const block = this.blocks.get(b);
      // the paths changed: at once; only the ground: not more than every two seconds
      if (!block || block.sig !== this.style + sig || (block.epoch !== epoch && now - block.at > 2000)) this.queue.add(b);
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
      if (!m.userData.shared) m.geometry.dispose();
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
    // paved streets draw themselves: neither earth nor wood under them
    const street = streetTiles(s), bare = street.size ? { ...s, paths: Object.fromEntries(Object.entries(s.paths).filter(([k]) => !street.has(k))) } : s;
    for (const look of ["path_earth", ...LAID] as const) {
      const sheet = this.earthSheet(bare, bx * BLOCK, by * BLOCK, look);
      if (sheet) meshes.push(sheet);
    }
    meshes.push(...this.wood(bare, bx * BLOCK, by * BLOCK));
    meshes.push(...streetMeshes(s, street, { x: bx * BLOCK, y: by * BLOCK, size: BLOCK }, this.world, this.material, this.shadows));
    for (const m of meshes) this.group.add(m);
    this.blocks.set(key, { sig: this.style + sig, epoch: this.world.groundEpoch, at: performance.now(), meshes });
  }

  private earthSheet(s: GameState, x0: number, y0: number, look: "path_earth" | typeof LAID[number]): THREE.Mesh | null {
    // the earth stops at the banks; each tile is asked once
    const known = new Map<number, boolean>();
    const earth = (x: number, y: number) => {
      const at = x * 1e6 + y;
      let v = known.get(at);
      if (v === undefined) {
        const kind = s.paths[tileKey(x, y)];
        known.set(at, v = (look === "path_earth" ? !!kind : kind === look) && !s.bridges?.[tileKey(x, y)]);
      }
      return v;
    };
    // neighbour tiles share their edges: each height is asked once
    const heights = new Map<number, number>();
    const height = (x: number, z: number) => {
      const at = Math.round(x * FINE) * 1e6 + Math.round(z * FINE);
      let y = heights.get(at);
      if (y === undefined) heights.set(at, y = (this.world.groundAt(x, z)?.y ?? 0) + (look === "path_earth" ? 0.035 : 0.047));
      return y;
    };
    const pos: number[] = [], col: number[] = [], index: number[] = [];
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
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, PATH_MATERIALS[look]);
    mesh.name = look; // the id a photo texture is wired under
    mesh.receiveShadow = true;
    mesh.renderOrder = look === "path_earth" ? 1 : 2;
    return mesh;
  }

  /** Wood over the trodden earth; over water, a bridge (no earth under it). The dirt track is the earth alone. */
  private wood(s: GameState, x0: number, y0: number): THREE.Mesh[] {
    const tiles: { x: number; y: number }[] = [];
    for (let y = y0; y < y0 + BLOCK; y++) for (let x = x0; x < x0 + BLOCK; x++) if (s.paths[tileKey(x, y)]) tiles.push({ x, y });
    const over = (x: number, y: number) => !!s.bridges?.[tileKey(x, y)];
    const out: THREE.Mesh[] = [];
    for (const stone of ["", "stone", "flagstone"] as const) {
      const laid = (x: number, y: number) => {
        const v = s.paths[tileKey(x, y)];
        return !!v && (stone ? v === stone : v === true || (v !== "stone" && v !== "flagstone" && v !== "rail" && v !== "erail" && !isBelt(v) && over(x, y)));
      };
      const part = woodPaths(tiles.filter((t) => laid(t.x, t.y)), laid, (x, z) => this.world.groundAt(x, z)?.y ?? 0, over, this.shadows, stone ? "paves" : undefined);
      if (!part) continue;
      const meshes = [...part.children] as unknown as THREE.Mesh[];
      // the ids of the photo textures: flagstone, deck (a bridge is planks over water)
      const id = stone === "flagstone" ? "flagstone" : stone ? "paves" : "deck";
      for (const o of meshes) {
        o.name = id;
        if (stone) greyed(o.geometry, stone === "stone" ? 1.9 : 1.35);
        o.material = LAID_MATERIALS[id];
      }
      out.push(...meshes);
    }
    return out;
  }
}

/** What changes how a block is drawn besides its paths: the wood style chosen. */
const lookOf = () => `${woodStyle()} `;

/** The cobbles are the slices of wood, turned to pale stone. */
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
