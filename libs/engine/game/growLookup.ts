/** What a growing building is, looked up: its kinds, its units, their price and what they give. A leaf. */

import type { GrowKind, GrowsDef, GrowState } from "./growTypes.ts";
import { buildOf } from "./rulesLookup.ts";
import type { Rules, BuildDef, Placed, Point, Stack } from "./types.ts";

const STAGED = new WeakMap<GrowsDef, GrowsDef>();

/** `g` as it is paid: a monument block asks the first stage of its monument, the others are paid on its site. */
export function stagedGrows(rules: Rules, g: GrowsDef): GrowsDef {
  let out = STAGED.get(g);
  if (out) return out;
  const first = (k: GrowKind) => k.role === "monument" && k.gives?.work ? buildOf(rules, k.gives.work.build)?.stages?.[0].cost : undefined;
  out = g.kinds.some(first) ? { ...g, kinds: g.kinds.map((k) => first(k) ? { ...k, cost: first(k)! } : k) } : g;
  STAGED.set(g, out);
  STAGED.set(out, out);
  return out;
}

export const defOf = (rules: Rules, build: string): BuildDef | undefined => buildOf(rules, build);

export const growsOf = (rules: Rules, p: Pick<Placed, "build">): GrowsDef | undefined => {
  const g = defOf(rules, p.build)?.grows;
  return g && stagedGrows(rules, g);
};

export const kindOf = (g: GrowsDef, id: string): GrowKind | undefined => g.kinds.find((k) => k.id === id);

export const sum = (list: Stack[]): Stack[] => {
  const by = new Map<string, number>();
  for (const s of list) by.set(s.id, (by.get(s.id) ?? 0) + s.n);
  return [...by].map(([id, n]) => ({ id, n }));
};

/** Units one by one, and back to counts. */
export const unitsOf = (units: { kind: string; n: number }[]): string[] => units.flatMap((u) => Array<string>(u.n).fill(u.kind));

export function merged(kinds: readonly string[]): { kind: string; n: number }[] {
  const out: { kind: string; n: number }[] = [];
  for (const kind of kinds) {
    if (out.at(-1)?.kind === kind) out.at(-1)!.n++;
    else out.push({ kind, n: 1 });
  }
  return out;
}

/** What these units cost in all, ordered after `done` (a kind may grow dearer with each unit: `dearer`). */
/** `price`: `GrowState.price`. */
export function growCost(g: GrowsDef, units: { kind: string; n: number }[], done: { kind: string; n: number }[] = [], price = 1): Stack[] {
  const had = new Map<string, number>(), out: Stack[] = [];
  for (const d of done) had.set(d.kind, (had.get(d.kind) ?? 0) + d.n);
  for (const u of units) {
    const k = kindOf(g, u.kind);
    for (let i = 0; k && i < u.n; i++) {
      const at = had.get(u.kind) ?? 0;
      for (const s of k.cost) {
        const n = Math.round(s.n * (1 + (k.dearer ?? 0) * at));
        out.push({ id: s.id, n: price === 1 || !n ? n : Math.max(1, Math.round(n * price)) });
      }
      had.set(u.kind, at + 1);
    }
  }
  return sum(out);
}

export const growSeconds = (g: GrowsDef, units: { kind: string; n: number }[]): number => units.reduce((n, u) => n + (kindOf(g, u.kind)?.seconds ?? 0) * u.n, 0);

/** What the units grown give: beds of a house, room of a reserve. */
export function growGives(rules: Rules, p: Placed): { beds: number; capacity: number } {
  const g = growsOf(rules, p), out = { beds: 0, capacity: 0 };
  for (const u of g ? p.grow?.done ?? [] : []) {
    const gives = kindOf(g!, u.kind)?.gives;
    out.beds += (gives?.beds ?? 0) * u.n;
    out.capacity += (gives?.capacity ?? 0) * u.n;
  }
  return out;
}

/** The cells of the building as it was placed: what a copy of it takes. */
export const baseCells = (p: Placed): Point[] => p.grow?.base ? p.cells.slice(0, p.grow.base) : p.cells;

/** The new `grow` of a site: its level is that of its plot. */
export const newGrow = (seed: number, level: number, base: number): GrowState => ({ seed, level, base, names: [], grown: [], closed: [], done: [] });
