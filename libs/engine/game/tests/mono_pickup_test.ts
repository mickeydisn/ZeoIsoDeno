/** What a train picks up in a quarter: bigger wagons, more waiting at the posts, carriers after it (real rules). */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import type { Ctx } from "../ctx.ts";
import { load } from "../carriers/loading.ts";
import { serveMono } from "../mono/cargo.ts";
import type { Mono, MonoOrder, MonoTrain } from "../mono/types.ts";
import { checkRules } from "../rules.ts";
import { newGame } from "../state.ts";
import { postRoom } from "../carriers/transport.ts";
import type { Citizen, Placed } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
// the numbers of this test are its own
const set = rules.settings.mono = { ...rules.settings.mono!, wagonCap: 120, loadRate: 32, stopStock: 160, quayStock: 1 };
const shop = rules.builds.find((b) => !b.tableOf && b.workshop?.in.some((x) => x.id === "stone"))!;

const placed = (id: number, build: string, x: number, more: Partial<Placed> = {}): Placed =>
  ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], built: true, progress: 1, store: [], input: [], worker: null, supply: null, ...more });
const part = (id: number, build: string, x: number, of: number) => placed(id, build, x, { part: { of, kind: build, n: 1 } });

/** A train of 4 wagons whose line takes stone by name at the stop of quarter 1. */
const mono = (): Mono => ({
  track: {},
  signals: {},
  stations: [{ id: 1, kind: "stop", name: "a", of: 1, x: 0, y: 5, turn: 0, level: 0 }],
  lines: [{ id: 2, name: "l", colour: 0, orders: [{ station: 1, take: ["stone"], drop: false, until: "done" }] }],
  trains: [{ id: 3, name: "t", wagons: 4, line: 2, tiles: [], at: 0, clear: 0, speed: 0, cargo: [], order: 0, waiting: true, waited: 0, acc: 0 }],
});

/** A quarter (1) and a workshop `far` tiles along one straight way from it. */
function game(list: Placed[], train = true): Ctx {
  const s = newGame(rules, { seed: 1, start: { x: -500, y: -500 }, arrival: { x: -600, y: -600 } });
  Object.assign(s, { age: 4, placed: list, paths: {}, citizens: [], ...(train ? { mono: mono() } : {}) });
  for (let x = 0; x <= 80; x++) s.paths[`${x},1`] = true;
  return { s, rules, events: [] };
}

Deno.test("a train loads 120 pieces in each wagon, 60 a place", () => {
  const c = game([placed(1, "grow_store1", 0), part(2, "woodpile", 3, 1)]);
  c.s.placed[1].store = [{ id: "stone", n: 130 }];
  const train: MonoTrain = c.s.mono!.trains[0];
  for (let i = 0; i < 40; i++) train.waited += 0.25, serveMono(c, train, c.s.mono!.stations[0], c.s.mono!.lines[0].orders[0], 0.25);
  assertEquals(train.cargo, [{ id: "stone", n: 60 }, { id: "stone", n: 60 }, { id: "stone", n: 10 }]);
});

Deno.test("a post holds a full train, four times what it held, only of what a train picks up", () => {
  const list = () => [placed(1, "grow_mine2", 0), part(2, "quarry", 4, 1)];
  const room = (c: Ctx, item: string) => postRoom(c, {} as Citizen, c.s.placed[1], item);
  assertEquals([room(game(list()), "stone"), room(game(list()), "wood"), room(game(list(), false), "stone")], [480, null, null]);
});

/** What a carrier takes from the reserve of the quarter, with `stock` in it, for a workshop at `x`. */
function taken(stock: number, x: number, train = true): number {
  const c = game([placed(1, "grow_store1", 0), part(2, "woodpile", 3, 1), placed(4, shop.id, x)], train);
  c.s.placed[1].store = [{ id: "stone", n: stock }];
  const cit = { id: 9, job: null, carry: null, phase: "handle", x: 3, y: 0, trip: { work: 4, source: 2, item: "stone" }, route: [], leg: 0, timer: 0, why: null } as unknown as Citizen;
  c.s.citizens = [cit];
  load(c, cit, c.s.placed[1]);
  return cit.carry?.n ?? 0;
}

Deno.test("on a long trip the carriers leave a train load, and take what is above it", () => {
  assertEquals(taken(480, 70), 0);
  assertEquals(taken(481, 70), 1);
  assert(taken(480, 70, false) > 1);
});

Deno.test("a short trip is not held back by the train", () => {
  assert(taken(480, 30) > 1);
});

Deno.test("a stop says what each place takes, two a wagon; a short list starts again; a place for anything", () => {
  const loaded = (take: string[]) => {
    const c = game([placed(1, "grow_store1", 0), part(2, "woodpile", 3, 1)]), mono = c.s.mono!, train = mono.trains[0];
    c.s.placed[1].store = [{ id: "stone", n: 900 }, { id: "wood", n: 900 }, { id: "clay", n: 30 }];
    for (let i = 0; i < 80; i++) train.waited += 0.25, serveMono(c, train, mono.stations[0], { ...mono.lines[0].orders[0], take }, 0.25);
    return ["stone", "wood", "clay"].map((id) => train.cargo.reduce((n, x) => n + (x.id === id ? x.n : 0), 0));
  };
  assertEquals(loaded(["stone"]), [480, 0, 0]);
  assertEquals(loaded(["stone", "wood", "wood", "clay"]), [120, 240, 30]);
  assertEquals(loaded(["stone", "wood", "stone", "stone", "stone", "stone", "stone", "stone"]), [420, 60, 0]);
  assertEquals(loaded(["clay", "clay", "any", "clay", "clay", "clay", "clay", "clay"]), [60, 0, 30]);
  // the place of what is not there stays empty: the first one never takes the place of the others
  assertEquals(loaded(["stone", "wood", "fiber", "clay"]), [120, 120, 30]);
});

Deno.test("the posts keep for the train what it may load of each thing", () => {
  const c = game([placed(1, "grow_mine2", 0), part(2, "quarry", 4, 1)]);
  c.s.mono!.lines[0].orders[0].take = ["stone", "coal", "iron_ore"];
  assertEquals(postRoom(c, {} as Citizen, c.s.placed[1], "stone"), 180);
});

Deno.test("a load of 80 in one stack, from a save of before the places, is left whole, and the train fills again by 60", () => {
  const c = game([placed(1, "grow_store1", 0), part(2, "woodpile", 3, 1)]), train = c.s.mono!.trains[0], at = c.s.mono!.stations[0];
  const store = c.s.placed[1], count = (list: { id: string; n: number }[]) => list.reduce((n, x) => n + (x.id === "stone" ? x.n : 0), 0);
  const held = () => c.s.placed.reduce((n, p) => n + count(p.store) + count(p.input), 0);
  const serve = (order: MonoOrder) => {
    train.waited = 0;
    for (let i = 0; i < 80; i++) train.waited += 0.25, serveMono(c, train, at, order, 0.25);
  };
  train.wagons = 2;
  train.cargo = [{ id: "stone", n: 80 }, { id: "stone", n: 80 }];
  // on top of the old load: never less than nothing, never a piece lost
  store.store = [{ id: "stone", n: 100 }];
  serve({ station: 1, take: ["stone"], drop: false, until: "done" });
  assertEquals(count(train.cargo) + held(), 260);
  for (const p of c.s.placed) p.store = [], p.input = [];
  train.cargo = [{ id: "stone", n: 80 }, { id: "stone", n: 80 }];
  serve({ station: 1, take: "none", drop: true, until: "done" });
  assertEquals([train.cargo.length, held()], [0, 160]);
  for (const p of c.s.placed) p.store = [], p.input = [];
  store.store = [{ id: "stone", n: 240 }];
  serve({ station: 1, take: ["stone"], drop: false, until: "done" });
  assertEquals(train.cargo.map((x) => x.n), [60, 60, 60, 60]);
});
