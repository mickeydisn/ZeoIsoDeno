/** How fine the pictures of the map are drawn: px drawn for one of the page. Chosen in the configuration of the home panel. Pure. */
export type DefinitionId = "light" | "middle" | "fine";

export interface Definition {
  id: DefinitionId;
  name: string;
  /** Px drawn for one of the page, each way: the game never draws more than 2. */
  ratio: number;
  says: string;
}

export const DEFINITIONS: Definition[] = [
  { id: "light", name: "Légère", ratio: 1, says: "Image plus douce, pour un téléphone lent." },
  { id: "middle", name: "Moyenne", ratio: 1.5, says: "Un bon compromis." },
  { id: "fine", name: "Fine", ratio: 2, says: "La plus nette, et la plus lourde." },
];

/** The definition saved, else the finest. */
export const definitionOf = (id: unknown): Definition => DEFINITIONS.find((d) => d.id === id) ?? DEFINITIONS.at(-1)!;

/** Px really drawn for one of the page: never more than the screen shows. */
export const drawnRatio = (d: Definition, screen: number): number => Math.min(d.ratio, screen || 1);

/** Would it draw more than a coarser one on this screen? If not, it is not offered. */
export const isSeen = (d: Definition, screen: number): boolean => !DEFINITIONS.some((o) => o.ratio < d.ratio && o.ratio >= (screen || 1));
