/** Two hundred lines drawn at random on ten maps of the game: every invariant of the relief holds. */
import { assert, assertEquals } from "@std/assert";
import { checkGrade } from "../../../game/tests/gradeCheck.ts";
import { gradeLine } from "../../../game/land/grade.ts";
import { tileOf } from "../../../game/roads/roads.ts";
import type { GameState, PathKind, Point } from "../../../game/types.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";
import { earthOf, keepGrade } from "../../../game/land/gradeEarth.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;
const CODES = ["vallee495", "V-4K7M2AB", "V-HJ28WQ", "B-QRSTUVW", "B-55MNPAA", "I-2345678", "I-KLMNPQ", "M-ABCDEFG", "M-77QWERT", "V-9XZRT"];
// the second rail keeps the draws of the seeded lines the same (it was the electric rail, graded as a rail)
const KINDS: PathKind[] = ["earth", "stone", "rail", "rail", "belt"];
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** A line of a few straight runs, as a player drags it. */
function drawn(random: (n: number) => number, length: number): Point[] {
  const out = [{ x: random(120) - 60, y: random(120) - 60 }], seen = new Set([`${out[0].x},${out[0].y}`]);
  let way = random(4);
  while (out.length < length) {
    for (let i = 2 + random(14); i > 0 && out.length < length; i--) {
      const last = out[out.length - 1], next = { x: last.x + WAYS[way][0], y: last.y + WAYS[way][1] };
      if (seen.has(`${next.x},${next.y}`)) return out;
      seen.add(`${next.x},${next.y}`), out.push(next);
    }
    way = (way + (random(2) ? 1 : 3)) % 4;
  }
  return out;
}

Deno.test("200 lines on 10 maps keep every rule of the relief", () => {
  let seed = 11;
  const random = (n: number) => (seed = Math.imul(seed, 48271) >>> 0, seed = seed % 2147483647, seed % n);
  const count = { laid: 0, refused: {} as Record<string, number>, ramps: 0, moved: 0, bridges: 0 };
  for (const code of CODES) {
    const land = new GameLand(landConf(base, code), plants, { earthworks: true });
    // buildings here and there
    const placed = Array.from({ length: 30 }, () => ({ cells: [{ x: random(100) - 50, y: random(100) - 50 }] }));
    const s = { paths: {}, placed } as unknown as GameState;
    for (let i = 0; i < 20; i++) {
      const kind = KINDS[i % KINDS.length], cells = drawn(random, 6 + random(55));
      const ground = land.gradeLand(s), g = gradeLine(kind, cells, ground);
      if (g.refused) {
        assertEquals(g.change, []);
        count.refused[g.refused] = (count.refused[g.refused] ?? 0) + 1;
        continue;
      }
      checkGrade(kind, cells, ground, g);
      const before = new Map([...earthOf(g).dig, ...earthOf(g).fill].map((p) => [`${p.x},${p.y}`, p]));
      assertEquals(before.size, g.change.length);
      keepGrade(s, g);
      for (const c of cells) s.paths[`${c.x},${c.y}`] ??= tileOf(kind);
      land.sync(s);
      for (const c of g.change) assertEquals(land.lvlAt(c.x, c.y), c.to);
      count.laid++, count.ramps += g.ramps.length, count.moved += g.change.length, count.bridges += g.bridges.length;
    }
    // everything given back: the map as it was
    const fresh = new GameLand(landConf(base, code), plants);
    land.sync({});
    for (const k of Object.keys(s.earth ?? {})) {
      const [x, y] = k.split(",").map(Number);
      assertEquals([land.lvlAt(x, y), land.corner(x, y).y], [fresh.lvlAt(x, y), fresh.corner(x, y).y]);
    }
  }
  console.log(count);
  assert(count.laid > 100 && count.ramps > 0 && count.moved > 0 && count.bridges > 0);
});

Deno.test("a land in blocks asks for a bridge only over the tiles drawn as water; the 3D land, from the first wet corner", () => {
  let shore = 0;
  for (const code of CODES.slice(0, 5)) {
    const conf = landConf(base, code), blocks = new GameLand(conf, plants, { earthworks: true }), slopes = new GameLand(conf, plants);
    for (let y = -60; y < 60; y += 3) {
      for (let x = -60; x < 60; x++) {
        const wet = blocks.view.water([{ x, y }]).length > 0, corner = slopes.view.water([{ x, y }]).length > 0;
        assertEquals(wet, blocks.wetTile(x, y), `${code} ${x},${y}`);
        if (corner && !wet) shore++;
      }
    }
  }
  assert(shore > 0, "the shores of these maps show the difference");
  console.log(`${shore} tiles of 24000 were called water and drawn as land`);
});

Deno.test("a land that dropped chunks answers as before: ground, plants, moved ground, undo, works", () => {
  const conf = landConf(base, "vallee495"), land = new GameLand(conf, plants, { earthworks: true });
  // across the border of four chunks
  const earth = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`${i - 6},${i % 2 - 1}`, 7]));
  const read = () => {
    const out: unknown[] = [];
    for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) out.push([land.lvlAt(x, y), land.naturalAt(x, y), Math.fround(land.corner(x, y).y), land.plantAt(x, y)?.label, land.oreAt(x, y)]);
    return [out, [...land.works()]];
  };
  land.sync({ earth });
  const before = read(), held = land.chunk(0, 0);
  land.trim(0, 0);
  assert(!land.keep(0, 0) && !land.keep(-1, -1));
  assertEquals(read(), before);
  assert(land.chunk(0, 0) !== held);
  // undone while the chunks are gone
  land.trim(0, 0);
  land.sync({ earth: {} });
  const undone = read(), fresh = new GameLand(conf, plants, { earthworks: true });
  for (let x = -6; x < 6; x++) assertEquals([land.lvlAt(x, 0), Math.fround(land.corner(x, 0).y)], [fresh.lvlAt(x, 0), Math.fround(fresh.corner(x, 0).y)]);
  land.trim(0, 0);
  assertEquals(read(), undone);
});

Deno.test("a chunk read every round stays, the ones no longer read go", () => {
  const land = new GameLand(landConf(base, "vallee495"), plants);
  const read = land.chunk(0, 0), left = land.chunk(1, 0);
  for (let round = 0; round < 6; round++) {
    land.lvlAt(0, 0);
    land.trim(1);
  }
  assert(land.chunk(0, 0) === read);
  assert(land.chunk(1, 0) !== left);
});

Deno.test("more chunks in use than the most kept are all kept", () => {
  const land = new GameLand(landConf(base, "vallee495"), plants);
  const all = [0, 1, 2, 3].map((cx) => land.chunk(cx, 0));
  for (let round = 0; round < 6; round++) {
    for (let cx = 0; cx < 4; cx++) land.chunk(cx, 0);
    land.trim(2);
  }
  for (let cx = 0; cx < 4; cx++) assert(land.chunk(cx, 0) === all[cx]);
});
