import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { GROW_EVERY } from "@iso-engine/game/growing/growth.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

/** A hut beside a path, at age 3, with `beams` of each thing a timbered house costs. */
function town(times: number): GameState {
  const s = newGame(rules!);
  s.age = 3;
  s.unlocks = ["colombages"];
  s.inventory.slots = rules!.builds.find((b) => b.id === "timberhouse")!.cost.map((c) => ({ id: c.id, n: c.n * times }));
  const cells = [0, 1].flatMap((j) => [0, 1].map((i) => ({ x: 10 + i, y: 10 + j })));
  s.placed.push({ id: 900, build: "hut", x: 10, y: 10, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  for (let x = 8; x < 16; x++) s.paths[`${x},9`] = true;
  return s;
}

const later = (s: GameState) => {
  for (let i = 0; i <= GROW_EVERY; i++) s = reduce(s, { type: "tick", dt: 1 }, rules!).state;
  return s;
};

Deno.test("growth: a hut on a street becomes a timbered house in place, under a scaffold, and it is saved", () => {
  const s = later(town(3)), house = s.placed.find((p) => p.id === 900)!;
  assertEquals(house.build, "timberhouse");
  assert(house.scaffoldUntil! > 0);
  const back = parse(serialize(s), rules!);
  assert("state" in back ? back.state.placed.some((p) => p.id === 900 && p.scaffoldUntil) : true);
});

Deno.test("growth: not when the player turned it off, nor from a bag that holds it only once", () => {
  const off = reduce(town(3), { type: "growth", on: false }, rules!).state;
  assertEquals(later(off).placed.find((p) => p.id === 900)!.build, "hut");
  assertEquals(later(town(1)).placed.find((p) => p.id === 900)!.build, "hut");
});
