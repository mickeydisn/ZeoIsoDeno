/** What a building site says of itself (siteStatus.ts), and the bag given to it (`siteBring`). */
import { assert, assertEquals } from "@std/assert";
import { count } from "../inventory.ts";
import { siteGift, siteStatus } from "../siteStatus.ts";
import { reduce } from "../state.ts";
import { stepCitizens } from "../workers.ts";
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
