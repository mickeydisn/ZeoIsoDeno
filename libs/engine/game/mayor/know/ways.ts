/**
 * The cheaper way: what a way to get a thing costs in raw pieces, counted once from the rules (digging and picking cost
 * none; 3 wood for 1 coal is dear beside a colliery). A by-product that is wanted counts for the way that leaves it.
 */
import { placesOf } from "../../conf.ts";
import { outs } from "../../rules/lookup.ts";
import type { BuildDef, Placed, Rules } from "../../types.ts";
import { cold } from "../place/currents.ts";
import { cut, gone, spent } from "./chain.ts";
import { sourceBy } from "./ideal.ts";
import type { Knowledge } from "./knowledge.ts";

const counted = new WeakMap<Rules, Map<string, number>>();

/** A batch's input is shared by pieces between `item` and the other outputs that count: the factor on what one piece takes. */
function share(def: BuildDef, item: string, counts: (o: { id: string; n: number }, mine: number) => number): number {
  const out = def.workshop?.out ?? [], mine = (out.find((o) => o.id === item) ?? out[0])?.n ?? 1;
  return mine / out.reduce((n, o) => n + (o.id === item ? 0 : counts(o, mine)), mine);
}

/** Raw pieces in one piece: 1 for what is dug or picked, else the least its recipes take. */
function raw(rules: Rules, item: string, path: string[] = []): number {
  const known = counted.get(rules) ?? counted.set(rules, new Map()).get(rules)!, was = known.get(item);
  if (was !== undefined) return was;
  if (path.includes(item)) return Infinity;
  const made = rules.builds.filter((b) => !b.planet && outs(b, item) > 0);
  const hand = made.length ? undefined : rules.recipes.find((r) => r.out.id === item);
  // (a by-product comes with its main piece, which is taken too)
  const lists = hand ? [hand.in.map((c) => ({ id: c.id, n: c.n / hand.out.n }))] : made.some((b) => b.extractor) ? [] : made.map((b) => {
    const part = share(b, item, (o) => o.id === b.workshop!.out[0].id ? o.n : 0);
    return sourceBy(b, item).takes.map((c) => ({ id: c.id, n: c.n * part }));
  });
  const least = lists.length ? Math.min(...lists.map((l) => l.reduce((n, c) => n + c.n * raw(rules, c.id, [...path, item]), 0))) : 1;
  if (!path.length || least < Infinity) known.set(item, least);
  return least;
}

/** Raw pieces one piece of `item` costs when `def` makes it; `need`: the pieces still needed, a by-product counts up to them. */
export function costOf(rules: Rules, def: BuildDef, item: string, need: (id: string) => number = () => 0): number {
  if (def.extractor) return 0;
  const part = share(def, item, (o, mine) => Math.min(o.n, mine * need(o.id) / Math.max(1, need(item))));
  return part * sourceBy(def, item).takes.reduce((n, c) => n + c.n * raw(rules, c.id), 0);
}

/** Is post `q` a dear way to `item` while cheaper posts stand and give? `lack`: what is awaited, pieces a minute. */
export function dear(k: Knowledge, q: Placed, def: BuildDef, item: string, makers: Placed[], lack: number, pace: (def: BuildDef) => number): boolean {
  const { p } = k, need = (id: string) => k.bill.need.get(id) ?? 0, cost = costOf(p.rules, def, item, need);
  if (cost <= 0) return false;
  let gives = 0;
  for (const other of makers) {
    const d = p.def(other.build);
    if (other === q || !other.built || d.tableOf || costOf(p.rules, d, item, need) >= cost - 0.1) continue;
    if (spent(p, other) || gone(p, other) || cut(p, other) || cold(p, other)) continue;
    gives += placesOf(d, other) * pace(d);
  }
  return gives > 0 && gives >= lack;
}
