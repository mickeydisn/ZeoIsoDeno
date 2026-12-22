/**
 * The buildings of a town drawn as one mesh per block of BLOCK × BLOCK tiles (and one for their ground patches):
 * a town of hundreds then costs a few dozen draw calls instead of hundreds, shadows included, and a block out of
 * the view costs nothing. A building that comes, goes or changes only makes its own block again, a few blocks a
 * frame. The look is the same: each vertex keeps the height of its building's floor (`aBase`, see wallFx.ts).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { still } from "../../../iso-game/3d/chunkTypes.ts";

/** Tiles per block side. */
export const BLOCK = 12;
/** Time given to the blocks in one frame (ms); at least one block is made. */
const BUDGET = 4;

interface Block {
  /** The buildings of the block: their own meshes, never added to the scene. */
  members: Map<number, THREE.Mesh>;
  drawn: THREE.Mesh[];
}

/** The meshes of `list` (same kind of geometry, only moved) as one geometry in world coordinates. */
export function mergeMoved(list: THREE.Mesh[]): THREE.BufferGeometry {
  const geos = list.map((m) => m.geometry as THREE.BufferGeometry);
  const names = Object.keys(geos[0].attributes);
  const count = geos.reduce((n, g) => n + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = geos[0].attributes[name].itemSize;
    const data = new Float32Array(count * size);
    let at = 0;
    for (const g of geos) {
      const a = g.attributes[name] as THREE.BufferAttribute;
      data.set(a.array as Float32Array, at);
      at += a.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const position = out.attributes.position.array as Float32Array;
  const base = new Float32Array(count);
  const index = new Uint32Array(geos.reduce((n, g) => n + g.index!.count, 0));
  const e = new THREE.Vector3();
  let first = 0, at = 0;
  list.forEach((mesh, k) => {
    const g = geos[k], n = g.attributes.position.count, m = mesh.matrix;
    for (let i = first; i < first + n; i++) {
      e.fromArray(position, i * 3).applyMatrix4(m).toArray(position, i * 3);
    }
    base.fill(mesh.position.y, first, first + n);
    const from = g.index!.array;
    for (let i = 0; i < from.length; i++) index[at + i] = from[i] + first;
    at += from.length;
    first += n;
  });
  // the patches of ground are turned and stretched, flat: their normals stay up
  out.setAttribute("aBase", new THREE.BufferAttribute(base, 1));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}

export class TownBatch {
  readonly group = new THREE.Group();
  private blocks = new Map<string, Block>();
  private where = new Map<number, string>();
  private dirty = new Set<string>();

  constructor() {
    this.group.matrixAutoUpdate = false;
  }

  /** Some blocks wait to be made again. */
  get pending(): boolean {
    return this.dirty.size > 0;
  }

  /** `mesh`: a building placed in the world (still), with its ground patch as its child. */
  add(id: number, mesh: THREE.Mesh): void {
    this.remove(id);
    const key = `${Math.floor(mesh.position.x / BLOCK)},${Math.floor(mesh.position.z / BLOCK)}`;
    let block = this.blocks.get(key);
    if (!block) this.blocks.set(key, block = { members: new Map(), drawn: [] });
    block.members.set(id, mesh);
    this.where.set(id, key);
    this.dirty.add(key);
  }

  remove(id: number): void {
    const key = this.where.get(id);
    if (key === undefined) return;
    this.where.delete(id);
    this.blocks.get(key)!.members.delete(id);
    this.dirty.add(key);
  }

  clear(): void {
    for (const block of this.blocks.values()) block.members.clear();
    for (const key of [...this.blocks.keys()]) this.build(key);
    this.where.clear();
    this.dirty.clear();
  }

  /** Makes some of the waiting blocks again (each frame). */
  step(): void {
    const t = performance.now();
    for (const key of this.dirty) {
      this.dirty.delete(key);
      this.build(key);
      if (performance.now() - t > BUDGET) return;
    }
  }

  private build(key: string): void {
    const block = this.blocks.get(key)!;
    for (const m of block.drawn) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    block.drawn = [];
    if (!block.members.size) {
      this.blocks.delete(key);
      return;
    }
    const meshes = [...block.members.values()];
    const patches = meshes.flatMap((m) => m.children as THREE.Mesh[]);
    for (const p of patches) p.updateMatrix(), p.matrixWorld.multiplyMatrices(p.parent!.matrix, p.matrix);
    this.draw(block, meshes);
    if (patches.length) this.draw(block, patches.map(placed));
  }

  private draw(block: Block, list: THREE.Mesh[]): void {
    const like = list[0];
    const mesh = new THREE.Mesh(mergeMoved(list), like.material);
    mesh.castShadow = like.castShadow;
    mesh.receiveShadow = like.receiveShadow;
    mesh.renderOrder = like.renderOrder;
    still(mesh);
    this.group.add(mesh);
    block.drawn.push(mesh);
  }
}

/** A child (the ground patch) as a mesh standing by itself: its place in the world as its own matrix. */
function placed(child: THREE.Mesh): THREE.Mesh {
  const m = new THREE.Mesh(child.geometry, child.material);
  m.matrix.copy(child.matrixWorld);
  m.receiveShadow = child.receiveShadow;
  m.renderOrder = child.renderOrder;
  return m;
}
