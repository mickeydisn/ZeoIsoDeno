/** Try growth, unit by unit: each step keeps what stands, "before" is the same building with one unit less. */
import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { BUILDINGS } from "@iso-engine/generator/building/tests/buildings.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import type { GrowsDef } from "@iso-engine/game/growing/types.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { exampleOrder } from "@iso-engine/registry/saveBuildings.ts";
import { back, between, construction, growSteps, type GrowStep, lastUnits, overOf, stepAt, takeOut, withCount } from "../web/ui/growSteps.ts";

// as the page reads them: the defaults of the quarters are filled in by the check
const { rules } = checkRules(JSON.parse(await readGameText()));
const tried = ["grow_home2", "grow_craft1", "grow_store2"].map((id) => ({
  cfg: normalizeConfig(structuredClone(BUILDINGS[id])),
  grows: rules.builds.find((b) => b.grows?.config === id)!.grows as GrowsDef,
}));

Deno.test("grow steps: each unit keeps the tiles that stand, and only its own are new", () => {
  for (const { cfg, grows } of tried) {
    const { units } = exampleOrder(grows, 6), steps = growSteps(cfg, grows, 5, units)!;
    assertEquals(steps.map((s) => s.kind), ["", ...units]);
    for (let n = 1; n < steps.length; n++) {
      const was = steps[n - 1].answer, now = steps[n].answer;
      assertEquals(now.grown.slice(0, was.grown.length).map((c) => [c[0], c[1], now.names[c[2]], c[3], c[4]]), was.grown.map((c) => [c[0], c[1], was.names[c[2]], c[3], c[4]]));
      assertEquals(steps[n].added.length, now.grown.length - was.grown.length);
    }
  }
});

Deno.test("grow steps: before is the building of one unit less, and known steps are used again", () => {
  const { cfg, grows } = tried[0], { units } = exampleOrder(grows, 5);
  const steps = growSteps(cfg, grows, 5, units)!, less = growSteps(cfg, grows, 5, units.slice(0, -1))!;
  assertEquals(between(steps, units.length - 1, units.length).from, less.at(-1)!.tiles);
  const more = growSteps(cfg, grows, 5, [...units, units[0]], steps)!;
  steps.forEach((s, i) => assertStrictEquals(more[i], s));
  assertEquals(more, growSteps(cfg, grows, 5, [...units, units[0]]));
});

Deno.test("grow steps: the whole construction goes by groups from bare ground to the building shown", () => {
  for (const { cfg, grows } of tried) {
    const steps = growSteps(cfg, grows, 5, exampleOrder(grows, 8).units)!, found = steps.slice(1).filter((s) => s.added.length).length;
    for (const n of [1, 3, 5, Infinity]) {
      const all = construction(steps, n);
      assertEquals([all[0].from, all[0].units], [[], 0]);
      assertEquals(all.length, 1 + Math.ceil(found / Math.min(n, found)));
      assertEquals([all.at(-1)!.to, all.at(-1)!.done], [steps.at(-1)!.tiles, found]);
      for (let i = 1; i < all.length; i++) assertStrictEquals(all[i].from, all[i - 1].to);
    }
  }
  assertEquals(construction([], 5), []);
});

/** Steps of `sizes` tiles each, after a start. */
const fake = (...sizes: [string, number][]) => [["", 1] as const, ...sizes].map(([kind, n], i) => ({ kind, tiles: [{ x: i, y: 0, items: [], solid: null }], added: Array(n).fill({ x: 0, y: 0 }) })) as unknown as GrowStep[];

Deno.test("grow steps: the last units go together, more of them when there is little to see, never the start", () => {
  const steps = fake(["a", 4], ["a", 4], ["a", 4], ["a", 0], ["a", 4]);
  // a unit without room does not count
  assertEquals([lastUnits(steps, 3)!.units, lastUnits(steps, 3)!.from], [3, steps[1].tiles]);
  // one unit of 4 tiles is too little
  assertEquals(lastUnits(steps, 1)!.units, 2);
  assertEquals([lastUnits(steps, Infinity)!.units, lastUnits(steps, Infinity)!.from], [4, steps[0].tiles]);
  assertEquals(lastUnits(fake(["a", 8], ["d", 4], ["d", 4]), 1, ["d"])!.units, 3);
  assertEquals(lastUnits(fake(), 5), null);
  const c = lastUnits(steps, 3)!;
  assertEquals([back(c).from, back(c).to, back(c).units], [c.to, c.from, 3]);
});

Deno.test("grow steps: a unit more comes last, a unit less is the last of its kind", () => {
  assertEquals(withCount(["a", "b", "a"], "a", 3), ["a", "b", "a", "a"]);
  assertEquals(withCount(["a", "b", "a", "b"], "a", 1), ["a", "b", "b"]);
  assertEquals(withCount(["a"], "a", 0), []);
  const { grows } = tried[0], { units } = exampleOrder(grows, 8);
  assertEquals(overOf(grows, units), 0);
});

Deno.test("grow steps: a unit clicked is the one taken down, and the building goes on growing from what is left", () => {
  for (const { cfg, grows } of tried) {
    const { units } = exampleOrder(grows, 8), steps = growSteps(cfg, grows, 5, units)!, at = steps.findLastIndex((s, i) => i < steps.length - 1 && s.added.length > 0);
    assertEquals(stepAt(steps, steps[at].added[0]), at);
    const left = takeOut(cfg, grows, 5, steps, [at])!;
    assertEquals(left.units, units.toSpliced(at - 1, 1));
    assertEquals([left.change.from, left.change.to], [steps.at(-1)!.tiles, left.steps.at(-1)!.tiles]);
    // its steps stand for the order: used again as they are, and grown further
    const same = growSteps(cfg, grows, 5, left.units, left.steps)!;
    same.forEach((s, i) => assertStrictEquals(s, left.steps[i]));
    assertEquals(growSteps(cfg, grows, 5, [...left.units, units[0]], left.steps)!.length, left.steps.length + 1);
  }
});
