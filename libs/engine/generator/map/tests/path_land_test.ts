/** A path is almost never refused: paths of 2 to 8 tiles from every side of a building, on 10 maps. */
import { assert } from "@std/assert";
import { gradeLine } from "../../../game/land/grade.ts";
import type { GameState, Point } from "../../../game/types.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;
const CODES = ["vallee495", "V-4K7M2AB", "V-HJ28WQ", "B-QRSTUVW", "B-55MNPAA", "I-2345678", "I-KLMNPQ", "M-ABCDEFG", "M-77QWERT", "V-9XZRT"];

let seed = 7;
const random = (n: number) => (seed = Math.imul(seed, 48271) >>> 0, seed = seed % 2147483647, seed % n);

Deno.test("paths around a building are refused only at a cliff", () => {
  let tried = 0, before = 0, after = 0;
  for (const code of CODES) {
    const conf = landConf(base, code), old = new GameLand(conf, plants), land = new GameLand(conf, plants, { earthworks: true });
    for (let spot = 0; spot < 12; spot++) {
      const x = random(160) - 80, y = random(160) - 80;
      const house = [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
      if (land.blocked(house)) continue;
      const s = { paths: {}, placed: [{ cells: house }] } as unknown as GameState;
      // a path laid before on the ground as it is, across the way
      if (spot % 2) for (let i = -8; i < 10; i++) s.paths[`${x + i},${y - 4}`] = "earth";
      const ground = land.gradeLand(s);
      const sides: [Point, number, number][] = [[{ x: x + 2, y }, 1, 0], [{ x, y: y + 2 }, 0, 1], [{ x: x - 1, y }, -1, 0], [{ x, y: y - 1 }, 0, -1]];
      for (const [from, dx, dy] of sides) {
        for (let n = 2; n <= 8; n++) {
          const line = Array.from({ length: n }, (_, i) => ({ x: from.x + dx * i, y: from.y + dy * i }));
          if (line.some((c) => land.wetTile(c.x, c.y))) continue;
          tried++;
          const refused = !!gradeLine("earth", line, ground).refused;
          // before: the page also judged each tile of a path by the slope a building stands on
          if (refused || line.some((c) => old.blocked([c]) === "too_steep")) before++;
          if (refused || line.some((c) => land.blocked([c]) === "too_steep")) after++;
          if (!refused) continue;
          // a refusal means a cliff: somewhere along the line, 3 levels or more in one tile
          assert(line.some((c, i) => i > 0 && Math.abs(ground.level(c.x, c.y) - ground.level(line[i - 1].x, line[i - 1].y)) >= 3), `${code}: refused without a cliff at ${from.x},${from.y}`);
        }
      }
    }
  }
  console.log({ tried, refusedBefore: before, refusedAfter: after });
  assert(after * 100 < tried);
});
