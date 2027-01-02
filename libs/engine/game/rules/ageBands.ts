/**
 * Work, blocks and storages by age (`settings.ageWork`, documents/refonte-ages/metiers-par-age.md): the band of ages of
 * a quarter, the age of a block, who may work where and what the carriers of a storage carry. Without the setting every
 * block is allowed, everybody may work anywhere and no gift is given here. Pure.
 */
import type { GrowKind } from "../growing/types.ts";
import type { AgeWorkSettings, BuildDef, GameState, Placed, Rules } from "../types.ts";
import { itemAge } from "../sites/levels.ts";
import { familyOf } from "./family.ts";
import { buildOf } from "./lookup.ts";

export const ageWorkOf = (rules: Rules): AgeWorkSettings | null => rules.settings.ageWork ?? null;

/** The ages at which each family gets a new quarter, worked out once for each rules. */
const STEPS = new WeakMap<Rules, Map<string, number[]>>();

function stepsOf(rules: Rules): Map<string, number[]> {
  let out = STEPS.get(rules);
  if (!out) {
    STEPS.set(rules, out = new Map());
    for (const b of rules.builds) {
      if (!b.grows || b.planet) continue;
      const family = familyOf(b, rules.builds);
      out.set(family, [...new Set([...out.get(family) ?? [], b.age ?? 1])].sort((x, y) => x - y));
    }
  }
  return out;
}

/** From the age of the quarter to the age before the next quarter of its family (`Infinity`: there is none). */
export function bandOf(rules: Rules, def: BuildDef): [from: number, to: number] {
  const from = def.age ?? 1;
  const next = def.grows ? stepsOf(rules).get(familyOf(def, rules.builds))?.find((a) => a > from) : undefined;
  return [from, next === undefined ? Infinity : next - 1];
}

const inBand = (rules: Rules, def: BuildDef, age: number): boolean => {
  const [from, to] = bandOf(rules, def);
  return age >= from && age <= to;
};

/** A building where one has a trade, with an age of its own. */
const isTrade = (def: BuildDef): boolean => def.role === "post" || def.role === "workshop" || def.role === "school" || def.role === "nursery" || !!def.school || !!def.workshop;

/** The age of the block `kind` of the quarter `def`. */
export function kindAge(rules: Rules, def: BuildDef, kind: GrowKind): number {
  if (kind.age !== undefined) return kind.age;
  if (kind.gives?.storeAge !== undefined) return kind.gives.storeAge;
  const work = kind.gives?.work ? buildOf(rules, kind.gives.work.build) : undefined;
  return (work && isTrade(work) ? work.age : def.age) ?? 1;
}

/** Families whose quarters take any block: the homes, and what the land gives. */
const FREE_FAMILIES = ["home", "harvest", "mine", "farm"];

/** May one more block `kind` be ordered in the quarter `def`? What stands already is never judged. */
export function kindAllowed(rules: Rules, def: BuildDef, kind: GrowKind): boolean {
  if (!ageWorkOf(rules) || FREE_FAMILIES.includes(familyOf(def, rules.builds))) return true;
  return inBand(rules, def, kindAge(rules, def, kind));
}

/** What `kind` asks for in the quarter `def`: the blocks it does not take count no more. None left: nothing is asked. */
export function asksOf(rules: Rules, def: BuildDef, kind: GrowKind): string[] {
  return (kind.asks ?? []).filter((id) => {
    const asked = def.grows?.kinds.find((k) => k.id === id);
    return !asked || kindAllowed(rules, def, asked);
  });
}

/** The quarter a placed building is a block of. */
const quarterOf = (s: GameState, p: Placed): Placed | undefined => p.part ? s.placed.find((q) => q.id === p.part!.of) : undefined;

/** The age of the trade of `p`, a building or a block of a quarter. Null: carriers, trade, and what has no trade age. */
export function workAge(s: GameState, rules: Rules, p: Placed): number | null {
  const def = buildOf(rules, p.build);
  if (!def || !isTrade(def)) return null;
  const q = quarterOf(s, p), quarter = q && buildOf(rules, q.build), kind = quarter?.grows?.kinds.find((k) => k.id === p.part!.kind);
  return quarter && kind ? kindAge(rules, quarter, kind) : def.age ?? 1;
}

/** Is `p` in a quarter of knowledge (or that quarter itself)? */
export function isResearchPlace(s: GameState, rules: Rules, p: Placed): boolean {
  const def = buildOf(rules, (quarterOf(s, p) ?? p).build);
  return !!def?.grows && familyOf(def, rules.builds) === "research";
}

/** May somebody living at an age `homeAge` hold a trade of age `tradeAge`? `research`: in a quarter of knowledge. */
export function mayWork(rules: Rules, homeAge: number, tradeAge: number, research: boolean): boolean {
  const set = ageWorkOf(rules);
  if (!set) return true;
  return research ? tradeAge === homeAge : tradeAge >= homeAge - set.below && tradeAge <= homeAge + set.above;
}

/** The share of speed the home gives at this trade (negative: it costs). 0 without the setting. */
export function workGift(rules: Rules, homeAge: number, tradeAge: number): number {
  const set = ageWorkOf(rules);
  if (!set) return 0;
  const { same, above, below } = set.speed;
  if (tradeAge === homeAge) return same;
  if (tradeAge > homeAge) return above;
  return below[Math.min(homeAge - tradeAge, below.length) - 1] ?? 0;
}

/** Do the carriers of the storage quarter `def` carry `item`? */
export function carriesItem(rules: Rules, def: BuildDef, item: string): boolean {
  if (!ageWorkOf(rules)) return true;
  return inBand(rules, def, itemAge(rules, item)) || !!def.grows?.kinds.some((k) => k.accepts?.includes(item));
}
