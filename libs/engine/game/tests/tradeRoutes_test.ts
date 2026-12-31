// deno test -A --no-check --reporter=dot libs/engine/game/tests/tradeRoutes_test.ts
import { assert, assertEquals } from "jsr:@std/assert";
import type { Ctx } from "../ctx.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import { dealKey } from "../trade/deals.ts";
import { outpostView } from "../trade/outposts.ts";
import { asked, stepTrade, tradersAt } from "../trade/routes.ts";
import type { Action, Citizen, GameState, Placed, Rules, WorldView } from "../types.ts";
import { game, rules as base } from "./helpers.ts";

const want = { id: "wood", n: 4 }, give = { id: "stone", n: 6 };
const def = { id: "folk", name: "Voisins", age: 1, biome: "forest", distance: [1, 1] as [number, number], text: "", exchanges: [{ want, give }], road: [{ id: "wood", n: 2 }], trust: 3 };
const deal = dealKey(def.exchanges[0]);
const rules: Rules = {
  ...base,
  neighbours: [def],
  settings: { ...base.settings, trade: { stacks: 1, most: 4, postMost: 6, rankMore: 0.1, craftMore: 0.1, speed: 2, stay: 10, growFrom: 3, grow: [], railRest: 600 } },
  builds: [...base.builds, { ...base.builds.find((b) => b.role === "depot")!, id: "bigpile", capacity: 1000 }, { ...base.builds.find((b) => b.role === "depot")!, id: "tradepost", name: "Comptoir", role: "trade" }],
};
const view: WorldView = { tradeAt: () => ({ x: 30, y: 0 }), water: () => [] };

const building = (id: number, build: string, x: number, store: { id: string; n: number }[] = []): Placed => ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store, input: [], worker: null, supply: null });

/** A reserve, a trading post beside it, and one merchant at the counter. */
function town(wanted: number): GameState {
  const s = game();
  s.placed = [building(1, "bigpile", 0, [{ id: want.id, n: wanted }]), building(2, "tradepost", 0)];
  s.placed[1].y = 2, s.placed[1].cells = [{ x: 0, y: 2 }];
  s.citizens = [{ id: 9, job: 2, phase: "work", x: 0, y: 2 } as Citizen];
  s.paths = { "0,1": "earth" };
  s.nextId = 10;
  return s;
}
const act = (s: GameState, a: Action, r: Rules = rules) => reduce(s, a, r, view);
const set = (s: GameState, key: string, limit?: number, keep?: number, r = rules) => act(s, { type: "setDeal", village: def.id, deal: key, on: true, limit, keep }, r).state;
const open = (s: GameState, limit?: number) => act(set(s, deal, limit), { type: "tradeRoute", id: 2, village: def.id, workers: 1 });
const linked = (s: GameState) => {
  for (let x = 0; x <= 28; x++) s.paths[`${x},1`] = "earth";
  s.tradeRoads = { [def.id]: { work: 0, nodes: [] } };
  return s;
};
/** `seconds` of trade alone, the citizens left where they are. */
function trade(s: GameState, seconds: number, r: Rules = rules): GameState {
  const c: Ctx = { s: structuredClone(s), rules: r, events: [], view };
  for (let i = 0; i < seconds; i++) c.s.time += 1, stepTrade(c, 1);
  return c.s;
}
const held = (s: GameState, item: string) => s.placed[0].store.find((x) => x.id === item)?.n ?? 0;

Deno.test("no route without a path, and a road can be traced to make one", () => {
  const s = town(100);
  s.age = def.age;
  assertEquals(open(s).events.find((e) => e.type === "refused")?.type, "refused");
  const traced = act(s, { type: "openRoute", id: def.id });
  assert(traced.events.some((e) => e.type === "roadTraced"), JSON.stringify(traced.events));
});

Deno.test("a trip takes what the village wants and brings its goods back, and the save keeps it", () => {
  const s = linked(town(100));
  s.age = def.age;
  const away = trade(open(s).state, 2);
  assertEquals(held(away, want.id), 100 - want.n);
  assertEquals(held(away, give.id), 0);
  assertEquals(asked(away.placed[1]), 1);
  assertEquals(tradersAt(away, rules, view).length, 1);
  assertEquals(parse(serialize(away)).state!.placed[1].trade, away.placed[1].trade);
  const back = trade(away, away.placed[1].trade![0].trips![0].back - away.time);
  assert(held(back, give.id) >= give.n);
});

Deno.test("the merchant waits at the limit of the goods and above the guard of what is wanted", () => {
  const s = linked(town(100));
  s.age = def.age;
  const full = trade(open(s, 0).state, 5);
  assertEquals(outpostView(full, rules, def.id, view, 2)!.why?.code, "trade_full_limit");
  const poor = linked(town(want.n + 59));
  poor.age = def.age;
  const waiting = trade(open(poor).state, 5);
  assertEquals(held(waiting, want.id), want.n + 59);
  assertEquals(outpostView(waiting, rules, def.id, view, 2)!.why?.code, "trade_no_wants");
});

Deno.test("the route is paid once, and its road laid", () => {
  const s = town(100);
  s.age = def.age;
  const paid = act(s, { type: "openRoute", id: def.id }).state;
  assertEquals(held(paid, "wood"), 100 - def.road[0].n);
  assert(paid.tradeRoads![def.id].work > 0);
  const again = act(paid, { type: "openRoute", id: def.id });
  assert(again.events.some((e) => e.type === "refused"));
  assertEquals(held(again.state, "wood"), 100 - def.road[0].n);
});

Deno.test("the merchant takes the exchanges in turn, and stops at what is kept and at the limit", () => {
  const second = { want, give: { id: "plank", n: 3 } };
  const two: Rules = { ...rules, neighbours: [{ ...def, exchanges: [def.exchanges[0], second] }] };
  const s = linked(town(100));
  s.age = def.age;
  // three trips before the wood kept, room for one of stone only
  let t = set(set(s, deal, give.n, 100 - 3 * want.n, two), dealKey(second), undefined, 100 - 3 * want.n, two);
  t = act(t, { type: "tradeRoute", id: 2, village: def.id, workers: 1 }, two).state;
  const seen: string[] = [];
  for (let i = 0; i < 600; i++) {
    t = trade(t, 1, two);
    for (const trip of t.placed[1].trade![0].trips ?? []) if (trip.out === t.time) seen.push(trip.deal!);
  }
  assertEquals(seen, [deal, dealKey(second), dealKey(second)]);
  assertEquals([held(t, want.id), held(t, give.id), held(t, "plank")], [100 - 3 * want.n, give.n, 2 * second.give.n]);
});
