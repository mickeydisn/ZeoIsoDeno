import { assert, assertEquals } from "@std/assert";
import { HABITS, loadHabits, tryHabits } from "../mayor/know/habits.ts";
import { Failures } from "../mayor/know/aside.ts";
import { Lessons } from "../mayor/know/lessons.ts";
import { Memory } from "../mayor/know/memory.ts";
import { Quarters } from "../mayor/place/quarters.ts";
import { playRules } from "../../../server/play/playRules.ts";

loadHabits(await playRules());

Deno.test("mayor: what relieves its wish is believed more, what changes nothing less", () => {
  const now = { time: 0, age: 2 }, lessons = new Lessons(() => now);
  const act = (what: string, wish: string, after: number) => {
    lessons.open();
    lessons.weigh(wish, 0.1);
    lessons.hope(what, wish);
    now.time += HABITS.know.verdict;
    lessons.open();
    lessons.weigh(wish, after);
    lessons.judge();
  };
  assertEquals(lessons.trust("saw"), 1);
  for (let i = 0; i < 4; i++) act("saw", "late plank", 0), act("relay", "carriers", 0.1);
  assert(lessons.trust("saw") > 1.2 && lessons.trust("relay") < 0.8);
  assertEquals(lessons.trust("never tried"), 1);
  // it comes back with the game
  const again = new Lessons(() => now);
  again.note = structuredClone(lessons.note);
  assertEquals(again.trust("saw"), lessons.trust("saw"));
});

Deno.test("mayor: an act done in another age teaches nothing", () => {
  const now = { time: 0, age: 2 }, lessons = new Lessons(() => now);
  lessons.weigh("late plank", 0.1);
  lessons.hope("saw", "late plank");
  Object.assign(now, { time: HABITS.know.verdict, age: 3 });
  lessons.judge();
  assertEquals(lessons.list, {});
});

Deno.test("mayor: no place, it waits for the ground to change; waited for in vain, for the thing to change", () => {
  let now = 0, ground = "1", stock = "0";
  const memory = new Memory(() => now, () => ground, () => stock), act = { what: "house" }, { inVain } = HABITS.know;
  memory.noPlace(act);
  assert(memory.barred(act));
  assert((now += 100000, memory.barred(act)));
  ground = "2";
  assert(!memory.barred(act));
  for (let t = 0; t <= inVain; t += 60, now += 60) if (memory.waited("beds|farm", { what: "farm" }, false, "plank")) assertEquals(t, inVain);
  assert(memory.barred({ what: "farm" }));
  stock = "1";
  assert(!memory.barred({ what: "farm" }));
});

Deno.test("mayor: a habit is tried by its name", () => {
  const was = HABITS.wish.links;
  tryHabits("wish.links=3");
  assertEquals(HABITS.wish.links, 3);
  HABITS.wish.links = was;
  let no = "";
  try {
    tryHabits("wish.nothing=1");
  } catch (e) {
    no = (e as Error).message;
  }
  assert(no.startsWith("no such habit"));
});

Deno.test("mayor: two orders of one round to the same quarter are both kept", () => {
  const kinds = ["pulley", "bonus"].map((id) => ({ id, cost: [] })), def = { id: "craft", grows: { kinds, max: 9 } };
  let q = { id: 1, build: "craft", grow: { done: [], grown: [1], order: null as { units: { kind: string; n: number }[] } | null } };
  // (the game gives a new state at each order, as reduce does)
  const p = { def: () => def, at: () => q, send: (a: { units: { kind: string; n: number }[] }) => (q = { ...q, grow: { ...q.grow, order: { units: a.units } } }, [{ type: "growOrdered" }]) };
  const quarters = new Quarters(p as never) as unknown as { order(q: unknown, kinds: string[]): { run(): Iterator<unknown> } };
  const acts = kinds.map((k) => quarters.order(q, [k.id]));
  for (const act of acts) act.run().next();
  assertEquals(q.grow.order?.units.map((u) => u.kind), ["pulley", "bonus"]);
});

Deno.test("mayor: a failed step is retried only if what it depends on changed", () => {
  const failed = new Failures();
  failed.put("fetch plank", "12");
  assert(failed.holds("fetch plank", "12"));
  assert(!failed.holds("fetch plank", "12,31"));
  failed.drop("fetch plank");
  assert(!failed.holds("fetch plank", "12"));
});

Deno.test("what was left for a good is taken up again once its whole price is in the city", () => {
  let paid = false;
  const memory = new Memory(() => 0, () => "", () => "0", () => paid), act = { what: "quarter", cost: [{ id: "brick", n: 4 }] };
  memory.leave("quarter", "radio");
  assert(memory.barred(act));
  paid = true;
  assert(!memory.barred(act));
  assert(!memory.barred({ what: "quarter" }));
});
