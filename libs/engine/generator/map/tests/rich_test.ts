import { assert, assertEquals } from "@std/assert";
import { checkBiomes, parseMapFiles } from "../conf.ts";
import { formatMapFiles } from "../conf.ts";
import { generateRegion } from "../generate.ts";
import { drawCode, landConf } from "../lands/lands.ts";
import { traitsOf } from "../lands/traits.ts";

const read = (k: string) => Deno.readTextFileSync(new URL(`../../../../../iso-config/generator-map/bois-vallee/${k}.json`, import.meta.url));
const { conf } = parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((k) => [k, read(k)])));
const chance = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const around = (code: string) => generateRegion(landConf(conf, code), { x: -128, y: -128, size: 64, step: 4 });

Deno.test("the lands of 6 letters keep their map", () => {
  const print = (code: string) => {
    const r = generateRegion(landConf(conf, code), { x: -200, y: -200, size: 100, step: 4 });
    let h = 2166136261;
    for (const a of [r.rgb, r.peakType, r.item, new Uint8Array(new Float64Array(r.fields.fLvl).buffer)]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619) >>> 0;
    return h;
  };
  assertEquals(["V-4K7M2X", "B-7QRSTA", "I-23456B", "M-HJKMNC"].map(print), [3317027079, 1151703599, 2654199837, 47158639]);
});

Deno.test("a new code draws two different traits, and every trait comes up", () => {
  const random = chance(5), seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const [a, b] = traitsOf(drawCode("?", random));
    assert(a.id !== b.id);
    seen.add(a.id), seen.add(b.id);
  }
  assertEquals(seen.size, 8);
});

Deno.test("two new lands of the same sort differ around the start", () => {
  const random = chance(9);
  const [a, b] = [around(drawCode("V", random)), around(drawCode("V", random))];
  let other = 0;
  for (let i = 0; i < a.rgb.length; i += 3) if (Math.abs(a.rgb[i] - b.rgb[i]) + Math.abs(a.rgb[i + 1] - b.rgb[i + 1]) > 12) other++;
  assert(other > a.rgb.length / 3 / 4, `only ${other} tiles differ`);
});

Deno.test("the climate is an option of the biomes: read back, and not written when the map has none", () => {
  const climate = landConf(conf, "V-4K7M2XA").biomes.climate!;
  assertEquals(checkBiomes({ ...conf.biomes, climate }, Object.keys(conf.relief.types)).conf.climate, climate);
  assert(!formatMapFiles(conf).biomes.includes('"climate"'));
});
