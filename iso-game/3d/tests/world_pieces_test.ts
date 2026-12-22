/** Pieces of the drawn world, without a screen: a chunk's samples turned into heights, the splash, the far fusion. */
import { assert, assertEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { ChunkGround } from "../chunkGround.ts";
import type { Cells } from "../cells.ts";
import { type Chunk, CHUNK } from "../chunkTypes.ts";
import { Fusion, type FusionChunk } from "../fusion.ts";
import { Splash } from "../splash.ts";

class Ground extends ChunkGround {
  at(x: number, y: number, c: Chunk) { return this.surfaceY(x, y, c, 1); }
  wet(d: Cells, i: number) { return this.isWater(d, i); }
  colTop(x: number, y: number, c: Chunk) { return this.heightAt(x, y, c); }
}

function chunk(): Chunk {
  const n = CHUNK * CHUNK, lvl = new Float32Array(n), fLvl = new Float32Array(n).fill(5), peakType = new Uint8Array(n);
  // a step: the east half is 4 levels higher; one river tile
  for (let i = 0; i < n; i++) lvl[i] = i % CHUNK >= 32 ? 4 : 0;
  peakType[3] = 1;
  const data = { x: 0, y: 0, size: CHUNK, step: 1, lvl, fLvl, rgb: new Uint8Array(n * 3), item: new Int16Array(n), peakType };
  return { x: 0, y: 0, data } as unknown as Chunk;
}

Deno.test("a chunk's samples become heights: columns, a softened slope, water", () => {
  // no constructor: it draws canvas textures; only the fields the heights read
  const g = Object.assign(Object.create(Ground.prototype), { mode: "natural", conf: null, unit: 0.35, grain: 1, min: 0, mountains: 1, byKey: new Map() }) as Ground;
  const c = chunk();
  const low = g.colTop(10, 10, c), high = g.colTop(40, 10, c);
  assert(high > low);
  const edge = g.at(31, 10, c);
  assert(edge > low && edge < high, "the terrace becomes a slope");
  assertEquals([g.wet(c.data!, 3), g.wet(c.data!, 4)], [true, false]);
});

Deno.test("splash: drops only while wading", () => {
  const s = new Splash(), feet = new THREE.Vector3(1, 2, 3);
  const above = () => {
    const p = s.points.geometry.attributes.position.array;
    let n = 0;
    for (let i = 1; i < p.length; i += 3) if (p[i] > -1000) n++;
    return n;
  };
  s.update(0.1, feet, false);
  assertEquals(above(), 0);
  s.update(0.1, feet, true);
  assert(above() > 0);
  for (let i = 0; i < 10; i++) s.update(0.1, feet, false);
  assertEquals(above(), 0);
});

Deno.test("fusion: quiet far chunks are drawn as one mesh, a changed one comes back alone", () => {
  const group = new THREE.Group(), fusion = new Fusion(group, 64), material = new THREE.MeshBasicMaterial();
  const chunks: FusionChunk[] = [0, 64].map((x) => {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    group.add(ground);
    return { x, y: 0, shown: 4, dirty: false, ground, plants: null, box: new THREE.Box3().setFromObject(ground) };
  });
  fusion.update(chunks, 0);
  fusion.update(chunks, 1);
  assertEquals(fusion.stats(), { blocks: 1, chunks: 2 });
  assertEquals(group.children.length, 1);
  chunks[0].dirty = true;
  fusion.update(chunks, 2);
  assertEquals(fusion.stats(), { blocks: 0, chunks: 0 });
});
