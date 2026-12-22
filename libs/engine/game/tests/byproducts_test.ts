/** What a chain gives besides its main piece never fills the village: seeds stop at `most`, and a reserve set to other things stays free of them. */
import { assert, assertEquals } from "@std/assert";
import { seedsOf } from "../nourriture.ts";
import { checkRules } from "../rules.ts";
import { newGame } from "../state.ts";
import type { Ctx } from "../ctx.ts";
import type { Placed } from "../types.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const tree = rules.harvest.find((h) => h.sheet === "VoxTree" && h.bonus)!;
const pile = (id: number, only?: string[]): Placed => ({ id, build: "woodpile", x: id * 3, y: 0, r: 0, cells: [{ x: id * 3, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(only ? { conf: { only } } : {}) });
const camp = (...placed: Placed[]): Ctx => ({ s: { ...newGame(rules), unlocks: ["graines"], placed }, rules, events: [] });
const seeds = (c: Ctx) => c.s.placed.map((p) => p.store.find((x) => x.id === "seed_tree")?.n ?? 0);

Deno.test("the seeds of the cut trees stop at the number of the rules for the whole village", () => {
  const most = tree.bonus!.most!;
  assert(most >= 10 && most <= 30, `${most} seeds`);
  const c = camp(pile(1), pile(2));
  for (let i = 0; i < most * 3; i++) seedsOf(c, tree);
  assertEquals(seeds(c), [most, 0]);
});

Deno.test("a reserve set to take other things gets no seed", () => {
  const c = camp(pile(1, ["wood"]), pile(2));
  seedsOf(c, tree);
  assertEquals(seeds(c), [0, 1]);
});

Deno.test("every bonus of a plant has a limit in the real rules", () => {
  assertEquals(rules.harvest.filter((h) => h.bonus && h.bonus.most === undefined).map((h) => `${h.sheet} ${h.label ?? ""}`), []);
});
