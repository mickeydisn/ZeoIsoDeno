/** Deposits and banks of a real map: scattered, by biome, the same from any region; nothing grows in the water. */
import { assert, assertEquals } from "@std/assert";
import { formatMapFiles, parseMapFiles } from "../conf.ts";
import { compileMap } from "../terrain/compile.ts";
import { generateRegion } from "../generate.ts";
import { oreAmountAt } from "../terrain/tiles.ts";
import { MAP_FILES } from "../types.ts";
import { confText } from "../../../config/tests/realConfig.ts";

const files = Object.fromEntries(MAP_FILES.map((k) => [k, confText(`generator-map/bois-vallee/${k}.json`)]));
const { conf, problems } = parseMapFiles(files);
const cm = compileMap(conf);
const at = (x: number, y: number, size: number, step = 1) => generateRegion(conf, { x, y, size, step }, undefined, cm);
const dep = conf.items.deposits!;
const oreOf = (i: number) => (i < 0 ? "" : /vox_ore_([a-z]+)/.exec(conf.items.items[i].key)?.[1] ?? "");
const biomeId = (r: ReturnType<typeof at>, k: number) => conf.biomes.biomes[r.biome[k]].id;
/** Biomes of each ore, read from the map's own settings. */
const home: Record<string, string[]> = Object.fromEntries(dep.kinds.map((k) => [k.ore.replace("vox_ore_", ""), k.b]));

interface Patch {
  ore: string;
  x: number;
  y: number;
  n: number;
  /** One of the patches always there near the start. */
  start: boolean;
}

/** The patches of a region: ore tiles joined when no more than 3 bare tiles apart (two patches are 4 apart at least). */
function patchesOf(r: ReturnType<typeof at>): { list: Patch[]; id: Int32Array } {
  const S = r.size, ore = Array.from(r.item, oreOf), id = new Int32Array(S * S).fill(-1), list: Patch[] = [];
  for (let k = 0; k < ore.length; k++) {
    if (!ore[k] || id[k] >= 0) continue;
    const stack = [k];
    id[k] = list.length;
    let n = 0, sx = 0, sy = 0;
    while (stack.length) {
      const c = stack.pop()!, cx = c % S, cy = (c / S) | 0;
      n++, sx += cx, sy += cy;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const x = cx + dx, y = cy + dy, q = y * S + x;
          if (x >= 0 && y >= 0 && x < S && y < S && id[q] < 0 && ore[q] === ore[k]) id[q] = list.length, stack.push(q);
        }
      }
    }
    const x = sx / n + r.x, y = sy / n + r.y;
    list.push({ ore: ore[k], x, y, n, start: dep.start.some((s) => s.ore === `vox_ore_${ore[k]}` && Math.hypot(x - s.x, y - s.y) < s.r * 1.5) });
  }
  return { list, id };
}

Deno.test("deposits: read and written back the same; every sort of ore near the start; the same from another region", () => {
  assertEquals(problems, []);
  assertEquals(JSON.parse(formatMapFiles(conf).items), JSON.parse(files.items));
  const S = 512, r = at(-S / 2, -S / 2, S), n = new Map<string, number>();
  for (const i of r.item) if (i >= 0 && oreOf(i)) n.set(oreOf(i), (n.get(oreOf(i)) ?? 0) + 1);
  // copper is of the third age, in a forest far away: no ore of it near the start
  for (const ore of ["iron", "coal", "stone", "clay"]) assert((n.get(ore) ?? 0) > 20, `${ore}: ${n.get(ore) ?? 0}`);
  const small = at(30, 0, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) assertEquals(small.item[y * 32 + x], r.item[(y + S / 2) * S + x + 30 + S / 2]);
});

Deno.test("rule 2: each ore stays in its biome, the starting patches too; two patches never touch", () => {
  const S = 512, r = at(-S / 2, -S / 2, S), ore = Array.from(r.item, oreOf);
  for (const s of dep.start) assert(home[s.ore.replace("vox_ore_", "")], `${s.ore} has no sort`);
  for (let k = 0; k < ore.length; k++) {
    const o = ore[k], x = (k % S) - S / 2, y = Math.floor(k / S) - S / 2;
    if (!o) continue;
    assert(home[o].includes(biomeId(r, k)), `${o} in ${conf.biomes.biomes[r.biome[k]].name} at (${x}, ${y})`);
    for (const n of [k + 1, k + S]) if (ore[n]) assertEquals(ore[n], o, `two ores side by side at (${x}, ${y})`);
  }
  // the starting patches are all there
  const { list } = patchesOf(r);
  for (const s of dep.start) assert(list.some((p) => p.start && p.ore === s.ore.replace("vox_ore_", "") && Math.hypot(p.x - s.x, p.y - s.y) < 3), `starting patch ${s.ore} lost`);
});

Deno.test("rules 3, 4 and 5: no random patch near the camp, none nearer than its `from`, one patch per cell", () => {
  const S = 640, r = at(-S / 2, -S / 2, S), { list } = patchesOf(r);
  const from = Object.fromEntries(dep.kinds.map((k) => [k.ore.replace("vox_ore_", ""), k.from ?? 0]));
  let random = 0;
  const cells = new Set<string>();
  for (const p of list) {
    if (p.start) continue;
    random++;
    const d = Math.hypot(p.x, p.y);
    assert(d >= dep.clear - 3, `${p.ore} at ${Math.round(d)} tiles, clear is ${dep.clear}`);
    assert(d >= from[p.ore] - 3, `${p.ore} at ${Math.round(d)} tiles, from is ${from[p.ore]}`);
    const c = `${Math.floor(p.x / dep.cell)},${Math.floor(p.y / dep.cell)}`;
    assert(!cells.has(c), `two patches in cell ${c}`);
    cells.add(c);
  }
  assert(random > 10, `only ${random} random patches`);
});

Deno.test("rule 6: the patches cover 0.3 to 1.5 % of the land", () => {
  const S = 512, r = at(-S / 2, -S / 2, S);
  const all = r.item.filter((i) => i >= 0 && oreOf(i)).length / (S * S) * 100;
  assert(all >= 0.3 && all <= 1.5, `ore covers ${all.toFixed(2)} % of the land`);
});

Deno.test("rule 7: the rarer the ore, the fewer patches in its own biomes (stone > coal ~ clay > iron > copper)", () => {
  // 2000 x 2000 tiles, one tile in 4: the patches per 100 000 tiles of the biomes that may hold them
  const S = 500, r = at(-1000, -1000, S, 4), { list } = patchesOf(r), area: Record<string, number> = {};
  for (let k = 0; k < S * S; k++) for (const [ore, b] of Object.entries(home)) if (b.includes(biomeId(r, k))) area[ore] = (area[ore] ?? 0) + 16;
  const rate = (ore: string) => (1e5 * list.filter((p) => p.ore === ore).length) / area[ore];
  const [stone, coal, clay, iron, copper, oil] = ["stone", "coal", "clay", "iron", "copper", "oil"].map(rate);
  assert(stone > coal && stone > clay, `stone ${stone} coal ${coal} clay ${clay}`);
  assert(Math.abs(coal - clay) < 0.35 * Math.max(coal, clay), `coal ${coal} clay ${clay}`);
  assert(coal > iron && clay > iron, `coal ${coal} clay ${clay} iron ${iron}`);
  assert(iron > copper && copper > 0, `iron ${iron} copper ${copper}`);
  // oil is of the last age: there, and no more frequent than stone
  assert(oil > 0 && oil < stone, `oil ${oil}`);
});

Deno.test("rule 8: within 200 tiles of the camp, 1 to 5 patches of stone, coal, clay and iron", () => {
  const S = 400, r = at(-S / 2, -S / 2, S), { list } = patchesOf(r), n: Record<string, number> = {};
  for (const p of list) if (Math.hypot(p.x, p.y) <= 200) n[p.ore] = (n[p.ore] ?? 0) + 1;
  for (const ore of ["stone", "coal", "clay", "iron"]) assert(n[ore] >= 1 && n[ore] <= 5, `${ore}: ${n[ore]} patches within 200 tiles`);
});

Deno.test("rule 9: a tile of ore holds no tree, rock or plant", () => {
  const S = 320, r = at(-S / 2, -S / 2, S), bare = generateRegion(conf, { x: -S / 2, y: -S / 2, size: S, step: 1 }, undefined, { ...cm, deposits: null });
  let covered = 0;
  for (let k = 0; k < r.item.length; k++) {
    if (!oreOf(r.item[k])) continue;
    // what would grow there is gone: only the ore stands on the tile
    if (bare.item[k] >= 0) covered++;
    assert(/vox_ore_/.test(conf.items.items[r.item[k]].key));
  }
  assert(covered > 100, `only ${covered} tiles took the place of a plant`);
});

Deno.test("rule 11: pines only in the pine forest, flax only in the meadow; both are plentiful there", () => {
  const S = 640, r = at(-S / 2, -S / 2, S), seen: Record<string, Record<string, number>> = {};
  for (let k = 0; k < r.item.length; k++) {
    const i = r.item[k], m = i < 0 ? null : /(vox_tree_pine|vox_flower_purple)/.exec(conf.items.items[i].key);
    if (m) (seen[m[1]] ??= {})[biomeId(r, k)] = (seen[m[1]]?.[biomeId(r, k)] ?? 0) + 1;
  }
  assertEquals(Object.keys(seen.vox_tree_pine), ["-6"]);
  // le lin pousse en prairie, et dans une petite tache de plaine à 36 cases du camp (le lin de l'âge 2 : la prairie est à 120 cases)
  assertEquals(Object.keys(seen.vox_flower_purple).sort(), ["-2", "1"]);
  assert(seen.vox_tree_pine["-6"] > 3000 && seen.vox_flower_purple["-2"] > 3000);
  assert(seen.vox_flower_purple["1"] > 50 && seen.vox_flower_purple["1"] < 0.25 * seen.vox_flower_purple["-2"], `lin de plaine : ${seen.vox_flower_purple["1"]}`);
  // the pine forest is a tenth of the land near the camp
  const forest = r.biome.filter((b) => conf.biomes.biomes[b].id === "-6").length / (S * S);
  assert(forest > 0.05, `pine forest covers ${(forest * 100).toFixed(1)} %`);
});

Deno.test("rule 12: at the widest zoom (53 x 30 tiles), 2 patches at most in 95 % of the views", () => {
  const S = 640, r = at(-S / 2, -S / 2, S), { list, id } = patchesOf(r);
  assert(list.length > 10);
  // 1000 views from a fixed pseudo-random walk: no random call, the test stays the same
  let seed = 12345;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  let ok = 0;
  for (let t = 0; t < 1000; t++) {
    const x0 = Math.floor(rnd() * (S - 53)), y0 = Math.floor(rnd() * (S - 30)), seen = new Set<number>();
    for (let y = y0; y < y0 + 30; y++) for (let x = x0; x < x0 + 53; x++) if (id[y * S + x] >= 0) seen.add(id[y * S + x]);
    if (seen.size <= 2) ok++;
  }
  assert(ok >= 950, `only ${ok / 10} % of the views hold 2 patches or fewer`);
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
    assert(n >= (m[1] === "stone" ? 1 : 20) && n <= 100000 && Number.isInteger(n), `${m[1]}: ${n}`);
    (all[m[1]] ??= []).push(n);
    if (m[1] === "iron") (m[2] === "_low" ? rim : m[2] ? [] : deep).push(n);
  }
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  assert(mean(deep) > mean(rim) * 1.5);
  assert(mean(all.iron) > mean(all.stone) * 2, `${mean(all.iron)} ${mean(all.stone)}`);
  console.log(Object.entries(all).map(([k, l]) => `${k} ${Math.min(...l)} a ${Math.max(...l)}`).join(" | "));
  assertEquals(oreAmountAt(compileMap(conf), 100, 95), oreAmountAt(cm, 100, 95));
});

Deno.test("deux graines donnent deux richesses : le filon de pierre du départ contient de 12 000 à 120 000 pièces", () => {
  const stone = dep.start.find((s) => s.ore === "vox_ore_stone")!;
  const richness = (seed: string) => {
    const other = compileMap({ ...conf, world: { ...conf.world, seed } });
    let sum = 0;
    for (let y = stone.y - 8; y <= stone.y + 8; y++) {
      for (let x = stone.x - 8; x <= stone.x + 8; x++) sum += oreAmountAt(other, x, y);
    }
    return sum;
  };
  const all = Array.from({ length: 24 }, (_, i) => richness(`graine-${i}`));
  console.log(`filon de pierre du départ : ${Math.min(...all)} à ${Math.max(...all)} pièces`);
  assert(richness("graine-0") !== richness("graine-1"));
  assertEquals(richness("graine-0"), all[0]);
  // the rule of the map files: 12 000 to 120 000 a deposit of stone; a smaller one would not last the age of the hamlet
  assert(Math.min(...all) >= 12000, `${Math.min(...all)}`);
  assert(Math.max(...all) <= 120000 && Math.max(...all) > 2 * Math.min(...all), `${Math.max(...all)}`);
});
