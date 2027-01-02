/** Wild and planted trees on the real rules: a wild one is gone once cut, its seeds come with their research, a planted one grows back. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const oak = { x: 1, y: 0, sheet: "VoxTree", label: "vox_tree_oak" };

/** Cuts the tree at (1, 0) by hand, gesture after gesture, until it falls. */
function cut(s: GameState): GameState {
  for (let i = 0; i < 20 && s.harvested["1,0"] === undefined; i++) {
    s = reduce(s, { type: "harvest", ...oak }, rules).state;
    s = reduce(s, { type: "tick", dt: rules.settings.gestureSeconds }, rules).state;
  }
  return s;
}

const game = (more: Partial<GameState> = {}): GameState => ({ ...newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -90, y: 0 } }), ...more });

Deno.test("trees: a wild one does not grow back and gives no seed before its research", () => {
  const s = cut(game());
  assertEquals(s.harvested["1,0"], null);
  assertEquals(count(s.inventory, "seed_tree"), 0);
});

Deno.test("trees: with the research of the seeds a cut tree leaves one, and a planted tree grows back", () => {
  const s = cut(game({ unlocks: ["graines"], planted: { "1,0": { t: 0, sheet: oak.sheet, label: oak.label } } }));
  assert(typeof s.harvested["1,0"] === "number", `${s.harvested["1,0"]}`);
  assert(count(s.inventory, "seed_tree") > 0, "a seed");
});
