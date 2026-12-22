/** Oceane's map: islands in a sea, and the start on an island with room to build and coral to take. */
import { assert } from "jsr:@std/assert@1";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";

const FILES = ["biomes", "items", "noise", "relief", "world"] as const;

Deno.test("Oceane: a sea around islands, room and resources at the start", async () => {
  const files: Record<string, string> = {};
  for (const f of FILES) files[f] = await Deno.readTextFile(new URL(`../../../iso-config/generator-map/oceane/${f}.json`, import.meta.url));
  const { conf, problems } = parseMapFiles(files);
  assert(!problems.length, problems.join("; "));
  // 256 × 256 tiles around the arrival of a planet (planets.ts)
  const R = 128, n = 2 * R;
  const r = generateRegion(conf, { x: -90 - R, y: 10 - R, size: n, step: 1 });
  const dry = (i: number) => r.peakType[i] !== 1 && Math.floor(r.fields.fLvl[i]) >= conf.world.waterLvl;
  const wet = Array.from({ length: n * n }, (_, i) => +!dry(i)).reduce((a, b) => a + b, 0) / (n * n);
  assert(wet > 0.4 && wet < 0.8, `sea: ${wet}`);
  // flat places of 3 × 3 tiles within 30 tiles of the start: room for some 25 buildings and their paths
  let flat = 0;
  for (let y = R - 30; y < R + 30; y++) {
    for (let x = R - 30; x < R + 30; x++) {
      const near = [-n - 1, -n, -n + 1, -1, 0, 1, n - 1, n, n + 1].map((d) => y * n + x + d);
      if (near.every(dry) && Math.max(...near.map((i) => r.fields.lvl[i])) - Math.min(...near.map((i) => r.fields.lvl[i])) <= 2) flat++;
    }
  }
  assert(flat > 250, `flat places: ${flat}`);
  // what grows or lies around the start (the copper patch of the map is some 120 tiles east)
  const near = new Map<string, number>();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const item = r.item[y * n + x];
      if (item >= 0) near.set(conf.items.items[item].key.split("#")[0], (near.get(conf.items.items[item].key.split("#")[0]) ?? 0) + 1);
    }
  }
  // the copper is reached on foot from the start: no dead end before the first boat
  const seen = new Set([R * n + R]);
  let copper = false;
  for (const i of seen) {
    const item = r.item[i];
    if (item >= 0 && /ore_copper/.test(conf.items.items[item].key)) copper = true;
    const x = i % n;
    for (const j of [x ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && dry(j)) seen.add(j);
  }
  assert(copper, "copper on the island of the start");
  const count = (part: RegExp) => [...near].filter(([k]) => part.test(k)).reduce((a, [, v]) => a + v, 0);
  assert(count(/ore_copper/) >= 5, `coral: ${count(/ore_copper/)}`);
  assert(count(/tree|palm|pine|oak/i) >= 50, `wood: ${[...near.keys()].join(" ")}`);
});
