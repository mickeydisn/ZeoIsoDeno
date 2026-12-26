/** What the next age asks for, on the real rules: its monument, the researches, the materials, the placing. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { ageGoal, goalBuild, researchesFor } from "../ageGoal.ts";
import { buildOn } from "../building.ts";
import { add } from "../inventory.ts";
import { checkRules } from "../rules.ts";
import { ancestorsOf } from "../research.ts";
import { newGame } from "../state.ts";
import type { GameState, Placed } from "../types.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

const game = (age = 1): GameState => ({ ...newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), age });

function put(s: GameState, id: number, build: string, x: number, more: Partial<Placed> = {}): Placed {
  const p: Placed = { id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
  s.placed.push(p);
  return p;
}

function bag(s: GameState, items: Record<string, number>): void {
  s.inventory.size = 40;
  for (const [id, n] of Object.entries(items)) s.inventory = add(s.inventory, rules.items, id, n).inv;
}

const item = (s: GameState, id: string) => ageGoal(s, rules)!.resources.find((x) => x.id === id)!;

Deno.test("ages 1 to 4: the monument of the next age, its whole cost and the researches in a good order", () => {
  const monuments = ["totem", "hall", "belfry", "observatory"];
  monuments.forEach((id, i) => {
    const s = game(i + 1), g = ageGoal(s, rules)!, def = rules.builds.find((b) => b.id === id)!;
    assertEquals([g.monument.id, g.age], [id, i + 2]);
    assertEquals(g.name, rules.ages.find((a) => a.id === i + 2)!.name);
    assertEquals(g.resources.map((x) => [x.id, x.need]).sort(), def.cost.map((c) => [c.id, c.n]).sort());
    assert(g.resources.every((x) => x.have === 0 && x.from), `${id}: every missing one says where it comes from`);
    const opener = rules.unlocks.find((u) => !u.start && u.effects.builds?.includes(id)); // the totem is known from the start
    assertEquals(g.researches.at(-1)?.id, opener?.id);
    if (!opener) return;
    // only what is required, each after what it needs
    const ids = g.researches.map((r) => r.id), before = ancestorsOf(rules, opener);
    assert(ids.slice(0, -1).every((x) => before.has(x)), id);
    ids.forEach((x, k) => (rules.unlocks.find((u) => u.id === x)!.needs ?? []).forEach((n) => assert(ids.indexOf(n) < k, `${n} before ${x}`)));
  });
});

Deno.test("needsAny: nothing more once one is there, else one way only, the one already taken", () => {
  const u = rules.unlocks.find((x) => x.id === "cour_artisans")!, s = game(9);
  const ids = (x: typeof u) => researchesFor(s, rules, x).map((r) => r.id);
  // a carpenter needs no research: the yard asks for no other
  assert(!ids(u).includes("tissage") && !ids(u).includes("four_briques"));
  const two = { ...u, needsBuilds: ["loom", "kiln"], needsAny: true as const };
  assert(ids(two).includes("tissage") !== ids(two).includes("four_briques"));
  s.research = { unlock: "four_briques", fed: {}, acc: 0 };
  assert(ids(two).includes("four_briques") && !ids(two).includes("tissage"));
});

Deno.test("age 1: the totem waits for a fire, then for its first stage in the bag", () => {
  const s = game();
  assertEquals(ageGoal(s, rules)!.monument.place.why, { code: "near" });
  put(s, 1, "campfire", 0);
  assertEquals(ageGoal(s, rules)!.monument.place.why?.code, "bag");
  bag(s, { wood: 8, stone: 10 });
  assertEquals(ageGoal(s, rules)!.monument.place, { ok: true });
  assertEquals([item(s, "wood").have, item(s, "wood").need], [8, 28]);
});

Deno.test("age 2: the hall is closed until its research, with the states of the researches", () => {
  const s = game(2), g = ageGoal(s, rules)!;
  assertEquals([g.monument.state, g.monument.place.why?.code], ["closed", "closed"]);
  const first = g.researches.find((r) => r.state === "startable");
  assert(first);
  s.research = { unlock: first.id, fed: {}, acc: 0 };
  s.studies = [g.researches.at(-1)!.id];
  const after = ageGoal(s, rules)!.researches;
  assertEquals(after.find((r) => r.id === first.id)!.state, "running");
  assertEquals([after.at(-1)!.state, after.at(-1)!.line], ["line", 1]);
  s.research = null;
  s.studies = [];
  s.unlocks = g.researches.map((r) => r.id);
  assert(ageGoal(s, rules)!.researches.every((r) => r.state === "done"));
  assertEquals(ageGoal(s, rules)!.monument.state, "ready");
});

Deno.test("a placed monument: what is paid counts, then the bag and the stocks near it only", () => {
  const s = game();
  put(s, 1, "totem", 0, { stage: 2, progress: 0.4, built: false });
  const depot = rules.builds.find((b) => b.role === "depot")!.id;
  put(s, 2, depot, 10, { store: [{ id: "wood", n: 5 }] });
  put(s, 3, depot, 100, { store: [{ id: "wood", n: 50 }] });
  bag(s, { wood: 1 });
  const g = ageGoal(s, rules)!;
  assertEquals(g.monument.stage, { n: 2, of: 3, progress: 0.4, waiting: false });
  // stages 1 and 2 are paid (8 and 12), then 1 in the bag and 5 near
  assertEquals([item(s, "wood").have, item(s, "wood").far], [26, 50]);
  assertEquals(item(s, "stone").have, 10);
});

Deno.test("nothing after the end", () => {
  assertEquals(ageGoal({ ...game(9), ended: { time: 1, figures: {} } } as unknown as GameState, rules), null);
  assertEquals(ageGoal(game(9), rules)?.age, null);
});

Deno.test("an age of two monuments comes when both stand, in either order", () => {
  for (const order of [["lighthouse", "greatforge"], ["greatforge", "lighthouse"]]) {
    const s = game(5);
    for (const [i, id] of order.entries()) {
      assertEquals(goalBuild(s, rules)!.ageUp, 6);
      const p = { id: 800 + i, build: id, x: i * 20, y: 0, r: 0 as const, cells: [{ x: i * 20, y: 0 }], progress: 0.999999, built: false, store: [], input: [], worker: null, supply: null };
      s.placed.push(p);
      buildOn({ s, rules, events: [] } as unknown as Parameters<typeof buildOn>[0], p, rules.builds.find((b) => b.id === id)!, 9999);
      assertEquals([p.built, s.age], [true, i ? 6 : 5], order.join(" then "));
      if (!i) assertEquals(goalBuild(s, rules)!.id, order[1]);
    }
  }
});
