import { assert, assertEquals } from "@std/assert";
import { parseMapFiles } from "../conf.ts";
import { generateRegion } from "../generate.ts";
import { CHECK, checkLand } from "../lands/landCheck.ts";
import { drawLand, SIDE } from "../lands/landPicture.ts";
import { drawCode, landConf, readCode } from "../lands/lands.ts";

const read = (k: string) => Deno.readTextFileSync(new URL(`../../../../../iso-config/generator-map/bois-vallee/${k}.json`, import.meta.url));
const { conf } = parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((k) => [k, read(k)])));
const check = (code: string) => {
  const c = landConf(conf, code);
  return checkLand(c, generateRegion(c, CHECK));
};

Deno.test("the first map is left as it is", () => {
  assertEquals(landConf(conf, "vallee495"), conf);
  assertEquals(check("vallee495").missing, []);
});

Deno.test("a code is drawn, typed back and always gives the same map", () => {
  let s = 3;
  const code = drawCode("I", () => (s = (s * 48271) % 2147483647) / 2147483647);
  assertEquals(readCode(` ${code.toLowerCase().replace("-", " ")} `), code);
  assertEquals(readCode("bonjour"), null);
  assertEquals(landConf(conf, code), landConf(conf, code));
  assert(JSON.stringify(landConf(conf, code)) !== JSON.stringify(conf));
});

const chance = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;

Deno.test("each sort of land can be drawn fair, and a typed code says when its land is rough", () => {
  const random = chance(1);
  for (const type of ["V", "B", "I", "M"] as const) {
    const land = drawLand(conf, { type }, random);
    assertEquals([land.code[0], land.rough, land.pixels.length], [type, false, SIDE * SIDE * 4]);
    assertEquals(check(land.code).missing, []);
  }
  let rough = "";
  for (let i = 0; !rough && i < 40; i++) {
    const code = drawCode("B", random);
    if (!check(code).ok) rough = code;
  }
  assert(drawLand(conf, { code: rough }, random).rough);
});

Deno.test("a river passes near the start of nearly every drawn land", () => {
  const random = chance(7);
  let dry = 0;
  for (let i = 0; i < 12; i++) if (check(drawCode("?", random)).missing.includes("river")) dry++;
  assert(dry <= 1, `${dry} of 12 lands without a river near`);
});

Deno.test("a code already given keeps its map: only the longer new codes get the natural generator", () => {
  assertEquals(drawCode("V", chance(2)).length, 10); // 8 letters since the stocked lands (stocked.ts)
  assertEquals(landConf(conf, "V-4K7M2").world.shape, { river: 22, valley: 55 });
  assert(landConf(conf, "V-4K7M2X").world.shape?.natural);
  const print = (code: string) => {
    const r = generateRegion(landConf(conf, code), { x: -200, y: -200, size: 100, step: 4 });
    let h = 2166136261;
    for (const a of [r.rgb, r.peakType, r.item, new Uint8Array(new Float64Array(r.fields.fLvl).buffer)]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619) >>> 0;
    return h;
  };
  // the generator before the natural one; a change of the map files moves them too (last: the richer deposits)
  assertEquals(["V-4K7M2", "B-7QRST", "I-23456", "M-HJKMN"].map(print), [2793975131, 701180348, 1406793596, 963229368]);
});
