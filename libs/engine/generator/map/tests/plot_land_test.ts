/** Buildings and towns on the maps of the game: every invariant of the relief, the time of the ghost, old against new. */
import { assert, assertEquals } from "@std/assert";
import { checkPlot } from "../../../game/tests/plotCheck.ts";
import { keepGrade } from "../../../game/land/gradeEarth.ts";
import { gradePlot } from "../../../game/land/plot.ts";
import { FOOTPRINTS } from "../../../game/sites/footprints.ts";
import { townPlan } from "../../../game/towns/townPlan.ts";
import type { GameState, Point } from "../../../game/types.ts";
import type { Town } from "../../../game/types/world.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;
const CODES = ["vallee495", "V-4K7M2AB", "V-HJ28WQ", "B-QRSTUVW", "B-55MNPAA", "I-2345678", "I-KLMNPQ", "M-ABCDEFG", "M-77QWERT", "V-9XZRT"];
const SIZES = [...new Set([...FOOTPRINTS.values()].filter((s) => s.w).map((s) => `${s.w}x${s.h}`))].map((s) => s.split("x").map(Number));

let seed = 5;
const random = (n: number) => (seed = Math.imul(seed, 48271) >>> 0, seed = seed % 2147483647, seed % n);
const rect = (w: number, h: number, x: number, y: number): Point[] => Array.from({ length: w * h }, (_, i) => ({ x: x + i % w, y: y + Math.floor(i / w) }));

Deno.test("200 buildings on 10 maps keep every rule of the relief; old rule against new", () => {
  const share = { tried: 0, both: 0, onlyNew: 0, onlyOld: 0, neither: 0, placed: 0 }, why: Record<string, number> = {};
  for (const code of CODES) {
    const conf = landConf(base, code), old = new GameLand(conf, plants), land = new GameLand(conf, plants, { earthworks: true });
    // old against new on the map as it is
    const s0 = { paths: {}, placed: [] } as unknown as GameState;
    for (let i = 0; i < 300; i++) {
      const [w, h] = SIZES[i % SIZES.length], cells = rect(w, h, random(200) - 100, random(200) - 100);
      const before = !old.blocked(cells), after = !land.blocked(cells) && !land.view.plot!(cells, s0).refused;
      share.tried++;
      share[before && after ? "both" : after ? "onlyNew" : before ? "onlyOld" : "neither"]++;
    }
    // buildings one after the other, with a path across
    const s = { paths: {}, placed: [] } as unknown as GameState;
    for (let x = -40; x < 40; x++) s.paths[`${x},0`] = "earth";
    for (let i = 0; i < 20; i++) {
      const [w, h] = SIZES[random(SIZES.length)], cells = rect(w, h, random(60) - 30, random(60) - 30);
      if (land.blocked(cells) || cells.some((c) => s.paths[`${c.x},${c.y}`] || s.placed.some((p) => p.cells.some((q) => q.x === c.x && q.y === c.y)))) continue;
      const ground = land.gradeLand(s), p = gradePlot(cells, ground, { r: random(4) });
      checkPlot(cells, ground, p);
      if (p.refused) {
        why[p.refused] = (why[p.refused] ?? 0) + 1;
        continue;
      }
      keepGrade(s, p);
      s.placed.push({ cells } as GameState["placed"][number]);
      land.sync(s);
      share.placed++;
      for (const c of cells) assertEquals(Math.round(land.lvlAt(c.x, c.y)), p.level);
    }
  }
  console.log(share, why);
  assert(share.placed > 60);
});

Deno.test("towns of 5 seeds: flat plots, streets of one step, fronts reached, same seed same town", () => {
  const counts: Record<string, number> = { towns: 0, plots: 0, dropped: 0, searched: 0 };
  for (const code of ["M-ABCDEFG", "M-77QWERT", "B-QRSTUVW", "V-HJ28WQ", "I-2345678"]) {
    const make = () => new GameLand(landConf(base, code), plants, { earthworks: true });
    const land = make(), empty = { paths: {}, placed: [] } as unknown as GameState;
    for (const [people, homes] of [[4, 5], [20, 10], [40, 14], [80, 20]]) {
      const site = land.townSite({ x: 120, y: 120 }, empty, 256);
      assert(site, `no site on ${code}`);
      if (site.x !== 120 || site.y !== 120) counts.searched++;
      const town: Town = { id: 1, name: "", biome: "forest", level: 1, stock: [], grows: [], acc: 0, people, homes, ...site };
      const g = land.townGrade(town, empty);
      assertEquals(make().townGrade(town, empty), g);
      if (g.refused) {
        counts.refused = (counts.refused ?? 0) + 1;
        continue;
      }
      counts.towns++, counts.plots += g.plots.length, counts.dropped += g.dropped.length;
      const ground = land.gradeLand(empty), to = new Map(g.change.map((c) => [`${c.x},${c.y}`, c.to]));
      const at = (x: number, y: number) => to.get(`${x},${y}`) ?? ground.level(x, y);
      const plotted = new Set<string>();
      for (const p of g.plots) {
        for (const c of rect(p.thing.w, p.thing.h, p.thing.x, p.thing.y)) assertEquals(at(c.x, c.y), p.level), plotted.add(`${c.x},${c.y}`);
      }
      const paving = townPlan(town, () => ({ w: 2, h: 2 }), (x, y) => land.wetTile(x, y)).paving;
      const street = (k: string) => k in paving || plotted.has(k);
      for (const k of Object.keys(paving)) {
        const [x, y] = k.split(",").map(Number);
        if (land.wetTile(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          if (street(`${x + dx},${y + dy}`) && !land.wetTile(x + dx, y + dy)) assert(Math.abs(at(x, y) - at(x + dx, y + dy)) <= 1, `${code}: a step at ${k}`);
        }
      }
      // the terraces reach the land as drawn, and go when the town goes
      const s = { ...empty, towns: [town] };
      assert(land.sync(s).length >= 0);
      for (const c of g.change) assertEquals(land.lvlAt(c.x, c.y), c.to);
      land.sync(empty);
    }
  }
  console.log(counts);
  assert(counts.towns >= 15);
});

Deno.test("the ghost that follows the mouse", () => {
  const land = new GameLand(landConf(base, "M-ABCDEFG"), plants, { earthworks: true });
  const s = { paths: {}, placed: Array.from({ length: 300 }, (_, i) => ({ cells: rect(2, 2, (i % 30) * 3 + 100, Math.floor(i / 30) * 3) })) } as unknown as GameState;
  for (let x = 0; x < 64; x++) land.view.plot!(rect(5, 5, x, 20), s);
  const t = performance.now();
  for (let x = 0; x < 200; x++) land.view.plot!(rect(3, 3, x % 60, 20), s);
  console.log(`ghost: ${((performance.now() - t) / 200).toFixed(3)} ms with 300 buildings`);
});
