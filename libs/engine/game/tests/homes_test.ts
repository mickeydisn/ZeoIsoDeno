/** Why the village grows or not (arrivals.ts), beds closed by the player, people who move, wait and leave (homes.ts), and taking buildings down (takeDown.ts). */
import { assert, assertEquals } from "@std/assert";
import type { Ctx } from "../ctx.ts";
import { findJob } from "../people/jobs.ts";
import { firesOf, growthOf } from "../people/arrivals.ts";
import { evictions, HOMELESS, homesNow, lodgedAt, swapHomes } from "../people/homes.ts";
import { welcome } from "../people/newcomers.ts";
import { parse, serialize } from "../saves/save.ts";
import { dismantleWhy } from "../sites/takeDown.ts";
import type { GameEvent, GameState, Placed } from "../types.ts";
import { hamlet, pass, put, R, sim } from "./hameau.ts";

const codes = (s: GameState) => growthOf(s, R).blocks.map((b) => b.code);
const beds = (s: GameState, id: number, n: number | null) => {
  const r = sim(s, { type: "configure", id, set: { beds: n } });
  assertEquals(r.events.filter((e) => e.type === "refused"), []);
  return r.state;
};
const events = (s: GameState, seconds: number) => {
  const out: GameEvent[] = [];
  for (let t = 0; t < seconds; t++) {
    const r = sim(s, { type: "tick", dt: 1 });
    s = r.state, out.push(...r.events);
  }
  return { s, out };
};
const camp = () => hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6]]);
const take = (s: GameState, id: number) => {
  const p = s.placed.find((q) => q.id === id)!;
  return sim(sim(s, { type: "move", x: p.x + 1, y: p.y }).state, { type: "dismantle", id });
};

Deno.test("growth: each blocker is named, and the next arrival is the one that comes", () => {
  const h = camp();
  const g = growthOf(h.s, R);
  assertEquals([g.people, g.blocks, g.next !== null], [0, [], true]);
  const at = growthOf(pass(h.s, 0.25), R).next!;
  assertEquals([pass(h.s, at).citizens.length, pass(h.s, at + 0.75).citizens.length], [0, 1]);
  const none = take(h.s, h.id.fire);
  assert(none.events.some((e) => e.type === "lastFire"), "the last fire goes with a warning");
  assertEquals(codes(none.state), ["no_fire"]);
  assertEquals(pass(none.state, 60).citizens.length, 0);
  // nothing at all, a fire and a home that are being built
  const bare = { ...h.s, placed: h.s.placed.filter((p) => p.id === h.id.pile) };
  assertEquals(codes(bare), ["no_fire", "no_home"]);
  const sites = { ...h.s, placed: h.s.placed.map((p) => ({ ...p, built: p.id === h.id.pile })) as Placed[] };
  assertEquals(codes(sites), ["fire_building", "home_building"]);
  const full = pass(h.s, 60);
  assertEquals([full.citizens.length, codes(full), growthOf(full, R).next], [homesNow(full, R).beds, ["beds_full"], null]);
  // every other bed closed
  const shut = beds({ ...h.s, citizens: [] }, h.id.hut1, 0);
  assertEquals(codes({ ...shut, placed: shut.placed.filter((p) => ![h.id.hut2, h.id.hut3].includes(p.id)) }), ["beds_closed"]);
});

Deno.test("growth: a fire is what the rules say it is, not an id", () => {
  const h = camp(), rules = { ...R, builds: R.builds.map((b) => b.id === "ropewalk" ? { ...b, fire: true } : b.id === "campfire" ? { ...b, role: "decor" as const } : b) };
  assertEquals(firesOf(h.s, rules).map((p) => p.id), [h.id.cordier]);
  assertEquals(growthOf(h.s, rules).blocks, []);
});

Deno.test("homes: closed beds send people to free beds elsewhere, one after another, with their work", () => {
  const h = camp();
  let s = pass(h.s, 60);
  const people = s.citizens.length, one = put(s, "hut", 2, -1);
  s = pass(sim(one.s, { type: "path", tiles: [{ x: 2, y: 0 }], on: true }).state, 0.25);
  const free = homesNow(s, R).freeBeds, jobs = new Map(s.citizens.map((z) => [z.id, z.job]));
  assert(free >= 2);
  assertEquals(evictions(s, R, s.placed.find((p) => p.id === h.id.hut1)!, 0), { out: free, moved: free, leave: 0 });
  s = beds(s, h.id.hut1, 0);
  assertEquals(codes(s).includes("moving"), true);
  const seen: number[] = [];
  for (let i = 0; i < 40; i++) {
    s = pass(s, 1);
    seen.push(lodgedAt(s, h.id.hut1));
  }
  assertEquals(seen.at(-1), 0);
  assert(seen.some((n) => n > 0 && n < free), "one after another");
  assertEquals([s.citizens.length, homesNow(s, R).homeless.length], [people, 0], "no newcomer took the beds");
  for (const z of s.citizens) if (jobs.get(z.id) !== null) assertEquals(z.job, jobs.get(z.id));
  // the empty home can be taken down now, the others cannot
  assertEquals(dismantleWhy(s, R, s.placed.find((p) => p.id === h.id.hut2)!)?.code, "lived_in");
  const gone = take(s, h.id.hut1);
  assert(gone.events.some((e) => e.type === "dismantled"));
  // all the beds again: no limit is written
  assertEquals(beds(s, h.id.hut1, 99).placed.find((p) => p.id === h.id.hut1)!.conf, undefined);
});

Deno.test("homes: with no free bed they stay a while, a new home saves them, else they leave; the last one never does", () => {
  const h = camp();
  let s = pass(h.s, 60);
  const people = s.citizens.length, n = lodgedAt(s, h.id.hut1), p = s.placed.find((q) => q.id === h.id.hut1)!;
  assertEquals(evictions(s, R, p, 0), { out: n, moved: 0, leave: n });
  s = events(beds(s, h.id.hut1, 0), 30).s;
  assertEquals([s.citizens.length, homesNow(s, R).homeless.length], [people, n]);
  // a save in the middle keeps it all, even with the home taken down
  s = take(s, h.id.hut1).state;
  const again = parse(serialize(s));
  assertEquals([again.problems, homesNow(again.state!, R).homeless.length, again.state!.citizens.length], [[], n, people]);
  s = again.state!;
  const saved = events(sim(put(s, "hut", 4, -1).s, { type: "path", tiles: [{ x: 4, y: 0 }], on: true }).state, 5).s;
  assertEquals([saved.citizens.length, homesNow(saved, R).homeless.length], [people, 0]);
  const late = events(s, HOMELESS + 40);
  assertEquals([late.s.citizens.length, late.out.filter((e) => e.type === "citizenLeft").length], [people - n, n]);
  // nobody has a bed: one person stays
  let last = s;
  for (const q of s.placed.filter((q) => lodgedAt(s, q.id))) last = beds(last, q.id, 0);
  assertEquals(events(last, HOMELESS + 200).s.citizens.length, 1);
});

Deno.test("homes: an old home that no longer houses anybody follows the same rule", () => {
  const h = camp(), rules = { ...R, builds: [...R.builds, { ...R.builds.find((b) => b.id === "hut")!, id: "old", houses: undefined, role: "decor" as const }] };
  const s = pass(h.s, 60), n = lodgedAt(s, h.id.hut1);
  s.placed.find((p) => p.id === h.id.hut1)!.build = "old";
  assertEquals(homesNow(s, rules).over, n);
  assertEquals(growthOf(s, rules).blocks.map((b) => b.code), ["beds_full"]);
});

Deno.test("taking down: the goods go to the bag then to the reserves, or the reason is exact and nothing is lost", () => {
  const h = camp();
  let s = structuredClone(h.s);
  const total = (q: GameState, id: string) => [q.inventory.slots, ...q.placed.map((p) => p.store)].flat().reduce((n, x) => n + (x?.id === id ? x.n : 0), 0);
  const work = s.placed.find((p) => p.id === h.id.cordier)!, pile = s.placed.find((p) => p.id === h.id.pile)!;
  s.inventory = { size: 1, slots: [{ id: "stone", n: 20 }] };
  work.store = [{ id: "rope", n: 8 }];
  work.input = [{ id: "fiber", n: 9 }];
  work.cycle = 1;
  const r = take(s, work.id);
  assert(r.events.some((e) => e.type === "dismantled"), JSON.stringify(r.events));
  assertEquals([total(r.state, "rope"), total(r.state, "fiber")], [8, 12]);
  // no reserve has room: it stays, and the reason names what is left
  s = structuredClone(s);
  s.placed = s.placed.filter((p) => p.id !== pile.id);
  const no = dismantleWhy(sim(s, { type: "move", x: 7, y: 1 }).state, R, s.placed.find((p) => p.id === work.id)!)!;
  assertEquals([no.code, no.vars.n], ["bag_full", 8]);
  assert(take(s, work.id).events.some((e) => e.type === "refused"));
});

Deno.test("a finished stage brings people into the free beds only: the others never come", () => {
  const s = pass(camp().s, 60), full = s.citizens.length, c = { s, rules: R, events: [] } as unknown as Ctx;
  welcome(c, 9);
  assertEquals(s.citizens.length, full);
  s.citizens.splice(0, 2);
  welcome(c, 9);
  assertEquals(s.citizens.length, full);
  s.citizens.splice(0, 1);
  assertEquals(pass(s, 1).citizens.length, full - 1);
});

Deno.test("homes: two people exchange their beds when it brings them near their work", () => {
  const at = (id: number, x: number): Placed => ({ id, build: "hut", x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  const who = (id: number, home: number, job: number | null) => ({ id, name: "a", home, job, depot: null, phase: "idle" as const, x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  const s = { ...camp().s, placed: [at(1, 0), at(2, 500), at(3, 0), at(4, 500)], citizens: [who(10, 1, 4), who(11, 2, 3)] };
  s.needs = { food: 1, sleep: 0, warmth: 1, far: [10, 11], at: 0 };
  const c: Ctx = { s, rules: R, events: [] };
  assert(swapHomes(c));
  assertEquals(s.citizens.map((z) => z.home), [2, 1]);
  assert(!swapHomes(c), "nobody gains from another exchange");
});

Deno.test("jobs: a post goes to the one who sleeps nearest to it, not to who asks first", () => {
  const h = camp(), s = structuredClone(h.s);
  const who = (id: number, home: number) => ({ id, name: "a", home, job: null, depot: null, phase: "idle" as const, x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  s.citizens = [who(10, h.id.hut3), who(11, h.id.hut1)]; // hut3 is 4 tiles further west than hut1
  const c: Ctx = { s, rules: R, events: [] };
  findJob(c, s.citizens[0]);
  assertEquals(s.citizens.map((z) => z.job), [null, h.id.cordier]);
});
