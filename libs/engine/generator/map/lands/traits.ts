/**
 * The two traits a new code draws on top of its sort (lands.ts): lakes, two rivers, forest, plateau, marsh,
 * cliffs, clearings, a great mountain. The code alone says which. Pure.
 */
import type { LandShape } from "./shape.ts";
import type { ClimateConf } from "../types.ts";

export interface Trait {
  id: string;
  /** What the player reads. */
  name: string;
  shape?: Partial<LandShape>;
  /** Added to the climate of every new land. */
  climate?: Partial<ClimateConf>;
}

export const TRAITS: Trait[] = [
  { id: "lakes", name: "Lacs", shape: { lakes: 5 } },
  { id: "rivers", name: "Deux rivières", shape: { second: 62 } },
  { id: "forest", name: "Grande forêt", climate: { damp: 48, strength: 50 } },
  { id: "plateau", name: "Plateau sec", shape: { cliffs: 150 }, climate: { damp: -55, warm: 30 } },
  { id: "marsh", name: "Marais", shape: { ponds: 22 }, climate: { damp: 62, wet: 70 } },
  { id: "cliffs", name: "Falaises", shape: { cliffs: 125 } },
  { id: "clearings", name: "Clairières", climate: { damp: 40, clearing: 34 } },
  { id: "mount", name: "Grand mont", shape: { mount: 130 } },
];

/** A number that the whole code moves. */
function mixOf(code: string): number {
  let h = 2166136261;
  for (const c of code) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/** The two different traits of this code. */
export function traitsOf(code: string): Trait[] {
  const h = mixOf(code), first = h % TRAITS.length;
  const second = (first + 1 + (h >>> 8) % (TRAITS.length - 1)) % TRAITS.length;
  return [TRAITS[first], TRAITS[second]];
}
