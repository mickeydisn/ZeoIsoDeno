/** The shorter game of Iso game 2: every step is still there, the shared rules and age 1 do not change. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { PACE } from "../../../libs/engine/game/day/pace.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";

const text = await readGameText(), base = checkRules(JSON.parse(text)).rules, rules = isoRules(base);

Deno.test("pace: lighter from age 2 on, never a thing less, and the shared rules are as they were", () => {
  assertEquals(rules.builds.map((b) => b.id), base.builds.map((b) => b.id));
  assertEquals(rules.unlocks.map((u) => u.id), base.unlocks.filter((u) => base.settings.townTransport || !u.effects.towns).map((u) => u.id));
  let lighter = 0;
  rules.builds.forEach((b, i) => {
    const was = base.builds[i], costs = [[b.cost, was.cost], ...(b.stages ?? []).map((x, k) => [x.cost, was.stages![k].cost])];
    if ((was.age ?? 1) < PACE.from || was.planet) return assertEquals([b.cost, b.workshop?.seconds], [was.cost, was.workshop?.seconds], b.id);
    for (const [now, then] of costs) {
      assertEquals(now.map((c) => c.id), then.map((c) => c.id), b.id);
      now.forEach((c, k) => (assert(c.n >= 1 && c.n <= then[k].n, b.id), lighter += Number(c.n < then[k].n)));
    }
    if (b.workshop) assert(Number.isInteger(b.workshop.seconds) && b.workshop.seconds <= Math.ceil(was.workshop!.seconds), b.id);
  });
  assert(lighter > 100, `${lighter}`);
  assertEquals(checkRules(JSON.parse(text)).rules.builds, base.builds);
});

Deno.test("pace: the pieces of the quarters are lighter from age 5 on, those of the ages before keep their price", () => {
  base.builds.filter((b) => b.grows).forEach((was) => {
    const now = rules.builds.find((b) => b.id === was.id)!;
    now.grows!.kinds.forEach((k, i) => {
      const then = was.grows!.kinds[i];
      if (was.age < PACE.pieces) return assertEquals(k.cost, then.cost, `${was.id} ${k.id}`);
      assertEquals(k.cost, then.cost.map((c) => c.n < PACE.least ? c : { ...c, n: Math.ceil(c.n * PACE.share) }), `${was.id} ${k.id}`);
    });
  });
});
