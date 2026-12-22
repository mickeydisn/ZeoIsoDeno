/** The town drawn block by block: one mesh for the near buildings, another for the far ones, rebuilt when one goes. */
import { assertEquals } from "jsr:@std/assert@1";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { BLOCK, TownBatch } from "../web/townBatch.ts";

function building(x: number, y: number, z: number): THREE.Mesh {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  mesh.position.set(x, y, z);
  mesh.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial()));
  mesh.updateMatrix();
  return mesh;
}

Deno.test("town batch: one mesh per block, plus one for the ground patches", () => {
  const town = new TownBatch();
  town.add(1, building(1, 2, 1));
  town.add(2, building(3, 5, 1));
  town.add(3, building(BLOCK + 1, 0, 1));
  while (town.pending) town.step();
  const drawn = town.group.children as THREE.Mesh[];
  assertEquals(drawn.length, 4);
  const g = drawn[0].geometry as THREE.BufferGeometry;
  assertEquals(g.attributes.position.count, 48);
  // the vertices are in world coordinates and keep the floor of their building
  assertEquals([g.attributes.position.getX(24) > 2, g.attributes.aBase.getX(0), g.attributes.aBase.getX(24)], [true, 2, 5]);
  assertEquals(Math.max(...g.index!.array as unknown as number[]), 47);
  town.remove(3);
  town.remove(2);
  while (town.pending) town.step();
  assertEquals(town.group.children.length, 2);
  town.clear();
  assertEquals(town.group.children.length, 0);
});
