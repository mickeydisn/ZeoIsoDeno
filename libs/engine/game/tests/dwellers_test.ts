/** Who lives in which piece of a home, what moving changes, and what the age of a home gives at work. On the real rules. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { readOldHousesText } from "./oldHouses.ts";
import { lacks, peopleByKind } from "../towns/cityNeeds.ts";
import type { Ctx } from "../ctx.ts";
import { ageGap, agesOf, bedGroups, bedsByKind, homeSpeed, rise, settleBeds } from "../people/dwellers.ts";
import { cutLoss } from "../growing/remove.ts";
import { betterCrew } from "../people/jobs.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { crewSkill } from "../research/skills.ts";
import { newGame, reduce } from "../state.ts";
import type { Citizen, GameState, Placed } from "../types.ts";
import { bedsOf } from "../research/effects.ts";

const { rules } = checkRules(JSON.parse(await readOldHousesText()));
const put = (id: number, build: string, x: number, done?: { kind: string; n: number }[]): Placed => ({
  id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null,
  ...(done ? { grow: { seed: 1, level: 0, base: 1, names: [], grown: [[0, 0, 0, 0, -1]], closed: [], done } } : {}),
} as Placed);
const man = (id: number, home: number, job: number | null = null): Citizen => ({ id, name: `c${id}`, home, job, depot: null, phase: job === null ? "idle" : "work", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
function town(placed: Placed[], citizens: Citizen[]): GameState {
  const s = newGame(rules, { start: { x: 0, y: 0 } });
  return { ...s, age: 4, placed, citizens, nextId: 1000, city: { rank: 1, know: 0, done: 0, next: 999, content: ["villager", "craftsman", "townsman"] } };
}
const mixed = (id = 1) => put(id, "grow_colombage", 0, [{ kind: "rooms", n: 1 }, { kind: "stone", n: 1 }]);
const kinds = (s: GameState) => peopleByKind(s);

Deno.test("dwellers: a home of several pieces holds several kinds, and each one keeps its bed", () => {
  const s = town([mixed()], Array.from({ length: 8 }, (_, i) => man(10 + i, 1)));
  assertEquals(bedGroups(s, rules, s.placed[0]).map((g) => [g.piece, g.kind, g.age, g.beds]), [["", "craftsman", 3, 4], ["rooms", "craftsman", 3, 2], ["stone", "townsman", 4, 5]]);
  settleBeds(s, rules);
  assertEquals(kinds(s), { villager: 0, craftsman: 3, townsman: 5 });
  const before = s.citizens.map((z) => z.lives);
  settleBeds(s, rules);
  assert(s.citizens.every((z, i) => z.lives === before[i]), "nothing changes, nothing is written");
  // the save keeps it; an older one without it is given its beds again, and nobody is lost
  assertEquals(parse(serialize(s)).state!.citizens.map((z) => z.lives), before);
  for (const z of s.citizens) delete z.lives;
  const old = reduce(parse(serialize(s)).state!, { type: "tick", dt: 1 }, rules).state;
  assertEquals([kinds(old), old.citizens.length], [{ villager: 0, craftsman: 3, townsman: 5 }, 8]);
});

Deno.test("dwellers: closed beds are those of the oldest age first; a piece that leaves says whose beds", () => {
  const s = town([mixed()], Array.from({ length: 11 }, (_, i) => man(10 + i, 1)));
  settleBeds(s, rules);
  s.placed[0].conf = { beds: 7 };
  assertEquals(bedsByKind(bedGroups(s, rules, s.placed[0])), [{ kind: "craftsman", n: 2 }, { kind: "townsman", n: 5 }]);
  const out = settleBeds(s, rules).get(1)!;
  assertEquals([out.length, out.every((z) => z.lives!.kind === "craftsman")], [4, true]);
  delete s.placed[0].conf;
  s.citizens.length = 6;
  settleBeds(s, rules);
  const loss = cutLoss(s, rules, s.placed[0], [1]);
  assertEquals([loss.beds, loss.bedsOf, loss.moving], [5, [{ kind: "townsman", n: 5 }], 0]);
  // its people take the other beds of the house: they become craftsmen
  s.placed[0].grow!.done = [{ kind: "rooms", n: 1 }];
  settleBeds(s, rules);
  assertEquals([kinds(s), bedsOf(s, rules, s.placed[0])], [{ villager: 0, craftsman: 6, townsman: 0 }, 6]);
});

Deno.test("dwellers: one a second moves up, but nobody to a home that suits their work less", () => {
  const s = town([put(1, "hut", 0), mixed(2), put(3, "gatherer", 5)], [man(10, 1, 3), man(11, 1), ...[12, 13, 14, 15, 16].map((id) => man(id, 2))]);
  settleBeds(s, rules);
  const c = { s, rules, events: [] } as unknown as Ctx, step = () => rise(c, () => false, () => true);
  step();
  assertEquals(s.citizens.slice(0, 2).map((z) => z.home), [1, 2]);
  for (let i = 0; i < 5; i++) step();
  assertEquals(s.citizens[0].lives!.kind, "villager", "the gatherer of age 1 stays in its hut");
});

Deno.test("dwellers: a content inhabitant is faster at the trades of the age of the home, never slower", () => {
  assertEquals([1, 2, 3, 4, 5, 6, 7].map((a) => agesOf(rules, a)), [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, Infinity]]);
  assertEquals([ageGap(rules, 5, 6), ageGap(rules, 4, 3), ageGap(rules, 5, 5), ageGap(rules, 5, 7), ageGap(rules, 1, 4)], [1, 1, 0, 2, 3]);
  const s = town([put(1, "hut", 0), put(2, "gatherer", 5)], [man(10, 1, 2)]);
  settleBeds(s, rules);
  const z = s.citizens[0], near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  assertEquals([1, 2, 3, 9].map((a) => homeSpeed(s, rules, z, a)), [0.15, 0.075, 0, 0]);
  near(crewSkill(s, rules, s.placed[1]), 1.15);
  // a master too: the most one person can bring
  z.xp = { gatherer: 1e6 };
  near(crewSkill(s, rules, s.placed[1]), 1.265);
  // what they lack puts it to sleep
  s.city!.content = [];
  near(crewSkill(s, rules, s.placed[1]), 1.1);
});

Deno.test("dwellers: 'the best ones' exchanges two people, leaves no place empty and never moves the player's own choice", () => {
  const s = town([put(1, "hut", 0), put(2, "timberhouse", 3), put(3, "school", 6), put(4, "bakery", 9)], [man(10, 1, 4), man(11, 2, 3)]);
  settleBeds(s, rules);
  s.paths = Object.fromEntries(Array.from({ length: 12 }, (_, x) => [`${x},1`, "earth" as const]));
  const [swap] = betterCrew(s, rules, s.placed[2]);
  assertEquals([swap.out.id, swap.in.id, swap.from?.id], [11, 10, 4]);
  const r = reduce(s, { type: "bestCrew", id: 3 }, rules);
  assertEquals(r.state.citizens.map((z) => z.job), [3, 4]);
  assertEquals(betterCrew(r.state, rules, r.state.placed[2]), []);
  s.citizens[0].pinned = true;
  assertEquals(betterCrew(s, rules, s.placed[2]), []);
  assertEquals(reduce(s, { type: "bestCrew", id: 3 }, rules).events.map((e) => e.type), ["refused"]);
});

Deno.test("dwellers: what each kind asks can be made at the age it first exists, and a school of any building counts", () => {
  const open = (age: number) => new Set(rules.builds.filter((b) => (b.age ?? 1) <= age).map((b) => b.id));
  const s = town([put(1, "grow_colombage", 0, [{ kind: "yard", n: 1 }, { kind: "stone", n: 1 }])], [man(10, 1)]);
  settleBeds(s, rules);
  assertEquals(kinds(s).townsman, 1);
  // (the court of the house is a garden)
  assertEquals(lacks(s, rules, "townsman"), ["3 sortes de repas", "un réverbère", "un lieu de savoir", "une rue pavée devant chez eux"]);
  const more = { ...rules, builds: [...rules.builds, { ...rules.builds.find((b) => b.school)!, id: "college" }] };
  s.placed.push(put(5, "college", 20), put(6, "street_lamp", 22), put(7, "woodpile", 24));
  s.placed[3].store = ["root", "meat", "bread"].map((id) => ({ id, n: 1 }));
  s.paths["0,1"] = "stone";
  assertEquals(lacks(s, more, "townsman"), []);
  assert(["street_lamp", "school"].every((id) => open(4).has(id)) && ["bakery", "loom", "village_well"].every((id) => open(3).has(id)));
});
