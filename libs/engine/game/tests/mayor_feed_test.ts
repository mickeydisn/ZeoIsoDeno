import { assertEquals } from "@std/assert";
import { playRules } from "../../../server/play/playRules.ts";
import { Chores } from "../mayor/act/chores.ts";
import { Hands } from "../mayor/act/hands.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Memory } from "../mayor/know/memory.ts";
import { City } from "../mayor/see/city.ts";
import type { GameState } from "../types.ts";

const rules = await playRules();
loadHabits(rules);

/** Three empty workshops of one sort, whose goods are all in the reserves; people wait at those of `waiting`. */
function town(carriers: boolean, waiting: number[]) {
  const def = rules.builds.find((b) => b.workshop?.in.length === 1 && !b.tableOf)!, item = def.workshop!.in[0].id;
  const placed = [1, 2, 3].map((id) => ({ id, build: def.id, level: 1, x: id * 9, y: 0, r: 0, built: true, input: [] as { id: string; n: number }[] }));
  const s = { time: 100, placed, citizens: waiting.map((job, id) => ({ id, job, why: { code: "input_empty" } })) } as unknown as GameState;
  const fed: number[] = [];
  const p = Object.assign(Object.create(Hands.prototype), {
    s, rules, def: () => def, role: () => carriers ? [{ id: 9 }] : [], at: (id: number) => placed.find((q) => q.id === id), have: () => 999, stored: () => 999, held: () => 999,
    *take() {},
    *walkTo() {},
    send: (a: { id: number; n: number }) => (fed.push(a.id), placed[a.id - 1].input.push({ id: item, n: a.n }), [{ type: "deposited" }]),
  });
  const city = new City(p), chores = new Chores({ p, memory: new Memory(() => s.time), starving: city.starving } as never, {} as never);
  /** One decision; the workshop is empty again after it. */
  const feed = () => {
    const steps = (chores as unknown as { feed(): Generator<number, boolean> }).feed();
    let r = steps.next();
    while (!r.done) r = steps.next();
    for (const q of placed) q.input = [];
    s.time += 10;
    return r.value;
  };
  return { fed, feed };
}

Deno.test("mayor: with carriers he feeds only the workshops where somebody waits, one a decision, each in turn", () => {
  const t = town(true, [1, 3, 3]);
  for (let i = 0; i < 4; i++) assertEquals(t.feed(), true);
  assertEquals(t.fed, [1, 3, 1, 3]);
  assertEquals(town(true, []).feed(), false);
});

Deno.test("mayor: without a carrier he feeds them all, one a decision", () => {
  const t = town(false, []);
  for (let i = 0; i < 4; i++) t.feed();
  assertEquals(t.fed, [1, 2, 3, 1]);
});
