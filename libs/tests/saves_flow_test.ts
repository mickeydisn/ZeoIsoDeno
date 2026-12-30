/** The browser's named saves and the games, with stores in memory: no saves server is asked. */
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { WEB_DB_VERSION } from "../engine/world/const.ts";
import { game, land } from "../server/saves/tests/fixtures.ts";
import { ISO2_MAP, ISO2_PREFIX } from "../web/saves/browserIso2.ts";
import { ApiError } from "../web/saves/client.ts";
import { gameSaves, iso1Land } from "../web/saves/gameSaves.ts";
import { ISO1_STORES } from "../web/saves/idbIso1.ts";
import { play, timeIn, world } from "./saves_world.ts";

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
  const french = await saves.load(copy.id, { keptName: "Avant de charger Town (24 déc., 21:37)" });
  assertEquals(french.keptAs!.name, "Town"); // held already: no second copy
  play(w.store, 720);
  const other = await saves.load(copy.id, { keptName: "Avant de charger Town (24 déc., 21:37)" });
  assertEquals([other.keptAs!.name, other.copies], ["Avant de charger Town (24 déc., 21:37)", 2]);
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

Deno.test("Iso game: the world is the browser's; loading a save replaces it, no server asked", async () => {
  const w = world(), saves = gameSaves("iso1", w.context);
  const row = (cx: number, x: number) => ({ chunkId: `${cx}_0`, cx, cy: 0, x, y: 0, data: { x, y: 0 }, timestamp: 1 });
  const chunk = (cx: number) => ({ id: `${cx}_0`, cx, cy: 0, timestamp: 1 });
  w.setRows({ chunks: [chunk(0)], deltas: [row(0, 1)], potions: [{ id: "p1", username: "u" }] });
  const made = await saves.saveAs("Start", iso1Land());
  assert(made.status === "saved");
  w.setRows({ chunks: [chunk(0), chunk(2)], deltas: [row(0, 1), row(2, 3)], potions: [] });
  const { keptAs, warning } = await saves.load(made.meta.id);
  assertEquals([warning, keptAs!.facts.chunks], ["", 2]);
  assertEquals(w.rows().deltas.map((d) => `${d.chunkId}:${d.x}`), ["0_0:1"]);
  assertEquals(w.rows().potions, [{ id: "p1", username: "u" }]);
});

Deno.test("loading what the browser holds already makes no copy", async () => {
  const w = world(), saves = gameSaves("iso2", w.context);
  play(w.store, 600);
  const made = await saves.saveAs("Town", land);
  assert(made.status === "saved");
  assertEquals((await saves.load(made.meta.id)).keptAs, undefined);
  assertEquals((await saves.list()).length, 1);
});

/** libs does not import the games: the names and the schema they share are compared in their sources. */
Deno.test("the keys and the database are the games' own", async () => {
  const root = new URL("../../", import.meta.url), read = (p: string) => Deno.readTextFile(new URL(p, root));
  assert((await read("apps/game-iso2/web/js/play/saveMenu/saves.ts")).includes(`SAVE_PREFIX = "${ISO2_PREFIX}"`));
  assert((await read("apps/game-iso2/web/js/play/main.ts")).includes(`MAP = "${ISO2_MAP}"`));
  const db = await read("iso-game/map/persistence/db/mapWebDatabase.ts");
  assertEquals([...db.matchAll(/createObjectStore\(\s*"(\w+)"/g)].map((m) => m[1]), ISO1_STORES.map((s) => s.name));
  assertEquals([...db.matchAll(/createIndex\("(\w+)"/g)].map((m) => m[1]), ISO1_STORES.flatMap((s) => [...s.indexes]));
  assertEquals(WEB_DB_VERSION, 2); // a new version: change writeRows' schema with it
});
