/** The time shown on a research card is the time it takes. */
import { assert } from "jsr:@std/assert@1";
import { lessonSeconds, stepResearch } from "../../../libs/engine/game/research/research.ts";
import type { Ctx } from "../../../libs/engine/game/ctx.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

/** Seconds of game the research really takes. */
function real(s: ReturnType<typeof newGame>, id: string): number {
  s.research = { unlock: id, fed: {}, acc: 0 };
  let t = 0;
  while (s.research && t < 1000) stepResearch({ s, rules, events: [] } as unknown as Ctx, 1), t++;
  return t;
}

Deno.test("research: the seconds shown are those it takes, alone or with a school that holds the vials", () => {
  const u = rules!.unlocks.find((x) => x.cost.length === 1 && x.cost[0].n >= 5)!, c = u.cost[0];
  const s = newGame(rules!, { seed: 1, start: { x: 0, y: 0 }, wreck: false });
  s.inventory.slots.push({ id: c.id, n: c.n });
  // a school at work without a vial teaches nothing: it does not count
  const def = rules!.builds.find((b) => b.school)!;
  const school = { id: 1, build: def.id, x: 5, y: 5, r: 0, cells: [{ x: 5, y: 5 }], built: true, progress: 1, store: [], input: [] as { id: string; n: number }[] };
  s.placed.push(school as never);
  s.citizens.push({ id: 1, name: "A", job: 1, phase: "work" } as never);
  const alone = lessonSeconds(s, rules!, u);
  const copy = structuredClone(s);
  assert(Math.abs(real(copy, u.id) - alone) <= 2, `${alone} shown`);
  school.input = [{ id: c.id, n: c.n }];
  const both = lessonSeconds(s, rules!, u);
  assert(both < alone, `${both} < ${alone}`);
  const took = real(structuredClone(s), u.id);
  assert(Math.abs(took - both) <= 2, `${both} shown, ${took} real`);
});
