/**
 * The production limit of each item a building makes: a workshop or a harvest post stops when the reserves a path links
 * to it hold that many, and starts again 10 % lower. One number for a building with one product (`conf.stopAt`), one by
 * product for a worked table part (`conf.stopAts`). A by-product never stops the work. Pure.
 */
import { type GraphIndex, newGraphIndex, routeSpan } from "./graph.ts";
import { ofKind } from "./kinds.ts";
import { buildOf, nameOf } from "./rules.ts";
import { STORE_STACK } from "./stacks.ts";
import { tableBuilds, tickedBuilds } from "./tableWork.ts";
import { amountOf } from "./piles.ts";
import { why } from "./walking.ts";
import type { BuildConfSet, GameState, Placed, Rules, Why } from "./types.ts";

export interface ProductLimit {
  item: string;
  /** Null: never stops. */
  limit: number | null;
  /** What the linked reserves hold of it (without one, what the building holds). */
  have: number;
  enough: boolean;
}

/** The products of a building that a limit may stop: none for a building that makes nothing (a tree nursery). */
export function productsOf(rules: Rules, p: Placed): string[] {
  const def = buildOf(rules, p.build);
  if (def?.tableOf) return tickedBuilds(rules, p).map((b) => b.workshop!.out[0].id);
  const item = def?.workshop?.out[0]?.id ?? def?.extractor?.item;
  return item ? [item] : [];
}

/** A new building that makes something stops at one stack of each product, until the player says otherwise. */
export function startLimit(rules: Rules, p: Placed): void {
  if (productsOf(rules, p).length && !p.conf?.stopAt && !p.conf?.stopAts) p.conf = { ...p.conf, stopAt: STORE_STACK };
}

export const limitOf = (p: Placed, item: string): number | null => p.conf?.stopAts?.[item] ?? p.conf?.stopAt ?? null;

const isStopped = (p: Placed, item: string, table: boolean): boolean => (table ? !!p.stopped?.includes(item) : !!p.enough);

export function stockFor(s: GameState, rules: Rules, p: Placed, item: string, linked: (a: number, b: number) => boolean): number {
  let n = 0, any = false;
  for (const d of ofKind(s, rules, "depot")) {
    if (!d.built || d.id === p.id || !linked(p.id, d.id)) continue;
    any = true;
    n += amountOf(d.store, item);
  }
  return any ? n : amountOf(p.store, item);
}

/** Sets `enough` (every product is at its limit) and, for a table part, `stopped` (those that are). */
export function updateLimits(rules: Rules, p: Placed, have: (item: string) => number): void {
  if (!p.conf?.stopAt && !p.conf?.stopAts) {
    delete p.enough;
    delete p.stopped;
    return;
  }
  const table = !!buildOf(rules, p.build)?.tableOf, items = productsOf(rules, p);
  const stopped = items.filter((item) => {
    const limit = limitOf(p, item);
    return limit !== null && have(item) > (isStopped(p, item, table) ? Math.floor(limit * 0.9) : limit - 1);
  });
  if (table && stopped.length) p.stopped = stopped;
  else delete p.stopped;
  if (items.length && stopped.length === items.length) p.enough = true;
  else delete p.enough;
}

/** "Limite atteinte : 100 bois". */
export function limitWhy(rules: Rules, p: Placed): Why {
  const list = productsOf(rules, p).filter((item) => limitOf(p, item) !== null).map((item) => `${limitOf(p, item)} ${nameOf(rules, item).toLowerCase()}`);
  return why("enough_stock", { list: list.join(", ") });
}

/** The ways already worked out for one state: a window asks the same ones for each recipe and each reserve. */
const known = new WeakMap<GameState, GraphIndex>();
function linkedIn(s: GameState, rules: Rules): (a: number, b: number) => boolean {
  let index = known.get(s);
  if (!index) known.set(s, index = newGraphIndex());
  return (a, b) => routeSpan(s, a, b, rules, undefined, index) !== null;
}

/** The products of a placed building and their limits, for its window. `all`: those of the unticked recipes too. */
export function productLimits(s: GameState, rules: Rules, p: Placed, linked: (a: number, b: number) => boolean = linkedIn(s, rules), all = false): ProductLimit[] {
  const table = !!buildOf(rules, p.build)?.tableOf;
  const items = all && table ? tableBuilds(rules, p).map((b) => b.workshop!.out[0].id) : productsOf(rules, p);
  return items.map((item) => ({ item, limit: limitOf(p, item), have: stockFor(s, rules, p, item, linked), enough: isStopped(p, item, table) }));
}

/** The `set` of a `configure` action that gives `item` this limit (null: none). */
export const limitSet = (rules: Rules, p: Placed, item: string, limit: number | null): BuildConfSet =>
  buildOf(rules, p.build)?.tableOf ? { stopAts: { [item]: limit } } : { stopAt: limit };
