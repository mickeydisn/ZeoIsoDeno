/** The plants around a post: those it can take now, and whether its worker reaches them. */

import type { Ctx } from "../ctx.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { regrowOf } from "../day/nourriture.ts";
import { buildOf, postRule } from "../rules/lookup.ts";
import type { ExtractorDef, HarvestRule, Placed, Point, WorldView } from "../types.ts";

type NearPlant = ReturnType<NonNullable<WorldView["near"]>>[number];

/** A plant that can be taken now: how far from the post's middle, its pieces, when it grows back. */
export type Plant = { x: number; y: number; d: number; n: number; regrow: number | null; rule: HarvestRule };

/** What a plant is for a post: its rule when it can be taken now, "coming" when it grows back, null when it gives nothing. */
export function ruleNow(c: Ctx, ex: ExtractorDef, pl: NearPlant): HarvestRule | "coming" | null {
  const rule = postRule(c.rules, ex, pl.sheet, pl.label);
  if (!rule?.gives) return null;
  const until = c.s.harvested[tileKey(pl.x, pl.y)];
  if (until !== undefined) return until !== null ? "coming" : null;
  return rule;
}

export function plantOf(c: Ctx, pl: NearPlant, rule: HarvestRule, d: number): Plant {
  return { x: pl.x, y: pl.y, d, n: pl.n ?? rule.gives!.n, regrow: regrowOf(c.s, rule, tileKey(pl.x, pl.y), c.rules), rule };
}

/** The plants in reach of the post that give the post's item and are alive (the nearest first, then by place). */
export function plantsOf(c: Ctx, post: Placed, ex: ExtractorDef, mid: Point = centerOf(post)) {
  const alive: Plant[] = []; // (`mid`: a big post, 3 x 3, takes from the plants around its middle)
  let coming = false;
  for (const pl of c.view?.near?.(mid.x, mid.y, ex.radius) ?? []) {
    const rule = ruleNow(c, ex, pl);
    if (rule === "coming") coming = true;
    else if (rule) alive.push(plantOf(c, pl, rule, Math.hypot(pl.x - mid.x, pl.y - mid.y)));
  }
  alive.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
  return { alive, coming };
}

/** Is there water on the straight way from `mid` to `p`? */
export function crossesWater(c: Ctx, mid: Point, p: Point): boolean {
  const n = Math.ceil(Math.hypot(p.x - mid.x, p.y - mid.y));
  return !!c.view?.water?.(Array.from({ length: n }, (_, i) => ({ x: Math.round(mid.x + (p.x - mid.x) * (i + 1) / n), y: Math.round(mid.y + (p.y - mid.y) * (i + 1) / n) }))).length;
}

/** For a part that reaches far: true when the plant is close to its post, or no water lies on the straight way to it. */
export function dryWay(c: Ctx, post: Placed, own: number, mid: Point) {
  return (p: Point) => !post.part || Math.hypot(p.x - mid.x, p.y - mid.y) <= own || !crossesWater(c, mid, p);
}

/** Is a plant the post can take alive in its reach now? (a post marked gone may have one again) */
export function plantInReach(c: Ctx, post: Placed, ex: ExtractorDef): boolean {
  const mid = centerOf(post), own = post.part ? buildOf(c.rules, post.build)!.extractor!.radius : ex.radius;
  return plantsOf(c, post, ex, mid).alive.some(dryWay(c, post, own, mid));
}
