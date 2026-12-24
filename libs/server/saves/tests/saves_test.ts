import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { serialize } from "../../../engine/game/save.ts";
import { contentHash, SAVE_HEADER } from "../../../engine/saves/format.ts";
import { prettyJson } from "../../../engine/saves/text.ts";
import { savesRouter } from "../routes.ts";
import { SaveError, SaveStore, slugOf } from "../store.ts";
import { game, land, saved } from "./fixtures.ts";
import { mapServerDatabase } from "../../world/serverDatabase.ts";

async function store() {
  const dir = await Deno.makeTempDir();
  let t = Date.UTC(2026, 0, 1);
  return { dir, s: new SaveStore(dir, () => new Date(t += 1000)) };
}

const files = async (dir: string) => {
  const out: string[] = [];
  for await (const e of Deno.readDir(`${dir}/iso2`)) out.push(e.name);
  return out.sort();
};

const status = async (p: Promise<unknown>) => (await assertRejects(() => p, SaveError) as SaveError).status;
const input = (name: string, extra: object = {}) => ({ name, land, content: { save: saved() }, ...extra });

Deno.test("a name never makes a path, and a taken file name is not written over", async () => {
  const { dir, s } = await store();
  assertEquals(slugOf("../../etc/passwd"), "etc-passwd");
  assertEquals(slugOf("Étang de Noël!"), "etang-de-noel");
  assertEquals(slugOf("///"), "save");
  const a = await s.create("iso2", input("../../x", { kind: "auto" }));
  const b = await s.create("iso2", input("x", { kind: "auto", content: { save: saved(50) } }));
  assertEquals([a.file, b.file], ["iso2/x.json", "iso2/x-2.json"]);
  assertEquals(await files(dir), ["x-2.json", "x.json"]); // no temporary file left
  assertEquals(await status(s.create("../..", input("x"))), 404);
  assertEquals(await status(s.read("iso2", "../x")), 404);
});

Deno.test("named saves: the name is unique, the file changes only when asked", async () => {
  const { s } = await store();
  const a = await s.create("iso2", input("Town"));
  const taken = await assertRejects(() => s.create("iso2", input("town", { content: { save: saved(9) } })), SaveError) as SaveError;
  assertEquals([taken.status, taken.id], [409, a.id]);
  const next = { land, content: { save: saved(99) }, base: a.hash };
  assertEquals(await status(s.update("iso2", a.id, next)), 409); // not asked
  assertEquals(await status(s.update("iso2", a.id, { ...next, base: "old", overwrite: true })), 409); // not the file seen
  assertEquals((await s.read("iso2", a.id)).content, { save: saved() });
  const after = await s.update("iso2", a.id, { ...next, overwrite: true });
  assertEquals([after.name, after.facts.minutes], ["Town", 2]);
  assertEquals((await s.create("iso2", input("Town", { unique: true }))).name, "Town 2");
});

Deno.test("an unchanged save is not written again", async () => {
  const { dir, s } = await store();
  const a = await s.create("iso2", input("a", { kind: "auto" }));
  const path = `${dir}/${a.file}`, before = await Deno.readTextFile(path);
  assertEquals((await s.update("iso2", a.id, { land, content: { save: saved() }, base: "anything" })).updated, a.updated);
  assertEquals(await Deno.readTextFile(path), before);
  assert(before.endsWith("}\n") && !before.includes("\r"));
});

Deno.test("a create sent twice makes one file", async () => {
  const { dir, s } = await store(), id = crypto.randomUUID();
  await s.create("iso2", input("a", { kind: "auto", id }));
  await s.create("iso2", input("a", { kind: "auto", id }));
  await s.create("iso2", input("a", { kind: "auto" }));
  assertEquals(await files(dir), ["a.json"]);
});

Deno.test("rename moves the file, duplicate and remove leave the others as they are", async () => {
  const { dir, s } = await store();
  const a = await s.create("iso2", input("First", { kind: "auto" }));
  const renamed = await s.rename("iso2", a.id, "Big town");
  assertEquals([renamed.id, renamed.file, await files(dir)], [a.id, "iso2/big-town.json", ["big-town.json"]]);
  const copy = await s.duplicate("iso2", a.id);
  assertEquals([copy.kind, copy.name, copy.hash], ["named", "Big town (copy)", a.hash]);
  const second = await s.duplicate("iso2", a.id);
  assertEquals(second.name, "Big town (copy) 2");
  assertEquals(await status(s.rename("iso2", second.id, "big town (copy)")), 409);
  await s.remove("iso2", a.id);
  assertEquals(await files(dir), ["big-town-copy-2.json", "big-town-copy.json"]);
  assertEquals(await status(s.update("iso2", a.id, { land, content: { save: saved() }, base: a.hash })), 404);
});

Deno.test("only a sound game of its land is written; a broken file is listed and kept", async () => {
  const { dir, s } = await store();
  assertEquals(await status(s.create("iso2", input("a", { content: { save: { version: 99 } } }))), 422);
  assertEquals(await status(s.create("iso2", input("a", { land: { id: "another-land" } }))), 422);
  assertEquals(await status(s.create("iso2", input(" "))), 400);
  assertEquals(await status(s.create("iso1", { name: "w", land: { id: "default" }, content: { chunks: 3 } })), 422);
  await s.create("iso1", { name: "w", land: { id: "default" }, content: { chunks: [{ cx: 0, cy: 0, deltas: [{ x: 1, y: 2 }] }], potions: [] } });
  await Deno.mkdir(`${dir}/iso2`, { recursive: true });
  await Deno.writeTextFile(`${dir}/iso2/a.json`, "<<<<<<< HEAD");
  const list = await s.list();
  assertEquals(list.broken, ["iso2/a.json"]);
  assertEquals((await s.create("iso2", input("a"))).file, "iso2/a-2.json");
  assertEquals(await Deno.readTextFile(`${dir}/iso2/a.json`), "<<<<<<< HEAD");
});

Deno.test("the text of a save reads back the same, one short thing per line", () => {
  const value = { a: Array.from({ length: 80 }, (_, i) => i), b: { c: "x".repeat(200), d: null, e: [] } };
  assertEquals(JSON.parse(prettyJson(value)), value);
  assertEquals(contentHash({ a: 1, b: 2 }), contentHash({ b: 2, a: 1 }));
});

Deno.test("routes: size limit, only this server's pages", async () => {
  const { s } = await store(), app = new Application();
  app.use(savesRouter(s, 100_000).routes());
  const send = async (path: string, init: RequestInit = {}) => {
    const headers = { host: "game.test", ...init.headers as Record<string, string> };
    const res = (await app.handle(new Request(`http://game.test/api/saves${path}`, { ...init, headers })))!;
    await res.body?.cancel();
    return res.status;
  };
  const post = (body: string, headers: Record<string, string> = { [SAVE_HEADER]: "1" }) => send("/iso2", { method: "POST", body, headers });
  const good = JSON.stringify({ name: "a", land, content: { save: JSON.parse(serialize(game())) } });
  assertEquals(await post(good, {}), 403);
  assertEquals(await post(good, { [SAVE_HEADER]: "1", origin: "http://evil.example" }), 403);
  assertEquals(await send("", { headers: { origin: "http://evil.example" } }), 403);
  assertEquals(await post("x".repeat(100_001)), 413);
  assertEquals(await post("not json"), 400);
  assertEquals(await post(good), 200);
  assertEquals(await send(""), 200);
  assertEquals(await send("", { headers: { origin: "http://game.test" } }), 200);
});

Deno.test("a server's world is replaced in one transaction: all of the new map, or the old one", async () => {
  const db = new mapServerDatabase(`${await Deno.makeTempDir()}/w.db`);
  const tiles = () => db.getChunkSummary().map((c) => `${c.cx}_${c.cy}:${c.tiles}`);
  await db.saveDeltas(1, 1, [{ x: 40, y: 40, lvl: 1 }]);
  await db.replaceMap([{ cx: 0, cy: 0, deltas: [{ x: 1, y: 2, lvl: 3 }] }]);
  assertEquals(tiles(), ["0_0:1"]);
  // the second chunk cannot be written (no value can be bound): the first one is not kept either
  await assertRejects(() => db.replaceMap([{ cx: 2, cy: 2, deltas: [{ x: 1, y: 1 }] }, { cx: 3, cy: 3, deltas: [{ x: {}, y: 1 }] }]));
  assertEquals(tiles(), ["0_0:1"]);
});
