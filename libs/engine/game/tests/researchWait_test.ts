/** Why the research running waits: one hand-made village for each reason. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { researchWait, type WaitCode } from "../research/researchWait.ts";
import { checkRules } from "../rules.ts";
import { newGame } from "../state.ts";
import type { Citizen, GameState, Placed } from "../types.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const depot = rules.builds.find((b) => b.role === "depot")!.id;
const relay = rules.builds.find((b) => b.role === "relay")!.id;
const unlock = rules.unlocks.find((u) => u.cost[0].id === "tablet")!;

function village() {
  const s: GameState = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.research = { unlock: unlock.id, fed: {}, acc: 0 };
  s.citizens = [];
  const put = (id: number, build: string, x: number, more: Partial<Placed> = {}) => {
    const p: Placed = { id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more };
    s.placed.push(p);
    return p;
  };
  const man = (id: number, job: number, more: Partial<Citizen> = {}) => {
    const z = { id, name: "A", home: null, job, x: 0, y: 0, phase: "work", route: [], leg: 0, timer: 0, carry: null, why: null, ...more } as unknown as Citizen;
    s.citizens.push(z);
    return z;
  };
  const path = (from: number, to: number) => {
    for (let x = from; x <= to; x++) s.paths[`${x},1`] = "earth";
  };
  const code = (): WaitCode => researchWait(s, rules)!.code;
  return { s, put, man, path, code };
}

Deno.test("no research: nothing to say", () => {
  const { s } = village();
  s.research = null;
  assertEquals(researchWait(s, rules), null);
});

Deno.test("no school: from the bag it runs; with no vial it says how many; in a reserve it says so", () => {
  const { s, put, code } = village();
  assertEquals(code(), "none");
  assertEquals(researchWait(s, rules)!.n, unlock.cost[0].n);
  const d = put(1, depot, 0, { store: [{ id: "tablet", n: 3 }] });
  assertEquals(code(), "no_school");
  assertEquals(researchWait(s, rules)!.colours[0].depot, 3);
  d.store = [];
  s.inventory.slots[0] = { id: "tablet", n: 50 };
  const w = researchWait(s, rules)!;
  assertEquals([w.code, w.school], ["runs", "none"]);
  assert(w.seconds! > 0);
});

Deno.test("a school: nobody, switched off, carriers, paths, then it runs", () => {
  const { s, put, man, path, code } = village();
  const school = put(1, "school", 0);
  const d = put(2, depot, 6, { store: [{ id: "tablet", n: 9 }] });
  assertEquals(code(), "nobody");
  school.conf = { off: true };
  assertEquals(code(), "off");
  delete school.conf;
  man(1, 1);
  assertEquals(code(), "no_carrier");
  put(3, relay, 3);
  const porter = man(2, 3, { phase: "wait" });
  assertEquals(code(), "no_path_school");
  path(1, 2);
  assertEquals(code(), "no_path_source");
  path(3, 5);
  assertEquals(code(), "to_come");
  porter.carry = { id: "tablet", n: 2 };
  porter.trip = { work: school.id, source: d.id, item: "tablet" };
  assertEquals(code(), "coming");
  porter.carry = null;
  school.input = [{ id: "tablet", n: 2 }];
  const w = researchWait(s, rules)!;
  assertEquals([w.code, w.school, w.colours[0].school], ["runs", "work", 2]);
});

Deno.test("vials left in a school with nobody: it says who is missing", () => {
  const { put, code } = village();
  put(1, "school", 0, { input: [{ id: "tablet", n: 2 }] });
  assertEquals(code(), "nobody");
});
