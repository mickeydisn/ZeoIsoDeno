/** A game as the browser holds it, and what is done before a save takes its place. */
import { contentHash, type Land, type SaveContent, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import type { LocalSaves } from "./localSaves.ts";

export interface BrowserSave {
  /** "iso2:<land>", "iso2:libre:<land>", "iso1:<world>". */
  key: string;
  game: SaveGame;
  land: Land;
  content: SaveContent;
  /** The name a save of it gets. */
  name: string;
  time?: number;
}

/** A game gone back more than this is another game (a new one, an old file loaded). */
export function otherGame(time: number | undefined, last: number | undefined): boolean {
  if (time === undefined || last === undefined || last - time <= 60) return false;
  return last - time > 600 || time < last / 2;
}

export const sameLand = (a: Land, b: Land) => a.id === b.id && !!a.free === !!b.free;

/** The name of the copy kept before `loading` is loaded; a page in another language gives its own. */
export function keptCopyName(loading: string, now = new Date()): string {
  const when = now.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return `Before loading ${loading.slice(0, 40)} (${when})`;
}

/** The start of such a name, in the languages of the games: how the copies are counted. */
export const KEPT_STARTS = ["Before loading ", "Avant de charger "];

/**
 * Before a save replaces the game the browser holds: that game is kept as a named save called `name` (with a
 * number if taken), unless one holds it already. Throws when it cannot.
 */
export async function keepCurrent(client: Pick<LocalSaves, "list" | "create">, save: BrowserSave, name: string): Promise<SaveMeta> {
  const { saves } = await client.list(), hash = contentHash(save.content);
  const already = saves.find((s) => s.game === save.game && s.kind === "named" && s.hash === hash && sameLand(s.land, save.land));
  if (already) return already;
  return await client.create(save.game, { kind: "named", unique: true, name, land: save.land, content: save.content });
}
