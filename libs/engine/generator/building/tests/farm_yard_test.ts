/** The farm of small pieces placed whole: what each order places, and nothing on top of anything. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer, GrowAsk } from "../../../game/growTypes.ts";
import { grow } from "../grow/grow.ts";
import { FARM2 } from "../grow/farm2Kinds.ts";
import { BUILDINGS } from "./buildings.ts";
import { faultsOf } from "./quarterChecks.ts";

type Ok = GrowAnswer & { ok: true };
const unit = (target: string, steps: number) => ({ target, bias: "radial" as const, targetFirst: true, steps });
/** A building grown order after order, at the reach of the rules. */
function grown(config: string, seed: number, units: GrowAsk["units"], each: (a: Ok, i: number) => void = () => {}, blocked: string[] = []): Ok {
  let a!: Ok;
  const done = (n: number) => n ? [{ kind: "x", n }] : [];
  [null, ...units].forEach((u, n) => {
    const from = a && { from: { names: a.names, grown: a.grown, closed: a.closed, done: done(n - 1) } };
    const next = grow(BUILDINGS[config], { config, seed, units: u ? [u] : [], blocked, reach: 16, footprint: ["0,0"], ...from });
    assert(next.ok, `${config} ${seed}: unit ${n}`);
    a = next;
    if (u) each(a, n - 1);
  });
  return a;
}

/** The tiles one order placed whose name starts so. */
const of = (a: Ok, prefix: string) => a.steps.filter((s) => a.names[s.cell[2]].startsWith(prefix)).length;

Deno.test("the farm: blocks two by two, a field in several pieces with the sower's house, and 32 orders find room", () => {
  const all = ["field", "goat", "sheep", "henhouse", "garden", "reaper", "kitchen", "stable", "smokehouse"];
  for (let seed = 1; seed <= 4; seed++) {
    const units = Array.from({ length: 32 }, (_, i) => {
      const kind = i % 4 === 3 ? "FP" : all[(seed + i - Math.floor(i / 4)) % all.length];
      return unit(kind, 1);
    });
    let placed = 0;
    grown("grow_farm2", seed, units, (a, i) => {
      const kind = units[i].target;
      placed++;
      if (kind === "field") {
        assert([12, 16].includes(of(a, "Field")), `${seed} ${of(a, "Field")}`);
        assertEquals([of(a, "Sower"), a.steps.length], [4, of(a, "Field") + 4], `${seed}`);
      } else assertEquals(a.steps.length, kind === "garden" ? 3 : 4, `${seed} ${kind}`);
      const cells = a.grown.map((c) => `${c[0]},${c[1]}`);
      assertEquals(new Set(cells).size, cells.length, `${seed} after ${i}: on top of each other`);
    });
    assertEquals(placed, 32);
  }
});

Deno.test("the farm: what stood stays, every door is reached, and it goes round what is in its way", () => {
  const units = ["FP", "kitchen", "reaper", "field", "stable", "garden", "worker", "field", "goat", "smokehouse"].map((k) => unit(k, 1));
  // water across the way in
  const water = Array.from({ length: 7 }, (_, i) => `${i - 1},6`), seen = new Set<string>();
  for (let seed = 1; seed <= 4; seed++) {
    for (const blocked of [[], water]) {
      let before: Ok["grown"] = [];
      const a = grown("grow_farm2", seed, units, (a) => {
        assertEquals(a.grown.slice(0, before.length), before, `${seed}`);
        before = a.grown;
      }, blocked);
      assert([...a.grown, ...a.closed].every(([x, y]) => !blocked.includes(`${x},${y}`)), `${seed}: built on water`);
      const { doors, steep, split } = faultsOf(a, FARM2);
      assertEquals([doors, steep, split], [[], [], []], `${seed}`);
      seen.add(a.grown.map((c) => `${c[0]},${c[1]}`).join(" "));
    }
  }
  assert(seen.size >= 4, "every seed builds the same farm");
});
