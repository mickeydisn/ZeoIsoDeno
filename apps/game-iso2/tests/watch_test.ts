/** Watching the mayor: what his journal says, and a camera that never loses him. */
import { assert, assertEquals } from "@std/assert";
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import { type MayorSays, mayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { rules } from "../../../libs/engine/game/tests/cityMayor.ts";
import { journalOf } from "../web/js/ui/hud/mayorBlock.ts";
import { panOf } from "../web/js/ui/hud/watch.ts";

const says = (more: Partial<MayorSays> = {}): MayorSays => ({ mode: "auto", goal: true, aim: "Recherche le pont", action: "Récolter : 5 bois", over: "Le maire", line: "", next: "", doing: false, told: [], orders: [], log: { next: [], done: [{ text: "Tracer une rue", why: "" }], dropped: [] }, ...more });
const said = (v: MayorSays, goes: boolean | string = false) => journalOf(v, goes).map((p) => [p.name, p.list.map((t) => t.text)]);

Deno.test("journal: goal, what he is at or a long way, what is done; advising, the advice and no gesture", () => {
  assertEquals(said(says()), [["Objectif", ["Recherche le pont"]], ["En ce moment", ["Récolter : 5 bois"]], ["Fait", ["Tracer une rue"]]]);
  assertEquals(said(says(), true)[1], ["En ce moment", ["Se déplace"]]);
  assertEquals(said(says(), "La forge")[1], ["En ce moment", ["Se déplace vers : La forge"]]);
  assertEquals(said(says({ mode: "advice" }))[1], ["Conseil", ["Il réfléchit…"]]);
});

Deno.test("journal: no delivery among what he is at, what comes, what is done or given up", () => {
  assertEquals(said(says({ action: "Apporter à Forge : 5 bois", brings: true })).map(([name]) => name), ["Objectif", "Fait"]);
  const s = newGame(rules, { seed: 7 }), supply = { do: "supply" as const, item: "wood", n: 5 }, street = { do: "street" as const, n: 1 };
  s.mayor = { ...s.mayor!, mode: "advice", task: { ...supply, was: 0 }, next: [{ ...supply, n: 3 }, street, { ...supply, item: "stone" }], told: [{ ...street, was: 0 }, { ...supply, was: 0 }], dropped: [{ ...supply, was: 0 }, { ...street, was: 0 }] };
  const v = mayorSays(s, rules);
  assertEquals(v.brings, true);
  for (const list of [v.log.next, v.log.done, v.log.dropped]) assertEquals(list.map((t) => t.text), ["Tracer une rue"]);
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

Deno.test("from the sky: the arrows or the keys that walk move the view, as fast across as straight", () => {
  const pan = (...keys: string[]) => panOf(new Set(keys));
  assertEquals(pan(), { x: 0, y: 0 });
  assertEquals(pan("ArrowRight"), { x: 1, y: 0 });
  assertEquals(pan("KeyW", "ArrowUp"), { x: 0, y: -1 });
  assertEquals(pan("ArrowLeft", "ArrowRight"), { x: 0, y: 0 });
  const across = pan("ArrowLeft", "ArrowDown");
  assert(Math.abs(Math.hypot(across.x, across.y) - 1) < 1e-9 && pan("ArrowUp", "ShiftLeft").y < -1.5);
});
