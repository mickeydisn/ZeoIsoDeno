/** One saved world, of any game: what the list shows and how its content is read. Reading only. */
import type { TileDelta } from "@iso-engine/world/types.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";

export type SaveGame = "iso" | "iso2" | "server";

export type SaveContent =
  /** A game of Iso game 2: the text of the save, as the game reads it. */
  | { kind: "game"; text: string }
  /** A world of the map engine: its saved tiles over the map of `files` (null: iso-config/generator-map/default). */
  | { kind: "tiles"; tiles: TileDelta[]; files: Partial<MapFiles> | null };

export interface SaveSource {
  /** Unique in the list; also the address of the page (#id). */
  id: string;
  game: SaveGame;
  name: string;
  /** When it was last written (ms), or null when the save does not tell. */
  date: number | null;
  /** Short facts for the list. */
  facts: string[];
  auto?: boolean;
  read(): Promise<SaveContent>;
}
