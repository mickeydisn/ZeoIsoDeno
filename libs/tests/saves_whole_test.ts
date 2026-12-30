/** A game is put back whole or not at all, and two names that look the same are the same. */
import { assertEquals, assertThrows } from "jsr:@std/assert";
import { cleanName } from "../engine/saves/names.ts";
import { land } from "../server/saves/tests/fixtures.ts";
import type { KeyedStore } from "../web/gameUi/games/packedStore.ts";
import { writeIso2 } from "../web/saves/browserIso2.ts";

/** A store in memory that refuses to write `refused` the next time. */
function memory(values: Map<string, string>, refused: { key: string }): KeyedStore {
  return {
    get length() {
      return values.size;
    },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (k) => values.get(k) ?? null,
    setItem(k, v) {
      if (refused.key && k.includes(refused.key)) {
        refused.key = "";
        throw new DOMException("full", "QuotaExceededError");
      }
      values.set(k, v);
    },
    removeItem: (k) => void values.delete(k),
  };
}

Deno.test("writeIso2: a browser full half-way keeps the old game whole; what the save lacks is not mixed in", () => {
  const values = new Map<string, string>(), refused = { key: "" }, store = memory(values, refused);
  writeIso2(store, land, { save: { a: 1 }, livre: ["old"], heros: { name: "Old" } });
  const before = [...values].sort();
  refused.key = "zeoiso-livre-";
  assertThrows(() => writeIso2(store, land, { save: { a: 2 }, livre: ["new"], heros: { name: "New" } }), DOMException);
  assertEquals([...values].sort(), before);
  writeIso2(store, land, { save: { a: 3 } });
  assertEquals([...values.keys()].filter((k) => /livre-|heros-/.test(k)), []);
});

Deno.test("cleanName: spaces that cannot be seen do not make another name", () => {
  assertEquals(cleanName("  foo \u00a0  BAR "), "foo BAR");
});
