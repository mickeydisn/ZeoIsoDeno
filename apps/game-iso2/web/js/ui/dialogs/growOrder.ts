/** The window of a growing building: what its clicks mean. Pure. */
export type Unit = { kind: string; n: number };

/** The order with one more `kind` at its end. */
export const addUnit = (units: Unit[], kind: string): Unit[] => {
  const last = units.at(-1);
  return last?.kind === kind ? [...units.slice(0, -1), { kind, n: last.n + 1 }] : [...units, { kind, n: 1 }];
};
/** The row `i` with one unit less; gone when none is left. */
export const dropUnit = (units: Unit[], i: number): Unit[] => units.flatMap((u, j) => j !== i ? [u] : u.n > 1 ? [{ ...u, n: u.n - 1 }] : []);

/** A click on the person `k` (from 1) of a row asking `wanted`: that many at work; on the last one, one less. */
export const crewClick = (wanted: number, k: number): number => k === wanted ? k - 1 : k;

/** The recipes once `id` is ticked or unticked; null: it is the last one, which stays. */
export const tickRecipe = (recipes: { id: string; on: boolean }[], id: string): string[] | null => {
  const ticked = recipes.filter((r) => r.on !== (r.id === id)).map((r) => r.id);
  return ticked.length ? ticked : null;
};

/** What a typed limit means; null: not a limit (what was set stays). */
export const readLimit = (text: string): number | null => {
  const n = Math.floor(Number(text.trim().replace(",", ".")));
  return text.trim() && Number.isFinite(n) && n >= 1 ? n : null;
};

export const limitText = (have: number, limit: number | null): string => `${have} / ${limit ?? "∞"}`;
