/**
 * Who works in a growing building: each trade has one place for each of its units; decoration gives none but a size
 * cannot be reached without it; an older save (one crew for the whole building, speed bonuses) is brought to this.
 */
import { assert, assertEquals } from "@std/assert";
import { placesOf, wantedOf } from "../conf.ts";
import { growRoom } from "../growing.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import { checkRules } from "../rules.ts";
import { levelSpeed } from "../levels.ts";
import { partBuild } from "../tableWork.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import type { Action, Citizen, GameState, Placed } from "../types.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const build = (id: string) => rules.builds.find((b) => b.id === id)!;
const WORKERS = ["grow_craft1", "grow_craft2", "grow_craft3", "grow_farm2", "grow_harvest1"];

/** A yard with its parts (kind and units), and `people` citizens at home. */
function yard(grow: string, parts: [string, number][], people = 12) {
  const s: GameState = newGame(rules, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, b: string, x: number): Placed => ({ id, build: b, x, y: 0, r: 0, cells: [{ x, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  const kinds = build(grow).grows!.kinds;
  s.placed = [
    { ...at(100, grow, 0), grow: { seed: 1, level: 0, names: ["x"], grown: [[0, 0, 0, 0, 0]], closed: [], done: parts.map(([kind, n]) => ({ kind, n })) } },
    ...parts.flatMap(([kind, n], i) => {
      const work = kinds.find((k) => k.id === kind)!.gives?.work;
      return work ? [{ ...at(101 + i, partBuild(rules, grow, kind, work.build), i + 1), part: { of: 100, kind, n } }] : [];
    }),
  ];
  for (let i = 0; i < people; i++) s.citizens.push({ id: 200 + i, name: `n${i}`, home: 100, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null } as Citizen);
  s.nextId = 500;
  return s;
}
const act = (s: GameState, a: Action) => reduce(s, a, rules);
const of = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const places = (s: GameState, id: number) => placesOf(build(of(s, id).build), of(s, id));
const wanted = (s: GameState, id: number) => wantedOf(build(of(s, id).build), of(s, id));
const at = (s: GameState, id: number) => s.citizens.filter((z) => z.job === id).length;
const give = (s: GameState, id: number, n: number) => s.citizens.filter((z) => z.job === null).slice(0, n).forEach((z) => z.job = id);

Deno.test("no kind of a growing building gives workers or speed; `worker` is decoration", () => {
  for (const id of WORKERS) {
    for (const k of build(id).grows!.kinds) {
      assertEquals((k.gives as { workers?: number } | undefined)?.workers, undefined, `${id} ${k.id}`);
      assertEquals((k.gives?.work as { speed?: number } | undefined)?.speed, undefined, `${id} ${k.id}`);
      if (k.id === "worker") assertEquals([k.name, k.gives], ["Décoration", undefined], id);
    }
  }
  assertEquals(build("grow_craft1").grows!.kinds.filter((k) => k.gives?.work?.worked).map((k) => k.gives!.work!.worked), [0.5, 0.5]);
});

Deno.test("places are the units grown of the trade; a school unit has those of a school, a field none", () => {
  const s = yard("grow_craft2", [["carpenter", 3], ["ropewalk", 1], ["worker", 2]]);
  assertEquals([places(s, 101), places(s, 102), wanted(s, 101), levelSpeed(build("carpenter"), of(s, 101))], [3, 1, 3, 1]);
  assertEquals(places(yard("grow_craft1", [["school", 1], ["slab", 1], ["hearth", 1]]), 101), build("school").places ?? 1);
  const farm = yard("grow_farm2", [["field", 3], ["garden", 2], ["kitchen", 2], ["reaper", 4], ["stable", 1]]);
  assertEquals([101, 102, 103, 104, 105].map((id) => places(farm, id)), [0, 0, 2, 4, 0]);
});

Deno.test("a trade never takes places from another; the - and + go from 0 to its own places", () => {
  let s = yard("grow_craft2", [["carpenter", 3], ["ropewalk", 1]]);
  give(s, 101, 3);
  assertEquals(act(s, { type: "assign", citizen: s.citizens.find((z) => z.job === null)!.id, post: 101 }).events.map((e) => (e as { reason?: string }).reason), ["post_full"]);
  assertEquals(wanted(s, 102), 1);
  for (const [crew, ok] of [[0, true], [3, true], [4, false], [-1, false]] as const) {
    assertEquals(act(s, { type: "configure", id: 101, set: { crew } }).events.some((e) => e.type === "refused"), !ok, String(crew));
  }
  s = act(s, { type: "configure", id: 101, set: { crew: 1 } }).state;
  assertEquals([at(s, 101), wanted(s, 101), wanted(s, 102)], [1, 1, 1]);
});

Deno.test("decoration is still required: no building of these reaches its sizes without it", () => {
  for (const id of ["grow_craft1", "grow_craft2", "grow_craft3", "grow_farm2"]) {
    const g = build(id).grows!, unlocks = g.kinds.flatMap((k) => k.unlock ? [k.unlock] : []);
    let without: { kind: string; n: number }[] = [];
    for (;;) {
      const next = growRoom(g, [], without, unlocks).next.find((k) => k !== "worker");
      if (!next) break;
      without = [...without, { kind: next, n: 1 }];
    }
    assert(without.length < g.max, `${id}: ${without.length} of ${g.max} without decoration`);
    assert(growRoom(g, [], without, unlocks).next.includes("worker"), id);
  }
});

Deno.test("an older save: decoration stays, speed goes, numbers come down, the extra people are free", () => {
  const s = yard("grow_craft2", [["carpenter", 1], ["ropewalk", 2], ["worker", 4]], 6);
  // one crew of five for the whole building, four of them at the carpenter's single unit, numbers above the places
  give(s, 101, 4);
  give(s, 102, 1);
  Object.assign(of(s, 101), { part: { ...of(s, 101).part!, crew: 5, speed: 0.25 }, conf: { crew: 4 } });
  Object.assign(of(s, 102), { part: { ...of(s, 102).part!, crew: 5 }, conf: { crew: 1 } });
  s.citizens[1].carry = { id: "plank", n: 1 };
  const back = parse(serialize(s)).state!;
  assertEquals(of(back, 101).part, { of: 100, kind: "carpenter", n: 1 });
  const next = act(back, { type: "tick", dt: 0.25 }).state;
  assertEquals(next.citizens.length, 6);
  assertEquals(next.citizens.filter((z) => z.job === 101 && !z.quit).length, 1);
  // the lower number chosen for the other trade is kept
  assertEquals([of(next, 101).conf, of(next, 102).conf, places(next, 101), places(next, 102)], [undefined, { crew: 1 }, 1, 2]);
  assertEquals(of(next, 100).grow!.done.find((d) => d.kind === "worker"), { kind: "worker", n: 4 });
  // those who carried something leave once their hands are empty: nobody is lost
  for (const z of next.citizens) assert(z.job === null || z.job === 101 || z.job === 102 || z.quit, JSON.stringify(z));
});
