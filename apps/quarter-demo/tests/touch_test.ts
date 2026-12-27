/** The fingers on the map: move, zoom between two fingers, choose. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import { toLand } from "@iso-engine/iso/view.ts";
import { Touch } from "../web/js/touch.ts";

const win = { w: 390, h: 844 };
function hand() {
  const camera = new SceneCamera(), chosen: [number, number][] = [], held = { n: 0 };
  camera.lookAt(0, 0, 0);
  return { camera, chosen, held, touch: new Touch(camera, () => win, () => held.n++, (x, y) => chosen.push([x, y])) };
}

Deno.test("touch: a short touch chooses, even when the finger trembles; a long one or a move does not", () => {
  const { touch, chosen, camera, held } = hand(), view = camera.view;
  touch.down(1, 100, 200, 0), touch.move(1, 104, 203), touch.up(1, 120);
  assertEquals(chosen, [[100, 200]]);
  assertEquals([camera.view, held.n], [view, 0]);
  touch.down(1, 100, 200, 0), touch.up(1, 900);
  touch.down(1, 100, 200, 0), touch.move(1, 160, 200), touch.up(1, 100);
  assertEquals(chosen.length, 1);
  assert(held.n > 0);
});

Deno.test("touch: the land follows one finger", () => {
  const { touch, camera } = hand(), at = toLand(camera.view, win, 100, 200);
  touch.down(1, 100, 200, 0), touch.move(1, 180, 260);
  const now = toLand(camera.view, win, 180, 260);
  assertAlmostEquals(now.x, at.x, 1e-6), assertAlmostEquals(now.y, at.y, 1e-6);
});

Deno.test("touch: two fingers zoom round the point between them, and choose nothing", () => {
  const { touch, camera, chosen } = hand(), at = toLand(camera.view, win, 200, 300);
  touch.down(1, 150, 300, 0), touch.down(2, 250, 300, 10);
  touch.move(1, 125, 300), touch.move(2, 275, 300);
  assertAlmostEquals(camera.view.zoom, 1.5, 1e-6);
  const now = toLand(camera.view, win, 200, 300);
  assertAlmostEquals(now.x, at.x, 1e-6), assertAlmostEquals(now.y, at.y, 1e-6);
  touch.up(1, 50), touch.up(2, 60);
  assertEquals(chosen, []);
});

Deno.test("touch: on a phone two fingers move the land and never zoom it", () => {
  const camera = new SceneCamera();
  camera.lookAt(0, 0, 0);
  const touch = new Touch(camera, () => win, () => {}, () => {}, true), { zoom, x } = camera.view;
  touch.down(1, 100, 400, 0), touch.down(2, 200, 400, 0);
  touch.move(1, 60, 400), touch.move(2, 300, 420), touch.wheel(2, 100, 100);
  assertEquals(camera.view.zoom, zoom);
  assert(camera.view.x !== x);
});
