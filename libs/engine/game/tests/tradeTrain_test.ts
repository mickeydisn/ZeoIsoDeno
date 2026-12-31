// deno test -A --no-check --reporter=dot libs/engine/game/tests/tradeTrain_test.ts
import { assert, assertEquals } from "jsr:@std/assert";
import type { Ctx } from "../ctx.ts";
import { stepMono } from "../mono/run.ts";
import type { MonoOp, MonoStep } from "../mono/types.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import { dealKey } from "../trade/deals.ts";
import { outpostView } from "../trade/outposts.ts";
import { stepTrade } from "../trade/routes.ts";
import type { Action, BuildDef, Citizen, GameState, Placed, Rules, WorldView } from "../types.ts";
import { game, refused, rules as base } from "./helpers.ts";

const want = { id: "wood", n: 4 }, give = { id: "stone", n: 6 };
const def = { id: "folk", name: "Voisins", age: 1, biome: "forest", distance: [1, 1] as [number, number], text: "", exchanges: [{ want, give }], road: [{ id: "wood", n: 2 }], trust: 3 };
const one = [{ id: "wood", n: 1 }];
const depot = base.builds.find((b) => b.role === "depot")!;
const rules: Rules = {
  ...base,
  neighbours: [def],
  settings: {
    ...base.settings,
    trade: { stacks: 1, most: 4, postMost: 6, rankMore: 0.1, craftMore: 0.1, speed: 2, stay: 10, growFrom: 3, grow: [], railRest: 600 },
    mono: { needs: "mono", ground: one, raised: one, signal: one, station: one, stop: one, depot: one, depotAway: 3, train: one, wagon: one, maxWagons: 4, wagonCap: 20, loadRate: 4, speed: 3, reach: 6, perQuarter: 2 },
  },
  builds: [...base.builds, { ...depot, id: "store", capacity: 1000, grows: { config: "store", family: "store", reach: 8, kinds: [] } } as unknown as BuildDef, { ...depot, id: "tradepost", role: "trade" }],
};
const view: WorldView = { tradeAt: () => ({ x: 20, y: 6 }), water: () => [] };
const WOOD = 200, KEEP = 100;

const building = (id: number, build: string, x: number, store: { id: string; n: number }[] = []): Placed => ({
  id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store, input: [], worker: null, supply: null,
  grow: { seed: 1, level: 0, names: [""], grown: [[0, 0, 0, 0, 0]], closed: [], done: [] },
} as unknown as Placed);

/** A store quarter with wood and a few stones to pay the stations, a trading post, and the route open. */
function town(): GameState {
  const s = game();
  s.age = def.age;
  s.unlocks.push("mono");
  s.placed = [building(1, "store", 0, [{ id: "wood", n: WOOD }]), building(2, "tradepost", 0)];
  s.placed[1].cells = [{ x: 0, y: 2 }];
  s.citizens = [{ id: 9, job: 2, phase: "work", x: 0, y: 2 } as Citizen];
  s.paths = { "0,1": "earth" };
  for (let x = 0; x <= 18; x++) s.paths[`${x},1`] = "earth";
  for (let y = 2; y <= 5; y++) s.paths[`18,${y}`] = "earth";
  s.tradeRoads = { [def.id]: { work: 0, nodes: [] } };
  s.nextId = 10;
  return s;
}
const act = (s: GameState, a: Action) => reduce(s, a, rules, view);
const ok = (s: GameState, a: Action) => {
  const r = act(s, a);
  assertEquals(refused(r.events), undefined);
  return r.state;
};
const mono = (s: GameState, op: MonoOp) => ok(s, { type: "mono", ...op } as Action);
const station = { type: "mono", op: "station", of: 0, village: def.id, x: 20, y: 4, turn: 0 } as Action;
const grown = (s: GameState) => ({ ...s, neighbours: { [def.id]: { trust: 0, trades: 0, nextAt: 0, size: 2 as const } } });
const held = (s: GameState, item: string) => s.placed[0].store.find((x) => x.id === item)?.n ?? 0;

Deno.test("an outpost station waits for size 2 and survives a save", () => {
  const s = town();
  assertEquals(refused(act(s, station).events)?.reason, "trade_small");
  const built = ok(grown(s), station);
  assertEquals([built.mono!.stations[0].village, built.mono!.stations[0].name], [def.id, def.name]);
  assertEquals(parse(serialize(built)).state!.mono, built.mono);
});

Deno.test("a train trades at the dock within keep and limit, the merchants stay home, then leave again", () => {
  let s = ok(grown(town()), station);
  s = mono(s, { op: "station", of: 1, x: 0, y: 4, turn: 0 });
  const steps: MonoStep[] = Array.from({ length: 19 }, (_, i) => ({ key: `${i + 2},4`, tile: { h: 3, links: 5, ...(i === 0 ? { station: s.mono!.stations[1].id } : i === 18 ? { station: s.mono!.stations[0].id } : {}) } }));
  s = mono(s, { op: "track", steps });
  s = mono(s, { op: "depot", x: -12, y: 4, turn: 0 });
  const [, at, shed] = s.mono!.stations.map((x) => x.id);
  // out of the depot on the ground, three climbs, then into the station of the town
  const ramp: MonoStep[] = Array.from({ length: 11 }, (_, i) => ({
    key: `${i - 10},4`,
    tile: { h: Math.min(3, Math.max(0, i - 1)), links: 5, ...(i >= 1 && i <= 3 ? { up: 0 as const } : {}), ...(i === 0 ? { station: shed } : i === 10 ? { station: at } : {}) },
  }));
  s = mono(s, { op: "track", steps: ramp });
  s = ok(s, { type: "setDeal", village: def.id, deal: dealKey(def.exchanges[0]), on: true, limit: 20, keep: KEEP });
  s = ok(s, { type: "tradeLine", id: def.id, from: s.mono!.stations[1].id });
  s = mono(s, { op: "train", depot: s.mono!.stations[2].id, wagons: 2, line: s.mono!.lines[0].id });
  const before = held(s, "wood");
  s = ok(s, { type: "tradeRoute", id: 2, village: def.id, workers: 1 });
  const c: Ctx = { s: structuredClone(s), rules, events: [], view };
  const run = (seconds: number, trains: boolean) => {
    for (let i = 0; i < seconds; i++) {
      c.s.time += 1;
      if (trains) stepMono(c, 1);
      stepTrade(c, 1);
    }
  };
  // the train is there before any merchant
  c.s.neighbours![def.id].rail = c.s.time;
  run(300, true);
  // three whole exchanges fit under the limit of 20: no more wood leaves the town
  assertEquals([held(c.s, "stone"), before - held(c.s, "wood")], [3 * give.n, 3 * want.n]);
  const seen = outpostView(c.s, rules, def.id, view)!;
  assertEquals([seen.by, seen.rail.trains, c.s.placed[1].trade![0].rail], ["train", 1, true]);
  assert(!c.s.placed[1].trade![0].trips?.length);
  // a higher limit: the wood goes down to what is kept, and no further
  c.s = ok(c.s, { type: "setDeal", village: def.id, deal: dealKey(def.exchanges[0]), limit: 1000 });
  run(600, true);
  assert(held(c.s, "wood") >= KEEP && held(c.s, "wood") < KEEP + want.n, `${held(c.s, "wood")}`);
  c.s = ok(c.s, { type: "setDeal", village: def.id, deal: dealKey(def.exchanges[0]), keep: 0 });
  c.s.citizens = [{ id: 9, job: 2, phase: "work", x: 0, y: 2 } as Citizen];
  run(rules.settings.trade!.railRest + 2, false);
  assertEquals(c.s.placed[1].trade![0].trips?.length, 1);
});
