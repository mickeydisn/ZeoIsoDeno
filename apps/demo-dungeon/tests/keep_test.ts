/** The kept arenas: read back as they were, and nothing where there is no storage. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { keepGrown, readGrown, shrink, signOfText, swell } from "../web/js/decks/keep.ts";
import type { Packed } from "../web/js/pack.ts";

const packed = { seed: 3, position: new Float32Array([1.5, -2, 3]), index: new Uint32Array([0, 1, 2]), color: new Uint8Array([9, 8]), grid: { x: 0, w: 2, level: new Int16Array([-1, 4]), solid: new Uint8Array([1, 0]) }, arena: { frame: { x: 1 } } } as unknown as Packed;

Deno.test("an arena shrunk and swollen is the same, and its key changes with what it is made of", async () => {
  const blocks = [{ target: "way", at: null }];
  assertEquals(await swell(await shrink({ packed, blocks })), { packed, blocks });
  assertNotEquals(signOfText("une arène"), signOfText("une arènf"));
});

Deno.test("with no storage nothing is kept, and nothing breaks", async () => {
  await keepGrown("c", ["c|1"], { packed, blocks: [] });
  assert(await readGrown("c|1") === null);
});
