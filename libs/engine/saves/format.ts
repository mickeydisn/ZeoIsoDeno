/**
 * A saved game as a file of the project: iso-saves/<game>/<name>.json. The browser and the server share
 * these types and the fingerprint of a save's content. Pure.
 */
export type SaveGame = "iso1" | "iso2";
export const SAVE_GAMES: SaveGame[] = ["iso2", "iso1"];
export const SAVE_FORMAT = 1;
/**
 * `auto`: one for each running game, updated by itself while playing. `named`: a snapshot the player made with
 * "Save as"; it changes only when the player saves again under that name.
 */
export type SaveKind = "auto" | "named";
/** A save file bigger than this is refused (bytes of the request). */
export const SAVE_MAX = 40_000_000;
/** Sent with every change: a page of another site cannot send it without being asked first. */
export const SAVE_HEADER = "X-Iso-Saves";

/** Where a save is played: a land of Iso game 2 (`<map>-<code>`), or a world of Iso game. */
export interface Land {
  id: string;
  map?: string;
  code?: string;
  /** The free game ("everything unlocked") of this land. */
  free?: boolean;
}

/** Iso game 2: the main save and what goes with its land. */
export interface Iso2Content {
  save: Record<string, unknown>;
  heros?: unknown;
  livre?: unknown;
  barre?: unknown;
}

/** Iso game: the changed tiles of the world, chunk by chunk, and the potions. */
export interface Iso1Content {
  chunks: { cx: number; cy: number; deltas: Record<string, unknown>[] }[];
  potions: Record<string, unknown>[];
}

export type SaveContent = Iso2Content | Iso1Content;
export type SaveFacts = Record<string, number>;

export interface SaveFile {
  format: number;
  /** Stays the same when the save is renamed. */
  id: string;
  game: SaveGame;
  kind: SaveKind;
  name: string;
  created: string;
  updated: string;
  land: Land;
  facts: SaveFacts;
  content: SaveContent;
}

/** One line of the list: the file without its content. */
export interface SaveMeta extends Omit<SaveFile, "content"> {
  /** Fingerprint of land and content: what a change is checked against. */
  hash: string;
  /** Its file, from the saves folder. */
  file: string;
  /** Bytes on disk. */
  size: number;
}

/** JSON with the keys in order: the same content gives the same text. */
function ordered(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => ordered(v ?? null)).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${ordered(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Fingerprint of a save's content (not cryptographic; works without a secure page). */
export function contentHash(content: unknown): string {
  const text = ordered(content);
  let a = 0x811c9dc5, b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}
