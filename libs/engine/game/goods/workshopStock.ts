/**
 * How many pieces a building holds waiting at its input. A workshop that is a part of a quarter holds more the more
 * workshops that quarter has (`settings.workshopStock`, absent: its own cap only).
 */
import { ofKind, placedOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { intakeOf, tableBuilds } from "../work/tableWork.ts";
import { amountOf, stockTotal } from "./piles.ts";
import type { GameState, Placed, Rules, WorkshopDef } from "../types.ts";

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
  const own = w.caps?.[item] ?? w.inCap, quay = rules.settings.mono?.stopStock, workshop = !!p.part && !!buildOf(rules, p.build)?.workshop;
  // a stop of the monorail beside it: what a train leaves
  const base = quay && workshop && s.mono?.stations.some((x) => x.of === p.part!.of) ? Math.max(own, quay) : own, set = rules.settings.workshopStock;
  if (!set || !p.part || !workshop || !placedOf(s, p.part.of)) return base;
  return Math.max(base, Math.min(set.most, Math.floor(own * (1 + set.perWorkshop * shopsOf(s, rules, p.part.of)))));
}

/** The base of an output that grows with its yard, as the base of most inputs. */
const OUT_BASE = 12;

/**
 * How many pieces the output of the workshop `p` holds. With `settings.haul.outStock`, a workshop of a quarter holds
 * as much as its inputs (`settings.workshopStock`, a stop of the monorail), never less than its `outCap`. A worked
 * table keeps its own.
 */
export function outCapOf(s: GameState, rules: Rules, p: Placed, w: WorkshopDef | undefined = buildOf(rules, p.build)?.workshop): number {
  if (!w) return 0;
  if (!rules.settings.haul?.outStock || w.each || !p.part) return w.outCap;
  const set = rules.settings.workshopStock, quay = rules.settings.mono?.stopStock;
  const yard = set && placedOf(s, p.part.of) ? Math.min(set.most, Math.floor(OUT_BASE * (1 + set.perWorkshop * shopsOf(s, rules, p.part.of)))) : 0;
  const stop = quay && s.mono?.stations.some((x) => x.of === p.part!.of) ? quay : 0;
  return Math.max(w.outCap, yard, stop);
}

/** How many of `item` may go back to the output of the workshop `p`; null when it does not make it. */
export function backRoom(s: GameState, rules: Rules, p: Placed, item: string): number | null {
  const def = buildOf(rules, p.build), w = def?.workshop;
  if (!w) return null;
  const made = def.tableOf ? tableBuilds(rules, p).some((b) => b.workshop!.out.some((o) => o.id === item)) : w.out.some((o) => o.id === item);
  return made ? Math.max(0, outCapOf(s, rules, p, w) - (def.tableOf ? amountOf(p.store, item) : stockTotal(p))) : null;
}
