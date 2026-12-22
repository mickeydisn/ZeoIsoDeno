/// <reference lib="dom" />
/**
 * Far chunks drawn as a few meshes: the surfaces of a block of BLOCK × BLOCK
 * chunks (their ground only, when far) are copied into one geometry, so one draw
 * call replaces up to BLOCK². A block that changes goes back to its own meshes
 * first and is merged again once it is quiet. The copies' GPU buffers are freed
 * (three.js sends them again if the chunk is shown alone later). The far plants
 * of a block (the light shapes) are merged too: one instanced mesh per shape for
 * the block instead of one per shape and per chunk.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { still } from "./chunkTypes.ts";

/** Chunks per block side. */
const BLOCK = 4;
/** Only chunks drawn this coarse (tiles per sample) or coarser are merged. */
const FAR_MOD = 2;
/** A block must keep the same meshes this long before it is merged (s). */
const QUIET = 0.5;

/** What fusion needs to know of a chunk. */
export interface FusionChunk {
  x: number;
  y: number;
  shown: number;
  dirty: boolean;
  ground: THREE.Mesh | null;
  plants: THREE.Group | null;
  box: THREE.Box3;
  plants: THREE.Object3D | null;
}

interface Block {
  sig: string;
  since: number;
  merged: THREE.Mesh | null;
  members: THREE.Mesh[];
  /** The plant groups merged, and the meshes that replace them. */
  groups: THREE.Group[];
  plants: THREE.InstancedMesh[];
  box: THREE.Box3;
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

/** Puts the instances of the same shape together: one mesh per geometry and material. */
export function mergeInstances(groups: THREE.Object3D[]): THREE.InstancedMesh[] {
  const by = new Map<string, THREE.InstancedMesh[]>();
  for (const g of groups) {
    for (const m of g.children as THREE.InstancedMesh[]) {
      const key = `${m.geometry.id}:${(m.material as THREE.Material).id}`;
      const list = by.get(key);
      if (list) list.push(m);
      else by.set(key, [m]);
    }
  }
  return [...by.values()].map((list) => {
    const count = list.reduce((n, m) => n + m.count, 0);
    const out = new THREE.InstancedMesh(list[0].geometry, list[0].material, count);
    out.instanceColor = new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3);
    let at = 0;
    for (const m of list) {
      (out.instanceMatrix.array as Float32Array).set((m.instanceMatrix.array as Float32Array).subarray(0, m.count * 16), at * 16);
      if (m.instanceColor) (out.instanceColor.array as Float32Array).set((m.instanceColor.array as Float32Array).subarray(0, m.count * 3), at * 3);
      at += m.count;
    }
    out.receiveShadow = list[0].receiveShadow;
    // three r128 culls an instanced mesh by its shape alone: the block is culled as a whole instead
    out.frustumCulled = false;
    return out;
  });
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
  update(chunks: FusionChunk[], now: number, view?: THREE.Frustum): void {
    const found = new Map<string, FusionChunk[]>(), side = this.size * BLOCK;
    for (const c of chunks) {
      const g = c.ground;
      if (!g || c.dirty || c.shown < FAR_MOD || (g as unknown as THREE.InstancedMesh).isInstancedMesh) continue;
      const key = `${Math.floor(c.x / side)},${Math.floor(c.y / side)}`;
      const list = found.get(key);
      if (list) list.push(c);
      else found.set(key, [c]);
    }
    for (const [key, b] of this.blocks) {
      if (found.has(key)) continue;
      this.undo(b);
      this.blocks.delete(key);
    }
    let merged = false;
    for (const [key, list] of found) {
      const members = list.map((c) => c.ground!);
      const sig = list.map((c) => `${c.ground!.geometry.id}:${(c.ground!.material as THREE.Material).id}:${c.plants?.id ?? 0}`).join();
      let b = this.blocks.get(key);
      if (!b) this.blocks.set(key, b = { sig: "", since: now, merged: null, members: [], groups: [], plants: [], box: new THREE.Box3() });
      if (b.sig !== sig) {
        this.undo(b);
        b.sig = sig;
        b.since = now;
        continue;
      }
      if (merged || b.merged || members.length < 2 || now - b.since < QUIET) continue;
      this.merge(b, members, list);
      merged = true;
    }
    if (!view) return;
    for (const b of this.blocks.values()) {
      if (!b.merged) continue;
      const seen = view.intersectsBox(b.box);
      for (const m of b.plants) m.visible = seen;
    }
  }

  private merge(b: Block, members: THREE.Mesh[], chunks: FusionChunk[]): void {
    b.box.makeEmpty();
    for (const c of chunks) b.box.union(c.box);
    b.groups = chunks.flatMap((c) => c.plants ? [c.plants] : []);
    b.plants = mergeInstances(b.groups);
    for (const g of b.groups) {
      this.group.remove(g);
      for (const m of g.children as THREE.InstancedMesh[]) m.dispose();
    }
    for (const m of b.plants) {
      still(m);
      this.group.add(m);
    }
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
    for (const m of b.plants) {
      this.group.remove(m);
      m.dispose();
    }
    for (const g of b.groups) if (!g.userData.gone) this.group.add(g);
    b.groups = [];
    b.plants = [];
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
