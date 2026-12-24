/**
 * Which resources a building shows as icons, the same on the iso view and on the maps (only the
 * choice is shared: each view places them its own way). Pure.
 */
import { buildOf } from "./rules.ts";
import type { Placed, Rules, Stack } from "./types.ts";

/** What it is set to (the sorting arm, the reserve) or what it makes, if there is such a thing. */
export function shownOver(rules: Rules, p: Placed): string | null {
  const def = buildOf(rules, p.build);
  if (!def || !p.built) return null;
  if (def.arm || def.role === "depot") return p.conf?.only?.[0] ?? null;
  return def.workshop?.out[0]?.id ?? def.extractor?.item ?? null;
}

/** As `shownOver`; a building with nothing set nor made shows what it holds, the two biggest stacks. */
export function shownOrHeld(rules: Rules, p: Placed): string[] {
  const set = shownOver(rules, p);
  if (set) return [set];
  if (!p.built) return [];
  const biggest = (list: Stack[] | undefined) => (list ?? []).filter((s) => s.n > 0).sort((a, b) => b.n - a.n).slice(0, 2).map((s) => s.id);
  const store = biggest(p.store);
  return store.length ? store : biggest(p.input);
}
