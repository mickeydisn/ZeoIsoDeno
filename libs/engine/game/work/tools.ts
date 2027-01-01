/**
 * The tools by age: each item with `use` belongs to a family (axe, pickaxe...) and a tier. A
 * gesture takes the best tool of the family the player owns: faster, and with one clear extra
 * (more pieces a gesture, or a longer reach). A post may be given a spare set of its family.
 * Rules without `use` (older files) keep the old rule: own the named item, divide by its speed.
 */
import { buildOf, itemOf } from "../rules/lookup.ts";
import type { GameState, HarvestRule, ItemDef, Placed, Rules, ToolFamily } from "../types.ts";

/** The best owned tool of a family with at least `tier`; undefined: bare hands. */
export function bestTool(s: GameState, rules: Rules, family: ToolFamily, tier = 1): ItemDef | undefined {
  let best: ItemDef | undefined;
  for (const id of s.tools) {
    const item = itemOf(rules, id);
    if (item?.use?.family !== family || item.use.tier < tier) continue;
    if (!best || item.use.tier > best.use!.tier) best = item;
  }
  return best;
}

/** What the player's tools give on a gesture of this rule: speed, pieces more, tiles of reach more. */
export function gesture(rule: HarvestRule, s: GameState, rules: Rules): { speed: number; more: number; reach: number; item?: string } {
  const none = { speed: 1, more: 0, reach: 0 };
  if (!rule.tool) return none;
  const family = itemOf(rules, rule.tool.item)?.use?.family;
  if (!family) return s.tools.includes(rule.tool.item) ? { ...none, speed: rule.tool.speed, item: rule.tool.item } : none;
  const t = bestTool(s, rules, family, rule.tool.tier);
  return t ? { speed: t.use!.speed, more: t.use!.more ?? 0, reach: t.use!.reach ?? 0, item: t.id } : none;
}

/** What the hands are seen doing on a plant or a rock: the gesture of the tool in hand, else they pick. */
export function gestureName(rule: HarvestRule, s: GameState, rules: Rules): "chop" | "mine" | "build" | "gather" {
  const item = gesture(rule, s, rules).item, family = item && itemOf(rules, item)?.use?.family;
  return family === "axe" ? "chop" : family === "pickaxe" ? "mine" : family === "hammer" ? "build" : "gather";
}

/** How much faster a building site goes with the best hammer. */
export function hammerFactor(s: GameState, rules: Rules): { speed: number; reach: number } {
  const t = bestTool(s, rules, "hammer");
  return { speed: t?.use?.speed ?? 1, reach: t?.use?.reach ?? 0 };
}

/** The family of tools a post works with: the one of the harvest rule that gives what it takes. */
export function postFamily(rules: Rules, build: string): ToolFamily | undefined {
  const item = buildOf(rules, build)?.extractor?.item;
  if (!item) return undefined;
  for (const h of rules.harvest) {
    if (h.gives?.id !== item || !h.tool) continue;
    const family = itemOf(rules, h.tool.item)?.use?.family;
    if (family) return family;
  }
  return undefined;
}

/** The spare set this post could get now: the player's best tool of its family, better than what it has. */
export function postOffer(s: GameState, rules: Rules, p: Placed): ItemDef | undefined {
  const family = p.built ? postFamily(rules, p.build) : undefined;
  if (!family) return undefined;
  const had = p.gear ? itemOf(rules, p.gear)?.use?.tier ?? 0 : 0;
  return bestTool(s, rules, family, had + 1);
}

/** How much faster a post works with its tools: 10 % more per tier; 1 without. */
export function gearFactor(rules: Rules, p: Placed | undefined): number {
  const tier = p?.gear ? itemOf(rules, p.gear)?.use?.tier ?? 0 : 0;
  return 1 + 0.1 * tier;
}
