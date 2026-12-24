/** The browser's named saves and the games, with stores in memory: no saves server is asked. */
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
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

function memory(): KeyedStore {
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
  const api: Records = {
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

function world() {
  const kept = records(), local = new LocalSaves(kept.api);
  const raw = memory(), store = iso2BrowserStore(raw);
  let rows: Iso1Rows = { chunks: [], deltas: [], potions: [] };
  const server = new Map<string, { updated: number; deltas: object[] }>(), posted: string[] = [];
  let broken = false;
  const iso1: Iso1Source = {
    replaceServer: (_w, chunks, at) => {
      if (broken) return Promise.reject(new Error("server failed"));
      server.clear();
      for (const c of chunks) {
        posted.push(`${c.cx}_${c.cy}:${c.deltas.length}`);
        if (c.deltas.length) server.set(`${c.cx}_${c.cy}`, { updated: at, deltas: c.deltas });
      }
      return Promise.resolve(true);
    },
    rows: () => Promise.resolve(structuredClone(rows)),
    write: (_w, next) => (rows = structuredClone(next), Promise.resolve()),
    now: () => 9_000,
    send: (url) => {
      const u = new URL(String(url), "http://game.test");
      const chunks = [...server].map(([id, c]) => ({ cx: Number(id.split("_")[0]), cy: Number(id.split("_")[1]), updated: c.updated }));
      if (u.pathname.endsWith("chunks")) return Promise.resolve(Response.json({ chunks }));
      const id = `${u.searchParams.get("cx")}_${u.searchParams.get("cy")}`;
      const deltas = (server.get(id)?.deltas ?? []).map((d) => ({ ...d, data: d }));
      return Promise.resolve(Response.json({ deltas }));
    },
  };
  const context: SavesContext = { saves: local, iso2: store, iso1 };
  return { raw, store, local, fill: kept.fill, context, server, posted, breakServer: () => broken = true, setRows: (r: Iso1Rows) => rows = r, rows: () => rows };
}

const play = (store: KeyedStore, time: number) => writeIso2(store, land, { save: game(time) as unknown as Record<string, unknown> });
const timeIn = (store: KeyedStore) => (readIso2(store, land)!.content as { save: { time: number } }).save.time;

Deno.test("save as, overwrite after a yes, load keeps the game held and never changes the named save", async () => {
  const w = world(), saves = gameSaves("iso2", w.context);
  assertEquals(await saves.available(), true);
  assertEquals((await saves.saveAs("x", land)).status, "empty");
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  play(w.store, 900);
  assertEquals((await saves.saveAs("town", land)).status, "exists");
  const copy = await w.local.duplicate("iso2", made.meta.id);

  const loaded = await saves.load(copy.id);
  assertEquals(timeIn(w.store), 600);
  assert(loaded.keptAs?.name.startsWith("Before loading"));
  assertEquals(loaded.copies, 1);
  assertEquals((await w.local.read("iso2", loaded.keptAs!.id)).facts.minutes, 15);
  assertEquals((await saves.list()).map((s) => [s.name, s.facts.minutes]).sort(), [[loaded.keptAs!.name, 15], ["Town", 10], ["Town (copy)", 10]].sort());

  play(w.store, 660);
  assertEquals((await saves.saveAs("Town", land, { overwrite: true })).status, "saved");
  assertEquals((await w.local.read("iso2", made.meta.id)).facts.minutes, 11);
});

Deno.test("rename and delete touch one save; a taken name is refused", async () => {
  const w = world(), saves = gameSaves("iso2", w.context);
  play(w.store, 600);
  const a = await saves.saveAs("A", land), b = await saves.saveAs("B", land);
  assert(a.status === "saved" && b.status === "saved");
  await assertRejects(() => w.local.rename("iso2", a.meta.id, "b"), ApiError, "already named");
  assertEquals((await w.local.rename("iso2", a.meta.id, "C")).id, a.meta.id);
  await w.local.remove("iso2", b.meta.id);
  assertEquals((await saves.list()).map((s) => s.name), ["C"]);
  assertEquals((await w.local.read("iso2", a.meta.id)).facts.minutes, 10);
  await assertRejects(() => w.local.remove("iso2", b.meta.id), ApiError);
});

Deno.test("a full browser is said, and nothing changes", async () => {
  const w = world(), saves = gameSaves("iso2", w.context);
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  play(w.store, 900);
  w.fill();
  await assertRejects(() => saves.saveAs("More", land), DOMException, "storage is full");
  await assertRejects(() => saves.load(made.meta.id), DOMException, "storage is full");
  assertEquals(timeIn(w.store), 900);
  assertEquals((await saves.list()).map((s) => s.name), ["Town"]);
});

Deno.test("a published site has no server map: a world still loads", async () => {
  const w = world(), saves = gameSaves("iso1", w.context);
  w.setRows({ chunks: [{ id: "0_0", cx: 0, cy: 0, timestamp: 1 }], deltas: [{ chunkId: "0_0", cx: 0, cy: 0, x: 1, y: 0, data: { x: 1, y: 0 }, timestamp: 1 }], potions: [] });
  w.context.iso1.send = () => Promise.resolve(new Response("<html>", { status: 404 }));
  w.context.iso1.replaceServer = () => Promise.reject(new SavesUnavailable(404));
  const made = await saves.saveAs("Start", iso1Land());
  assert(made.status === "saved");
  w.setRows({ chunks: [], deltas: [], potions: [] });
  await saves.load(made.meta.id);
  assertEquals(w.rows().deltas.length, 1);
});

Deno.test("when the game held cannot be kept, nothing is loaded", async () => {
  const w = world(), saves = gameSaves("iso2", w.context);
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  w.store.setItem(`zeoiso-partie-${land.id}-1`, "{broken");
  await assertRejects(() => saves.load(made.meta.id), Error, "cannot be read");
  assertEquals(w.store.getItem(`zeoiso-partie-${land.id}-1`), "{broken");
  play(w.store, 900);
  w.local.create = () => Promise.reject(new Error("disk full"));
  await assertRejects(() => saves.load(made.meta.id), Error, "disk full");
  assertEquals(timeIn(w.store), 900);
});

Deno.test("Iso game: the world is the browser's and the server's newest; loading it replaces both", async () => {
  const w = world(), saves = gameSaves("iso1", w.context);
  const row = (cx: number, x: number, timestamp: number) => ({ chunkId: `${cx}_0`, cx, cy: 0, x, y: 0, data: { x, y: 0, t: "old" }, timestamp });
  const chunk = (cx: number, timestamp: number) => ({ id: `${cx}_0`, cx, cy: 0, timestamp });
  w.setRows({ chunks: [chunk(0, 100)], deltas: [row(0, 1, 100)], potions: [{ id: "p1", username: "u" }] });
  w.server.set("5_0", { updated: 50, deltas: [{ x: 9, y: 0 }] }); // made in another browser
  assertEquals((await readIso1(w.context.iso1, "default"))!.content, {
    chunks: [{ cx: 0, cy: 0, deltas: [{ x: 1, y: 0, t: "old" }] }, { cx: 5, cy: 0, deltas: [{ x: 9, y: 0 }] }],
    potions: [{ id: "p1", username: "u" }],
  });
  const made = await saves.saveAs("Start", iso1Land());
  assert(made.status === "saved");
  w.setRows({ chunks: [chunk(0, 200), chunk(2, 200)], deltas: [row(0, 1, 200), row(2, 3, 200)], potions: [] });
  const { keptAs, warning } = await saves.load(made.meta.id);
  assertEquals([warning, keptAs!.facts.chunks], ["", 3]);
  assertEquals(w.server.size, 2);
  assertEquals(w.rows().deltas.map((d) => `${d.chunkId}:${d.x}`), ["0_0:1", "5_0:9"]);
  assertEquals(w.rows().potions, [{ id: "p1", username: "u" }]);
  assertEquals(w.posted.sort(), ["0_0:1", "2_0:0", "5_0:1"]); // the chunk built since is emptied
});

Deno.test("Iso game: a server that fails leaves both worlds as they were", async () => {
  const w = world();
  w.setRows({ chunks: [{ id: "0_0", cx: 0, cy: 0, timestamp: 1 }], deltas: [{ chunkId: "0_0", cx: 0, cy: 0, x: 1, y: 0, data: { x: 1, y: 0 }, timestamp: 1 }], potions: [] });
  w.server.set("4_0", { updated: 5, deltas: [{ x: 4, y: 0 }] });
  const before = structuredClone(w.rows());
  w.breakServer();
  await assertRejects(() => writeIso1(w.context.iso1, "default", { chunks: [], potions: [] }), Error, "server failed");
  assertEquals(w.rows(), before);
  assertEquals([...w.server.keys()], ["4_0"]);
});

Deno.test("Iso game: tiles only the server holds are kept before a load", async () => {
  const w = world(), saves = gameSaves("iso1", w.context);
  w.setRows({ chunks: [{ id: "0_0", cx: 0, cy: 0, timestamp: 1 }], deltas: [{ chunkId: "0_0", cx: 0, cy: 0, x: 1, y: 0, data: { x: 1, y: 0 }, timestamp: 1 }], potions: [] });
  const made = await saves.saveAs("Start", iso1Land());
  assert(made.status === "saved");
  w.setRows({ chunks: [{ id: "0_0", cx: 0, cy: 0, timestamp: 100 }], deltas: [{ chunkId: "0_0", cx: 0, cy: 0, x: 2, y: 0, data: { x: 2, y: 0 }, timestamp: 100 }], potions: [] });
  w.server.set("0_0", { updated: 50, deltas: [{ x: 7, y: 0 }] }); // older than the browser's: not what is shown
  await saves.load(made.meta.id);
  const kept = (await saves.list()).filter((s) => s.name.startsWith("Before loading"));
  assertEquals(kept.map((s) => s.name.includes("server map")).sort(), [false, true]);
});

Deno.test("loading what the browser holds already makes no copy; a world only on the server is kept", async () => {
  const w = world(), saves = gameSaves("iso2", w.context), iso = gameSaves("iso1", w.context);
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  assertEquals((await saves.load(made.meta.id)).keptAs, undefined);
  assertEquals((await saves.list()).length, 1);
  w.server.set("1_0", { updated: 50, deltas: [{ x: 1, y: 0 }] });
  const first = await iso.saveAs("Start", iso1Land());
  assert(first.status === "saved");
  w.server.set("2_0", { updated: 90, deltas: [{ x: 2, y: 0 }] });
  const { keptAs } = await iso.load(first.meta.id);
  assertEquals(keptAs!.facts.chunks, 2);
});

/** libs does not import the games: the names and the schema they share are compared in their sources. */
Deno.test("the keys and the database are the games' own", async () => {
  const root = new URL("../../", import.meta.url), read = (p: string) => Deno.readTextFile(new URL(p, root));
  assert((await read("apps/game-iso2/web/js/play/saves.ts")).includes(`SAVE_PREFIX = "${ISO2_PREFIX}"`));
  assert((await read("apps/game-iso2/web/js/play/main.ts")).includes(`MAP = "${ISO2_MAP}"`));
  const db = await read("iso-game/map/persistence/db/mapWebDatabase.ts");
  assertEquals([...db.matchAll(/createObjectStore\(\s*"(\w+)"/g)].map((m) => m[1]), ISO1_STORES.map((s) => s.name));
  assertEquals([...db.matchAll(/createIndex\("(\w+)"/g)].map((m) => m[1]), ISO1_STORES.flatMap((s) => [...s.indexes]));
  assertEquals(WEB_DB_VERSION, 2); // a new version: change writeRows' schema with it
});
