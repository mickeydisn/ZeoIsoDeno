/** From the browser to the files and back, over the real routes, with a browser store in memory. */
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { WEB_DB_VERSION } from "../engine/world/const.ts";
import { savesRouter } from "../server/saves/routes.ts";
import { SaveStore } from "../server/saves/store.ts";
import { game, land } from "../server/saves/tests/fixtures.ts";
import type { KeyedStore } from "../web/gameUi/packedStore.ts";
import { BACKUP_EVERY, makeBackup } from "../web/saves/autoBackup.ts";
import { type Iso1Source, readIso1, writeIso1 } from "../web/saves/browserIso1.ts";
import { ISO2_MAP, ISO2_PREFIX, iso2BrowserStore, readIso2, writeIso2 } from "../web/saves/browserIso2.ts";
import { SavesClient, SavesUnavailable } from "../web/saves/client.ts";
import { otherGame } from "../web/saves/flow.ts";
import { gameSaves, iso1Land, type SavesContext } from "../web/saves/gameSaves.ts";
import { ISO1_STORES, type Iso1Rows } from "../web/saves/idbIso1.ts";
import { links } from "../web/saves/links.ts";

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

async function world() {
  const app = new Application(), dir = await Deno.makeTempDir();
  app.use(savesRouter(new SaveStore(dir)).routes());
  let requests = 0;
  const send: typeof fetch = async (url, init) => {
    requests++;
    return (await app.handle(new Request(`http://game.test${url}`, init)))!;
  };
  const raw = memory(), client = new SavesClient("", send), store = iso2BrowserStore(raw);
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
  const context: SavesContext = { client, links: links(raw), iso2: store, iso1 };
  return { dir, raw, store, client, context, server, posted, breakServer: () => broken = true, setRows: (r: Iso1Rows) => rows = r, rows: () => rows, requests: () => requests };
}

const play = (store: KeyedStore, time: number) => writeIso2(store, land, { save: game(time) as unknown as Record<string, unknown> });
const timeIn = (store: KeyedStore) => (readIso2(store, land)!.content as { save: { time: number } }).save.time;

Deno.test("the auto save follows the game, at most every 2 minutes, and on leaving", async () => {
  const w = await world();
  let now = 1_000_000;
  const hook = makeBackup(w.store, w.raw, w.client, () => now);
  const autos = async () => (await w.client.list()).saves.map((s) => [s.kind, s.facts.minutes]);
  play(w.store, 60);
  await hook.look();
  assertEquals(await autos(), [["auto", 1]]);
  play(w.store, 120);
  now += BACKUP_EVERY - 1;
  await hook.look();
  assertEquals(await autos(), [["auto", 1]]); // too soon
  await hook.look(true); // the page is left
  assertEquals(await autos(), [["auto", 2]]);
  play(w.store, 180);
  now += BACKUP_EVERY;
  await hook.look();
  assertEquals(await autos(), [["auto", 3]]);
  const asked = w.requests();
  now += BACKUP_EVERY;
  await hook.look();
  assertEquals(w.requests(), asked); // nothing changed, nothing asked
});

Deno.test("a game not touched since the page opened is not put on file by itself", async () => {
  const w = await world();
  play(w.store, 60);
  await makeBackup(w.store, w.raw, w.client).look(true);
  assertEquals((await w.client.list()).saves, []);
});

Deno.test("with no server the game keeps its save, and the menu is told", async () => {
  const raw = memory(), store = iso2BrowserStore(raw);
  let asked = 0;
  const client = new SavesClient("", () => (asked++, Promise.resolve(new Response("<html>", { status: 404 }))));
  const hook = makeBackup(store, raw, client);
  play(store, 60);
  await hook.look();
  await hook.look(true);
  assertEquals(asked, 1); // asked once, then left alone
  assertEquals(timeIn(store), 60);
  const saves = gameSaves("iso2", { client, links: links(raw), iso2: store, iso1: undefined as unknown as Iso1Source });
  assertEquals(await saves.available(), false);
  await assertRejects(() => saves.saveAs("x", land), SavesUnavailable);
});

Deno.test("a deleted auto save does not come back by itself", async () => {
  const w = await world(), saves = gameSaves("iso2", w.context);
  let now = 0;
  const hook = makeBackup(w.store, w.raw, w.client, () => now += BACKUP_EVERY);
  play(w.store, 60);
  await hook.look();
  const [auto] = await saves.list();
  await w.client.remove("iso2", auto.id); // as with `git rm`: the browser is not told
  play(w.store, 120);
  await hook.look();
  play(w.store, 180);
  await hook.look();
  assertEquals(await saves.list(), []);
});

Deno.test("an older game on the same land gets its own file", async () => {
  assert(!otherGame(100, 130) && !otherGame(2000, 1900));
  assert(otherGame(10, 900) && otherGame(3000, 9000));
  const w = await world(), saves = gameSaves("iso2", w.context);
  let now = 0;
  const hook = makeBackup(w.store, w.raw, w.client, () => now += BACKUP_EVERY);
  play(w.store, 5000);
  await hook.look();
  play(w.store, 30); // a new game there
  await hook.look();
  assertEquals((await saves.list()).map((s) => s.facts.minutes).sort((a, b) => a - b), [1, 83]);
});

Deno.test("a file changed elsewhere is not written over", async () => {
  const w = await world(), saves = gameSaves("iso2", w.context);
  let now = 0;
  const hook = makeBackup(w.store, w.raw, w.client, () => now += BACKUP_EVERY);
  play(w.store, 600);
  await hook.look();
  const [auto] = await saves.list();
  await w.client.update("iso2", auto.id, { land, content: { save: game(700) as unknown as Record<string, unknown> }, base: auto.hash }); // another browser
  play(w.store, 660);
  await hook.look();
  assertEquals((await saves.list()).map((s) => s.facts.minutes).sort(), [11, 12]);
});

Deno.test("save as, overwrite after a yes, load keeps the game held and never changes the named file", async () => {
  const w = await world(), saves = gameSaves("iso2", w.context);
  let now = 0;
  const hook = makeBackup(w.store, w.raw, w.client, () => now += BACKUP_EVERY);
  assertEquals((await saves.saveAs("x", land)).status, "empty");
  play(w.store, 600);
  await hook.look();
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  play(w.store, 900);
  await hook.look();
  assertEquals((await saves.saveAs("town", land)).status, "exists");
  const copy = await w.client.duplicate("iso2", made.meta.id);

  const loaded = await saves.load(copy.id);
  assertEquals(timeIn(w.store), 600);
  assert(loaded.keptAs?.kind === "named" && loaded.keptAs.name.startsWith("Before loading"));
  assertEquals((await w.client.read("iso2", loaded.keptAs!.id)).facts.minutes, 15);
  play(w.store, 660); // play goes on: in the auto file
  await hook.look();
  const list = await saves.list();
  assertEquals(list.filter((s) => s.kind === "auto").map((s) => s.facts.minutes), [11]);
  assertEquals(list.filter((s) => s.kind === "named").map((s) => [s.name, s.facts.minutes]).sort(), [[loaded.keptAs!.name, 15], ["Town", 10], ["Town (copy)", 10]].sort());

  assertEquals((await saves.saveAs("Town", land, { overwrite: true })).status, "saved");
  assertEquals((await w.client.read("iso2", made.meta.id)).facts.minutes, 11);
});

Deno.test("when the game held cannot be kept, nothing is loaded", async () => {
  const w = await world(), saves = gameSaves("iso2", w.context);
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  w.store.setItem(`zeoiso-partie-${land.id}-1`, "{broken");
  await assertRejects(() => saves.load(made.meta.id), Error, "cannot be read");
  assertEquals(w.store.getItem(`zeoiso-partie-${land.id}-1`), "{broken");
  play(w.store, 900);
  w.context.client.create = () => Promise.reject(new Error("disk full"));
  await assertRejects(() => saves.load(made.meta.id), Error, "disk full");
  assertEquals(timeIn(w.store), 900);
});

Deno.test("Iso game: the world is the browser's and the server's newest; loading it replaces both", async () => {
  const w = await world(), saves = gameSaves("iso1", w.context);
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
  const w = await world();
  w.setRows({ chunks: [{ id: "0_0", cx: 0, cy: 0, timestamp: 1 }], deltas: [{ chunkId: "0_0", cx: 0, cy: 0, x: 1, y: 0, data: { x: 1, y: 0 }, timestamp: 1 }], potions: [] });
  w.server.set("4_0", { updated: 5, deltas: [{ x: 4, y: 0 }] });
  const before = structuredClone(w.rows());
  w.breakServer();
  await assertRejects(() => writeIso1(w.context.iso1, "default", { chunks: [], potions: [] }), Error, "server failed");
  assertEquals(w.rows(), before);
  assertEquals([...w.server.keys()], ["4_0"]);
});

Deno.test("Iso game: tiles only the server holds are kept before a load", async () => {
  const w = await world(), saves = gameSaves("iso1", w.context);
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
  const w = await world(), saves = gameSaves("iso2", w.context), iso = gameSaves("iso1", w.context);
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
