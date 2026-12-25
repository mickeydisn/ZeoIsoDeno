/**
 * Which resources a building shows as icons, the same on the iso view and on the maps (only the
 * choice is shared: each view places them its own way). Pure.
 */
import { growMissing } from "./growing.ts";
import { extractorOf, planterOf } from "./levels.ts";
import { buildOf } from "./rules.ts";
import { tickedBuilds } from "./tableWork.ts";
import type { GameState, Placed, Rules, Stack } from "./types.ts";
import { bedsOf } from "./walking.ts";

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

/** The detail view of Iso game 2: nothing, what the storages keep, or what the buildings make and who lives there. */
export type DetailMode = "off" | "stores" | "recipes";

const MODES: readonly DetailMode[] = ["off", "stores", "recipes"];

/** The next one, as Alt goes round them. */
export const nextMode = (m: DetailMode): DetailMode => MODES[(MODES.indexOf(m) + 1) % MODES.length];

/** As the browser keeps it: "0", "1", "2". The "1" of the two-state view is the storages. */
export const savedMode = (m: DetailMode): string => String(MODES.indexOf(m));
export const loadMode = (saved: string | null): DetailMode => MODES[Number(saved)] ?? "off";

/** A storage (reserve, depot, sorting arm): its filter, else the biggest stacks it holds. Nothing for another building. */
export function storeShown(rules: Rules, p: Placed): string[] {
  const def = buildOf(rules, p.build);
  return def && (def.arm || def.role === "depot") ? shownOrHeld(rules, p) : [];
}

/** What it is set to make: every ticked recipe of a worked table, the outputs of a workshop, what a post takes or plants. */
export function madeBy(rules: Rules, p: Placed): string[] {
  const def = buildOf(rules, p.build);
  if (!def || !p.built) return [];
  if (def.tableOf) return tickedBuilds(rules, p).flatMap((b) => b.workshop!.out.map((o) => o.id));
  if (def.workshop) return def.workshop.out.map((o) => o.id);
  const item = extractorOf(def, p)?.item ?? planterOf(def, p)?.item;
  return item ? [item] : [];
}

/** One box of the recipes view. `homes`: null for a building with no bed. `need`: what an order of growth still waits for. */
export interface RecipeBox {
  p: Placed;
  items: string[];
  homes: { lived: number; free: number } | null;
  need: string[];
}

/** One box for each building that has something to say: a growing building and its parts make one, on the building. */
export function recipeBoxes(rules: Rules, s: GameState): RecipeBox[] {
  const lived = new Map<number, number>();
  for (const z of s.citizens) lived.set(z.home, (lived.get(z.home) ?? 0) + 1);
  const boxes = new Map<number, RecipeBox>();
  for (const p of s.placed) if (!p.part) boxes.set(p.id, { p, items: [], homes: null, need: p.grow?.order ? growMissing(rules, p, p.input).slice(0, 3).map((x) => x.id) : [] });
  for (const p of s.placed) {
    const box = boxes.get(p.part?.of ?? p.id);
    if (!box) continue;
    for (const item of madeBy(rules, p)) if (!box.items.includes(item)) box.items.push(item);
    const beds = bedsOf(s, rules, p);
    if (!beds) continue;
    const here = lived.get(p.id) ?? 0, h = box.homes ??= { lived: 0, free: 0 };
    h.lived += here, h.free += Math.max(0, beds - here);
  }
  return [...boxes.values()].filter((b) => b.items.length || b.homes || b.need.length);
}
