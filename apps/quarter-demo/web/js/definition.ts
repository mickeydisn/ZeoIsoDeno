/** How fine the pictures of the map are drawn: px drawn for one of the page. Chosen in the configuration of the home panel. Pure. */
export type DefinitionId = "mini" | "extra" | "light" | "middle" | "fine";

export interface Definition {
  id: DefinitionId;
  name: string;
  /**
   * Px drawn for one of the page, each way: the game never draws more than 2. In pixel art (`scale` 1/4 and under) it is
   * that of zoom 1, and it follows the zoom (`followRatio`).
   */
  ratio: number;
  /** Size the pictures are kept at, part of their sheet's: under 1 they are drawn pixel by pixel. */
  scale: number;
  /** The colours of pixel art over the whole picture. */
  palette: boolean;
  says: string;
}

export const DEFINITIONS: Definition[] = [
  { id: "mini", name: "Extra pixel art", ratio: 1 / 3, scale: 1 / 6, palette: true, says: "Très gros pixels, pour la plus petite mémoire." },
  { id: "extra", name: "Pixel art", ratio: 1 / 2, scale: 1 / 4, palette: true, says: "Gros pixels et couleurs de pixel art." },
  { id: "light", name: "Légère", ratio: 0.5, scale: 0.5, palette: false, says: "Images en pixels, pour un téléphone lent." },
  { id: "middle", name: "Moyenne", ratio: 1, scale: 1, palette: false, says: "Un bon compromis." },
  { id: "fine", name: "Fine", ratio: 2, scale: 1, palette: false, says: "La plus nette, et la plus lourde." },
];

/** The definition saved, else the finest. */
export const definitionOf = (id: unknown): Definition => DEFINITIONS.find((d) => d.id === id) ?? DEFINITIONS.at(-1)!;

/** Px really drawn for one of the page: never more than the screen shows. */
export const drawnRatio = (d: Definition, screen: number): number => Math.min(d.ratio, screen || 1);

/** Would it draw more than a coarser one with the same pictures, on this screen? If not, it is not offered. */
export const isSeen = (d: Definition, screen: number): boolean => !DEFINITIONS.some((o) => o.scale === d.scale && o.ratio < d.ratio && o.ratio >= (screen || 1));

/** Is it pixel art: one px of a cell for one of the canvas? */
export const isArt = (d: Definition): boolean => d.scale <= 0.25;

/** Room around a change of step, so it does not go back and forth. */
const MARGIN = 0.07;

/**
 * The ratio of pixel art at a zoom: `ratio x zoom` stays that of the mode, so one px of a cell is one of the canvas;
 * zoomed out, that product is halved as often as needed for the ratio not to go above one and a half times the mode's.
 * `step`: the number of halvings, given back for the next call.
 */
export function followRatio(d: Definition, zoom: number, step = 0): { ratio: number; step: number } {
  const most = d.ratio * 1.5, at = (n: number) => d.ratio / 2 ** n / zoom;
  while (at(step) > most * (1 + MARGIN)) step++;
  while (step > 0 && at(step - 1) < most * (1 - MARGIN)) step--;
  return { ratio: at(step), step };
}
