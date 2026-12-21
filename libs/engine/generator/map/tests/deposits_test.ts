/** Deposits and banks of a real map: scattered, by biome, the same from any region; nothing grows in the water. */
import { assert, assertEquals } from "@std/assert";
import { formatMapFiles, parseMapFiles } from "../conf.ts";
import { compileMap, generateRegion, oreAmountAt } from "../generate.ts";
import { MAP_FILES } from "../types.ts";

const dir = new URL("../../../../../iso-config/generator-map/bois-vallee/", import.meta.url);
const files = Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(new URL(`${k}.json`, dir))]));
const { conf, problems } = parseMapFiles(files);
const cm = compileMap(conf);
const at = (x: number, y: number, size: number) => generateRegion(conf, { x, y, size, step: 1 }, undefined, cm);

Deno.test("deposits: read and written back the same; every sort of ore near the start; the same from another region", () => {
  assertEquals(problems, []);
  assertEquals(JSON.parse(formatMapFiles(conf).items), JSON.parse(files.items));
  const S = 512, r = at(-S / 2, -S / 2, S), n = new Map<string, number>();
  for (const i of r.item) {
    const m = i < 0 ? null : /vox_ore_([a-z]+)/.exec(conf.items.items[i].key);
    if (m) n.set(m[1], (n.get(m[1]) ?? 0) + 1);
  }
  for (const ore of ["iron", "copper", "coal", "stone", "clay"]) assert((n.get(ore) ?? 0) > 20, `${ore}: ${n.get(ore) ?? 0}`);
  const all = [...n.values()].reduce((a, b) => a + b, 0) / (S * S);
  assert(all > 0.002 && all < 0.04, `ore covers ${(all * 100).toFixed(1)} % of the land`);
  const small = at(30, 0, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) assertEquals(small.item[y * 32 + x], r.item[(y + S / 2) * S + x + 30 + S / 2]);
});

Deno.test("deposits: each ore stays in its biome, and two patches never touch", () => {
  const S = 512, r = at(-S / 2, -S / 2, S), home: Record<string, string[]> = { coal: ["1"], clay: ["-2"], copper: ["2", "-6"], iron: ["mont1"] };
  const ore = Array.from(r.item, (i) => (i < 0 ? "" : /vox_ore_([a-z]+)/.exec(conf.items.items[i].key)?.[1] ?? ""));
  const kinds = conf.items.deposits!.start.length;
  assert(kinds > 0);
  for (let k = 0; k < ore.length; k++) {
    const o = ore[k], x = (k % S) - S / 2, y = Math.floor(k / S) - S / 2;
    if (!o) continue;
    if (home[o] && !conf.items.deposits!.start.some((s) => Math.hypot(x - s.x, y - s.y) < s.r * 1.5)) assert(home[o].includes(conf.biomes.biomes[r.biome[k]].id), `${o} in ${conf.biomes.biomes[r.biome[k]].name}`);
    for (const n of [k + 1, k + S]) if (ore[n]) assertEquals(ore[n], o, `two ores side by side at (${x}, ${y})`);
  }
});

Deno.test("banks: no tree, rock or ore in the water nor beside it", () => {
  const S = 256, r = at(-S / 2, -S / 2, S), wet = (i: number) => conf.biomes.biomes[r.biome[i]].id === "river" || r.fields.lvl[i] < conf.world.waterLvl;
  let tiles = 0;
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x, it = r.item[i];
      if (![i, i + 1, i - 1, i + S, i - S].some(wet)) continue;
      tiles++;
      if (it >= 0) assert(/reed|flatTall/.test(conf.items.items[it].key), `${conf.items.items[it].key} at the water (${x}, ${y})`);
    }
  }
  assert(tiles > 200);
});

Deno.test("amounts: 20 to 100 000 pieces a tile, richer in the middle, iron far richer than stone, and always the same", () => {
  const S = 512, r = at(-S / 2, -S / 2, S), all: Record<string, number[]> = {};
  const deep: number[] = [], rim: number[] = [];
  for (let k = 0; k < r.item.length; k++) {
    const m = r.item[k] < 0 ? null : /vox_ore_([a-z]+?)(_mid|_low)?_NE/.exec(conf.items.items[r.item[k]].key);
    if (!m) continue;
    const n = oreAmountAt(cm, (k % S) - S / 2, Math.floor(k / S) - S / 2);
    assert(n >= 20 && n <= 100000 && Number.isInteger(n), `${m[1]}: ${n}`);
    (all[m[1]] ??= []).push(n);
    if (m[1] === "iron") (m[2] === "_low" ? rim : m[2] ? [] : deep).push(n);
  }
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  assert(mean(deep) > mean(rim) * 1.5);
  assert(mean(all.iron) > mean(all.stone) * 2, `${mean(all.iron)} ${mean(all.stone)}`);
  console.log(Object.entries(all).map(([k, l]) => `${k} ${Math.min(...l)} a ${Math.max(...l)}`).join(" | "));
  assertEquals(oreAmountAt(compileMap(conf), 100, 95), oreAmountAt(cm, 100, 95));
});
