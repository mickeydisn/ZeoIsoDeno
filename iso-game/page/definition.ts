/** How fine the pictures of the map are drawn: px drawn for one of the page. Chosen in the settings of the game and in the configuration of the demonstrator. Pure. */
export type DefinitionId = "mini" | "extra" | "light" | "middle" | "fine";

export interface Definition {
  id: DefinitionId;
  name: string;
  /**
   * Px drawn for one of the page, each way: the game never draws more than 2. In pixel art (`scale` 1/4 and under) it is
   * the px of the art for one of the page at zoom 1: the worker enlarges them on the page's canvas (`canvasRatio`).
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

/** Is it pixel art: drawn small, one px of a cell for one, then enlarged? */
export const isArt = (d: Definition): boolean => d.scale <= 0.25;

/** Px of the page's canvas for one side of a px of pixel art at zoom 1: enough for clean edges, the browser stretches the rest. */
const PER_ART = 3;

/**
 * Px of the page's canvas for one drawn, each way, when the picture is coarser than the screen: the land then slides by
 * px of the screen. By px drawn, a walk goes 2, 0, 2, 4 px of the page. Such that a px of the canvas takes whole px of
 * the screen, when it can. Pixel art has its own way (`PER_ART`).
 */
export function finerThan(d: Definition, screen: number): number {
  const own = drawnRatio(d, screen), most = isArt(d) ? 1 : Math.floor(Math.min(2, screen || 1) / own);
  for (let n = most; n > 1; n--) if (Number.isInteger((screen || 1) / (own * n))) return n;
  return Math.max(1, most);
}

/** Px of the page's canvas for one of the page: a few times those drawn; the worker enlarges the picture. */
export const canvasRatio = (d: Definition, screen: number): number => isArt(d) ? Math.min(d.ratio * PER_ART, screen || 1) : drawnRatio(d, screen) * finerThan(d, screen);

/**
 * The three zooms of a phone, the farthest first: a px of the pictures takes one, two, then three px of the page. In
 * pixel art the picture is made at one size whatever the zoom, so a change of zoom makes nothing again, and never more
 * land is seen than at one px for one.
 */
export const zoomSteps = (d: Definition): [number, number, number] => {
  const own = isArt(d) ? d.ratio : 0.5;
  return [own, own * 2, own * 3];
};

/** The canvas is stretched to the window: are its px to stay square? Only when each takes whole px of the screen. */
export const isSquare = (d: Definition, screen: number): boolean => d.scale < 1 && Number.isInteger((screen || 1) / canvasRatio(d, screen));
