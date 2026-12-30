/** What a chain gives besides its main piece never fills the village: seeds stop at `most`, and a reserve set to other things stays free of them. */
import { assert, assertEquals } from "@std/assert";
import { seedsOf } from "@iso-engine/game/day/nourriture.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Ctx } from "@iso-engine/game/ctx.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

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

Deno.test("a workshop switched off: the carriers still fetch what it made and the by-product on its heap", () => {
  const at = (id: number, build: string, x: number, more: Partial<Placed> = {}): Placed => ({ ...pile(id), build, x, cells: [{ x, y: 0 }], ...more });
  const s = newGame(rules, { seed: 1 });
  s.age = 5;
  s.placed = [
    at(1, "campfire", 0),
    at(2, "hut", 2),
    at(3, "relay", 4),
    at(4, "woodpile", 6),
    at(5, "kiln", 8, { conf: { off: true }, store: [{ id: "brick", n: 2 }], by: [{ id: "ash", n: 5 }] }),
    at(6, "orchard", 10),
  ];
  s.nextId = 7;
  for (let x = 0; x <= 10; x++) s.paths[`${x},1`] = "earth" as never;
  let now = s;
  for (let t = 0; t < 400; t++) now = reduce(now, { type: "tick", dt: 1 }, rules).state;
  const kiln = now.placed.find((p) => p.id === 5)!;
  assertEquals(kiln.store, []);
  assert((kiln.by ?? []).every((x) => x.n < 5), "the ash went to the orchard");
  assertEquals(now.placed.find((p) => p.id === 4)!.store.find((x) => x.id === "brick")?.n, 2);
});
