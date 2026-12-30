/** The transporter of a mining quarter (transport.ts): he empties the mine into the nearest reserve, faster than its carriers. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { carryOf } from "../research/effects.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import { carterLoad, carterSpeed, transportOf } from "../carriers/transport.ts";
import type { Citizen, GameState, Placed, Rules } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText())) as { rules: Rules };
const CARRY = rules.builds.find((b) => b.id === "carter3")!.carry!;
const ORE = rules.builds.find((b) => b.id === "ironmine")!.extractor!.item;

/** A mine about 60 tiles from the reserve on one straight way, `miners` at work, the transporter block or not. */
export function mineGame(miners: number, carter: boolean, far = 60): GameState {
  const s = newGame(rules, { seed: 3, start: { x: -500, y: -500 }, arrival: { x: -600, y: -600 } });
  Object.assign(s, { age: 3, calm: true, unlocks: rules.unlocks.filter((u) => (u.age ?? 1) <= 3).map((u) => u.id), placed: [], paths: {}, citizens: [] });
  let id = 1;
  const add = (build: string, x: number, of?: number): Placed => {
    const p: Placed = { id: id++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(of ? { part: { of, kind: build, n: 1 } } : {}) };
    s.placed.push(p);
    return p;
  };
  add("warehouse", 0);
  const hut = add("hut", 4), camp = add("grow_mine2", far + 8), mine = add("ironmine", far, camp.id);
  mine.part!.n = miners;
  mine.conf = { crew: miners };
  const quay = carter ? add("carter3", far + 4, camp.id) : null;
  for (let x = 0; x <= far + 8; x++) s.paths[`${x},1`] = true;
  const person = (more: Partial<Citizen>): void => {
    s.citizens.push({ id: id++, name: "a", home: hut.id, job: null, depot: null, phase: "idle", x: far, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, ...more });
  };
  for (let k = 0; k < miners; k++) person({ job: mine.id, phase: "gather" });
  if (quay) person({ job: quay.id, phase: "wait", at: quay.id, x: quay.x });
  s.nextId = id;
  return s;
}

/** Plays `seconds` of game; returns the ore put in the reserve. */
export function play(s: GameState, seconds: number): { state: GameState; got: number } {
  let got = 0;
  for (let t = 0; t < seconds; t++) {
    s = reduce(s, { type: "tick", dt: 1 }, rules).state;
    for (const p of s.placed) {
      if (p.build !== "warehouse") continue;
      got += p.store.find((x) => x.id === ORE)?.n ?? 0;
      p.store = [];
    }
  }
  return { state: s, got };
}

Deno.test("the transporter takes what the mine got out to the reserve, faster than its carriers and with more", () => {
  const start = mineGame(2, true), depot = start.placed[0], quay = start.placed.at(-1)!;
  assertEquals([carterSpeed(start, rules, quay, depot), carterLoad(start, rules, quay, depot)], [CARRY.speed, CARRY.load * carryOf(start, rules, depot)]);
  assert(CARRY.speed > 1 && CARRY.load >= 1);

  const { state, got } = play(start, 240), carter = state.citizens.at(-1)!;
  assert(got > 0 && carter.job === quay.id, `delivered ${got}`);
  // the miners stayed at the mine all along
  assert(state.citizens.slice(0, 2).every((z) => Math.abs(z.x - 60) < 8), "a miner left his mine");
  const view = transportOf(state, rules, state.placed.find((p) => p.build === "grow_mine2")!);
  assertEquals([view.seats.length, view.seats[0].who?.id, view.seats[0].depot?.id, view.seats[0].speed], [1, carter.id, depot.id, CARRY.speed]);

  // saved and read again: the game goes on the same
  const read = parse(serialize(state));
  assertEquals(read.problems, []);
  assertEquals(play(read.state!, 120).got, play(structuredClone(state), 120).got);
});

Deno.test("with nobody at the quay the miners carry as before", () => {
  const s = mineGame(1, true);
  s.citizens.pop();
  assert(play(s, 240).got > 0);
});

Deno.test("a second block of age 5 is one line of config: its speed and its load", () => {
  const far = structuredClone(rules);
  far.builds.find((b) => b.id === "carter3")!.carry = { speed: 3, load: 3 };
  const s = mineGame(1, true), depot = s.placed[0], quay = s.placed.at(-1)!;
  assertEquals([carterSpeed(s, far, quay, depot), carterLoad(s, far, quay, depot)], [3, 3 * carryOf(s, rules, depot)]);
});
