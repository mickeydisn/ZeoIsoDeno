/** How many plants or rocks a post would find around the middle of its place; `under`: its cells, where they will be destroyed. Pure. */
import { isCleared } from "../land/clearing.ts";
import { tileKey } from "../roads/graph.ts";
import { postRule } from "../rules/lookup.ts";
import type { ExtractorDef, GameState, Point, Rules, WorldView } from "../types.ts";

export function supplyAround(s: GameState, rules: Rules, view: WorldView, ex: ExtractorDef, mid: Point, under: Point[] = []): number | null {
  const own = new Set(under.map((c) => tileKey(c.x, c.y)));
  return view.near?.(mid.x, mid.y, ex.radius).filter((it) => s.harvested[tileKey(it.x, it.y)] === undefined && !(own.has(tileKey(it.x, it.y)) && isCleared(it)) && postRule(rules, ex, it.sheet, it.label) !== undefined).length ?? null;
}
