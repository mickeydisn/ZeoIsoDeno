import { assert, assertEquals } from "@std/assert";
import { clockOf } from "@iso-engine/game/clock.ts";
import { PEACE, stepWolves } from "@iso-engine/game/wolves.ts";
import { haulOf, herdFactor, stockPen } from "@iso-engine/game/herds.ts";
import { Refusal } from "@iso-engine/game/common.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

import { newGame, reduce } from "@iso-engine/game/state.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

const at = (id: number, build: string, x: number, heads?: number) => ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], built: true, store: [], input: [], progress: 1, ...(heads === undefined ? {} : { heads }) });
const camp = (placed: unknown[], fiber = 30) => ({ s: { seed: 5, placed, harvested: {}, inventory: { slots: [{ id: "fiber", n: fiber }] }, time: 0 }, rules, events: [] }) as any;
const def = (id: string) => rules.builds.find((b) => b.id === id)!;

Deno.test("pens: empty does nothing, four beasts give the normal pace, an old pen has its four", () => {
  assertEquals(herdFactor(def("pen_goat"), at(1, "pen_goat", 0, 0) as any), 0);
  assertEquals(herdFactor(def("pen_goat"), at(1, "pen_goat", 0, 4) as any), 1);
  assertEquals(herdFactor(def("pen_goat"), at(1, "pen_goat", 0) as any), 1);
});

Deno.test("pens: a pair is bought, then paid for; a full pen takes no more", () => {
  const c = camp([at(1, "pen_goat", 0, 0)]);
  stockPen(c, 1, "buy");
  assertEquals(c.s.placed[0].heads, 2);
  assert(c.s.inventory.slots.reduce((n: number, x: any) => n + (x?.n ?? 0), 0) === 20);
  c.s.placed[0].heads = 6;
  let code = "";
  try { stockPen(c, 1, "buy"); } catch (e) { code = (e as Refusal).code; }
  assertEquals(code, "pen_full");
});

Deno.test("stable: only with two beasts, and only near", () => {
  const relay = at(2, "relay", 4);
  assertEquals(haulOf(camp([at(1, "stable", 0, 0), relay]).s, rules, 2), { load: 1, speed: 1 });
  assertEquals(haulOf(camp([at(1, "stable", 0, 2), relay]).s, rules, 2), { load: 1.5, speed: 1.25 });
  assertEquals(haulOf(camp([at(1, "stable", 40, 2), relay]).s, rules, 2), { load: 1, speed: 1 });
});

Deno.test("wolves: never early, a warning, then one beast unless the pen is guarded", () => {
  const evening = (placed: unknown[], time: number) => {
    const c = camp(placed);
    Object.assign(c.s, { time, draws: 0 });
    return c;
  };
  const hourOf = (t: number) => clockOf(t, rules.settings);
  stepWolves(evening([at(1, "pen_goat", 0, 6)], 60)); // early: nothing to fail on
  // look for an evening when the pack comes
  let t = PEACE, c = evening([at(1, "pen_goat", 0, 6)], t);
  for (; t < PEACE + 4000 && !c.events.some((e: any) => e.type === "wolvesNear"); t += 5) {
    c.s.time = t;
    stepWolves(c);
  }
  assert(c.events.some((e: any) => e.type === "wolvesNear"), "a pack comes some evening");
  const night = () => {
    while (hourOf(c.s.time).hour < hourOf(c.s.time).set) c.s.time += 1;
    stepWolves(c);
  };
  const before = structuredClone(c.s);
  night();
  assertEquals(c.s.placed[0].heads, 5);
  c.s = { ...before, placed: [...before.placed, at(2, "pen_fence", 2)] };
  night();
  assertEquals(c.s.placed[0].heads, 6);
});

Deno.test("pens: the player's action goes through the reducer", () => {
  const s = newGame(rules, { seed: 7, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  s.placed.push(at(90, "pen_goat", 1, 0) as any);
  s.inventory.slots[0] = { id: "fiber", n: 20 };
  const { state, events } = reduce(s, { type: "stock", id: 90, how: "buy" }, rules);
  assert(events.some((e) => e.type === "beastsIn"));
  assertEquals(state.placed.at(-1)!.heads, 2);
});
