/** The player's starting skill (`rules.skills`): chosen once for a new game. No skill = the plain game. */
import { isObject } from "../core/json.ts";
import type { Ctx } from "./ctx.ts";
import { Refusal } from "./common.ts";
import { add } from "./inventory.ts";
import type { Reader } from "./rulesReader.ts";
import type { SkillDef } from "./lifeTypes.ts";
import type { GameState, Rules } from "./types.ts";

export function readSkills(r: Reader, v: unknown, itemIds: Set<string>): SkillDef[] {
  return r.list(v, "skills").flatMap((e, i) => {
    const w = `skills[${i}]`;
    if (!isObject(e)) {
      r.bad(w, "expected an object");
      return [];
    }
    const s: SkillDef = { id: r.str(e.id, `${w}.id`), name: r.str(e.name, `${w}.name`), text: r.str(e.text, `${w}.text`) };
    if (e.build !== undefined) s.build = r.num(e.build, `${w}.build`, 1, 0.1, 10);
    if (e.harvest !== undefined) s.harvest = Math.floor(r.num(e.harvest, `${w}.harvest`, 0, 0, 100));
    if (e.start !== undefined) s.start = r.stacks(e.start, `${w}.start`, itemIds);
    return [s];
  });
}

export const skillOf = (s: GameState, rules: Rules): SkillDef | undefined => rules.skills?.find((k) => k.id === s.skill);

/** The action `skill`: taken once, its starting goods go into the bag. */
export function takeSkill(c: Ctx, id: string): void {
  const skill = c.rules.skills?.find((k) => k.id === id);
  if (!skill || c.s.skill) throw new Refusal("unknown");
  c.s.skill = skill.id;
  for (const st of skill.start ?? []) c.s.inventory = add(c.s.inventory, c.rules.items, st.id, st.n).inv;
}
