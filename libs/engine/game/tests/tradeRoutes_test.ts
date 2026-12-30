// deno test -A --no-check --reporter=dot libs/engine/game/tests/tradeRoutes_test.ts
import { assert, assertEquals } from "jsr:@std/assert";
import type { Ctx } from "../ctx.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import { asked, stepTrade, tradersAt, tradeViews } from "../trade/routes.ts";
import type { Action, Citizen, GameState, Placed, Rules, WorldView } from "../types.ts";
import { game, rules as base } from "./helpers.ts";

const want = { id: "wood", n: 4 }, give = { id: "stone", n: 6 };
const def = { id: "folk", name: "Voisins", age: 1, biome: "forest", distance: [1, 1] as [number, number], text: "", wants: [want], gives: [give], trust: 3 };
const rules: Rules = {
  ...base,
  neighbours: [def],
  settings: { ...base.settings, trade: { keep: 20, most: 4, postMost: 6, speed: 2, stay: 10 } },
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
const act = (s: GameState, a: Action) => reduce(s, a, rules, view);
const open = (s: GameState, limits?: Record<string, number>) => act(s, { type: "tradeRoute", id: 2, village: def.id, workers: 1, limits });
const linked = (s: GameState) => {
  for (let x = 0; x <= 28; x++) s.paths[`${x},1`] = "earth";
  return s;
};
/** `seconds` of trade alone, the citizens left where they are. */
function trade(s: GameState, seconds: number): GameState {
  const c: Ctx = { s: structuredClone(s), rules, events: [], view };
  for (let i = 0; i < seconds; i++) c.s.time += 1, stepTrade(c, 1);
  return c.s;
}
const held = (s: GameState, item: string) => s.placed[0].store.find((x) => x.id === item)?.n ?? 0;

Deno.test("no route without a path, and a road can be traced to make one", () => {
  const s = town(100);
  s.age = def.age;
  assertEquals(open(s).events.find((e) => e.type === "refused")?.type, "refused");
  const traced = act(s, { type: "traceRoad", id: def.id });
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
  const full = trade(open(s, { [give.id]: 0 }).state, 5);
  assertEquals(tradeViews(full, rules, 2, view)[0].why?.code, "trade_full_limit");
  const poor = linked(town(want.n + 19));
  poor.age = def.age;
  const waiting = trade(open(poor).state, 5);
  assertEquals(held(waiting, want.id), want.n + 19);
  assertEquals(tradeViews(waiting, rules, 2, view).find((v) => v.village === def.id)!.why?.code, "trade_no_wants");
});
