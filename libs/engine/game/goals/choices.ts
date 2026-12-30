/** The bonus chosen at each monument, kept for the whole game (`GameState.choices`: monument -> option). Pure. */
import type { ChoiceOn } from "../quarters/types.ts";
import type { GameState, Rules } from "../types.ts";
import { Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { stagesDone } from "./monuments.ts";
import { buildOf } from "../rules/lookup.ts";
import type { ChoiceDef } from "../quarters/types.ts";

/** What the choices made add to `on`, as a share (0.1: +10 %; below 0: less). */
export function chosen(s: GameState, rules: Rules, on: ChoiceOn): number {
  if (!s.choices) return 0;
  // asked for each person at each step; `choices` is replaced, never changed in place
  let sums = SUMS.get(s.choices);
  if (!sums || sums.rules !== rules) {
    SUMS.set(s.choices, sums = { rules, by: new Map() });
    for (const [build, id] of Object.entries(s.choices)) {
      const option = buildOf(rules, build)?.choice?.find((o) => o.id === id);
      if (option) sums.by.set(option.on, (sums.by.get(option.on) ?? 0) + option.n / 100);
    }
  }
  return sums.by.get(on) ?? 0;
}

const SUMS = new WeakMap<object, { rules: Rules; by: Map<ChoiceOn, number> }>();

const finished = (s: GameState, rules: Rules, build: string) => {
  const n = buildOf(rules, build)?.stages?.length ?? 0;
  return stagesDone(s, rules, build) >= n && s.placed.some((p) => p.build === build && p.built);
};

/** The choices to make now: the monuments finished whose bonus is not chosen. */
export function openChoices(s: GameState, rules: Rules): { build: string; name: string; options: ChoiceDef[] }[] {
  if (!rules.settings.quarters) return [];
  return rules.builds.filter((b) => b.choice?.length && !s.choices?.[b.id] && finished(s, rules, b.id))
    .map((b) => ({ build: b.id, name: b.name, options: b.choice! }));
}

/** The action `chooseBonus`: once for each monument, for the whole game. */
export function chooseBonus(c: Ctx, build: string, option: string): void {
  const { s, rules } = c, def = buildOf(rules, build);
  if (!rules.settings.quarters || !def?.choice?.some((o) => o.id === option)) throw new Refusal("unknown");
  if (s.choices?.[build]) throw new Refusal("choice_done");
  if (!finished(s, rules, build)) throw new Refusal("choice_wait", { build: def.name });
  s.choices = { ...s.choices, [build]: option };
  c.events.push({ type: "chosenBonus", build, option });
}
