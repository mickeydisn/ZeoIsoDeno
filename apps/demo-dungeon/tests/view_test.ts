/** The picture of the Demo Dungeon: the view is the game's, and the player looks where it goes. */
import { assert, assertAlmostEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { projectModel } from "@iso-engine/asset/voxelEnv/render.ts";
import { Player } from "../web/js/player.ts";
import { aimCamera } from "../web/js/scene.ts";

Deno.test("a point falls where the game draws it", () => {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600), W = 800, H = 600;
  // 64 px a tile along the sheets
  aimCamera(camera, new THREE.Vector3(0, 0, 0), 64 * Math.SQRT2, W, H);
  const o = projectModel([0, 0, 0], 0);
  for (const p of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [2, -1, 0.5]] as [number, number, number][]) {
    const v = new THREE.Vector3(...p).project(camera), at = projectModel(p, 0);
    assertAlmostEquals(v.x * W / 2, at[0] - o[0], 0.5, `${p} across`);
    assertAlmostEquals(-v.y * H / 2, at[1] - o[1], 0.5, `${p} down`);
  }
});

Deno.test("the player stands on its feet, 0.8 tile tall, and turns to its way", () => {
  const player = new Player(), { body } = player;
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  assertAlmostEquals(box.min.z, 0, 0.06);
  assert(box.max.z > 0.7 && box.max.z < 0.95, `${box.max.z} tall`);
  const face = () => {
    body.updateMatrixWorld(true);
    const head = body.getObjectByName("head")!;
    return new THREE.Vector3(0, 0, 1).transformDirection(head.matrixWorld);
  };
  assert(face().y > 0.9, "it looks into the dungeon first");
  for (let i = 0; i < 60; i++) player.update(1 / 60, 1, 0);
  assert(face().x > 0.85, "it looks along x once it goes there");
});
