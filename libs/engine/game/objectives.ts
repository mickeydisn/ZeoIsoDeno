/**
 * The three objectives always shown, one per line:
 *   minute  a chain of small steps that teaches the game, one at a time;
 *   long    what the camp does by itself (30 minutes);
 *   phase   the way to the next age.
 * An objective done shows the next one of its line. A line ends when its chain ends.
 *
 * A condition is read from the state (what was made, built, researched), never from
 * a past event: a loaded game finds the same objectives as the one that was saved.
 */
import type { Ctx } from "./ctx.ts";
import { objectiveOf } from "./rules.ts";
import { perMinute } from "./stats.ts";
import { OBJECTIVE_LINES, type Condition, type GameState, type ObjectiveDef, type Rules } from "./types.ts";

/** How far a condition is: `have` out of `need`, in the unit of the condition. */
export function progressOf(cond: Condition, s: GameState, rules: Rules): { have: number; need: number } {
  const built = (id: string) => s.placed.filter((p) => p.build === id && p.built).length;
  switch (cond.type) {
    case "produced":
      return { have: s.stats.produced[cond.item] ?? 0, need: cond.n };
    case "crafted":
      return { have: s.stats.crafted[cond.recipe] ?? 0, need: cond.n };
    case "built":
      return { have: built(cond.build), need: cond.n };
    case "population":
      return { have: s.citizens.length, need: cond.n };
    case "employed":
      return { have: s.citizens.filter((z) => z.job !== null).length, need: cond.n };
    case "unlocked":
      return { have: s.unlocks.includes(cond.unlock) ? 1 : 0, need: 1 };
    case "seen":
      return { have: (s.seen ?? []).includes(cond.item) ? 1 : 0, need: 1 };
    case "salvaged":
      // the wreck is a site that has not been worked to its end yet
      return { have: s.placed.some((p) => p.build === cond.build && !p.built) ? 0 : 1, need: 1 };
    case "age":
      return { have: s.age, need: cond.n };
    case "rate":
      // what the posts brought in the last minute, not what the player picked
      return { have: Math.round(perMinute(s, rules, cond.item, "in", "building") * 10) / 10, need: cond.perMin };
    case "automated":
      // how many of the items a building brings in by itself, at the asked pace or more
      return {
        have: cond.items.filter((item) => perMinute(s, rules, item, "in", "building") >= cond.perMin).length,
        need: cond.items.length,
      };
  }
}

/** True when the condition is true now. */
export function holds(cond: Condition, s: GameState, rules: Rules): boolean {
  const p = progressOf(cond, s, rules);
  return p.have >= p.need;
}

/** The objective of a line that is not done yet, or null when the line is over. */
export function currentObjective(s: GameState, rules: Rules, line: ObjectiveDef["line"]): ObjectiveDef | null {
  const ofLine = rules.objectives.filter((o) => o.line === line);
  const next = new Set(ofLine.map((o) => o.next).filter((x): x is string => !!x));
  let cur: ObjectiveDef | undefined = ofLine.find((o) => !next.has(o.id));
  const seen = new Set<string>();
  while (cur && s.done.includes(cur.id) && !seen.has(cur.id)) {
    seen.add(cur.id);
    cur = cur.next ? objectiveOf(rules, cur.next) : undefined;
  }
  return cur && !s.done.includes(cur.id) ? cur : null;
}

export interface VisibleObjective {
  id: string;
  line: string;
  text: string;
  have: number;
  need: number;
}

/** The objectives to show: at most three, one per line, in the order minute, long, phase. */
export function visibleObjectives(s: GameState, rules: Rules): VisibleObjective[] {
  const out: VisibleObjective[] = [];
  for (const line of OBJECTIVE_LINES) {
    const o = currentObjective(s, rules, line);
    if (!o) continue;
    out.push({ id: o.id, line, text: o.text, ...progressOf(o.when, s, rules) });
  }
  return out;
}

/**
 * Marks as done every current objective that holds, and goes on to the next of the line
 * (a player who is ahead sees several chain steps done at once). Called after every action.
 */
export function updateObjectives(c: Ctx) {
  for (const line of OBJECTIVE_LINES) {
    for (let guard = 0; guard < 100; guard++) {
      const o = currentObjective(c.s, c.rules, line);
      if (!o || !holds(o.when, c.s, c.rules)) break;
      c.s.done.push(o.id);
      c.events.push({ type: "objectiveDone", id: o.id, line, next: o.next ?? null });
    }
  }
}
