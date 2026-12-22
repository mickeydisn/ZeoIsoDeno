import { assert, assertEquals } from "@std/assert";
import { pathLength, pointAt } from "../path.ts";
import { wirePoints } from "../belts.ts";
import { COUNTDOWN, LAUNCH_TIME, launchAt } from "../launch.ts";
import { mergeGeometries } from "../fusion.ts";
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
