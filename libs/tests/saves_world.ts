/** The games and the saves in memory, for the saves tests. */
import { Application } from "https://deno.land/x/oak/mod.ts";
import { savesRouter } from "../server/saves/routes.ts";
import { SaveStore } from "../server/saves/store.ts";
import { SavesClient } from "../web/saves/client.ts";
import type { PanelContext } from "../web/saves/entries.ts";
import { WEB_DB_VERSION } from "../engine/world/const.ts";
import { game, land } from "../server/saves/tests/fixtures.ts";
import type { KeyedStore } from "../web/gameUi/packedStore.ts";
import { type Iso1Source, readIso1, writeIso1 } from "../web/saves/browserIso1.ts";
import { ISO2_MAP, ISO2_PREFIX, iso2BrowserStore, readIso2, writeIso2 } from "../web/saves/browserIso2.ts";
import { ApiError, SavesUnavailable } from "../web/saves/client.ts";
import { gameSaves, iso1Land, type SavesContext } from "../web/saves/gameSaves.ts";
import { ISO1_STORES, type Iso1Rows } from "../web/saves/idbIso1.ts";
import type { Records } from "../web/saves/localRecords.ts";
import { LocalSaves } from "../web/saves/localSaves.ts";
import type { SaveContent, SaveMeta } from "../engine/saves/format.ts";

export function memory(): KeyedStore {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function records() {
  const metas = new Map<string, SaveMeta>(), contents = new Map<string, SaveContent>();
  let full = false;
  const notes = new Map<string, object>();
  const api: Records = {
    notes: () => Promise.resolve(structuredClone(Object.fromEntries(notes))),
    setNote: (k, n) => Promise.resolve(void (n ? notes.set(k, structuredClone(n)) : notes.delete(k))),
    metas: () => Promise.resolve(structuredClone([...metas.values()])),
    content: (id) => Promise.resolve(structuredClone(contents.get(id))),
    put(meta, content) {
      if (full) return Promise.reject(new DOMException("x", "QuotaExceededError"));
      metas.set(meta.id, structuredClone(meta));
      if (content) contents.set(meta.id, structuredClone(content));
      return Promise.resolve();
    },
    remove: (id) => Promise.resolve(void (metas.delete(id), contents.delete(id))),
  };
  return { api, fill: () => full = true };
}

export function world() {
  const kept = records(), local = new LocalSaves(kept.api);
  const raw = memory(), store = iso2BrowserStore(raw);
  let rows: Iso1Rows = { chunks: [], deltas: [], potions: [] };
  const iso1: Iso1Source = {
    rows: () => Promise.resolve(structuredClone(rows)),
    write: (_w, next) => (rows = structuredClone(next), Promise.resolve()),
    now: () => 9_000,
  };
  const context: SavesContext = { saves: local, iso2: store, iso1 };
  return { raw, store, local, fill: kept.fill, context, setRows: (r: Iso1Rows) => rows = r, rows: () => rows };
}

export const play = (store: KeyedStore, time: number) => writeIso2(store, land, { save: game(time) as unknown as Record<string, unknown> });
export const timeIn = (store: KeyedStore) => (readIso2(store, land)!.content as { save: { time: number } }).save.time;


/** The same, with the project's files behind the real routes. */
export async function projectWorld() {
  const w = world(), app = new Application();
  app.use(savesRouter(new SaveStore(await Deno.makeTempDir())).routes());
  const client = new SavesClient("", async (url, init) => (await app.handle(new Request(`http://game.test${url}`, init)))!);
  const context: PanelContext = { ...w.context, client, worlds: () => Promise.resolve([]) };
  return { ...w, context };
}
