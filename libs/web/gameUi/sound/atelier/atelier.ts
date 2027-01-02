/**
 * The typed door of the Atelier de sons engine (README.md): (recipe, seed) -> samples.
 * Pure: runs in a page, a worker and Deno. Only `globalThis.Atelier` is left behind.
 */
import "./open.js";
import "./bloc-sons.js";
import "./modules.js";
import "./modules-ambiance.js";
import "./mes-modules.js";
import "./close.js";

/** A recipe as his page exports it; the fields the game never reads stay as they are. */
export interface Recipe {
  format: number;
  id: string;
  nom?: string;
  duree: number;
  boucle?: boolean;
  graine?: number;
  couches: readonly Record<string, unknown>[];
  [more: string]: unknown;
}

export interface Rendered {
  samples: Float32Array;
  /** The right channel, when stereo was asked. */
  right?: Float32Array;
  rate: number;
  loop: boolean;
  /** What the engine found wrong, in French (empty: all is well). */
  report: string[];
}

interface Block {
  empreinte: string;
  valider(recipe: unknown): { ok: boolean; erreurs: string[] };
  rendre(recipe: unknown, options: { sr: number; canaux: 1 | 2; graine?: number }): { canaux: Float32Array[]; sr: number; boucle: boolean; rapport: string[] };
}

const block = () => (globalThis as unknown as { Atelier: Block }).Atelier;

export const fingerprint = (): string => block().empreinte;

/** The problems of a recipe (unknown generator, no layer); empty when it can be played. */
export const recipeProblems = (recipe: unknown): string[] => block().valider(recipe).erreurs;

/** One draw of a recipe. Another `seed` gives another variant of the same sound. */
export function renderRecipe(recipe: Recipe, rate: number, seed?: number, stereo = false): Rendered {
  const r = block().rendre(recipe, { sr: rate, canaux: stereo ? 2 : 1, graine: seed });
  return { samples: r.canaux[0], ...(stereo ? { right: r.canaux[1] } : {}), rate: r.sr, loop: r.boucle, report: r.rapport };
}
