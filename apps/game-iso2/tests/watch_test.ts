/** Watching the mayor: what his card says, and a camera that never loses him. */
import { assert, assertEquals } from "@std/assert";
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import type { MayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { lineOf } from "../web/js/ui/hud/watch.ts";

const says = (more: Partial<MayorSays> = {}): MayorSays => ({ mode: "auto", goal: false, aim: "", action: "", over: "Le maire", line: "Il regarde.", next: "", doing: false, told: ["Tracer une rue"], orders: [], ...more });

Deno.test("card: his goal is never taken away; over it the task done, a long way, or what he is at", () => {
  const v = says({ aim: "Recherche le pont", action: "Récolter : 5 bois", told: ["Tracer une rue"] });
  assertEquals(lineOf(v, "", ""), { action: "Récolter : 5 bois", aim: "Recherche le pont", done: false });
  assertEquals(lineOf(v, "", "", true), { action: "Se déplace", aim: "Recherche le pont", done: false });
  assertEquals(lineOf(v, "", "", "Quartier d'habitation (âge 2)").action, "Se déplace vers : Quartier d'habitation (âge 2)");
  assertEquals(lineOf(v, "street", "", true), { action: "C'est fait : Tracer une rue", aim: "Recherche le pont", done: true });
  assertEquals(lineOf(v, "street", "street").done, false);
  const because = says({ action: "Récolter : 5 bois", why: "Un chantier attend." });
  assertEquals(lineOf(because, "", "").why, "Un chantier attend.", "he says why, at each gesture");
  assertEquals(lineOf(because, "", "", true).why, undefined);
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
