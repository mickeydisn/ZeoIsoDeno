/** What Game World does with a save: rows, synchronisation under one id, delete of one side. Stores in memory. */
import { assert, assertEquals } from "jsr:@std/assert";
import { collect, type Entry, type PanelContext } from "../web/saves/entries.ts";
import { deleteWords, remove, rename } from "../web/saves/manage.ts";
import { type Ask, toBrowser, toServer } from "../web/saves/sync.ts";
import { land } from "../server/saves/tests/fixtures.ts";
import { play, projectWorld } from "./saves_world.ts";

const never: Ask = () => Promise.reject(new Error("must not ask"));
const row = async (c: PanelContext, find: (e: Entry) => boolean) => (await collect(c)).entries.find(find)!;
const named = (e: Entry) => e.kind === "named";
const filed = (e: Entry) => e.kind === "file";

Deno.test("sync: one id on both sides, then changed, then the same again", async () => {
  const w = await projectWorld(), c = w.context;
  play(w.store, 600);
  await c.saves.create("iso2", { kind: "named", name: "Town", land, content: (await row(c, (e) => e.kind === "play")).content ? (await (await row(c, (e) => e.kind === "play")).content!()).content : { save: {} } });
  assertEquals((await row(c, named)).sync, "");
  await toServer(c, await row(c, named), never);
  const local = await row(c, named), file = await row(c, filed);
  assertEquals([local.sync, file.sync, local.file!.id], ["synced", "synced", local.local!.id]);

  await rename(c, local, "Harbour");
  assertEquals([(await row(c, named)).name, (await row(c, filed)).name], ["Harbour", "Harbour"]);

  play(w.store, 900);
  await c.saves.update("iso2", local.local!.id, { land, content: (await (await row(c, (e) => e.kind === "play")).content!()).content, base: local.hash!, overwrite: true });
  assertEquals((await row(c, named)).sync, "changed");
  await toServer(c, await row(c, named), never); // only the browser changed
  assertEquals((await row(c, filed)).facts!.minutes, 15);
});

Deno.test("both sides changed: nothing is written over without an answer", async () => {
  const w = await projectWorld(), c = w.context;
  play(w.store, 600);
  const game = () => row(c, (e) => e.kind === "play");
  await toServer(c, await game(), never);
  const [sent] = (await c.client.list()).saves;
  play(w.store, 900);
  const content = (await (await game()).content!()).content;
  play(w.store, 1200);
  await c.client.update("iso2", sent.id, { land, content, base: sent.hash, overwrite: true }); // another computer
  assertEquals((await game()).sync, "changed");
  assertEquals(await toServer(c, await game(), () => Promise.resolve(null)), "");
  assertEquals((await c.client.list()).saves.map((s) => s.facts.minutes), [15]);
  await toServer(c, await game(), () => Promise.resolve("both"));
  assertEquals((await c.client.list()).saves.map((s) => s.facts.minutes).sort(), [15, 20]);
});

Deno.test("a file comes to the browser under its id; a delete removes only one side", async () => {
  const w = await projectWorld(), c = w.context;
  play(w.store, 600);
  await toServer(c, await row(c, (e) => e.kind === "play"), never);
  const file = await row(c, filed);
  const meta = await toBrowser(c, file, never);
  assertEquals(meta!.id, file.file!.id);
  const local = await row(c, named);
  assert(deleteWords(local)[1].includes("stays on the server"));
  await remove(c, local);
  assertEquals((await collect(c)).entries.map((e) => e.kind).sort(), ["file", "play"]);
  await remove(c, await row(c, filed));
  assertEquals((await collect(c)).entries.map((e) => e.kind), ["play"]);
});
