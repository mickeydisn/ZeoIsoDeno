/** How many plants or rocks a post would find around the middle of its place. Pure. */
import { tileKey } from "./graph.ts";
import { postRule } from "./rules.ts";
import type { ExtractorDef, GameState, Point, Rules, WorldView } from "./types.ts";

export function supplyAround(s: GameState, rules: Rules, view: WorldView, ex: ExtractorDef, mid: Point): number | null {
  return view.near?.(mid.x, mid.y, ex.radius).filter((it) => s.harvested[tileKey(it.x, it.y)] === undefined && postRule(rules, ex, it.sheet, it.label) !== undefined).length ?? null;
}
