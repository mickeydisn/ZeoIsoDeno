/// <reference lib="dom" />
/**
 * The items of a chunk (trees, plants, ores): their tier under the triangle
 * budget and their instanced meshes.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type FloraLabel, SEEDS } from "./flora.ts";
import { CHUNK, SHADOW_FAR, FULL_TRIS, MID_TRIS, Tier, tileHash, COPIES_MIN, COPIES_AVG, rehash, unit, tileId, still, type Chunk, MID_FAR, COPIES_MAX } from "./chunkTypes.ts";
import { ChunkGround } from "./chunkGround.ts";

export abstract class ChunkPlants extends ChunkGround {
  /**
   * Full models on the exact chunks nearest the camera, while their triangles
   * stay under the budget ("Detail" × FULL_TRIS); proxies on the other chunks
   * of mod ≤ 2; nothing farther.
   */
  protected fitPlants(): void {
    let left = this.items ? this.budget * FULL_TRIS : -1;
    const near = this.chunks.filter((c) => c.data?.step === 1 && Math.max(c.want, c.have) === 1).sort((a, b) => a.dist - b.dist);
    for (const c of this.chunks) c.full = false;
    for (const c of near) {
      const t = this.fullTris(c);
      if (t > left) break;
      c.full = true;
      left -= t;
    }
    // then trees with fewer leaves, as far as their own share goes
    left = this.items ? this.budget * MID_TRIS : -1;
    for (const c of this.chunks) c.mid = false;
    for (const c of near) {
      if (c.full) continue;
      const t = this.midTris(c);
      if (t > left || c.dist > MID_FAR) break;
      c.mid = true;
      left -= t;
    }
    for (const c of this.chunks) if (c.shown && !c.dirty && this.tierOf(c) !== c.tier) c.plantsDirty = true;
  }

  /** Triangles of a chunk's items in full models (its data at step 1). */
  protected fullTris(c: Chunk): number {
    if (c.estOf === c.data) return c.est;
    const { itemLabel, labels } = this.flora;
    let t = 0;
    for (const it of c.data!.item) {
      if (it < 0) continue;
      const label = labels[itemLabel[it] ?? 0];
      if (label) t += label.tris * (label.tree || label.flat ? 1 : COPIES_AVG);
    }
    c.est = t;
    c.estOf = c.data;
    return t;
  }

  /** Triangles of a chunk's items at the middling distance. */
  protected midTris(c: Chunk): number {
    if (c.midOf === c.data) return c.midEst;
    const { itemLabel, labels } = this.flora;
    let t = 0;
    for (const it of c.data!.item) {
      const label = it < 0 ? undefined : labels[itemLabel[it] ?? 0];
      if (label) t += ((label.mid ?? label.proxy)?.tris ?? 0) * (label.tree || label.flat ? 1 : COPIES_AVG);
    }
    c.midEst = t;
    c.midOf = c.data;
    return t;
  }

  protected tierOf(c: Chunk): Tier {
    if (!this.items || !c.shown || c.shown > 2) return Tier.None;
    return c.shown > 1 ? Tier.Proxy : c.full ? Tier.Full : c.mid ? Tier.Mid : Tier.Proxy;
  }

  /** The chunk's trees cast shadows, or not (the small plants never do: nobody sees them, and they are many). */
  protected castPlants(c: Chunk, on: boolean): void {
    if (!c.plants || c.plants.userData.casts === on) return;
    c.plants.userData.casts = on;
    for (const m of c.plants.children) m.castShadow = on && m.userData.tree === true;
  }

  /**
   * The chunk's items at its tier: one instanced mesh per shape (a label's
   * seed, or its proxy), turned by the item's direction, its colour filter in
   * the instance colour. On a surface an item stands on it, a little sunk on slopes.
   */
  protected drawPlants(c: Chunk): void {
    this.freePlants(c);
    c.plantsDirty = false;
    const tier = c.tier = this.tierOf(c);
    if (tier === Tier.None) return;
    const d = c.data!, mod = c.shown, f = mod / d.step, k = CHUNK / mod;
    const { itemLabel, itemTurns, itemFilter, labels, material } = this.flora;
    const far = (l: FloraLabel) => (tier === Tier.Mid ? l.mid ?? l.proxy : l.proxy);
    const full = tier === Tier.Full, surface = this.mode !== "cubes";
    const hasTaken = this.taken.size > 0;
    this.plantsEpoch++;
    // every copy: its shape (label * SEEDS + seed), the sample it stands on, its hash (place, turn, size)
    const shapes: number[] = [], samples: number[] = [], hashes: number[] = [], trees: boolean[] = [];
    const counts = new Map<number, number>();
    for (let r = 0; r < k; r++) {
      for (let col = 0; col < k; col++) {
        const it = d.item[r * f * d.size + col * f];
        if (it < 0) continue;
        if (hasTaken && mod === 1 && this.taken.has(tileId(c.x + col, c.y + r))) continue;
        const li = itemLabel[it] ?? 0, label = labels[li];
        if (!label) continue; // switched off in the Voxel Environment
        if (!full && !far(label)) continue;
        let h = tileHash(c.x + col * mod, c.y + r * mod);
        const n = label.tree || label.flat ? 1 : COPIES_MIN + (h % (COPIES_MAX - COPIES_MIN + 1));
        for (let j = 0; j < n; j++) {
          h = rehash(h + j);
          const key = li * SEEDS + (full ? h % label.shapes.length : 0);
          shapes.push(key);
          trees.push(label.tree);
          samples.push(r * k + col);
          hashes.push(h);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }
    if (!counts.size) return;
    const group = new THREE.Group();
    const meshes = new Map<number, THREE.InstancedMesh>();
    let tris = 0;
    for (const [key, n] of counts) {
      const label = labels[Math.floor(key / SEEDS)];
      const geo = full ? label.shapes[key % SEEDS] : far(label)!;
      const mesh = new THREE.InstancedMesh(geo.geo, label.flat ? this.flora.oreMaterial : material, n);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = this.shadowsOn;
      mesh.userData.tree = label.tree;
      mesh.customDepthMaterial = this.flora.depth;
      still(mesh);
      meshes.set(key, mesh);
      group.add(mesh);
      tris += geo.tris * n;
    }
    const m = this.m, colors = new Float32Array(3);
    // corner heights of each sample's cell on a surface (bilinear inside it), computed once per sample
    const corners = new Map<number, number[]>();
    for (let q = 0; q < shapes.length; q++) {
      const key = shapes[q], s = samples[q], h = hashes[q];
      const r = Math.floor(s / k), col = s % k;
      const i = r * f * d.size + col * f, it = d.item[i], mesh = meshes.get(key)!;
      const tx = c.x + col * mod, ty = c.y + r * mod;
      // a tree stands where it always did: on the sample's vertex, or in the column's middle
      const tree = trees[q];
      const flat = labels[Math.floor(key / SEEDS)].flat;
      const u = flat ? 0.5 : tree ? (surface ? 0 : 0.5) : unit(rehash(h ^ 0x9e37)), v = flat ? 0.5 : tree ? (surface ? 0 : 0.5) : unit(rehash(h ^ 0x7f4a));
      let x: number, z: number, y: number;
      if (surface) {
        // the cell from this sample's vertex to the next ones
        let hs = corners.get(s);
        if (!hs) {
          corners.set(s, hs = [
            this.surfaceY(tx, ty, c, mod), this.surfaceY(tx + mod, ty, c, mod),
            this.surfaceY(tx, ty + mod, c, mod), this.surfaceY(tx + mod, ty + mod, c, mod),
          ]);
        }
        x = tx + u * mod;
        z = ty + v * mod;
        y = (hs[0] * (1 - u) + hs[1] * u) * (1 - v) + (hs[2] * (1 - u) + hs[3] * u) * v - 0.03;
      } else {
        // on the column's top, a little in from its edges
        x = tx - 0.5 + (tree ? 0.5 : 0.08 + u * 0.84) * mod;
        z = ty - 0.5 + (tree ? 0.5 : 0.08 + v * 0.84) * mod;
        y = this.top(d.lvl[i]);
      }
      const sc = labels[Math.floor(key / SEEDS)].scale * (flat ? mod : tree ? 1 : 0.75 + 0.5 * unit(rehash(h ^ 0x51ed)));
      const angle = (itemTurns[it] ?? 0) * Math.PI / 2 + (tree || flat ? 0 : unit(rehash(h ^ 0x2c1b)) * Math.PI * 2);
      m.makeRotationY(angle + (flat ? (h % 4) * Math.PI / 2 : 0)).scale(this.v.set(sc, sc, sc)).setPosition(x, y, z);
      if (flat && surface) {
        // lying on the slope: the height changes with x and z as the ground does
        const hs = corners.get(s)!, e = m.elements;
        const gx = (hs[1] + hs[3] - hs[0] - hs[2]) / (2 * mod), gz = (hs[2] + hs[3] - hs[0] - hs[1]) / (2 * mod);
        for (let a = 0; a < 3; a++) e[a * 4 + 1] += gx * e[a * 4] + gz * e[a * 4 + 2];
      }
      mesh.setMatrixAt(mesh.count, m);
      colors.set(itemFilter.subarray(it * 3, it * 3 + 3));
      (mesh.instanceColor!.array as Float32Array).set(colors, mesh.count * 3);
      mesh.count++;
    }
    group.matrixAutoUpdate = false;
    group.visible = c.ground?.visible ?? true;
    c.plants = group;
    this.castPlants(c, this.shadowsOn && c.dist < SHADOW_FAR);
    c.plantTris = tris;
    still(group);
    this.group.add(group);
  }

  protected freePlants(c: Chunk): void {
    if (!c.plants) return;
    this.group.remove(c.plants);
    c.plants.userData.gone = true;
    this.dispose(c.plants);
    c.plants = null;
    c.plantTris = 0;
  }

  /** Frees a mesh or a group of meshes: the instances' buffers, a surface's own geometry (shared shapes stay). */
  protected dispose(o: THREE.Object3D): void {
    o.traverse((m) => {
      if (m instanceof THREE.InstancedMesh) m.dispose();
      else if (m instanceof THREE.Mesh) m.geometry.dispose();
    });
  }
}
