/**
 * The ways of a growing quarter are free: they take no unit of its size, only the tiles of this allowance, which grows
 * with it. And the flag the player puts on the map, toward which it rather grows. Pure.
 */
import { placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import type { GrowAsk, GrowsDef, GrowState } from "../growing/types.ts";
import type { GameState, Placed } from "../types.ts";

/** Way tiles for a quarter of `units` units, beside the walk round its court. */
const FIRST = 24, EACH = 4;
/** The allowance at the size a quarter has now (that of its tier), and at its full size. */
export function waysOf(g: Pick<GrowsDef, "tiers" | "max">, units: number): { now: number; most: number } {
  const upTo = g.tiers?.find((t) => t.upTo > units)?.upTo ?? g.max;
  return { now: FIRST + EACH * upTo, most: FIRST + EACH * g.max };
}

/** The flag as the generator is told of it, from the start tile. */
export const flagAsk = (p: Pick<Placed, "x" | "y"> & { grow?: Pick<GrowState, "flag"> }): Pick<GrowAsk, "flag"> =>
  p.grow?.flag ? { flag: [p.grow.flag.x - p.x, p.grow.flag.y - p.y] } : {};

/** The action `growFlag`: the flag of a quarter is put on a tile, wherever it is, or taken away. What stands does not move. */
export function growFlag(c: Ctx, id: number, at: { x: number; y: number } | null): void {
  const p = placedOf(c.s, id);
  if (!p?.grow || (at && (!Number.isInteger(at.x) || !Number.isInteger(at.y)))) throw new Refusal("unknown");
  if (at) p.grow.flag = { x: at.x, y: at.y };
  else delete p.grow.flag;
  c.events.push({ type: "growOrdered", id });
}

/** The quarters that have a flag, for who draws it. */
export const flagsOf = (s: Pick<GameState, "placed">): { id: number; x: number; y: number }[] => s.placed.flatMap((p) => p.grow?.flag ? [{ id: p.id, ...p.grow.flag }] : []);
