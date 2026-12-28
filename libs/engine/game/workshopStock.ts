/**
 * How many pieces a building holds waiting at its input. A workshop that is a part of a quarter holds more the more
 * workshops that quarter has (`settings.workshopStock`, absent: its own cap only).
 */
import { ofKind, placedOf } from "./kinds.ts";
import { buildOf } from "./rules.ts";
import { intakeOf } from "./tableWork.ts";
import type { GameState, Placed, Rules } from "./types.ts";

/** The workshop parts of each quarter, listed once per list of workshops. */
const SHOPS = new WeakMap<readonly Placed[], Map<number, Placed[]>>();

function shopsOf(s: GameState, rules: Rules, quarter: number): number {
  const shops = ofKind(s, rules, "shop");
  let by = SHOPS.get(shops);
  if (!by) {
    SHOPS.set(shops, by = new Map());
    for (const p of shops) {
      if (!p.part) continue;
      const list = by.get(p.part.of);
      if (list) list.push(p);
      else by.set(p.part.of, [p]);
    }
  }
  let n = 0;
  for (const p of by.get(quarter) ?? []) if (p.built) n++;
  return n;
}

/**
 * The cap of `item` at the input of `p`. `w`: what it takes, when the caller has it already (`feedOf`, `intakeOf`);
 * a school, a generator or a growing building keeps the cap given.
 */
export function inCapOf(s: GameState, rules: Rules, p: Placed, item: string, w: { inCap: number; caps?: Record<string, number> } | undefined = intakeOf(rules, p)): number {
  if (!w) return 0;
  const base = w.caps?.[item] ?? w.inCap, set = rules.settings.workshopStock;
  if (!set || !p.part || !buildOf(rules, p.build)?.workshop || !placedOf(s, p.part.of)) return base;
  return Math.max(base, Math.min(set.most, Math.floor(base * (1 + set.perWorkshop * shopsOf(s, rules, p.part.of)))));
}
