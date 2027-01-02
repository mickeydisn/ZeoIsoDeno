/** Wild wheat and flax on the lands of the codes that ask for them (9 letters), and nothing moved on the others. */
import { assert, assertEquals } from "@std/assert";
import { parseMapFiles } from "../conf.ts";
import { generateRegion } from "../generate.ts";
import { CHECK, checkLand } from "../lands/landCheck.ts";
import { drawLand } from "../lands/landPicture.ts";
import { drawCode, landConf, MEADOW_LETTERS, readCode } from "../lands/lands.ts";
import { meadowsNear } from "../plants/meadows.ts";

const read = (k: string) => Deno.readTextFileSync(new URL(`../../../../../iso-config/generator-map/bois-vallee/${k}.json`, import.meta.url));
const { conf } = parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((k) => [k, read(k)])));
const chance = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const near = (code: string) => {
  const c = landConf(conf, code), r = generateRegion(c, CHECK);
  return meadowsNear(c, r, checkLand(c, r).start);
};

Deno.test("each sort of land drawn with meadows is fair, and has a patch of wheat and one of flax near the start", () => {
  const random = chance(99);
  for (const type of ["V", "B", "I", "M"] as const) {
    const land = drawLand(conf, { type, letters: MEADOW_LETTERS }, random);
    assertEquals([land.code.length, land.rough, readCode(land.code)], [MEADOW_LETTERS + 2, false, land.code]);
    assert(near(land.code), land.code);
  }
});

Deno.test("a usual code has the length and the plants it had: a valley without any wheat is still one", () => {
  assertEquals(drawCode("V", chance(2)).length, 10);
  assert(!near("V-7KQ2M4XA"));
  assert(!landConf(conf, "V-7KQ2M4XA").items.items.slice(conf.items.items.length).some((i) => /wheat|purple/.test(i.key)));
});
