/**
 * The two trees of an item: how to obtain it (its makers, down to the raw resources) and what it is used for (its uses,
 * down to the buildings, researches and the items they make). Pure: the rules and their chain (chain.ts).
 * A node already on its own path is cut (`cut`), and the depth is capped, so a loop of recipes ends.
 */
import { type ChainResult } from "../../../../libs/engine/game/chain.ts";
import { buildOf, recipeOf } from "../../../../libs/engine/game/rules.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { useAge } from "./resources.ts";

export const TREE_DEPTH = 8;

/** One item of the obtain tree: its makers (one per way to get it), each with the ingredients it takes. */
export interface ObtainNode {
  id: string;
  name: string;
  cut?: true;
  makers: ObtainMaker[];
}

export interface ObtainMaker {
  kind: "hand" | "post" | "workshop" | "recipe";
  /** Building or recipe name, or the plant/seam it comes from. */
  label: string;
  ref?: string;
  /** Pieces of the item a minute (0: found, not made). */
  perMin: number;
  /** The ingredients, each a minute of the maker. Empty for the raw resources. */
  inputs: { n: number; perMin: number; node: ObtainNode }[];
}

/** One use of the item: a building, a recipe, a research, the launch; the items the use makes go below it. */
export interface UseNode {
  id: string;
  name: string;
  cut?: true;
  uses: UseLine[];
}

export interface UseLine {
  kind: "continuous" | "once";
  label: string;
  via: string;
  age: number;
  perMin: number | null;
  n: number;
  /** The items a workshop or a recipe makes from it, and what they are used for in turn. */
  outputs: UseNode[];
}

const ins = (rules: Rules, ref: string | undefined, workshop: boolean): Stack[] => {
  if (!ref) return [];
  if (workshop) return buildOf(rules, ref)?.workshop?.in ?? [];
  return recipeOf(rules, ref)?.in ?? [];
};

/** The tree of the ways to get `item`: its makers, then their ingredients, down to the raw resources. */
export function obtainTree(rules: Rules, ch: ChainResult, item: string, ancestors: ReadonlySet<string> = new Set(), depth = 0): ObtainNode {
  const it = ch.items.find((i) => i.id === item);
  const name = it?.name ?? rules.items.find((i) => i.id === item)?.name ?? item;
  if (ancestors.has(item) || depth > TREE_DEPTH) return { id: item, name, cut: true, makers: [] };
  const path = new Set(ancestors).add(item);
  const makers: ObtainMaker[] = (it?.sources ?? []).map((s) => {
    if (s.kind === "hand" || s.kind === "post") return { kind: s.kind, label: s.label, ref: s.ref, perMin: s.perMin, inputs: [] };
    const workshop = s.kind === "workshop";
    const seconds = workshop ? buildOf(rules, s.ref ?? "")?.workshop?.seconds ?? 0 : recipeOf(rules, s.ref ?? "")?.seconds ?? 0;
    const inputs = ins(rules, s.ref, workshop).map((x) => ({ n: x.n, perMin: seconds > 0 ? Math.round((x.n * 6000) / seconds) / 100 : 0, node: obtainTree(rules, ch, x.id, path, depth + 1) }));
    return { kind: s.kind, label: s.label, ref: s.ref, perMin: s.perMin, inputs };
  });
  return { id: item, name, makers };
}

/** The tree of what `item` is used for: each use, and the items it makes (their uses in turn). */
export function useTree(rules: Rules, ch: ChainResult, item: string, ancestors: ReadonlySet<string> = new Set(), depth = 0): UseNode {
  const it = ch.items.find((i) => i.id === item);
  const name = it?.name ?? rules.items.find((i) => i.id === item)?.name ?? item;
  if (ancestors.has(item) || depth > TREE_DEPTH) return { id: item, name, cut: true, uses: [] };
  const path = new Set(ancestors).add(item);
  const uses: UseLine[] = (it?.uses ?? []).map((u) => {
    const made = u.kind === "workshop" ? buildOf(rules, u.ref)?.workshop?.out : u.kind === "recipe" ? recipeOf(rules, u.ref)?.out : undefined;
    const list = (Array.isArray(made) ? made : made ? [made] : []) as Stack[];
    return {
      kind: u.perMin !== null ? "continuous" : "once",
      label: u.label,
      via: u.kind,
      age: useAge(rules, u),
      perMin: u.perMin,
      n: u.n,
      outputs: list.map((o) => useTree(rules, ch, o.id, path, depth + 1)),
    };
  });
  return { id: item, name, uses };
}
