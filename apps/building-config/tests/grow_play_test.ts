/** The clock of the growth effect in Try growth: wait, effect, next one; what is drawn at each moment. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { BUILDINGS } from "@iso-engine/generator/building/tests/buildings.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { randomOrder } from "@iso-engine/registry/saveBuildings.ts";
import { back, growSteps, lastUnits } from "../web/ui/growSteps.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { actAt, groundOf, piecesAt, rowsOf, timeline } from "../web/ui/growPlay.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const house = (x: number, y: number): LayoutTile => ({ x, y, items: [{ key: "house_a_NE", up: 0, ox: 0, oy: 0 }, { key: "roof_a_NE", up: 1, ox: 0, oy: 0 }], solid: "house" });
const one = [house(0, 0)], two = [...one, house(1, 0)];
const grow = { from: one, to: two, units: 1, done: 1 }, start = { from: [], to: one, units: 0, done: 0 };

Deno.test("grow play: each change waits, plays, then the next one; nothing after the last", () => {
  const acts = timeline([start, grow], { seed: 1, wait: 2, hold: 1 }), [a, b] = acts;
  assertEquals(b.start, 2 + a.plan.seconds + 1);
  assertEquals(actAt(acts, 1)!.waited, 0.5);
  assertEquals(actAt(acts, 2.5)!.at, 0.5);
  assertEquals(actAt(acts, b.start - 0.5)!.at, a.plan.seconds);
  assertEquals(actAt(acts, b.start + 1)!.act, b);
  assertEquals(actAt(acts, b.start + 2 + b.plan.seconds + 1), null);
});

Deno.test("grow play: a removal does not wait", () => {
  const [a] = timeline([{ ...grow, from: two, to: one }], { seed: 1, wait: 2 });
  assert(a.plan.removal);
  assertEquals(a.wait, 0);
});

Deno.test("grow play: what does not change is drawn all along; the end is the building shown", () => {
  const acts = timeline([grow], { seed: 1, wait: 2, hold: 1 });
  const keys = (t: number) => piecesAt(actAt(acts, t)!, 1, false).pieces.flatMap((p) => p.kind === "picture" ? [`${p.key}@${p.x},${p.y}:${p.up}`] : []);
  for (const t of [0, 1.5, 2.2, 3]) assert(keys(t).includes("house_a_NE@0,0:0") && keys(t).includes("roof_a_NE@0,0:39"));
  assert(!keys(1.5).some((k) => k.includes("@1,0")));
  assertEquals(keys(2 + acts[0].plan.seconds).sort(), two.flatMap((t) => [`house_a_NE@${t.x},${t.y}:0`, `roof_a_NE@${t.x},${t.y}:39`]).sort());
  assertEquals(new Set(two.map(groundOf(two))).size, 1);
});

Deno.test("grow play: a picture is cut on its drawn rows, not on its empty cell", () => {
  const rows = (...a: number[]) => a.flatMap((v) => [0, 0, 0, 0, 0, 0, 0, v]);
  assertEquals(rowsOf(rows(0, 255, 255, 0), 2, 4), [0.25, 0.75]);
  assertEquals(rowsOf(rows(0, 0), 2, 2), [0, 1]);
});

Deno.test("grow play: many units of many kinds are one effect, that ends on the right tiles both ways", () => {
  for (const id of ["grow_home2", "grow_craft2", "grow_farm2"]) {
    const grows = rules.builds.find((b) => b.grows?.config === id)!.grows!, steps = growSteps(normalizeConfig(structuredClone(BUILDINGS[id])), grows, 3, randomOrder(grows, 3))!;
    for (const n of [5, Infinity]) {
      const c = lastUnits(steps, n)!;
      for (const change of [c, back(c)]) {
        const acts = timeline([change], { seed: 1, wait: 0.8, hold: 1 }), [a] = acts, pics = (t: LayoutTile[]) => t.flatMap((q) => q.items.map((i) => `${i.key}@${q.x},${q.y}`)).sort();
        assert(a.plan.turns.length >= 6 && a.plan.seconds <= 3, `${id}: ${a.plan.turns.length} tiles, ${a.plan.seconds} s`);
        assertEquals(a.plan.removal, change !== c);
        assertEquals(piecesAt(actAt(acts, a.wait + a.plan.seconds)!, 1, false).pieces.flatMap((p) => p.kind === "picture" ? [`${p.key}@${p.x},${p.y}`] : []).sort(), pics(change.to));
      }
    }
  }
});
