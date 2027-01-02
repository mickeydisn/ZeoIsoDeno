/** Who may work where by the age of the home, in the game (people/ageJobs.ts, workReport.ts): the real rules plus `ageWork`. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import type { Ctx } from "../ctx.ts";
import { checkRules } from "../rules.ts";
import { ageAllows, homeWhy, placeAge } from "../people/ageJobs.ts";
import { homeGift, homeSpeed, rise, settleBeds } from "../people/dwellers.ts";
import { betterCrew, callCrew, cannotTake, crewSwaps, relayPlaces, stepAgeWork } from "../people/jobs.ts";
import { Crews } from "../mayor/act/crews.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";
import { bedsNeeded, workReport } from "../people/workReport.ts";
import { lacksOf } from "../quarters/bonus.ts";
import { newGame, reduce } from "../state.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const raw = JSON.parse(await readGameText());
const read = (ageWork: boolean) => {
  const text = structuredClone(raw);
  if (ageWork) text.settings.ageWork = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
  else delete text.settings.ageWork;
  return checkRules(text).rules!;
};
const rules = read(true), plain = read(false);

const post = (age: number) => rules.builds.find((b) => b.role === "workshop" && !b.grows && !b.planet && (b.age ?? 1) === age)!.id;
const school = rules.builds.find((b) => b.school && !b.grows && !b.planet)!;
const put = (id: number, build: string, x: number): Placed => ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null } as Placed);
const man = (id: number, home: number, job: number | null = null): Citizen => ({ id, name: `c${id}`, home, job, depot: null, phase: job === null ? "idle" : "work", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
const HUT = rules.builds.find((b) => b.houses && !b.grows && (b.dwellerAge ?? b.age ?? 1) === 1)!.id;
const HOUSE = rules.builds.find((b) => b.id === "timberhouse")!; // craftsmen: a hut rises to it
const H = HOUSE.dwellerAge ?? HOUSE.age!;

/** Buildings side by side on one path, and the people in them with their beds given. */
function town(r: Rules, placed: Placed[], citizens: Citizen[]): GameState {
  const s = newGame(r, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const out = { ...s, age: 6, placed, citizens, nextId: 1000 };
  out.paths = Object.fromEntries(Array.from({ length: 40 }, (_, x) => [`${x},1`, "earth" as const]));
  settleBeds(out, r);
  return out;
}
const ctx = (s: GameState, r = rules) => ({ s, rules: r, events: [] }) as unknown as Ctx;
const lives = (z: Citizen, age: number) => (z.lives = { home: z.home, piece: "", kind: "villager", age }, z);

Deno.test("two ages under and one above; knowledge takes its own age only", () => {
  const s = town(rules, [put(1, post(1), 0), put(2, post(3), 3), put(3, school.id, 6)], []);
  const t3 = placeAge(s, rules, s.placed[1])!;
  assertEquals(t3, 3);
  assertEquals([1, 2, 3, 4, 5, 6].filter((h) => ageAllows(s, rules, h, s.placed[1])), [2, 3, 4, 5]);
  const a = school.age ?? 1;
  assertEquals([1, 2, 3, 4, 5, 6, 7].filter((h) => ageAllows(s, rules, h, { ...s.placed[2], part: undefined })), [a - 1, a, a + 1, a + 2].filter((h) => h > 0), "a school outside a quarter of knowledge");
  const q = rules.builds.find((b) => b.grows?.family === "research" && (b.age ?? 1) === 5)!;
  s.placed.push(put(4, q.id, 9), { ...put(5, "study6", 10), part: { of: 4, kind: "lab6", n: 1 } });
  assertEquals([5, 6, 7].filter((h) => ageAllows(s, rules, h, s.placed[4])), [6]);
  assertEquals(homeWhy(s, rules, lives(man(9, 1), 5), s.placed[4])!.vars, { ages: "de l'âge 6" });
});

Deno.test("the share of speed: a gain and a cost whether content or not, never counted twice", () => {
  const s = town(rules, [put(1, HOUSE.id, 0), put(2, post(1), 3)], [man(10, 1, 2)]);
  const z = s.citizens[0];
  assertEquals([H, H + 1, H - 1, H - 2].map((t) => homeGift(rules, z, t)), [0.15, -0.15, -0.1, -0.2]);
  s.city = { rank: 1, know: 0, done: 0, next: 999, content: [] };
  assertEquals([homeSpeed(s, rules, z, H), homeSpeed(s, rules, z, H + 1)], [0.15, -0.15]);
  assert(!lacksOf(s, rules, lives(man(11, 1, 2), 1)).some((l) => l.id === "old_home"));
  assert(!cannotTake(ctx(s), z, s.placed[1]).hasOwnProperty("why") === ageAllows(s, rules, H, s.placed[1]));
});

Deno.test("one whose home forbids its place leaves it, hands emptied; a free one is refused with the homes that may", () => {
  const s = town(rules, [put(1, HUT, 0), put(2, post(4), 3)], [man(10, 1, 2), man(11, 1)]);
  s.citizens[0].carry = { id: "wood", n: 1 };
  assertEquals(cannotTake(ctx(s), s.citizens[1], s.placed[1]), { why: { code: "home_age", vars: { ages: "des âges 3 à 6" } } });
  stepAgeWork(ctx(s));
  assertEquals([s.citizens[0].job, s.citizens[0].carry], [null, null]);
  assertEquals(reduce(s, { type: "assign", citizen: 11, post: 2 }, rules).events.map((e) => e.type), ["refused"]);
});

Deno.test("nobody moves up to a bed that forbids the job held", () => {
  // (a lower house would gain by the shares given here: only the ban keeps him where he is)
  const s = town(rules, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(1), 5)], [man(10, 1, 3)]);
  const z = s.citizens[0], strict = { ...rules, settings: { ...rules.settings, ageWork: { ...rules.settings.ageWork!, below: 0, speed: { same: 0.15, above: -0.15, below: [0.5] } } } };
  assert(!ageAllows(s, strict, H, s.placed[2]));
  rise(ctx(s, strict), () => false, () => true);
  assertEquals(z.home, 1);
  // without the job it goes up
  z.job = null;
  rise(ctx(s, strict), () => false, () => true);
  assertEquals(z.home, 2);
});

Deno.test("the relay of places fills one more place, once, and then leaves everybody where they are", () => {
  // the open place asks for the age of the house; the carrier lives there, the one without work in a hut
  const s = town(rules, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(H + 1), 6), put(4, "relay", 9)], [man(10, 2, 4), man(11, 1)]);
  s.citizens[0].phase = "wait";
  assert(relayPlaces(ctx(s)));
  assertEquals(s.citizens.map((z) => z.job), [3, 4]);
  assert(!relayPlaces(ctx(s)));
});

Deno.test("the relay of places never takes the player's own choice, and the best crew never asks for a forbidden place", () => {
  const s = town(rules, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(H + 1), 6), put(4, "relay", 9)], [man(10, 2, 4), man(11, 1)]);
  s.citizens[0].pinned = true;
  assert(!relayPlaces(ctx(s)));
  assertEquals(betterCrew(s, rules, s.placed[2]), []);
});

Deno.test("the report, and the beds the places need", () => {
  const s = town(rules, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(1), 6), put(4, post(6), 9), put(5, "relay", 12)], [man(10, 1, 3), man(11, 2)]);
  const r = workReport(s, rules);
  assertEquals(r.trades.map((t) => [t.age, t.wanted, t.held, t.empty, t.nobody]), [[1, 1, 1, 0, 0], [6, 1, 0, 1, 1]]);
  assertEquals([r.homes.map((h) => h.age), r.homes.map((h) => h.people), r.homes.map((h) => h.idle)], [[1, H], [1, 1], [0, 1]]);
  assert(r.homes.every((h) => h.free === h.beds - h.people));
  assert(r.carriers.wanted > 0);
  const need = bedsNeeded(s, rules), total = Object.values(need.byAge).reduce((a, b) => a + b, need.anyAge);
  assertEquals(total, 2 + r.carriers.wanted);
  assert(need.byAge[1] >= 1);
});

Deno.test("without the setting nothing is refused, nobody leaves and the old shares hold", () => {
  const s = town(plain, [put(1, HUT, 0), put(2, post(4), 3)], [man(10, 1, 2)]);
  assert(ageAllows(s, plain, 1, s.placed[1]));
  stepAgeWork(ctx(s, plain));
  assertEquals(s.citizens[0].job, 2);
  assertEquals([1, 2, 4].map((t) => homeGift(plain, s.citizens[0], t)), [0.15, 0.075, 0]);
});

Deno.test("a carrier place goes first to the one the open trades do not suit", () => {
  // two huts side by side: the first would suit the open trade of age 1, the second is a house two ages above it
  const s = town(rules, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(1), 6), put(4, "relay", 9)], [man(10, 1), man(11, 2)]);
  s.citizens[1].lives!.age = 3;
  callCrew(ctx(s), s.placed[3]);
  assertEquals(s.citizens[1].job, 4);
});

/** One of a hut at the carts, one of a house at the trade of age 1: they are better the other way round. */
const crossed = (r = rules) => town(r, [put(1, HUT, 0), put(2, HOUSE.id, 3), put(3, post(1), 6), put(4, "relay", 9)], [man(10, 2, 3), man(11, 1, 4)]);

Deno.test("nobody is exchanged to a place far from home", () => {
  const s = crossed();
  assertEquals(crewSwaps(ctx(s), s.placed[2]).map((x) => [x.out.id, x.in.id]), [[10, 11]]);
  assertEquals(crewSwaps(ctx(s, { ...rules, settings: { ...rules.settings, sleepReach: 1 } }), s.placed[2]), []);
});

/** The crews of the mayor over a town, its orders kept and done as they are. */
function mayorOf(s: GameState, r: Rules) {
  const marks = new Set<string>(), sent: number[] = [];
  const send = (a: { type: "bestCrew"; id: number }) => (sent.push(a.id), reduce(s, a, r).events);
  const memory = { rests: (k: string) => marks.has(k), mark: (k: string) => marks.add(k) };
  return { crews: new Crews({ p: { s, rules: r, world: {}, send }, memory } as unknown as Knowledge), sent };
}

Deno.test("the mayor asks for the best ones where somebody is at a penalty, and not twice for the same people", () => {
  const s = crossed(), { crews, sent } = mayorOf(s, rules);
  crews.best();
  crews.best();
  assertEquals(sent, [3]);
});

Deno.test("the mayor asks for no exchange without the setting", () => {
  const s = crossed(plain), { crews, sent } = mayorOf(s, plain);
  crews.best();
  assertEquals(sent, []);
});
