import { assert, assertEquals } from "@std/assert";
import { Movers } from "../movers.ts";
import { pathLength, pointAt } from "../path.ts";
import { wirePoints } from "../belts.ts";
import { COUNTDOWN, LAUNCH_TIME, launchAt } from "../launch.ts";
import { mergeGeometries, mergeInstances } from "../fusion.ts";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

const line = [{ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 4, y: 0, z: 4 }];

Deno.test("a line is walked by distance, with the heading of each part", () => {
  assertEquals(pathLength(line), 8);
  assertEquals(pointAt(line, 0.25), { x: 2, y: 0, z: 0, yaw: -0 });
  const p = pointAt(line, 0.75);
  assertEquals([p.x, p.z], [4, 2]);
  assertEquals(p.yaw, -Math.PI / 2);
  assertEquals(pointAt(line, 2).z, 4);
});

Deno.test("a wire sags in the middle and ends at the poles' tops", () => {
  const w = wirePoints({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 });
  assertEquals(w[0].y, w[w.length - 1].y);
  assert(w[w.length / 2 | 0].y < w[0].y - 0.3);
});

Deno.test("the launch counts down, climbs, then comes back to the town", () => {
  assertEquals(launchAt(0).count, COUNTDOWN);
  assertEquals(launchAt(1).height, 0);
  assert(launchAt(COUNTDOWN + 5).height > launchAt(COUNTDOWN + 2).height);
  assert(launchAt(COUNTDOWN + 8).dark > 0.9);
  assertEquals(launchAt(LAUNCH_TIME).stage, "done");
  assertEquals(launchAt(LAUNCH_TIME).follow, 0);
});

Deno.test("merged geometries keep every triangle, shifted", () => {
  const g = mergeGeometries([new THREE.BoxGeometry(1, 1, 1), new THREE.BoxGeometry(1, 1, 1)]);
  assertEquals(g.attributes.position.count, 48);
  assertEquals(g.index!.count, 72);
  assertEquals(Math.max(...g.index!.array as Uint16Array), 47);
});

Deno.test("vehicles: one mesh per look, and the load keeps its colour", () => {
  const movers = new Movers(new THREE.MeshBasicMaterial());
  movers.set([1, 2].map((id) => ({ id, look: "wagon" as const, points: line, t: id / 4, load: 0xff0000 })));
  const meshes = movers.group.children as THREE.InstancedMesh[];
  const counts = (name: RegExp) => meshes.filter((m) => name.test(m.name)).map((m) => m.count);
  // the body, its two axles (each a moving part) and the two loads
  assertEquals(counts(/^wagon/), [2, 2, 2]);
  assertEquals(counts(/^load:/), [2]);
  const loads = meshes.find((m) => m.name === "load:crates")!;
  assertEquals(Array.from(loads.instanceColor!.array as Float32Array).slice(0, 3), [1, 0, 0]);
});

Deno.test("far plants of several chunks become one instanced mesh per shape", () => {
  const shape = new THREE.BoxGeometry(1, 1, 1), other = new THREE.BoxGeometry(2, 2, 2), mat = new THREE.MeshBasicMaterial();
  const chunk = (x: number) => {
    const g = new THREE.Group();
    for (const geometry of [shape, other]) {
      const m = new THREE.InstancedMesh(geometry, mat, 1);
      m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, 0, 0));
      g.add(m);
    }
    return g;
  };
  const merged = mergeInstances([chunk(1), chunk(2)]);
  assertEquals(merged.map((m) => m.count), [2, 2]);
  assertEquals([merged[0].instanceMatrix.array[12], merged[0].instanceMatrix.array[28]], [1, 2]);
});

Deno.test("vehicles: a boat rolls, its wheels turn under way and stop at the quay", () => {
  const movers = new Movers(new THREE.MeshBasicMaterial());
  const wheel = (still: boolean, time: number) => {
    movers.set([{ id: 1, look: "vapeur", points: line, t: 0.5, still }], time);
    const mesh = (movers.group.children as THREE.InstancedMesh[]).find((m) => m.name === "vapeur:0")!;
    return Array.from(mesh.instanceMatrix.array).slice(0, 16);
  };
  assert(wheel(false, 1).join() !== wheel(false, 1.3).join());
  const [a, b] = [wheel(true, 0), wheel(true, 2 * Math.PI / 1.4)];
  a.forEach((v, i) => assert(Math.abs(v - b[i]) < 0.2));
});
