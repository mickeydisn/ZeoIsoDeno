/** The living city: ranks, kinds, order. The fixture rules have no Paris: the state is written by hand. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { askState, cityBoost, knowledgeRate, stepCity } from "../towns/city.ts";
import { lacks, peopleByKind } from "../towns/cityNeeds.ts";
import { parse, serialize } from "../saves/save.ts";
import { quarterAt } from "../quarters/quarters.ts";
import { act, game, give, pass, rules } from "./helpers.ts";
import type { Ctx } from "../ctx.ts";
import { settleBeds } from "../people/dwellers.ts";
import type { BuildDef, GameState, Placed, Rules } from "../types.ts";

const home = (id: number, build: string, x: number): Placed => ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });

const withHome = (id: string, set: Partial<BuildDef>): Rules => ({ ...rules, builds: [...rules.builds, { ...rules.builds.find((b) => b.id === "hut")!, id, ...set }] });

function hamlet(): GameState {
  const s = give(game(), { wood: 20 });
  s.placed = [home(1, "hut", 0), home(2, "campfire", 2)];
  s.nextId = 3;
  s.citizens = [1, 2, 3, 4].map((id) => ({ id, name: `c${id}`, home: 1, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0 } as unknown as GameState["citizens"][number]));
  return s;
}

Deno.test("city: a hamlet is won, told once, and never lost", () => {
  const first = pass(hamlet(), 2);
  assertEquals(first.state.city?.rank, 1);
  assertEquals(first.events.filter((e) => e.type === "rankUp").length, 1);
  const s = structuredClone(first.state);
  s.citizens = s.citizens.slice(0, 1);
  s.inventory.slots = [];
  assertEquals(pass(s, 2).state.city?.rank, 1);
});

Deno.test("city: a camp with nothing keeps no city", () => {
  assertEquals(pass(game(), 3).state.city, undefined);
});

Deno.test("city: the kinds come from the home, and a lack only puts the bonus to sleep", () => {
  const s = hamlet();
  s.placed.push(home(3, "townblock", 5));
  s.citizens[0].home = 3;
  // the fixture has no block: one made like its hut
  const rules = withHome("townblock", { houses: 16, dweller: "townsman" });
  settleBeds(s, rules);
  assertEquals(peopleByKind(s), { villager: 3, craftsman: 0, townsman: 1 });
  assert(lacks(s, rules, "townsman").includes("un lieu de savoir"));
  s.city = { rank: 0, know: 0, done: 0, next: 0 };
  assertEquals(knowledgeRate(s, rules), 0);
  assertEquals(cityBoost(s, rules, s.placed[0]), 0);
});

Deno.test("city: inhabitants move up into a better home, one a second; bread counts once baked", () => {
  const s = hamlet();
  s.placed.push(home(3, "timberhouse", 5));
  const more = withHome("timberhouse", { houses: 5, dweller: "craftsman" });
  stepCity({ s, rules: more, events: [] } as unknown as Ctx, 1.1);
  assertEquals(peopleByKind(s).craftsman, 1);
  s.stats.produced.bread = 20;
  assertEquals(askState(s, rules, { made: "bread", n: 20, text: "" }), { have: 20, need: 20 });
});

Deno.test("city: an order is answered from the bag, or refused", () => {
  const s = give(game(), { plank: 20 });
  s.city = { rank: 3, know: 0, done: 0, next: 0, order: 0 };
  const given = act(s, { type: "city", give: true }).state.city!;
  assertEquals([given.order, given.done, given.know], [undefined, 1, 2]);
  assertEquals(act(s, { type: "city", give: false }).state.city!.know, 0);
  assertEquals(act(game(), { type: "city", give: true }).events[0].type, "refused");
});

Deno.test("city: the save keeps it, an old save has none", () => {
  const s = hamlet();
  s.city = { rank: 2, know: 1, done: 3, next: 50, order: 1 };
  assertEquals(parse(serialize(s)).state!.city, s.city);
  assertEquals(parse(serialize(hamlet())).state!.city, undefined);
});

Deno.test("city: the quarter comes from what is around, and smoke wins", () => {
  const s = hamlet(), at = [{ x: 4, y: 0 }];
  // the fixture has none of the buildings that make a quarter: three made like its hut, with their tags
  const hut = rules.builds.find((b) => b.id === "hut")!, of = (id: string, ...tags: BuildDef["tags"] & {}) => ({ ...hut, id, tags });
  const town: Rules = { ...rules, builds: [...rules.builds, of("jardin", "garden"), of("kiosk", "market", "fountain"), of("forge", "smoke")] };
  assertEquals(quarterAt(s, town, at), null);
  s.placed.push(home(3, "jardin", 6));
  assertEquals(quarterAt(s, town, at), "gardens");
  assertEquals(quarterAt(s, town, at, undefined, true), "water");
  s.placed.push(home(4, "kiosk", 7));
  assertEquals(quarterAt(s, town, at), "market");
  s.placed.push(home(5, "forge", 8));
  assertEquals(quarterAt(s, town, at), "smoke");
});

Deno.test("city: a new rank brings a newcomer at once and the next order half a minute later", () => {
  const s = hamlet();
  s.arrivalAt = 999;
  s.city = { rank: 0, know: 0, done: 0, next: 999 };
  s.time = 10;
  stepCity({ s, rules, events: [] } as unknown as Ctx, 1.1);
  assertEquals([s.city!.rank, s.arrivalAt, s.city!.next], [1, 10, 40]);
});
