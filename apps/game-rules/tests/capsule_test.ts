/**
 * Le départ « comme Factorio » : une capsule écrasée à côté du joueur, rien d'autre autour.
 * On la fouille (tenir la touche près d'elle), elle disparaît et le sac prend ses pièces.
 *
 *   deno test -A apps/game-rules/tests/capsule_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { holds } from "@iso-engine/game/goals/objectives.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules: R } = checkRules(JSON.parse(await readGameText()));

Deno.test("capsule : un nouveau départ a la capsule, un sac vide, aucun bâtiment, aucun outil", () => {
  const s = newGame(R, { seed: 1, start: { x: 0, y: 0 }, wreck: true });
  assertEquals(s.placed.map((p) => [p.build, p.built]), [["capsule", false]]);
  assertEquals(s.inventory.slots, []);
  assertEquals(s.tools, []);
  // sans l'option (les tests, les anciennes parties) : rien autour
  assertEquals(newGame(R, { seed: 1, start: { x: 0, y: 0 } }).placed, []);
});

Deno.test("capsule : la fouiller donne les pièces et la fait disparaître ; on ne peut pas la démonter", () => {
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 }, wreck: true });
  const id = s.placed[0].id;
  assertEquals(reduce(s, { type: "dismantle", id }, R).state.placed.length, 1);
  assert(!holds({ type: "salvaged", build: "capsule" }, s, R));
  s = reduce(s, { type: "work", id, dt: 4 }, R).state; // à moitié
  assertEquals(s.placed.length, 1);
  s = reduce(s, { type: "work", id, dt: 5 }, R).state;
  assertEquals(s.placed.length, 0);
  assertEquals([count(s.inventory, "nail"), count(s.inventory, "rope"), count(s.inventory, "torch"), count(s.inventory, "bread")], [4, 2, 2, 3]);
  assert(holds({ type: "salvaged", build: "capsule" }, s, R));
});

Deno.test("capsule : un sac trop plein refuse la fouille sans rien perdre ; une ancienne partie n'attend pas de capsule", () => {
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 }, wreck: true });
  s.inventory.size = 1;
  const r = reduce(s, { type: "work", id: s.placed[0].id, dt: 99 }, R);
  assertEquals(r.state.placed.length, 1);
  assert(r.events.some((e) => e.type === "refused"));
  const old = newGame(R, { seed: 1, start: { x: 0, y: 0 } });
  assert(holds({ type: "salvaged", build: "capsule" }, old, R));
});
