/**
 * The draws of a repeated sound must not be copies: for draw `i` the same recipe gets its pitch, levels, timing and
 * debris moved a little. Seeded and pure: the same file always gives the same draws.
 */
import type { Recipe } from "./atelier/atelier.ts";

/** How far a draw may go from the recipe. */
export const SPREAD = { pitch: 0.09, gain: 2.5, start: 0.012, debris: 0.45 } as const;

const PITCHED = ["freq", "sub", "corps", "regime"] as const;

/** A small seeded generator (mulberry32), numbers in [-1, 1[. */
function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/** Draw `i` of `recipe` (0 = the recipe as written). */
export function drawOf(recipe: Recipe, i: number): Recipe {
  if (!i) return recipe;
  const d = dice((recipe.graine ?? 1) * 131 + i);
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
