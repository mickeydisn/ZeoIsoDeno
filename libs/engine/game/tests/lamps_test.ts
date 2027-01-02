/** Les lampes de cristal : chaque quartier en a le bloc, dans la teinte de sa famille ; il en veut dès trois places prises ; elles ne prennent rien de sa taille. */
import { assert, assertEquals } from "@std/assert";
import { LAMP_TINTS, lampBuild, LAMPS, poolOf, tintOf } from "../../core/placed/lamps.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { counted } from "../growing/free.ts";
import { growRoom } from "../growing/room.ts";
import { askOf } from "../growing/land.ts";
import type { Ctx } from "../ctx.ts";
import { grow as layout } from "../../generator/building/grow/grow.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { game, rules as played } from "./growGame.ts";
import type { GrowState } from "../growing/types.ts";
import { lampKind, wantsLamp } from "../quarters/lamps.ts";
import { checkRules } from "../rules.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!, quarters = rules.builds.filter((b) => b.grows?.family);
const grow = (done: GrowState["done"], order: GrowState["done"] = []) => ({ done, ...(order.length ? { order: { units: order, got: [] } } : {}) }) as unknown as GrowState;

Deno.test("lampes : le bloc de chaque quartier, à la teinte de sa famille", () => {
  assert(quarters.length > 0);
  for (const b of quarters) assertEquals(lampKind(rules, b.grows)?.gives?.work?.build, lampBuild(tintOf(b.grows!.family!), b.age), b.id);
  for (const a of LAMPS.alone) for (const t of LAMP_TINTS) assertEquals(rules.builds.find((b) => b.id === lampBuild(t, a.age))?.light, { radius: LAMPS.radius, color: LAMPS.tints[t].light });
});

Deno.test("lampes : voulues dès trois places prises, hors de la taille", () => {
  for (const { id: build, grows: g } of quarters) {
    const useful = g!.kinds.find((k) => !k.role && !k.way)!.id, lamp = lampKind(rules, g)!.id, three = { kind: useful, n: 3 };
    assertEquals([wantsLamp(rules, { build, grow: grow([{ kind: useful, n: 2 }]) }), wantsLamp(rules, { build, grow: grow([three]) }), wantsLamp(rules, { build, grow: grow([three], [{ kind: lamp, n: 1 }]) })], [false, true, false], build);
    assertEquals(counted(g, [three, { kind: lamp, n: 2 }]), 3);
  }
});

Deno.test("lampes : le troisième bloc en apporte deux, posées par le quartier, sans se commander", () => {
  const g = game(1), id = g.put("grow_home1", 0, 0), lamps = () => g.at(id).grow!.done.find((u) => u.kind === "crystal")?.n ?? 0;
  g.finish(id);
  g.order(id, "hut");
  assertEquals(lamps(), 0);
  g.order(id, played!.builds.find((b) => b.id === "grow_home1")!.grows!.kinds.find((k) => k.role === "court")!.id); // two places only at the start: a third needs a court, which takes none
  assertEquals(lamps(), 0);
  assertEquals(g.room(id).kinds.find((k) => k.id === "crystal")!.can, false);
  g.fill();
  g.act({ type: "growOrder", id, units: [{ kind: "hut", n: 1 }] });
  const p = g.at(id), ask = askOf({ s: g.s, rules: played } as unknown as Ctx, p), config = normalizeConfig(structuredClone(BUILDINGS[played!.builds.find((b) => b.id === p.build)!.grows!.config]));
  assertEquals(ask.units.map((u) => !!u.lamp), [true, false]);
  const seen = layout(config, ask);
  g.finish(id);
  assert(seen.ok);
  assertEquals(lamps(), 1);
  const part = g.s.placed.find((q) => q.part?.of === id && q.part.kind === "crystal")!;
  assertEquals(part.cells.length, seen.steps.filter((t) => t.unit === 0).length);
  assertEquals(part.cells.length, 2);
  // no ground for the lamps: the block grows all the same
  const full = layout(config, { ...ask, units: [{ ...ask.units[0], target: "nowhere", group: undefined }, ask.units[1]] });
  assert(full.ok && full.steps.length > 0 && full.steps.every((t) => t.unit === 1));
  assertEquals(growRoom(p.grow ? played!.builds.find((b) => b.id === p.build)!.grows! : undefined!, [], []).next.includes("crystal"), false);
});

Deno.test("lampes : chaque famille de quartiers a sa couleur à elle, différente des autres", () => {
  const pools = new Map(quarters.map((b) => [b.grows!.family!, poolOf(b.grows!.family)]));
  for (const family of pools.keys()) assert(family in LAMPS.quarters, family);
  assertEquals(new Set(pools.values()).size, pools.size);
});
