/** Everything a building holds, group by group, for its card. Pure. */
import { capacityOf } from "@iso-engine/game/sites/levels.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { Placed, Rules, Stack } from "@iso-engine/game/types.ts";

export interface Holding {
  title: string;
  /** The biggest first. `cap`: the most of this item. */
  items: { id: string; name: string; n: number; cap?: number }[];
  total: number;
  /** The most of the whole group. */
  cap?: number;
}

/** The groups that hold something; empty: nothing inside. */
export function contentsOf(rules: Rules, p: Placed): Holding[] {
  const def = rules.builds.find((b) => b.id === p.build), w = def?.workshop;
  const group = (title: string, list: Stack[] | undefined, cap?: number, each?: number): Holding => {
    const items = (list ?? []).filter((s) => s.n > 0).sort((a, b) => b.n - a.n)
      .map((s) => ({ id: s.id, name: nameOf(rules, s.id), n: s.n, ...(each ? { cap: each } : {}) }));
    return { title, items, total: items.reduce((n, s) => n + s.n, 0), ...(cap ? { cap } : {}) };
  };
  return [
    group(w ? "Output" : "Stock", p.store, w ? w.outCap : capacityOf(def, p) || undefined),
    group("Input", p.input, undefined, w?.inCap ?? def?.school?.inCap),
    group("By-products", p.by, undefined, w?.byCap),
    group("In its claw", p.arm?.item ? [{ id: p.arm.item, n: 1 }] : []),
  ].filter((g) => g.items.length);
}
