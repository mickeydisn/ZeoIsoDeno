/** What a growing building may still take: the tiers, the limits and why a block is refused. Pure. */

import { quarterRoom, type RoomContext } from "../quarters/room.ts";
import { isCourtTarget, type GrowKind, type GrowsDef, type GrowTier } from "./types.ts";
import { isFree, WAY_MOST } from "./free.ts";
import { kindOf } from "./lookup.ts";

/** Why a block may not be added. `ratio`: the tiers; `people`: a monument waits for the town to grow. */
export type GrowWhy = "locked" | "full" | "ratio" | "places" | "most" | "branch" | "branch_key" | "trades" | "asks" | "near" | "people" | "age";

/** What a building may still take: after what is grown (`done`) and the order `units`. */
export interface GrowRoom {
  /** Units in all, grown and ordered. */
  total: number;
  max: number;
  /** The tier of the next unit (none: no tiers, or the building is full). */
  tier?: GrowTier;
  /** `limit` 0: not at this size; `opens` is then the number of units in all from which it may be added. */
  kinds: { id: string; count: number; limit: number; locked: boolean; can: boolean; opens?: number; why?: GrowWhy; asks?: string[]; people?: { have: number; need: number } }[];
  /** Of a quarter with levels (quarters/room.ts). `branches.key`: a new branch waits for a key block. */
  quarter?: {
    places: { used: number; max: number };
    branches?: { taken: string[]; open: string[]; max?: number; key?: boolean };
    trades?: { used: number; max: number };
    decor: number;
    rest: number;
  };
  /** The units of the kinds that work, and their limit for the next one (the tier sets one). */
  working?: { count: number; limit: number };
  /** Ids of the kinds that can be added next. */
  next: string[];
  /** The first unit of `units` that may not be there (`at`: its place, counting one by one). Absent: the order is valid. */
  refused?: { at: number; kind: string; why: "unknown" | GrowWhy; asks?: string[] };
}

const tierOf = (g: GrowsDef, unit: number) => g.tiers?.find((t) => t.upTo >= unit);

/** The units of `k` the yards there are allow (`perYard`): a storage place stays airy. */
const byYards = (g: GrowsDef, k: GrowKind, count: ReadonlyMap<string, number>) => {
  if (!k.perYard) return Infinity;
  const sum = (is: (q: GrowKind) => boolean) => g.kinds.reduce((n, q) => n + (is(q) ? count.get(q.id) ?? 0 : 0), 0);
  // the yards are shared by every kind they limit
  return k.perYard * (1 + sum((q) => isCourtTarget(q.target))) - sum((q) => !!q.perYard && q.id !== k.id);
};

/**
 * The tiers (growing/types.ts), unit by unit in the player's order. What is grown is never judged: a kind above its
 * limit (an older save) is only blocked until a tier allows it. `max`: the size its level allows (levels.ts, `sizeOf`).
 */
export function growRoom(g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[] = [], unlocks: string[] = [], max = g.max, quarter?: RoomContext): GrowRoom {
  if (g.levels && quarter) return quarterRoom(g, done, units, unlocks, max, quarter);
  const count = new Map<string, number>();
  let total = 0, at = 0, refused: GrowRoom["refused"];
  const add = (kind: string, n: number) => (count.set(kind, (count.get(kind) ?? 0) + n), total += isFree(kindOf(g, kind)) ? 0 : n);
  for (const d of done) add(d.kind, d.n);
  const working = () => g.kinds.reduce((n, k) => n + (k.gives?.work ? count.get(k.id) ?? 0 : 0), 0);
  const locked = (k: GrowKind) => !!k.unlock && !unlocks.includes(k.unlock);
  for (const u of units) {
    for (let i = 0; i < u.n; i++, at++) {
      if (!refused) {
        const k = kindOf(g, u.kind), limit = k && isFree(k) ? k.most ?? WAY_MOST : Math.min(tierOf(g, total + 1)?.most[u.kind] ?? g.max, k ? byYards(g, k, count) : g.max);
        const alone = !isFree(k) && (count.get(u.kind) ?? 0) + 1 > (k?.most ?? Infinity);
        const crowd = !!k?.gives?.work && working() + 1 > (tierOf(g, total + 1)?.working ?? g.max);
        const why = !k ? "unknown" : locked(k) ? "locked" : !isFree(k) && total + 1 > max ? "full" : alone ? "most" : (count.get(u.kind) ?? 0) + 1 > limit || crowd ? "ratio" : undefined;
        if (why) refused = { at, kind: u.kind, why };
      }
      add(u.kind, 1);
    }
  }
  const tier = total < g.max ? tierOf(g, total + 1) : undefined;
  const kinds = g.kinds.map((k) => {
    const n = count.get(k.id) ?? 0, limit = isFree(k) ? k.most ?? WAY_MOST : Math.min(tier?.most[k.id] ?? g.max, byYards(g, k, count), k.most ?? g.max);
    let opens: number | undefined;
    if (limit === 0) {
      const i = g.tiers?.findIndex((t) => (t.most[k.id] ?? g.max) > 0) ?? -1;
      if (i > 0) opens = g.tiers![i - 1].upTo + 1;
    }
    const crowd = !!k.gives?.work && working() >= (tier?.working ?? g.max);
    return { id: k.id, count: n, limit, locked: locked(k), can: !locked(k) && (isFree(k) || total < max) && n < limit && !crowd, ...(opens ? { opens } : {}) };
  });
  return { total, max, ...(tier ? { tier } : {}), ...(tier?.working !== undefined ? { working: { count: working(), limit: tier.working } } : {}), kinds, next: kinds.filter((k) => k.can && !isFree(kindOf(g, k.id))).map((k) => k.id), ...(refused ? { refused } : {}) };
}
