/**
 * The saves of one game, for a menu (in the game or in a tool): list, save under a name, load.
 *
 *   const saves = gameSaves("iso2");                 // or "iso1"
 *   if (!await saves.available()) …                  // no server: say the files are not there
 *   const land = iso2Land(worldId, free);            // Iso game: iso1Land() (the main world)
 *   const all = await saves.list();                  // SaveMeta[], newest first; kind "named" or "auto"
 *   const done = await saves.saveAs("Before the rocket", land);
 *   if (done.status === "exists" && yes) await saves.saveAs("Before the rocket", land, { overwrite: true });
 *   const { land, keptAs } = await saves.load(all[0].id);   // then reload the page, or open that land again
 *
 * It works on what the browser holds (localStorage, IndexedDB): write the running game there first
 * (Iso 2: `jeu.session?.save()`), and before `load` put the running game away (Iso 2: `jeu.forget()`).
 */
import { checkLand, saveFacts } from "../../engine/saves/check.ts";
import { contentHash, type Iso1Content, type Iso2Content, type Land, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import type { KeyedStore } from "../gameUi/packedStore.ts";
import { type Iso1Source, iso1Source, readIso1, serverOnly, writeIso1 } from "./browserIso1.ts";
import { hasIso2, iso2BrowserStore, iso2Key, landOfId, readIso2, writeIso2 } from "./browserIso2.ts";
import { ApiError, SavesClient, SavesUnavailable } from "./client.ts";
import { type BrowserSave, keepCurrent } from "./flow.ts";
import { type Links, links } from "./links.ts";

export interface SavesContext {
  client: SavesClient;
  links: Links;
  iso2: KeyedStore;
  iso1: Iso1Source;
}

export const browserContext = (): SavesContext => ({ client: new SavesClient(), links: links(localStorage), iso2: iso2BrowserStore(), iso1: iso1Source() });

/** The land of an Iso game 2 game, from its world id (`jeu.worldId()`) and whether it is the free game. */
export const iso2Land = (worldId: string, free = false): Land => landOfId(worldId, free);
/** The world of Iso game ("default" is the one its page plays). */
export const iso1Land = (world = "default"): Land => ({ id: world });

export type SaveAs =
  | { status: "saved"; meta: SaveMeta }
  /** The name is taken: ask, then call again with `overwrite`. `meta` is the save that has it. */
  | { status: "exists"; meta: SaveMeta }
  /** This browser holds no game for this land. */
  | { status: "empty" };

export interface Loaded {
  land: Land;
  /** The named save that keeps the game the browser held before; absent: nothing differed. */
  keptAs?: SaveMeta;
  /** A sentence when something could not be put back, else "". */
  warning: string;
}

export function gameSaves(game: SaveGame, context: SavesContext = browserContext()) {
  const c = context;
  const current = (land: Land): Promise<BrowserSave | null> =>
    game === "iso2" ? Promise.resolve(readIso2(c.iso2, land)) : readIso1(c.iso1, land.id);
  const keyOf = (land: Land) => (game === "iso2" ? iso2Key(land) : `iso1:${land.id}`);

  async function list(): Promise<SaveMeta[]> {
    const { saves } = await c.client.list();
    return saves.filter((s) => s.game === game).sort((a, b) => b.updated.localeCompare(a.updated));
  }

  return {
    /** False: there is no saves server (published game, server stopped). */
    async available(): Promise<boolean> {
      try {
        await c.client.list();
        return true;
      } catch (e) {
        if (e instanceof SavesUnavailable) return false;
        throw e;
      }
    },
    list,
    /** What the browser holds for this land, or null. */
    current,
    async saveAs(name: string, land: Land, { overwrite = false } = {}): Promise<SaveAs> {
      const save = await current(land);
      if (!save) return { status: "empty" };
      const fresh = { kind: "named" as const, name, land: save.land, content: save.content };
      try {
        return { status: "saved", meta: await c.client.create(game, fresh) };
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 409 || !e.id) throw e;
        if (!overwrite) return { status: "exists", meta: (await list()).find((s) => s.id === e.id)! };
        return { status: "saved", meta: await c.client.update(game, e.id, { land: save.land, content: save.content, base: e.hash!, overwrite: true }) };
      }
    },
    /**
     * Puts a file in the browser. The game there is kept in a file first; when that fails, this throws and the
     * browser is left as it is. The loaded file itself is never changed: play goes on in the auto save.
     */
    async load(id: string): Promise<Loaded> {
      const file = await c.client.read(game, id), land = checkLand(file.land);
      saveFacts(game, land, file.content); // a file edited by hand is checked before it is used
      const key = keyOf(land), present = await current(land);
      if (game === "iso2" && !present && hasIso2(c.iso2, land)) {
        throw new Error("This browser holds a game for this land that cannot be read: it was not replaced.");
      }
      // nothing to keep when the browser holds just what is loaded
      const replaced = present && contentHash(present.content) !== contentHash(file.content);
      const held = replaced ? await keepCurrent(c.client, present, file.name) : undefined;
      // the auto file may take what is loaded only if it holds nothing but this browser's own game
      const link = c.links.get(key), auto = link && !link.off ? (await list()).find((s) => s.id === link.id) : undefined;
      // Iso game: tiles the server holds and the world shown does not are kept too
      const server = game === "iso1" && present ? await serverOnly(c.iso1, land.id, present.content as Iso1Content) : null;
      if (server) await keepCurrent(c.client, { ...present!, content: server }, `${file.name}, server map`);
      if (game === "iso2") writeIso2(c.iso2, land, file.content as Iso2Content);
      else await writeIso1(c.iso1, land.id, file.content as Iso1Content);
      if (auto && auto.hash === link!.sent) {
        c.links.set(key, { id: auto.id, sent: auto.hash, time: game === "iso2" ? readIso2(c.iso2, land)?.time : undefined });
      } else if (link) c.links.drop(key);
      return { land, keptAs: held, warning: "" };
    },
  };
}

export type GameSaves = ReturnType<typeof gameSaves>;
