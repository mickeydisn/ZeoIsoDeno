/** The sheep of the 3D game, without a browser: their motions on the real model and the life of a flock. */
import { assert } from "jsr:@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { AnimalFile } from "../../../libs/3d/character/animals/format.ts";
import { CLIPS, cycleMetres, pose, poseTable, step } from "../../../libs/3d/character/animals/motion.ts";
import { Flock } from "../../../libs/3d/character/animals/flock.ts";
import { depthIn, pushOut } from "../../../iso-game/3d/solids.ts";

const sheep: AnimalFile = JSON.parse(Deno.readTextFileSync(new URL("../../../iso-config/3d-animals/sheep.json", import.meta.url)));

/** Where a point fixed to a bone is, in a pose. */
const at = (poses: THREE.Matrix4[], bone: number, p: [number, number, number]) => new THREE.Vector3(...p).applyMatrix4(poses[bone]);

Deno.test("every clip of the sheep is made of finite turns", () => {
  assert(poseTable(sheep).every(Number.isFinite));
  assert(CLIPS.length === 4 && sheep.legs.length === 4);
});

Deno.test("a hoof on the ground does not slide while the sheep walks or runs", () => {
  for (const clip of ["walk", "run"] as const) {
    const gait = sheep.gaits[clip], cycle = cycleMetres(gait);
    for (const leg of sheep.legs) {
      const spots: THREE.Vector3[] = [];
      for (let s = 0.02; s < gait.duty - 0.02; s += 0.02) {
        const t = gait.phase[leg.name] + s;
        assert(step(gait, gait.phase[leg.name], t).y === 0);
        const p = at(pose(sheep, clip, t % 1), leg.bones[2], leg.foot);
        spots.push(p.setZ(p.z + s * cycle));
      }
      const zs = spots.map((p) => p.z), ys = spots.map((p) => p.y);
      assert(Math.max(...zs) - Math.min(...zs) < 0.03, `${clip} ${leg.name} slides ${Math.max(...zs) - Math.min(...zs)}`);
      assert(Math.max(...ys.map(Math.abs)) < 0.04, `${clip} ${leg.name} leaves the ground ${ys}`);
    }
  }
});

Deno.test("a grazing sheep puts its nose in the grass and keeps its hooves down", () => {
  const head = sheep.bones.findIndex((b) => b.name === "head"), poses = pose(sheep, "graze", 0);
  const nose = at(poses, head, sheep.nose);
  assert(nose.y < 0.2 && nose.y > -0.08, `nose at ${nose.y}`);
  assert(nose.z > 0.35, `nose under the body: ${nose.z}`);
  for (const leg of sheep.legs) assert(Math.abs(at(poses, leg.bones[2], leg.foot).y) < 0.04);
});

/** Flat grass with water past x = 3. */
const ground = (x: number, _z: number) => ({ y: 1, dry: x < 3 });
const dice = () => {
  let a = 7;
  return () => (a = (a * 48271) % 2147483647) / 2147483647;
};

Deno.test("the flock wanders together on dry land", () => {
  const flock = new Flock(0, 0, 7, sheep, ground, dice());
  assert(flock.list.length >= 5);
  const did = new Set<string>();
  for (let t = 0; t < 3000; t++) {
    flock.update(0.05, null);
    for (const b of flock.list) {
      did.add(b.clip);
      assert(b.x < 3, "a sheep in the water");
      assert(Math.hypot(b.x - flock.centre[0], b.z - flock.centre[1]) < 8, "a sheep strayed");
    }
  }
  assert(did.has("graze") && did.has("walk") && did.has("calm"));
});

Deno.test("the sheep run from the player and calm down", () => {
  const flock = new Flock(0, 0, 6, sheep, ground, dice()), one = flock.list[0];
  const player = { x: one.x - 0.6, z: one.z };
  const before = Math.hypot(one.x - player.x, one.z - player.z);
  for (let t = 0; t < 40; t++) flock.update(0.05, player);
  assert(Math.hypot(one.x - player.x, one.z - player.z) > before + 0.5);
  for (let t = 0; t < 200; t++) flock.update(0.05, null);
  assert(flock.list.every((b) => b.clip !== "run"));
});

Deno.test("the sheep never walk into a trunk, a rock or a house", () => {
  const solids = { discs: [{ x: 0, z: 0, r: 0.16 }, { x: 1.2, z: 0.4, r: 0.16 }, { x: -1, z: -0.8, r: 0.4 }], boxes: [{ x0: -2, z0: 0.6, x1: -0.6, z1: 2 }] };
  const flock = new Flock(0, 0, 8, sheep, ground, dice(), {
    depth: (x, z, r) => depthIn(solids, x, z, r),
    out: (x, z, r) => pushOut(solids, x, z, r),
  });
  const player = { x: 0.3, z: -0.3 };
  for (let t = 0; t < 4000; t++) {
    flock.update(0.05, t % 500 < 40 ? player : null);
    for (const b of flock.list) assert(depthIn(solids, b.x, b.z, sheep.herd.body) < 0.03, `a sheep ${depthIn(solids, b.x, b.z, sheep.herd.body)} inside`);
  }
});
