/**
 * The named saves of one game, kept in this browser (localSaves.ts), for a menu: list, save under a name, load.
 *
 *   const saves = gameSaves("iso2");                 // or "iso1"
 *   if (!await saves.available()) …                  // the browser refuses storage
 *   const land = iso2Land(worldId, free);            // Iso game: iso1Land() (the main world)
 *   const all = await saves.list();                  // SaveMeta[], newest first
 *   const done = await saves.saveAs("Before the rocket", land);
 *   if (done.status === "exists" && yes) await saves.saveAs("Before the rocket", land, { overwrite: true });
 *   const { land, keptAs } = await saves.load(all[0].id);   // then reload the page, or open that land again
 *   saves.load(id, { keptName: "Avant de charger X (…)" })  // the name of the copy kept; keptCopyName() by default
 *
 * No server is needed; Game World copies a save to the project. It works on what the games hold (localStorage, IndexedDB): write the running game there first
 * (Iso 2: `jeu.session?.save()`), and before `load` put the running game away (Iso 2: `jeu.forget()`).
 */
import { checkLand, saveFacts } from "../../engine/saves/check.ts";
import { contentHash, type Iso1Content, type Iso2Content, type Land, type SaveContent, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import type { KeyedStore } from "../gameUi/games/packedStore.ts";
import { type Iso1Source, iso1Source, readIso1, writeIso1 } from "./browserIso1.ts";
import { hasIso2, iso2BrowserStore, landOfId, noteIso2SaveId, readIso2, writeIso2 } from "./browserIso2.ts";
import { ApiError } from "./client.ts";
import { type BrowserSave, KEPT_STARTS, keepCurrent, keptCopyName } from "./flow.ts";

export { keptCopyName };
import { LocalSaves } from "./localSaves.ts";

export interface SavesContext {
  saves: LocalSaves;
  iso2: KeyedStore;
  iso1: Iso1Source;
}

export const browserContext = (): SavesContext => ({ saves: new LocalSaves(), iso2: iso2BrowserStore(), iso1: iso1Source() });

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
  /** How many "Before loading" copies this browser holds: they are only removed by the player. */
  copies?: number;
  /** A sentence when something could not be put back, else "". */
  warning: string;
}

export function gameSaves(game: SaveGame, context: SavesContext = browserContext()) {
  const c = context;
  const current = (land: Land): Promise<BrowserSave | null> =>
    game === "iso2" ? Promise.resolve(readIso2(c.iso2, land)) : readIso1(c.iso1, land.id);

  async function list(): Promise<SaveMeta[]> {
    const { saves } = await c.saves.list();
    return saves.filter((s) => s.game === game).sort((a, b) => b.updated.localeCompare(a.updated));
  }

  async function put(at: Land, content: SaveContent, kept: string): Promise<Loaded> {
    const land = checkLand(at);
    saveFacts(game, land, content); // a file edited by hand is checked before it is used
    const present = await current(land);
    if (game === "iso2" && !present && hasIso2(c.iso2, land)) {
      throw new Error("This browser holds a game for this land that cannot be read: it was not replaced.");
    }
    // nothing to keep when the browser holds just what is loaded
    const replaced = present && contentHash(present.content) !== contentHash(content);
    const held = replaced ? await keepCurrent(c.saves, present, kept) : undefined;
    if (game === "iso2") writeIso2(c.iso2, land, content as Iso2Content);
    else await writeIso1(c.iso1, land.id, content as Iso1Content);
    const copies = (await list()).filter((x) => KEPT_STARTS.some((start) => x.name.startsWith(start))).length;
    return { land, keptAs: held, copies, warning: "" };
  }

  /** The game of this land goes by this save from now on (its name on the title screen). */
  const goesBy = (land: Land, meta: SaveMeta): SaveMeta => {
    if (game === "iso2") noteIso2SaveId(c.iso2, land, meta.id);
    return meta;
  };

  return {
    /** False: the browser refuses storage. */
    async available(): Promise<boolean> {
      try {
        await c.saves.list();
        return true;
      } catch {
        return false;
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
        return { status: "saved", meta: goesBy(land, await c.saves.create(game, fresh)) };
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 409 || !e.id) throw e;
        if (!overwrite) return { status: "exists", meta: (await list()).find((s) => s.id === e.id)! };
        return { status: "saved", meta: goesBy(land, await c.saves.update(game, e.id, { land: save.land, content: save.content, base: e.hash!, overwrite: true })) };
      }
    },
    /**
     * Puts a save in the game. The game there is kept as a save first; when that fails, this throws and the
     * game is left as it is. The loaded save itself is never changed.
     */
    async load(id: string, { keptName }: { keptName?: string } = {}): Promise<Loaded> {
      const file = await c.saves.read(game, id);
      const loaded = await put(file.land, file.content, keptName ?? keptCopyName(file.name));
      if (game === "iso2") noteIso2SaveId(c.iso2, loaded.land, id);
      return loaded;
    },
    /** The same for a content that is no named save (an autosave). `kept`: the name of the copy. */
    put,
  };
}

export type GameSaves = ReturnType<typeof gameSaves>;
