/** Les lampes de cristal : chaque quartier en a le bloc, dans la teinte de sa famille ; il en veut dès trois places prises ; elles ne prennent rien de sa taille. */
import { assert, assertEquals } from "@std/assert";
import { LAMP_TINTS, lampBuild, LAMPS, tintOf } from "../../core/placed/lamps.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { counted } from "../growing/free.ts";
import type { GrowState } from "../growing/types.ts";
import { lampKind, wantsLamp } from "../quarters/lamps.ts";
import { checkRules } from "../rules.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!, quarters = rules.builds.filter((b) => b.grows?.family);
const grow = (done: GrowState["done"], order: GrowState["done"] = []) => ({ done, ...(order.length ? { order: { units: order, got: [] } } : {}) }) as unknown as GrowState;

Deno.test("lampes : le bloc de chaque quartier, à la teinte de sa famille", () => {
  assert(quarters.length > 25);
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
