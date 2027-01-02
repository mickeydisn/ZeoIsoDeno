/** Moving parts of the buildings: they turn only at work and near, and cost little. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { atWork, MovingParts, type PartModel } from "../../../libs/3d/movingParts.ts";

const part = (swing?: number): PartModel => ({ geometry: new THREE.BoxGeometry(1, 1, 1), pivot: [0, 1, 0], axis: [0, 0, 1], speed: 2, swing });
const matrixOf = (m: MovingParts, kind: number, i: number): number[] => {
  const out = new THREE.Matrix4();
  (m.group.children[kind] as THREE.InstancedMesh).getMatrixAt(i, out);
  return [...out.elements];
};

Deno.test("moving parts: one mesh per kind, turning only at work, near and without reduced motion", () => {
  const moving = new MovingParts(new THREE.MeshBasicMaterial()), shared = [part()];
  moving.add(1, new THREE.Vector3(0, 0, 0), shared, []);
  moving.add(2, new THREE.Vector3(3, 0, 0), shared, [0, 2, 0, 0.3]);
  moving.add(3, new THREE.Vector3(500, 0, 0), shared, []);
  moving.update(0, { x: 0, z: 0 });
  assertEquals(moving.group.children.length, 1);
  const rest = [0, 1, 2].map((i) => matrixOf(moving, 0, i));
  assert(moving.setWorking((id) => id !== 1), "a chimney starts to smoke");
  assertEquals(moving.smoke().length, 1);
  moving.update(1, { x: 0, z: 0 }, true);
  assertEquals([0, 1, 2].map((i) => matrixOf(moving, 0, i)), rest);
  moving.update(1, { x: 0, z: 0 });
  assertEquals(matrixOf(moving, 0, 0), rest[0], "idle");
  assertNotEquals(matrixOf(moving, 0, 1), rest[1], "at work");
  assertEquals(matrixOf(moving, 0, 2), rest[2], "too far");
  moving.remove(2);
  moving.update(2, { x: 0, z: 0 });
  assertEquals((moving.group.children[0] as THREE.InstancedMesh).count, 2);
  assertEquals(moving.smoke(), []);
});

Deno.test("moving parts: 100 buildings at work cost under 0.3 ms a frame", () => {
  const moving = new MovingParts(new THREE.MeshBasicMaterial()), kinds = [[part(), part()], [part(0.2)], [part()]];
  for (let i = 0; i < 100; i++) moving.add(i, new THREE.Vector3(i % 10, 0, Math.floor(i / 10)), kinds[i % 3], []);
  moving.setWorking(() => true);
  for (let i = 0; i < 100; i++) moving.update(i / 60, { x: 5, z: 5 });
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) moving.update(i / 60, { x: 5, z: 5 });
  const each = (performance.now() - t0) / 600;
  console.log(`${each.toFixed(3)} ms a frame`);
  assert(each < 0.3, `${each} ms`);
});

Deno.test("moving parts: at work means not stopped, and a batch going for a workshop", () => {
  const list = [{ id: 1, status: "ok" }, { id: 2, status: "blocked" }, { id: 3, status: "ok", workshop: { progress: 0 } }, { id: 4, status: "ok", workshop: { progress: 0.4 } }, { id: 5, status: "building" }];
  assertEquals([...atWork(list)], [1, 4]);
});

Deno.test("moving parts: the windows of a building at work light the ground, one spot a tile", () => {
  const moving = new MovingParts(new THREE.MeshBasicMaterial());
  const windows = new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(1.1, 0.5, 0.1);
  moving.add(1, new THREE.Vector3(10, 0, 0), [{ ...part(), geometry: windows, lamp: true }], []);
  assertEquals(moving.glows(), []);
  assert(moving.setWorking(() => true), "a place starts to glow");
  const [spot, ...more] = moving.glows();
  assertEquals([more.length, spot.glow, Math.round(spot.x * 10), Math.round(spot.z * 10)], [0, true, 111, 1]);
});
