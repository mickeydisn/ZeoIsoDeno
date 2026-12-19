/**
 * All-pairs test design: a short list of axis sets in which every pair of values of two
 * different axes appears at least once. ~30 layouts cover what the full product (thousands)
 * would show about two choices that do not work together. Greedy and seeded: the same list
 * every run.
 */
import { createRng } from "../../../core/rng.ts";
import { AXIS_VALUES, type Axes, normalizeAxes } from "./axes.ts";

type Key = keyof Axes;
const KEYS = Object.keys(AXIS_VALUES) as Key[];

const pairKey = (i: number, vi: unknown, j: number, vj: unknown) => `${i}=${String(vi)}&${j}=${String(vj)}`;

function pairsOf(a: Axes): string[] {
  const out: string[] = [];
  for (let i = 0; i < KEYS.length; i++) {
    for (let j = i + 1; j < KEYS.length; j++) out.push(pairKey(i, a[KEYS[i]], j, a[KEYS[j]]));
  }
  return out;
}

/** Every pair a normalized axis set can show (no gate without a fence). */
function possiblePairs(): Set<string> {
  const all = new Set<string>();
  for (let i = 0; i < KEYS.length; i++) {
    for (let j = i + 1; j < KEYS.length; j++) {
      for (const vi of AXIS_VALUES[KEYS[i]]) {
        for (const vj of AXIS_VALUES[KEYS[j]]) {
          const probe = { [KEYS[i]]: vi, [KEYS[j]]: vj } as Partial<Axes>;
          if (probe.fences === 0 && probe.gates !== undefined && probe.gates !== "none") continue;
          all.add(pairKey(i, vi, j, vj));
        }
      }
    }
  }
  return all;
}

/** The all-pairs list. `tries`: random candidates per pick (more = shorter list). */
export function pairwiseAxes(seed = 1, tries = 200): Axes[] {
  const rng = createRng(seed);
  const pick = <T>(list: T[]) => list[Math.floor(rng() * list.length)];
  const left = possiblePairs();
  const chosen: Axes[] = [];
  while (left.size) {
    let best: Axes | null = null, gain = 0;
    for (let t = 0; t < tries; t++) {
      const cand = normalizeAxes(Object.fromEntries(KEYS.map((k) => [k, pick(AXIS_VALUES[k] as unknown[])])) as unknown as Axes);
      const g = pairsOf(cand).filter((p) => left.has(p)).length;
      if (g > gain) [best, gain] = [cand, g];
    }
    if (!best) break;
    chosen.push(best);
    pairsOf(best).forEach((p) => left.delete(p));
  }
  return chosen;
}
