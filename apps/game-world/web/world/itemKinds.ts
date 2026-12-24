/** What an item of the map engine is, from its asset key ("rockLarge_NE#C110_B110"). Pure. */

/** The asset label: no colour, no direction. */
export const itemLabel = (key: unknown): string => String(Array.isArray(key) ? key[0] : key ?? "").split("#")[0].replace(/_(NE|NW|SE|SW|N|S|E|W)$/, "");

export interface ItemKind {
  /** The family, a row of the legend. */
  name: string;
  color: string;
  nature: boolean;
}

const kind = (name: string, color: string, nature = false): ItemKind => ({ name, color, nature });

const KINDS: [RegExp, ItemKind][] = [
  [/fence/i, kind("Fence", "#a8713d")],
  [/roof/i, kind("Roof", "#e8623d")],
  [/corridor|tunnel/i, kind("Corridor or tunnel", "#a36bd6")],
  [/door|window/i, kind("Door or window", "#f2b134")],
  [/wall/i, kind("Wall", "#5f8fe8")],
  [/^tree|_tree|pine|palm/i, kind("Tree", "#2c6a30", true)],
  [/crop|wheat|corn/i, kind("Crop", "#d9b53f", true)],
  [/cactus/i, kind("Cactus", "#4f9a62", true)],
  [/rock|stone|cliff/i, kind("Rock", "#b9bec6", true)],
  [/plant|grass|flower|bush|mushroom|log|stump|lily/i, kind("Small plant", "#a5c25a", true)],
];

export const itemKind = (label: string): ItemKind => KINDS.find(([re]) => re.test(label))?.[1] ?? kind("Object", "#3fc1b0");
