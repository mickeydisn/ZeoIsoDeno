/**
 * The production limit of each item a building makes: a workshop or a harvest post stops when the reserves a path links
 * to it hold that many, and starts again 10 % lower. One number for a building with one product (`conf.stopAt`), one by
 * product for a worked table part (`conf.stopAts`). With the mayor alone, a limit nobody set by hand is one stack for
 * each building that makes the item. A by-product never stops the work: over that number it is just not kept. Pure.
 */
import { type GraphIndex, linkedTo, newGraphIndex } from "../roads/graph.ts";
import { ofKind } from "../kinds.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { STORE_STACK } from "./stacks.ts";
import { tableBuilds, tickedBuilds } from "../work/tableWork.ts";
import { amountOf } from "./piles.ts";
import { capacityOf } from "../sites/levels.ts";
import { why } from "../people/walking.ts";
import type { BuildConfSet, GameState, Placed, Rules, Why } from "../types.ts";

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

type Linked = (a: number, b: number) => boolean;

/** The buildings that make each item and have a reserve (all of them while there is none): counted once a step. */
const counted = new WeakMap<GameState, { time: number; len: number; n: Map<string, number> }>();
function producers(s: GameState, rules: Rules, linked: Linked): Map<string, number> {
  const old = counted.get(s);
  if (old?.time === s.time && old.len === s.placed.length) return old.n;
  const n = new Map<string, number>(), depots = ofKind(s, rules, "depot").filter((d) => d.built);
  for (const p of s.placed) {
    if (!p.built) continue;
    const items = new Set([...productsOf(rules, p), ...buildOf(rules, p.build)?.workshop?.out.map((o) => o.id) ?? []]);
    if (!items.size || (depots.length && !depots.some((d) => linked(p.id, d.id)))) continue;
    for (const item of items) n.set(item, (n.get(item) ?? 0) + 1);
  }
  counted.set(s, { time: s.time, len: s.placed.length, n });
  return n;
}

/** The automatic limit of an item: one stack for each linked building that makes it. */
export const pileLimit = (s: GameState, rules: Rules, item: string, linked: Linked = linkedIn(s, rules)): number =>
  STORE_STACK * Math.max(1, producers(s, rules, linked).get(item) ?? 0);

/** The places the reserves need: every automatic limit, with half as much again so that things spread. */
export function storeTarget(s: GameState, rules: Rules, linked: Linked = linkedIn(s, rules)): number {
  let n = 0;
  for (const k of producers(s, rules, linked).values()) n += k * STORE_STACK;
  return Math.ceil(n * 1.5);
}

/** The reserves hold what the city needs of places: the mayor builds no more. */
export function stocked(s: GameState, rules: Rules): boolean {
  const places = ofKind(s, rules, "depot").reduce((n, d) => n + (d.built ? capacityOf(buildOf(rules, d.build), d) : 0), 0);
  return places > 0 && places >= storeTarget(s, rules);
}

/** Set by the player: never replaced. The start value (one stack, untouched) is not. */
const byHand = (p: Placed): boolean => !!(p.conf?.hand || p.conf?.stopAts || (p.conf?.stopAt ?? STORE_STACK) !== STORE_STACK);

/** The limit that holds now: the player's, or with the mayor alone the automatic one. */
export const limitIn = (s: GameState | undefined, rules: Rules, p: Placed, item: string, linked?: Linked): number | null =>
  s?.mayor?.mode === "auto" && !byHand(p) ? pileLimit(s, rules, item, linked) : limitOf(p, item);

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
export function updateLimits(rules: Rules, p: Placed, have: (item: string) => number, s?: GameState, linked?: Linked): void {
  if (!p.conf?.stopAt && !p.conf?.stopAts && s?.mayor?.mode !== "auto") {
    delete p.enough;
    delete p.stopped;
    return;
  }
  const table = !!buildOf(rules, p.build)?.tableOf, items = productsOf(rules, p);
  const stopped = items.filter((item) => {
    const limit = limitIn(s, rules, p, item, linked);
    return limit !== null && have(item) > (isStopped(p, item, table) ? Math.floor(limit * 0.9) : limit - 1);
  });
  if (table && stopped.length) p.stopped = stopped;
  else delete p.stopped;
  if (items.length && stopped.length === items.length) p.enough = true;
  else delete p.enough;
}

/** "Limite atteinte : 100 bois". */
export function limitWhy(rules: Rules, p: Placed, s?: GameState): Why {
  const list = productsOf(rules, p).flatMap((item) => {
    const limit = limitIn(s, rules, p, item);
    return limit === null ? [] : [`${limit} ${nameOf(rules, item).toLowerCase()}`];
  });
  return why("enough_stock", { list: list.join(", ") });
}

/** The ways already worked out for one state: a window asks the same ones for each recipe and each reserve. */
const known = new WeakMap<GameState, GraphIndex>();
export function linkedIn(s: GameState, rules: Rules): (a: number, b: number) => boolean {
  let index = known.get(s);
  if (!index) known.set(s, index = newGraphIndex());
  return (a, b) => linkedTo(s, a, rules, undefined, index).has(b);
}

/** The products of a placed building and their limits, for its window. `all`: those of the unticked recipes too. */
export function productLimits(s: GameState, rules: Rules, p: Placed, linked: (a: number, b: number) => boolean = linkedIn(s, rules), all = false): ProductLimit[] {
  const table = !!buildOf(rules, p.build)?.tableOf;
  const items = all && table ? tableBuilds(rules, p).map((b) => b.workshop!.out[0].id) : productsOf(rules, p);
  return items.map((item) => ({ item, limit: limitIn(s, rules, p, item, linked), have: stockFor(s, rules, p, item, linked), enough: isStopped(p, item, table) }));
}

/** The `set` of a `configure` action that gives `item` this limit (null: none). */
export const limitSet = (rules: Rules, p: Placed, item: string, limit: number | null): BuildConfSet =>
  buildOf(rules, p.build)?.tableOf ? { stopAts: { [item]: limit } } : { stopAt: limit };
