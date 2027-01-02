/** What a building site says of itself (siteStatus.ts), and the bag given to it (`siteBring`). */
import { assert, assertEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { parse, serialize } from "../saves/save.ts";
import { siteGift, siteStatus } from "../sites/siteStatus.ts";
import { reduce } from "../state.ts";
import { stepCitizens } from "../people/workers.ts";
import { def, game, rules } from "./growGame.ts";
import type { Citizen, GameState, Placed, Stack } from "../types.ts";

const stand = (id: number, build: string, x: number, o: Partial<Placed> = {}): Placed => ({
  id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...o,
});
const one = (id: number, o: Partial<Citizen> = {}): Citizen => ({ id, name: `N${id}`, home: 3, job: null, x: -3, y: 0, phase: "idle", route: [], leg: 0, timer: 9, carry: null, depot: null, why: null, ...o });

const price = () => def("woodpile").cost;
const site = (o: Partial<Placed> = {}) => stand(1, "woodpile", 0, { built: false, progress: 0, due: price().map((c) => ({ ...c })), ...o });
/** A site, a reserve with `stock`, a home with one idle person, an empty bag. */
function camp(stock: Stack[] = price(), p = site()): GameState {
  const s = game(3).s;
  s.player = { x: 1, y: 0 };
  s.placed = [p, stand(2, "woodpile", 4, { store: stock.map((c) => ({ ...c })) }), stand(3, "hut", -3)];
  s.citizens = [one(10)];
  s.nextId = 100;
  s.inventory = { ...s.inventory, slots: [] };
  return s;
}
const status = (s: GameState) => siteStatus(s, rules, s.placed[0])!;
const bag = (s: GameState, list: Stack[]): GameState => ({ ...s, inventory: { ...s.inventory, slots: list.map((x) => ({ ...x })) } });
const step = (s: GameState) => {
  const c = { s, rules, events: [] };
  c.s.time += 0.5;
  stepCitizens(c, 0.5);
  return s;
};

Deno.test("site: nothing for a building that stands", () => {
  assertEquals(siteStatus(camp(), rules, camp().placed[1]), null);
});

Deno.test("site: ready, then carried, then built by someone, as the builders do", () => {
  const s = camp();
  assertEquals([status(s).state, status(s).materials[0].brought, status(s).materials[0].inReserves], ["ready", 0, price()[0].n]);
  step(s);
  const st = status(s);
  assertEquals([st.state, st.helpers[0].name, st.helpers[0].doing], ["supplying", "N10", "fetch"]);
  assert(st.materials.some((m) => m.onWay > 0));
  const seen = new Set<string>();
  for (let i = 0; i < 400 && !s.placed[0].built; i++) step(s), s.placed[0].built || seen.add(status(s).state);
  assert(seen.has("supplying") && seen.has("building"), [...seen].join());
});

Deno.test("site: in no reserve, then why nobody comes", () => {
  const none = camp([]);
  assertEquals([status(none).state, status(none).short.map((x) => x.id)], ["missing", price().map((x) => x.id)]);
  const s = camp();
  s.citizens = [one(10, { job: 2, phase: "work" })];
  assertEquals(status(s).state, "nobody");
  s.citizens = [one(10, { phase: "build", at: 99 })];
  assertEquals(status(s).state, "busy");
  s.citizens = [one(10, { x: 500 })];
  s.paths = {};
  assertEquals(status(s).state, "far");
  s.citizens = [];
  assertEquals(status(s).state, "empty");
  // all there, nobody at it yet
  delete s.placed[0].due;
  s.citizens = [one(10)];
  assertEquals([status(s).state, status(s).materials.every((m) => m.brought === m.need)], ["ready", true]);
  s.citizens = [one(10, { phase: "toSite", at: 1 })];
  assertEquals(status(s).state, "coming");
});

Deno.test("siteBring: a part, the whole, and nothing useful", () => {
  const [a, ...rest] = price(), s = bag(camp([]), [{ id: a.id, n: 1 }]);
  assertEquals(siteGift(status(s)), [{ id: a.id, n: 1 }]);
  const part = reduce(s, { type: "siteBring", id: 1 }, rules).state;
  assertEquals([count(part.inventory, a.id), status(part).materials[0].brought], [0, 1]);
  const all = reduce(bag(part, price()), { type: "siteBring", id: 1 }, rules).state;
  assertEquals([all.placed[0].due, all.placed[0].built, rest.length >= 0], [undefined, false, true]);
  const no = reduce(camp([]), { type: "siteBring", id: 1 }, rules);
  assertEquals(no.events.map((e) => e.type === "refused" && e.reason), ["waiting_pieces"]);
  assertEquals(reduce(camp(), { type: "siteBring", id: 2 }, rules).events.map((e) => e.type), ["refused"]);
});

Deno.test("site: a stage of a monument is paid whole or not at all, and the last one waits for the feast", () => {
  const great = rules.builds.find((b) => b.stages?.length)!, n = great.stages!.length, cost = great.stages![1].cost;
  const p = stand(1, great.id, 0, { built: false, progress: 1 / n, stage: 1 });
  const s = camp([], p);
  // the game's rules ask for no people (`stages[].people`): set on a copy, enough of them, then one short
  const waiting = structuredClone(rules);
  waiting.builds.find((b) => b.id === great.id)!.stages![1].people = 3;
  s.citizens = [10, 11, 12].map((i) => one(i));
  assertEquals(siteStatus(bag({ ...s, citizens: s.citizens.slice(1) }, cost), waiting, s.placed[0])!.state, "missing");
  assertEquals([status(s).staged, status(s).state, status(s).stage], [true, "missing", { n: 2, of: n }]);
  const some = bag(s, [{ id: cost[0].id, n: 1 }]);
  assertEquals([siteGift(status(some)), reduce(some, { type: "siteBring", id: 1 }, rules).state.placed[0].stage], [[], 1]);
  const full = bag(s, cost);
  assertEquals(status(full).state, "ready");
  const paid = reduce(full, { type: "siteBring", id: 1 }, rules).state;
  assertEquals([paid.placed[0].stage, cost.map((c) => count(paid.inventory, c.id))], [2, cost.map(() => 0)]);
  if (!great.fete) return;
  const last = camp([], { ...p, stage: n, progress: 0.99 });
  assertEquals(status(last).state, "fete");
});

/** Two sites, the first one nearer the reserve and the person than the second. */
function two(stock: Stack[] = price().map((c) => ({ id: c.id, n: c.n * 2 }))): GameState {
  const s = camp(stock);
  s.placed.push(site({ id: 4, x: 8, cells: [{ x: 8, y: 0 }] }));
  return s;
}
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const first = (s: GameState, id: number, on = true) => reduce(s, { type: "siteFirst", id, on }, rules).state;
const all = (s: GameState, item: string) => count(s.inventory, item) + s.placed.reduce((n, p) => n + p.store.reduce((a, x) => a + (x.id === item ? x.n : 0), 0), 0) + s.citizens.reduce((n, z) => n + (z.carry?.id === item ? z.carry.n : 0), 0);

Deno.test("site put first: everyone brings to it and builds it before a nearer one", () => {
  let s = two();
  s = first(s, 4);
  assertEquals([at(s, 4).first, at(s, 1).first], [true, undefined]);
  step(s);
  assertEquals(s.citizens[0].trip?.work, 4);
  for (let i = 0; i < 600 && !at(s, 4).built; i++) {
    step(s);
    assert(at(s, 1).due?.length === price().length && !at(s, 1).progress, "the other one waits");
  }
  assertEquals([at(s, 4).built, at(s, 4).first], [true, undefined]);
  assert(siteStatus(s, rules, at(s, 4)) === null);
});

Deno.test("site put first: switching on calls the builders of the other one; what is carried is brought where it was going", () => {
  const s = two([]);
  delete at(s, 1).due, delete at(s, 4).due;
  at(s, 1).progress = 0.3;
  s.citizens = [one(10, { phase: "build", at: 1 }), one(11, { phase: "build", at: 1 })];
  const t = first(s, 4);
  assertEquals(t.citizens.map((z) => [z.at, z.phase]), [[4, "toSite"], [4, "toSite"]]);
  assertEquals(at(t, 1).progress, 0.3);
  // one who carries keeps its way and its load
  const c = two([]);
  c.citizens = [one(10, { phase: "haul", at: 1, trip: { work: 1, source: 2, item: price()[0].id }, carry: { id: price()[0].id, n: 2 }, route: [{ x: -3, y: 0 }, { x: 0, y: 0 }], leg: 1 })];
  delete at(c, 4).due;
  const u = first(c, 4);
  assertEquals([u.citizens[0].phase, u.citizens[0].trip?.work, u.citizens[0].carry?.n, all(u, price()[0].id)], ["haul", 1, 2, 2]);
  assertEquals(siteStatus(u, rules, at(u, 4))!.state, "busy");
  // one going to fetch for the other one is sent to it, and no piece stays reserved
  const f = two([]);
  delete at(f, 4).due;
  f.citizens = [one(10, { phase: "fetch", at: 1, trip: { work: 1, source: 2, item: price()[0].id } })];
  assertEquals(siteStatus(f, rules, at(f, 4))!.state, "busy");
  at(f, 4).first = true;
  assertEquals(siteStatus(f, rules, at(f, 4))!.state, "ready");
  const g = first(f, 4);
  assertEquals([g.citizens[0].at, g.citizens[0].phase, g.citizens[0].trip], [4, "toSite", undefined]);
});

Deno.test("site put first: saved, switched off, refused on a building that stands", () => {
  const s = first(two(), 4);
  assertEquals([at(parse(serialize(s)).state!, 4).first, at(parse(serialize(s)).state!, 1).first], [true, undefined]);
  assertEquals(at(first(s, 4, false), 4).first, undefined);
  assertEquals(reduce(s, { type: "siteFirst", id: 2, on: true }, rules).events.map((e) => e.type), ["refused"]);
});
