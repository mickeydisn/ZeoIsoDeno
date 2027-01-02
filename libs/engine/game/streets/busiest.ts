/**
 * Which stretch of road to better next, for whoever does it by himself (the mayor of the city, the robot): the most
 * walked one, else the nearest to the town hall, with the best kind what is spare can pay. Pure.
 */
import { trafficAt } from "../conf.ts";
import { tileKey } from "../roads/graph.ts";
import { growMissing } from "../growing/pay.ts";
import { stockOf } from "../roads/roads.ts";
import type { GameState, PathKind, Point, Rules, Stack } from "../types.ts";
import { roadKinds, stretchBill, stretches } from "./stretch.ts";

/** Pieces of each material left alone, whatever is waited for. */
export const KEEP = 30;

/** What the works in hand still wait for: sites, next levels, orders of the quarters. */
export function promised(s: GameState, rules: Rules): Map<string, number> {
  const out = new Map<string, number>();
  const add = (list: readonly Stack[] | undefined) => {
    for (const x of list ?? []) out.set(x.id, (out.get(x.id) ?? 0) + x.n);
  };
  for (const p of s.placed) {
    if (!p.built) add(p.due);
    add(p.rise?.due);
    if (p.grow?.order) add(growMissing(rules, p, p.input));
  }
  return out;
}

/**
 * `spare`: pieces of an item that may go into a road. Null: nothing to better, or nothing to pay it with.
 */
export function busiestUpgrade(s: GameState, rules: Rules, spare: (item: string) => number, hall?: Point): { tiles: Point[]; kind: PathKind } | null {
  const has = new Map<string, number>(), left = (item: string) => has.get(item) ?? has.set(item, spare(item)).get(item)!;
  const costs = (k: PathKind) => {
    const d = rules.settings.pathKinds[k];
    return [...(d.item ? [{ id: d.item, n: d.n ?? 0 }] : []), ...(d.also ?? [])];
  };
  // cheap way out, before the map is read: not one tile of any kind can be paid
  const kinds = roadKinds(s, rules).filter((k) => k !== "earth" && costs(k).every((c) => left(c.id) >= c.n));
  if (!kinds.length) return null;
  const at = hall ?? { x: 0, y: 0 };
  const ranked = stretches(s.paths).map((tiles) => ({
    tiles,
    walked: tiles.reduce((n, t) => n + trafficAt(s, rules, tileKey(t.x, t.y)), 0) / tiles.length,
    far: Math.hypot(tiles[0].x - at.x, tiles[0].y - at.y),
  })).sort((a, b) => b.walked - a.walked || a.far - b.far);
  for (const { tiles } of ranked) {
    for (const kind of kinds) {
      const bill = stretchBill(s, rules, tiles, kind);
      // the best first: a lesser kind only when the better one cannot be paid
      if (!bill.tiles.length) break;
      if (bill.lines.every((l) => l.need <= left(l.item))) return { tiles: bill.tiles, kind };
    }
  }
  return null;
}

/** What is in the bag and the reserves, less what the works wait for and `KEEP`. */
export function spareOf(s: GameState, rules: Rules, stock = (item: string) => stockOf(s, rules, item)): (item: string) => number {
  let waits: Map<string, number> | undefined;
  return (item) => stock(item) - ((waits ??= promised(s, rules)).get(item) ?? 0) - KEEP;
}
