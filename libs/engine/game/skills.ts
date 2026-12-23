/** The player's starting skill (`rules.skills`): chosen once for a new game. No skill = the plain game. */
import { isObject } from "../core/json.ts";
import type { Ctx } from "./ctx.ts";
import { Refusal } from "./common.ts";
import { buildOf } from "./rules.ts";
import { add } from "./inventory.ts";
import type { Reader } from "./rulesReader.ts";
import type { SkillDef } from "./lifeTypes.ts";
import type { Citizen, GameState, Placed, Rules } from "./types.ts";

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

// ---------- the trade of each inhabitant ----------

/** Seconds at work in a trade to become a companion, then a master. */
export const GRADE_SECONDS = [600, 1800];
export const GRADE_NAMES = ["apprenti", "compagnon", "maître"] as const;
/** How much faster each grade works (1 = as before). */
export const GRADE_SPEED = [1, 1.08, 1.15];
/** A school with someone in it: the trades are learnt this much faster. */
export const SCHOOL_LEARNS = 1.5;

/** 0 apprentice, 1 companion, 2 master, in the trade of the building `build`. */
export function gradeOf(z: Citizen, build: string): number {
  const done = z.xp?.[build] ?? 0;
  return done >= GRADE_SECONDS[1] ? 2 : done >= GRADE_SECONDS[0] ? 1 : 0;
}

/** The mean speed of the crew of `p` (1 with no one). */
export function crewSkill(s: GameState, p: Placed): number {
  let sum = 0, n = 0;
  for (const z of s.citizens) if (z.job === p.id) sum += GRADE_SPEED[gradeOf(z, p.build)], n++;
  return n ? sum / n : 1;
}

/** Each inhabitant who works at a post or a workshop learns its trade; nothing to do for the player. */
export function stepTrades(c: Ctx, dt: number): void {
  const { s, rules } = c;
  const jobs = new Map(s.placed.map((p) => [p.id, p]));
  let school: boolean | undefined;
  for (const z of s.citizens) {
    const p = z.job === null ? undefined : jobs.get(z.job);
    if (!p || z.why) continue;
    const role = buildOf(rules, p.build)?.role;
    if (role !== "post" && role !== "workshop") continue;
    school ??= s.placed.some((q) => q.built && buildOf(rules, q.build)?.school && s.citizens.some((o) => o.job === q.id));
    const before = gradeOf(z, p.build);
    z.xp = { ...z.xp, [p.build]: (z.xp?.[p.build] ?? 0) + dt * (school ? SCHOOL_LEARNS : 1) };
    const after = gradeOf(z, p.build);
    if (after > before) c.events.push({ type: "graded", id: z.id, grade: after, build: p.build });
  }
}
