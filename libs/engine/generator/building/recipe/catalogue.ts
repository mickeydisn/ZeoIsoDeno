/**
 * The catalogue of named layouts (iso-config/generator-building-recipe/catalogue.json): each
 * one is a set of axes (+ hand tweaks) and the looks (themes) to draw it with. Pure: the
 * caller reads the file.
 */
import { AXIS_VALUES, type Axes, type AxesRecipe, type AxesTweak, recipeFromAxes } from "./axes.ts";

export interface CatalogueEntry {
  id: string;
  name: string;
  description?: string;
  axes: Axes;
  tweak?: AxesTweak;
  /** Theme ids, in look order: the first is `<id>_a`, then `_b`, `_c`. */
  looks: string[];
}

export interface Catalogue {
  version: number;
  layouts: CatalogueEntry[];
}

/** Why an entry cannot be used, or null. */
export function entryError(e: CatalogueEntry): string | null {
  if (!/^[a-z][a-z0-9]*$/.test(e.id ?? "")) return `id "${e.id}": lowercase letters and digits`;
  for (const [k, values] of Object.entries(AXIS_VALUES)) {
    const v = (e.axes as unknown as Record<string, unknown>)?.[k];
    if (!(values as unknown[]).includes(v)) return `${e.id}: axis ${k} = ${JSON.stringify(v)} (one of ${values.join(", ")})`;
  }
  if (!Array.isArray(e.looks) || !e.looks.length || e.looks.length > 26) return `${e.id}: looks: 1 to 26 theme ids`;
  return null;
}

/** The recipes of a catalogue (game buildings). Throws on the first bad entry. */
export function catalogueRecipes(cat: Catalogue): (AxesRecipe & { entry: CatalogueEntry })[] {
  const ids = new Set<string>();
  return cat.layouts.map((e) => {
    const error = entryError(e) ?? (ids.has(e.id) ? `${e.id}: id used twice` : null);
    if (error) throw new Error(`catalogue: ${error}`);
    ids.add(e.id);
    return { ...recipeFromAxes(e.id, e.name, e.axes, { description: e.description, game: true, tweak: e.tweak }), entry: e };
  });
}

/** File name of look n (0-based) of a layout: `cottage_a`. */
export const lookName = (id: string, n: number) => `${id}_${String.fromCharCode(97 + n)}`;
