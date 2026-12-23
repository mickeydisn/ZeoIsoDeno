/** The four ladders of the player's tools (axe, pick, bag, cart): what he has and the next step. Pure. */
import { count } from "@iso-engine/game/inventory.ts";
import { itemOf } from "@iso-engine/game/rules.ts";
import { bestTool } from "@iso-engine/game/tools.ts";
import { carryOf } from "@iso-engine/game/walking.ts";
import type { Action, GameState, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";

export interface ToolStep {
  id: "axe" | "pickaxe" | "bag" | "cart";
  name: string;
  /** What he has now, in a few words. */
  now: string;
  /** The next step, or null at the top: its picture (an item id), price, gain, and the action that buys it. */
  next: null | { name: string; picture: string; cost: Stack[]; gain: string; action: Action; locked: string | null };
}

/** The first research that raises `effect` above `have`, the closest one first. */
function research(s: GameState, rules: Rules, effect: "bag" | "carry", have: number): UnlockDef | undefined {
  return rules.unlocks.filter((u) => !s.unlocks.includes(u.id) && (u.effects[effect] ?? 0) > have)
    .sort((a, b) => a.effects[effect]! - b.effects[effect]!)[0];
}

function fromResearch(s: GameState, rules: Rules, effect: "bag" | "carry", have: number, gain: (n: number) => string): ToolStep["next"] {
  const u = research(s, rules, effect, have);
  if (!u) return null;
  const before = (u.needs ?? []).find((id) => !s.unlocks.includes(id));
  const locked = u.age && s.age < u.age ? `Âge ${u.age}` : before ? `D'abord : ${rules.unlocks.find((x) => x.id === before)?.name ?? before}` : null;
  return { name: u.name, picture: u.cost[0]?.id ?? "", cost: u.cost, gain: gain(u.effects[effect]!), action: { type: "research", unlock: u.id }, locked };
}

function fromRecipe(s: GameState, rules: Rules, family: "axe" | "pickaxe"): Omit<ToolStep, "id" | "name"> {
  const has = bestTool(s, rules, family);
  const next = rules.items.filter((i) => i.use?.family === family && i.use.tier > (has?.use?.tier ?? 0))
    .sort((a, b) => a.use!.tier - b.use!.tier)
    .map((item) => ({ item, recipe: rules.recipes.find((r) => r.out.id === item.id) }))
    .find((x) => x.recipe);
  const now = has?.name ?? "Tes mains";
  if (!next) return { now, next: null };
  const { item, recipe } = next, times = item.use!.speed / (has?.use?.speed ?? 1);
  const locked = recipe!.needs && !s.unlocks.includes(recipe!.needs) ? `D'abord : ${rules.unlocks.find((u) => u.id === recipe!.needs)?.name ?? recipe!.needs}` : null;
  const gain = times > 1 ? `${Math.round((times - 1) * 100)} % plus vite` : `+${item.use!.more ?? 1} par coup`;
  return { now, next: { name: item.name, picture: item.id, cost: recipe!.in, gain, action: { type: "craft", recipe: recipe!.id }, locked } };
}

export function toolSteps(s: GameState, rules: Rules): ToolStep[] {
  const carry = carryOf(s, rules);
  return [
    { id: "axe", name: "Hache", ...fromRecipe(s, rules, "axe") },
    { id: "pickaxe", name: "Pioche", ...fromRecipe(s, rules, "pickaxe") },
    { id: "bag", name: "Sac", now: `${s.inventory.size} places`, next: fromResearch(s, rules, "bag", s.inventory.size, (n) => `${n} places`) },
    { id: "cart", name: "Porteurs", now: `${carry} pièces`, next: fromResearch(s, rules, "carry", carry, (n) => `Portent ${n} pièces`) },
  ];
}

/** What he can pay it with, to grey the button. */
export const inBag = (s: GameState, id: string): number => count(s.inventory, id);
export const nameOfItem = (rules: Rules, id: string): string => itemOf(rules, id)?.name ?? id;
