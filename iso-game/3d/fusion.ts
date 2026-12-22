/// <reference lib="dom" />
/**
 * Far chunks drawn as a few meshes: the surfaces of a block of BLOCK × BLOCK
 * chunks (all far, nothing but ground) are copied into one geometry, so one draw
 * call replaces up to BLOCK². A block that changes goes back to its own meshes
 * first and is merged again once it is quiet. The copies' GPU buffers are freed
 * (three.js sends them again if the chunk is shown alone later).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { still } from "./chunkTypes.ts";

/** Chunks per block side. */
const BLOCK = 4;
/** Only chunks drawn this coarse (tiles per sample) or coarser are merged. */
const FAR_MOD = 4;
/** A block must keep the same meshes this long before it is merged (s). */
const QUIET = 0.5;

/** What fusion needs to know of a chunk. */
export interface FusionChunk {
  x: number;
  y: number;
  shown: number;
  dirty: boolean;
  ground: THREE.Mesh | null;
  plants: THREE.Object3D | null;
}

interface Block {
  sig: string;
  since: number;
  merged: THREE.Mesh | null;
  members: THREE.Mesh[];
}

/** Joins indexed geometries of the same attributes into one. */
export function mergeGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[name].itemSize;
    const data = new Float32Array(list.reduce((n, g) => n + g.attributes[name].count * size, 0));
    let at = 0;
    for (const g of list) {
      const a = g.attributes[name] as THREE.BufferAttribute;
      data.set(a.array as Float32Array, at);
      at += a.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index = new Uint32Array(list.reduce((n, g) => n + g.index!.count, 0));
  let at = 0, first = 0;
  for (const g of list) {
    const ix = g.index!.array;
    for (let i = 0; i < ix.length; i++) index[at++] = ix[i] + first;
    first += g.attributes.position.count;
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

export class Fusion {
  private blocks = new Map<string, Block>();

  constructor(private group: THREE.Group, private size: number) {}

  /** Meshes drawn for merged blocks, and the chunk meshes they replace. */
  stats(): { blocks: number; chunks: number } {
    let blocks = 0, chunks = 0;
    for (const b of this.blocks.values()) if (b.merged) blocks++, chunks += b.members.length;
    return { blocks, chunks };
  }

  /** Once per frame, `now` in seconds; at most one block is merged per call. */
  update(chunks: FusionChunk[], now: number): void {
    const found = new Map<string, THREE.Mesh[]>(), side = this.size * BLOCK;
    for (const c of chunks) {
      const g = c.ground;
      if (!g || c.dirty || c.plants || c.shown < FAR_MOD || (g as unknown as THREE.InstancedMesh).isInstancedMesh) continue;
      const key = `${Math.floor(c.x / side)},${Math.floor(c.y / side)}`;
      const list = found.get(key);
      if (list) list.push(g);
      else found.set(key, [g]);
    }
    for (const [key, b] of this.blocks) {
      if (found.has(key)) continue;
      this.undo(b);
      this.blocks.delete(key);
    }
    let merged = false;
    for (const [key, members] of found) {
      const sig = members.map((m) => m.geometry.id + ":" + (m.material as THREE.Material).id).join();
      let b = this.blocks.get(key);
      if (!b) this.blocks.set(key, b = { sig: "", since: now, merged: null, members: [] });
      if (b.sig !== sig) {
        this.undo(b);
        b.sig = sig;
        b.since = now;
        continue;
      }
      if (merged || b.merged || members.length < 2 || now - b.since < QUIET) continue;
      this.merge(b, members);
      merged = true;
    }
  }

  private merge(b: Block, members: THREE.Mesh[]): void {
    const mesh = new THREE.Mesh(mergeGeometries(members.map((m) => m.geometry)), members[0].material);
    mesh.receiveShadow = members[0].receiveShadow;
    still(mesh);
    for (const m of members) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.group.add(mesh);
    b.merged = mesh;
    b.members = members;
  }

  private undo(b: Block): void {
    if (!b.merged) return;
    this.group.remove(b.merged);
    b.merged.geometry.dispose();
    b.merged = null;
    // a member dropped meanwhile has been taken out by its chunk: its geometry is gone with it
    for (const m of b.members) if (!m.userData.gone) this.group.add(m);
    b.members = [];
  }

  /** Every chunk back to its own mesh (before the world changes). */
  clear(): void {
    for (const b of this.blocks.values()) this.undo(b);
    this.blocks.clear();
  }
}
