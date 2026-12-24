import { assert, assertEquals } from "jsr:@std/assert";
import { createWorld, holdWorld, listWorlds, pickWorld, renameWorld, validWorld, worldKey, worldOpen, type WorldsContext, worldUrl } from "../web/saves/worlds.ts";

function fake(ids: string[] = []): WorldsContext & { labels: Record<string, { label?: string }> } {
  const labels: Record<string, { label?: string }> = {};
  return {
    labels,
    ids: () => Promise.resolve([...ids]),
    facts: (id) => Promise.resolve({ tiles: id.length, changed: 1 }),
    notes: () => Promise.resolve(labels),
    setNote: (k, n) => Promise.resolve(void (n ? labels[k] = n : delete labels[k])),
    make: (id) => Promise.resolve(void ids.push(id)),
    drop: () => Promise.resolve(),
  };
}

Deno.test("worlds: the two fixed ones always, first; names given in Game World; same order", async () => {
  const c = fake(["b", "a", "iso2"]);
  c.labels[worldKey("a")] = { label: "Zoo" };
  const list = await listWorlds(c, "iso2", "en");
  assertEquals(list.map((w) => w.name), ["Main world", "Creation world", "b", "Zoo"]);
  assertEquals(list.map((w) => w.tiles), [0, 4, 1, 1]);
  assertEquals(list.filter((w) => w.current).map((w) => w.id), ["iso2"]);
  assertEquals((await listWorlds(c, undefined, "fr")).map((w) => w.id), list.map((w) => w.id));
});

Deno.test("worlds: a new one has a name of its own and a valid id", async () => {
  const c = fake();
  const made = await createWorld(c, "  Ville  ", "en");
  assert("id" in made && validWorld(made.id));
  assertEquals(await createWorld(c, "ville", "en"), { problem: "taken" });
  assertEquals(await createWorld(c, " ", "en"), { problem: "empty" });
  assertEquals(await renameWorld(c, made.id, "Main world", "en"), "taken");
  assertEquals(await renameWorld(c, made.id, "Ville", "en"), undefined);
});

Deno.test("worlds: which one a page opens", () => {
  assertEquals(pickWorld("iso1", "", null, []), "default");
  assertEquals(pickWorld("creation", "", null, []), "iso2");
  assertEquals(pickWorld("creation", "?world=default", "w-1", ["w-1"]), "default");
  assertEquals(pickWorld("iso1", "", "w-1", ["w-1"]), "w-1");
  assertEquals(pickWorld("iso1", "", "gone", []), "default");
  assertEquals(pickWorld("iso1", "?world=../x", null, []), "default");
  assertEquals(worldUrl("w-1", "http://x/create.html?map=m&world=iso2"), "http://x/create.html?map=m&world=w-1");
});

Deno.test("worlds: one page at a time", async () => {
  const first = await holdWorld("lock-test");
  assert(first);
  if (!navigator.locks) return;
  assert(await worldOpen("lock-test"));
  assertEquals(await holdWorld("lock-test"), false);
});
