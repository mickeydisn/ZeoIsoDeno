/** How fine the pictures of the map are drawn: px drawn for one of the page. Chosen in the configuration of the home panel. Pure. */
export type DefinitionId = "extra" | "light" | "middle" | "fine";

export interface Definition {
  id: DefinitionId;
  name: string;
  /** Px drawn for one of the page, each way: the game never draws more than 2. */
  ratio: number;
  /** Size the pictures are kept at, part of their sheet's: under 1 they are drawn pixel by pixel. */
  scale: number;
  /** The colours of pixel art over the whole picture. */
  palette: boolean;
  says: string;
}

export const DEFINITIONS: Definition[] = [
  { id: "extra", name: "Extra légère", ratio: 0.5, scale: 0.25, palette: true, says: "Gros pixels et couleurs de pixel art, pour la plus petite mémoire." },
  { id: "light", name: "Légère", ratio: 1, scale: 0.5, palette: false, says: "Images en pixels, pour un téléphone lent." },
  { id: "middle", name: "Moyenne", ratio: 1, scale: 1, palette: false, says: "Un bon compromis." },
  { id: "fine", name: "Fine", ratio: 2, scale: 1, palette: false, says: "La plus nette, et la plus lourde." },
];

/** The definition saved, else the finest. */
export const definitionOf = (id: unknown): Definition => DEFINITIONS.find((d) => d.id === id) ?? DEFINITIONS.at(-1)!;

/** Px really drawn for one of the page: never more than the screen shows. */
export const drawnRatio = (d: Definition, screen: number): number => Math.min(d.ratio, screen || 1);

/** Would it draw more than a coarser one with the same pictures, on this screen? If not, it is not offered. */
export const isSeen = (d: Definition, screen: number): boolean => !DEFINITIONS.some((o) => o.scale === d.scale && o.ratio < d.ratio && o.ratio >= (screen || 1));
