/** Watching the mayor: what his card says, and a camera that never loses him. */
import { assert, assertEquals } from "@std/assert";
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import type { MayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { lineOf } from "../web/js/ui/hud/watch.ts";

const says = (more: Partial<MayorSays> = {}): MayorSays => ({ mode: "auto", over: "Le maire", line: "Il regarde.", next: "", doing: false, told: ["Tracer une rue"], orders: [], ...more });

Deno.test("card: a task done is said once, then what he is at, then where he walks", () => {
  assertEquals(lineOf(says(), "b", "a"), { over: "C'est fait", line: "Tracer une rue", why: "", done: true });
  assertEquals(lineOf(says(), "b", "b").line, "Il regarde.");
  assertEquals(lineOf(says(), "b", "b", true).over, "Il va voir sur place");
  assertEquals(lineOf(says({ line: "Construire", task: { text: "Construire", why: "Il faut des lits." } as MayorSays["task"], next: "Il faut des lits." }), "b", "b", true).why, "Il faut des lits.");
});

Deno.test("camera: gentle to set off, and close to him even in a game eight times faster", () => {
  const camera = new SceneCamera(), win = { w: 1600, h: 900 } as Parameters<SceneCamera["step"]>[1];
  camera.follow(0, 0, 0);
  camera.watch(true);
  let x = 60;
  camera.follow(x, 0, 0);
  camera.step(1 / 60, win);
  assert(camera.view.x < 1, "no jump");
  for (let i = 0; i < 300; i++) x += 72 / 60, camera.follow(x, 0, 0), camera.step(1 / 60, win);
  assert(x - camera.view.x < 7, `${x - camera.view.x}`);
});
