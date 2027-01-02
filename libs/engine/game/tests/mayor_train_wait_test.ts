import { assert, assertEquals } from "@std/assert";
import { loadHabits } from "../mayor/know/habits.ts";
import { Trains } from "../mayor/lever/trains.ts";
import { playRules } from "../../../server/play/playRules.ts";

const rules = await playRules();
loadHabits(rules);

Deno.test("mayor: a line laid is kept while its train cannot be paid, and bought later", () => {
  let rich = false;
  const mono = { track: {}, lines: [] as { id: number; name: string }[], stations: [], trains: [] };
  const send = (op: { op: string; name?: string }) => {
    if (op.op === "newLine") mono.lines.push({ id: 1, name: op.name! });
    return op.op === "train" && !rich ? [{ type: "refused", reason: "not_enough" }] : [];
  };
  const memory = { left: [], line: { name: "train coal 1-2", items: ["coal"], ops: [], prices: [], done: 0, planned: [], got: [1, 2, 3], before: [] } };
  const trains = new Trains({ p: { rules, s: { mono }, send }, memory } as never) as unknown as { lengthen(): { cost: unknown[]; run(): Generator<unknown, boolean> }[] };
  const buy = () => trains.lengthen()[0].run().next().value;
  assertEquals(buy(), false);
  assert(memory.line && trains.lengthen()[0].cost.length);
  rich = true;
  assertEquals(buy(), true);
  assertEquals([memory.line, mono.lines.length], [undefined, 1]);
});
