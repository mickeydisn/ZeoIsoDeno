/** The picture of the Demo Dungeon: the view is the game's, and the player looks where it goes. */
import { assert, assertAlmostEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { projectModel } from "@iso-engine/asset/voxelEnv/render.ts";
import { Player } from "../web/js/player.ts";
import { aimCamera } from "../web/js/scene.ts";
import { startDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { Behind, SIGHT } from "../web/js/behind.ts";
import { packStep } from "../web/js/pack.ts";
import { levelAt } from "../web/js/walk.ts";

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

Deno.test("behind the player: packed whole there are faces on all sides, ahead is where one looks, and only a hand changes the height and the zoom", () => {
  const g = startDungeon("camp", 3, "rough"), fixed = packStep(g).packed, whole = packStep(g, undefined, true).packed;
  assert(whole.index.length > fixed.index.length * 1.4, "the backs are there");
  const sight = { ...SIGHT }, b = new Behind(whole, sight), { x, y } = whole.start, look = new THREE.Vector3(x, y, Math.max(0, levelAt(whole.grid, x, y)) * 0.32 + 0.45);
  b.update(1 / 60, look, 0), b.aim(look, 1, [0, 0]);
  assert(b.camera.position.y < y - 2 && b.camera.position.z > 1, "behind it and above, before the gate");
  const [ax, ay] = b.way(0, 1), [rx, ry] = b.way(1, 0);
  assertAlmostEquals(ax, 0, 1e-6), assertAlmostEquals(ay, 1, 1e-6), assertAlmostEquals(rx, 1, 1e-6), assertAlmostEquals(ry, 0, 1e-6);
  // turned to the right, it goes to the right
  b.turn(100);
  assert(b.way(0, 1)[0] > 0.4);
  // wherever one is and turns, it is as high and as far
  const { grid } = whole, p = b.camera.position, step = Math.ceil(grid.solid.length / 60);
  for (let i = 0; i < grid.solid.length; i += step) {
    const at = new THREE.Vector3(grid.x + i % grid.w + 0.5, grid.y + Math.floor(i / grid.w) + 0.5, grid.level[i] * 0.32 + 0.45);
    b.turn(80), b.update(1 / 30, at, i % 3 - 1), b.aim(at, 1, [0, 0]);
    const over = at.clone().setZ(at.z + 0.5);
    assertAlmostEquals(p.distanceTo(over), SIGHT.far, 1e-6), assertAlmostEquals(p.z - over.z, Math.sin(SIGHT.pitch) * SIGHT.far, 1e-6);
  }
  assert(sight.pitch === SIGHT.pitch && sight.far === SIGHT.far);
  b.tilt(50), b.zoom(2);
  assert(sight.pitch > SIGHT.pitch && sight.far < SIGHT.far, "a hand changes them");
  // the button turns to the right, faster than going there does
  const turned = (spin: number, aside: number) => { const [x, y] = b.way(0, 1); b.spin = spin, b.update(0.1, look, aside); const [u, v] = b.way(0, 1); return Math.atan2(u * y - v * x, u * x + v * y); };
  b.update(1, look, 0);
  assert(turned(1, 0) > turned(0, 1) && turned(0, 1) > 0.08);
  // the thumb on the blow: 15 degrees more or less, softly, then back to the height that was chosen
  const high = () => { b.aim(look, 1, [0, 0]); return Math.asin((p.z - look.z - 0.5) / sight.far) * 180 / Math.PI; }, chosen = high(), nods = (nod: number, n: number) => { b.nod = nod; for (let i = 0; i < n; i++) b.update(1 / 60, look, 0); return high() - chosen; };
  b.spin = 0;
  assert(nods(1, 6) < 6, "softly");
  assertAlmostEquals(nods(1, 240), 15, 0.1), assertAlmostEquals(nods(-1, 240), -15, 0.1), assertAlmostEquals(nods(0, 240), 0, 0.1);
  // a blow: it turns to the one that was touched, softly, also when the next blow touches another
  b.spin = 0;
  const ahead = (n: number) => { const a = b.heading + n; return { x: look.x + 2 * Math.cos(a), y: look.y + 2 * Math.sin(a) }; }, first = ahead(1.5), then = ahead(-0.6);
  let was = b.heading, pace = 0;
  const turns = (n: number) => { for (let i = 0; i < n; i++) { b.update(1 / 60, look, 0); const now = (b.heading - was) * 60; assert(Math.abs(now - pace) < 1, "no jerk"), was = b.heading, pace = now; } };
  b.leads(first), turns(15), b.leads(first), turns(50);
  assertAlmostEquals(Math.cos(b.heading - Math.atan2(first.y - look.y, first.x - look.x)), 1, 0.03);
  b.leads(first), turns(5), b.leads(then), turns(54);
  assertAlmostEquals(Math.cos(b.heading - Math.atan2(then.y - look.y, then.x - look.x)), 1, 0.03);
  b.dispose();
});
