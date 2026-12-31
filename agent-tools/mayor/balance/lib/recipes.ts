/**
 * The batches the workshops made of each recipe, from the pieces made. A good with several recipes is shared by the work
 * seen in `ateliers.jsonl` (share of time × people, a batch a `seconds`): its `faits` are by good, not by workshop.
 * Imported by goodsUsed.ts; prints nothing.
 */
import { tradeOf } from "../../../../libs/engine/game/mayor/place/gates.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import { plus, type Tas } from "./spending.ts";

export interface Recette {
  trade: string;
  in: readonly Stack[];
  out: readonly Stack[];
  seconds: number;
  aux?: { item: string; n: number; saves: string };
}

export function recettesDe(rules: Rules): Recette[] {
  const vues = new Map<string, Recette>();
  for (const b of rules.builds) {
    const w = b.workshop;
    if (!w) continue;
    const r = { trade: tradeOf(b), in: w.in, out: w.out, seconds: w.seconds, aux: w.aux };
    vues.set(r.trade + JSON.stringify([r.in, r.out]), r);
  }
  return [...vues.values()];
}

/** `pieces`: made by the workshops; `travail`: by trade. One number of batches for each recipe. */
export function lots(recettes: Recette[], pieces: Tas, travail: Tas): number[] {
  const parMetier: Tas = {};
  for (const r of recettes) plus(parMetier, r.trade, 1);
  const poids = recettes.map((r) => (travail[r.trade] ?? 0) / parMetier[r.trade] * r.out[0].n / Math.max(1, r.seconds));
  let n = recettes.map(() => 0);
  for (let tour = 0; tour < 4; tour++) {
    const autres: Tas = {};
    recettes.forEach((r, i) => r.out.slice(1).forEach((o) => plus(autres, o.id, o.n * n[i])));
    n = recettes.map((r, i) => {
      const id = r.out[0].id, memes = recettes.flatMap((x, j) => x.out[0].id === id ? [j] : []);
      const tout = memes.reduce((s, j) => s + poids[j], 0), part = tout ? poids[i] / tout : 1 / memes.length;
      return Math.max(0, (pieces[id] ?? 0) - (autres[id] ?? 0)) * part / r.out[0].n;
    });
  }
  return n;
}
