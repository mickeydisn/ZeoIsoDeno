/**
 * From a save of the browser to its files. The auto file of a game is only written over by what was last put
 * in it: anything else (another browser, a `git pull`, a new game on the same land) makes a new file.
 */
import { contentHash, type Land, type SaveContent, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import { ApiError, type SavesClient } from "./client.ts";
import type { LocalSaves } from "./localSaves.ts";
import type { Link, Links } from "./links.ts";

export interface BrowserSave {
  /** Its name in the links: "iso2:<land>", "iso2:libre:<land>", "iso1:<world>". */
  key: string;
  game: SaveGame;
  land: Land;
  content: SaveContent;
  /** The name a new file gets. */
  name: string;
  time?: number;
}

export interface Backed {
  status: "saved" | "unchanged" | "off";
  meta?: SaveMeta;
}

/** A game gone back more than this is another game (a new one, an old file loaded): it gets its own file. */
export function otherGame(time: number | undefined, last: number | undefined): boolean {
  if (time === undefined || last === undefined || last - time <= 60) return false;
  return last - time > 600 || time < last / 2;
}

/** `asked`: the player asks for it, so a deleted file may come back. */
export async function backup(client: SavesClient, links: Links, save: BrowserSave, asked = false): Promise<Backed> {
  const { key, game, land, content, name, time } = save, hash = contentHash(content);
  let link: Link | undefined = links.get(key);
  if (link && otherGame(time, link.time)) link = undefined;
  if (link?.off) {
    if (!asked) return { status: "off" };
    link = undefined;
  }
  const done = (meta: SaveMeta): Backed => {
    links.set(key, { id: meta.id, sent: meta.hash, time });
    return { status: "saved", meta };
  };
  const make = (id: string = crypto.randomUUID(), base?: string) => {
    links.set(key, { id, sent: "", pending: hash, time });
    return client.create(game, { id, kind: "auto", name, land, content, base }).then(done);
  };
  if (!link) return await make();
  // the first write was never confirmed: it may or may not be there
  if (!link.sent) return await make(link.id, link.pending);
  if (link.sent === hash && !asked) return { status: "unchanged" };
  links.set(key, { ...link, pending: hash });
  const send = (base: string) => client.update(game, link.id, { land, content, base });
  try {
    return done(await send(link.sent).catch((e) => {
      // the last write arrived but its answer was not heard
      if (e instanceof ApiError && e.status === 409 && e.hash === link.pending) return send(e.hash!);
      throw e;
    }));
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 409) return await make();
    if (e.status !== 404) throw e;
    if (asked) return await make();
    links.set(key, { ...link, off: true });
    return { status: "off" };
  }
}

const sameLand = (a: Land, b: Land) => a.id === b.id && !!a.free === !!b.free;

/**
 * Before a save replaces the game the browser holds: that game is kept as a named save. Gives the named save that holds it. Throws when it cannot.
 */
export async function keepCurrent(client: Pick<LocalSaves, "list" | "create">, save: BrowserSave, loading: string, now = new Date()): Promise<SaveMeta> {
  const { saves } = await client.list(), hash = contentHash(save.content);
  const already = saves.find((s) => s.game === save.game && s.kind === "named" && s.hash === hash && sameLand(s.land, save.land));
  if (already) return already;
  const when = now.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const name = `Before loading ${loading.slice(0, 40)} (${when})`;
  return await client.create(save.game, { kind: "named", unique: true, name, land: save.land, content: save.content });
}

export type Where = "same" | "browser-newer" | "file-newer" | "differs";

/** How the browser's save and a file compare. */
export function compare(browser: unknown, file: SaveMeta, link: Link | undefined): Where {
  const hash = contentHash(browser);
  if (hash === file.hash) return "same";
  if (link?.id !== file.id) return "differs";
  if (link.sent === file.hash) return "browser-newer";
  return link.sent === hash ? "file-newer" : "differs";
}
