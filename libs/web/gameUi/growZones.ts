/**
 * The harvest zones of a growing building: one per kind that gathers, around its part, and the larger one the order
 * would give (dashed). Pure.
 */
import { growsOf, partReach } from "@iso-engine/game/growing.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import { tilesWithin } from "@iso-engine/game/zones.ts";
import { groveOf } from "@iso-engine/game/growing.ts";
import type { GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import type { GrowsDef } from "@iso-engine/game/growTypes.ts";

const COLORS = ["#f2d15a", "#5ab0ff", "#ff7a59", "#7ee08a", "#d98cff", "#ffffff", "#40e0d0", "#ff9ecb", "#c9a06a", "#b8e04a"];
export const kindColor = (g: GrowsDef, kind: string): string => COLORS[Math.max(0, g.kinds.findIndex((k) => k.id === kind)) % COLORS.length];

export interface GrowZone {
  kind: string;
  mid: Point;
  r: number;
  /** Those tiles instead of the disc (plantations). */
  tiles?: Point[];
  color: string;
  /** What the order would give, not there yet. */
  dashed: boolean;
}

/** The zones of building `id`; `kind`: that one only. A kind not opened yet is shown around the building. */
export function growZones(s: GameState, rules: Rules, id: number, kind: string | null = null): GrowZone[] {
  const p = s.placed.find((q) => q.id === id), g = p && growsOf(rules, p);
  if (!p || !g) return [];
  return g.kinds.flatMap((k): GrowZone[] => {
    const work = k.gives?.work, def = work && rules.builds.find((b) => b.id === work.build), base = def?.extractor ?? def?.planter ?? def?.haul;
    if (!work || !base || kind && k.id !== kind) return [];
    const part = s.placed.find((q) => q.part?.of === id && q.part.kind === k.id);
    const ordered = (p.grow?.order?.units ?? []).reduce((n, u) => n + (u.kind === k.id ? u.n : 0), 0);
    const mid = centerOf(part ?? p), color = kindColor(g, k.id);
    const reach = part && partReach(s, rules, part, p.grow?.order?.units);
    // a nursery, there or ordered, with plantations: they are its zone
    const grove = def!.planter && (part || ordered) ? groveOf(p) : [];
    if (grove.length) return [{ kind: k.id, mid, r: reach?.radius ?? 0, tiles: grove, color, dashed: !part }];
    const now = reach ? reach.radius : 0;
    // a kind not opened yet: what its first part would reach
    const next = reach ? reach.next : ordered ? base.radius + (work.radius ?? 0) * (ordered - 1) : 0;
    return [...(part ? [{ kind: k.id, mid, r: now, color, dashed: false }] : []), ...(next > now ? [{ kind: k.id, mid, r: next, color, dashed: true }] : [])];
  });
}

/** The tiles of a zone. */
export function zoneTiles({ mid, r, tiles }: Pick<GrowZone, "mid" | "r" | "tiles">): [number, number][] {
  return (tiles ?? tilesWithin(mid, r)).map((t) => [t.x, t.y]);
}

/** Whether `p` is a growing building or a part of one: its building. */
export const growOwner = (rules: Rules, p: Placed): { id: number; kind: string | null } | null =>
  p.part ? { id: p.part.of, kind: p.part.kind } : growsOf(rules, p) ? { id: p.id, kind: null } : null;
