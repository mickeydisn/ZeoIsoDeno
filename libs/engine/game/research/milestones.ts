/** Production milestones: a research with `auto` is given by itself once its condition holds. */
import type { Ctx } from "../ctx.ts";
import { holds } from "../goals/objectives.ts";
import type { UnlockDef } from "../types.ts";

export function stepMilestones(c: Ctx, learn: (c: Ctx, u: UnlockDef) => void) {
  for (const u of c.rules.unlocks) {
    if (u.auto && !c.s.unlocks.includes(u.id) && holds(u.auto, c.s, c.rules)) learn(c, u);
  }
}
