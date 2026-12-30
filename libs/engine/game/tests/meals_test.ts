/** The meal leaves to the workshops what they wait for; wild plants come back where a post ran out. */
import { assert, assertEquals } from "@std/assert";
import { needsWhy } from "../people/needs.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed, WorldView } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const item = (id: string) => ({ ...raw.items[0], id, name: id });
const build = (id: string, more: Record<string, unknown>) => ({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more });
const rules = checkRules({
  ...raw,
  settings: { ...raw.settings, foods: ["root", "bread"] },
  items: [...raw.items, item("bread"), item("root")],
  launch: { seconds: 30, needs: [{ id: "bread", n: 3 }] },
  unlocks: [...raw.unlocks, { id: "meal", name: "Meal", text: "", cost: [{ id: "wood", n: 1 }], seconds: 3, effects: { fed: { item: "bread", bonus: 0.25 } } }],
  builds: [
    ...raw.builds,
    build("store", { role: "depot", capacity: 1000 }),
    build("oven", { role: "workshop", workshop: { in: [{ id: "bread", n: 1 }], out: [{ id: "stone", n: 1 }], seconds: 5, inCap: 4, outCap: 9 } }),
    build("pad", { role: "launchpad" }),
    build("woodcut", { role: "post", extractor: { item: "wood", perMin: 12, regrowPerMin: 4, need: 0, radius: 5 } }),
  ],
}).rules;

const put = (s: GameState, kind: string, x: number, y: number, more: Partial<Placed> = {}) => {
  const p: Placed = { id: s.nextId++, build: kind, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
  s.placed.push(p);
  return p;
};

/** A camp with 3 people, the meal research and these pieces in the reserve; one meal is eaten. */
function meal(store: { id: string; n: number }[], setUp: (s: GameState) => void = () => {}) {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  s.unlocks.push("meal");
  for (let x = 0; x <= 6; x++) s.paths[`${x},1`] = true;
  const depot = put(s, "store", 0, 0, { store });
  const oven = put(s, "oven", 6, 0);
  for (let i = 0; i < 3; i++) {
    s.citizens.push({ id: s.nextId++, name: "Ama", home: depot.id, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  }
  setUp(s);
  const after = reduce(s, { type: "tick", dt: 0.1 }, rules).state;
  const left = (id: string) => after.placed.find((p) => p.id === depot.id)!.store.find((x) => x.id === id)?.n ?? 0;
  return { after, oven, left };
}

Deno.test("meal: what the oven waits for is left, another food is eaten instead", () => {
  const { after, left } = meal([{ id: "bread", n: 5 }, { id: "root", n: 10 }]);
  assertEquals([left("bread"), left("root")], [4, 8]); // 4 bread kept for the oven, 1 bread + 2 roots eaten
  assert(after.fedUntil! > after.time);
  assertEquals(needsWhy(after).includes("famine"), false);
});

Deno.test("meal: in a real famine the village eats what was kept, and says so", () => {
  const { after, left } = meal([{ id: "bread", n: 4 }]);
  assertEquals(left("bread"), 1);
  assertEquals(needsWhy(after)[0], "famine");
});

Deno.test("meal: not enough food at all, nothing is eaten", () => {
  assertEquals(meal([{ id: "bread", n: 2 }]).left("bread"), 2);
});

Deno.test("meal: the food the launch pad waits for is left, until the rocket has gone", () => {
  const store = () => [{ id: "bread", n: 7 }, { id: "root", n: 10 }];
  // 4 bread kept for the oven and 3 for the pad: the meal is made of roots
  const waiting = meal(store(), (s) => void put(s, "pad", 2, 0));
  assertEquals([waiting.left("bread"), waiting.left("root")], [7, 7]);
  const gone = meal(store(), (s) => {
    put(s, "pad", 2, 0);
    s.ended = { time: 0, figures: { ages: {}, time: 0, made: 0, bestPerMin: 0, people: 0, buildings: 0, parts: 0, relics: 0, trades: 0, objectives: 0, handCrafts: 0 } };
  });
  assertEquals([gone.left("bread"), gone.left("root")], [4, 10]);
});

Deno.test("wild plants: a post that ran out gets one back now and then, never stops for good", () => {
  const tree = { x: 2, y: 2, sheet: "VoxTree", label: "vox_tree_oak" };
  const view: WorldView = { near: () => [tree] };
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const post = put(s, "woodcut", 0, 0, { empty: "plants_gone" });
  s.harvested["2,2"] = null;
  const at = () => s.placed.find((p) => p.id === post.id)!;
  const n = rules.harvest.find((h) => h.sheet === "VoxTree")!.gives!.n;
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t++) s = reduce(s, { type: "tick", dt: 1 }, rules, view).state;
  };
  wait(n * 15 - 2); // 4 pieces a minute: 15 s a piece
  assertEquals([s.harvested["2,2"], at().empty], [null, "plants_gone"]);
  wait(4);
  assertEquals(["2,2" in s.harvested, at().empty], [false, undefined]);
});
