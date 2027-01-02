import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { contentHash, type SaveMeta } from "../../../libs/engine/saves/format.ts";
import type { GameSession } from "../../../libs/web/gameUi/games/session.ts";
import { ApiError } from "../../../libs/web/saves/client.ts";
import { loadInto, NotWritten, type Running } from "../web/js/play/saveMenu/loadFlow.ts";
import { leaveNote, takeNote } from "../web/js/play/saveMenu/note.ts";
import { copiesWords, errorWords, factWords, keptWords, NO_STORAGE, proposal } from "../web/js/play/saveMenu/words.ts";

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
};

/** A session whose save writes `text`, as GameSession does. */
const session = (store: ReturnType<typeof memory>, ok = true) =>
  ({ worldId: "m-a", save: () => (ok && store.setItem("zeoiso-partie-m-a-1", "running"), ok) }) as unknown as GameSession;

Deno.test("a load puts the running session aside, so that nothing is written over what is loaded", async () => {
  const store = memory(), game: Running = { session: session(store) };
  const done = await loadInto(game, {
    load: () => {
      assertEquals(game.session, null);
      return Promise.resolve({ land: { id: "m-a" }, warning: "" });
    },
  }, "x", store);
  assertEquals(done.status, "loaded");
  assertEquals(game.session, null);
});

Deno.test("a load that fails gives the running session back", async () => {
  const store = memory(), running = session(store), game: Running = { session: running };
  const done = await loadInto(game, { load: () => Promise.reject(new ApiError(404, "gone")) }, "x", store);
  assertEquals(done.status, "failed");
  assert(game.session === running);
});

Deno.test("a load that fails after replacing the running game asks for the page again", async () => {
  const store = memory(), game: Running = { session: session(store) };
  const done = await loadInto(game, {
    load: () => {
      store.setItem("zeoiso-partie-m-a-1", "other");
      return Promise.reject(new Error("full"));
    },
  }, "x", store);
  assertEquals(done.status, "replaced");
  assertEquals(game.session, null);
});

Deno.test("nothing is loaded when the running game cannot be written", async () => {
  const store = memory(), running = session(store, false), game: Running = { session: running };
  const done = await loadInto(game, { load: () => Promise.reject(new Error("must not be called")) }, "x", store);
  assert(done.status === "failed" && done.error instanceof NotWritten);
  assert(game.session === running);
});

const meta = (over: Partial<SaveMeta> = {}): SaveMeta => ({
  format: 1, id: "1", game: "iso2", kind: "named", name: "A", created: "", updated: "2026-12-24T10:00:00Z",
  land: { id: "m-a", map: "m", code: "a" }, facts: {}, hash: "h", file: "", size: 0, ...over,
});

Deno.test("the confirmation says what keeps the game that is replaced", () => {
  const held = { save: { n: 1 } }, land = meta().land;
  assertStringIncludes(keptWords(meta(), held, [], land, "Copie"), "sous le nom «\u00a0Copie");
  assertStringIncludes(keptWords(meta(), held, [meta({ name: "Mine", hash: contentHash(held) })], land, "Copie"), "«\u00a0Mine\u00a0»");
  assertStringIncludes(keptWords(meta(), undefined, [], land, "Copie"), "rien n'est remplacé");
  assertStringIncludes(keptWords(meta(), undefined, [], { id: "m-b" }, "Copie"), "autre carte");
  assertStringIncludes(keptWords(meta({ hash: contentHash(held) }), held, [], land, "Copie"), "la même");
});

Deno.test("words of the windows", () => {
  assertEquals(proposal({ id: "m-a" }, undefined), "Ma partie");
  assertEquals(factWords({ age: 2, day: 5, buildings: 1, people: 3 }), "âge 2, jour 5 · 1\u00a0bâtiment · 3\u00a0habitants");
  assertEquals(errorWords(new DOMException("refused", "SecurityError")), NO_STORAGE);
  assertEquals(copiesWords(2), "");
  assertStringIncludes(copiesWords(9), "9\u00a0copies");
  assertStringIncludes(errorWords(new ApiError(404, "gone")), "n'existe plus");
});

Deno.test("a full browser is said as such", () => {
  assertStringIncludes(errorWords(new DOMException("x", "QuotaExceededError")), "plus de place");
});

Deno.test("the note of a load is read once", () => {
  const store = memory() as unknown as Storage;
  leaveNote({ free: true, message: "m" }, store);
  assertEquals(takeNote(store), { free: true, message: "m" });
  assertEquals(takeNote(store), null);
});
