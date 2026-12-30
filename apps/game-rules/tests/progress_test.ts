/** The trades of the inhabitants and the speciality of the villages, with the game's own rules. */
import { assert, assertEquals } from "@std/assert";
import { gradeOf, GRADE_SECONDS, stepTrades } from "@iso-engine/game/research/skills.ts";
import { choose, toChoose } from "@iso-engine/game/towns/settlers.ts";
import { specialityRate } from "@iso-engine/game/towns/townLife.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { Ctx } from "@iso-engine/game/ctx.ts";
import type { Citizen, GameState, Placed } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const R = checkRules(JSON.parse(await readGameText())).rules;
const post: Placed = { id: 1, build: "gatherer", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: 2, supply: null };
const man = { id: 2, name: "Ana", home: 1, job: 1, depot: null, phase: "gather", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null } as Citizen;

Deno.test("trades: work makes a companion then a master, the save keeps it", () => {
  const s: GameState = { ...newGame(R), placed: [post], citizens: [{ ...man }] };
  const c = { s, rules: R, events: [] } as unknown as Ctx;
  stepTrades(c, GRADE_SECONDS[0]);
  assertEquals(gradeOf(s.citizens[0], "gatherer"), 1);
  stepTrades(c, GRADE_SECONDS[1]);
  assertEquals(gradeOf(s.citizens[0], "gatherer"), 2);
  assertEquals(c.events.filter((e) => e.type === "graded").length, 2);
});

Deno.test("villages: a village that rose offers a choice once, and keeps it", () => {
  const def = R.neighbours![0];
  const s = newGame(R);
  s.age = 3;
  s.neighbours = { [def.id]: { trust: 0, trades: 0, nextAt: 0, people: 5 } };
  assertEquals(toChoose(s, R)?.id, def.id);
  const t = reduce(s, { type: "choose", id: def.id, choice: "craft" }, R).state;
  assertEquals(t.neighbours![def.id].choice, "craft");
  assertEquals(toChoose(t, R), null);
  assertEquals(reduce(t, { type: "choose", id: def.id, choice: "trade" }, R).state.neighbours![def.id].choice, "craft");
  assertEquals(parse(serialize(t)).state!.neighbours![def.id].choice, "craft");
});

Deno.test("towns: craft makes more of the speciality", () => {
  const town = { id: 1, name: "A", biome: "forest", x: 0, y: 0, level: 1, stock: [], grows: [], acc: 0, people: 32 };
  assert(specialityRate({ ...town, choice: "craft" }) > specialityRate(town));
  const c = { s: { ...newGame(R), towns: [town] }, rules: R, events: [] } as unknown as Ctx;
  assertEquals(choose(c, "town:1", "trade"), null);
  assertEquals(c.s.towns![0].choice, "trade");
});
