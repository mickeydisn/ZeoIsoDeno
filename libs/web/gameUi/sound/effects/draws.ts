/**
 * The draws of a repeated sound must not be copies: for draw `i` the same recipe gets its pitch, levels, timing and
 * debris moved a little. Seeded and pure: the same file always gives the same draws.
 */
import { createRng } from "@iso-engine/core/rng.ts";
import type { Recipe } from "../atelier/atelier.ts";

/** How far a draw may go from the recipe. */
export const SPREAD = { pitch: 0.09, gain: 2.5, start: 0.012, debris: 0.45 } as const;

const PITCHED = ["freq", "sub", "corps", "regime"] as const;

/** Draw `i` of `recipe` (0 = the recipe as written). */
export function drawOf(recipe: Recipe, i: number): Recipe {
  if (!i) return recipe;
  const rng = createRng((recipe.graine ?? 1) * 131 + i), d = () => rng() * 2 - 1; // in [-1, 1[
  const size = 1 + d() * SPREAD.pitch; // the whole object a little bigger or smaller
  const couches = recipe.couches.map((c) => {
    const p = { ...(c.p as Record<string, number | string>) };
    for (const k of PITCHED) if (typeof p[k] === "number") p[k] = (p[k] as number) * size * (1 + d() * SPREAD.pitch / 2);
    if (typeof p.densite === "number") p.densite = p.densite * (1 + d() * SPREAD.debris);
    const debut = (c.debut as number | undefined) ?? 0;
    return {
      ...c,
      p,
      gain: ((c.gain as number | undefined) ?? 0) + d() * SPREAD.gain,
      // the first contact stays on the frame of the gesture; what comes after moves
      debut: debut ? Math.max(0, debut + d() * SPREAD.start) : 0,
    };
  });
  return { ...recipe, couches };
}
