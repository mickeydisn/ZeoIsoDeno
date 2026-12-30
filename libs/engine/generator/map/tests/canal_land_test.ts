/** Canals on the maps of the game: dug, the land is water for every question; filled, it is that of before. */
import { assert, assertEquals } from "@std/assert";
import type { GameState, Point } from "../../../game/types.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;

Deno.test("canals from the rivers of 3 maps, 8 tiles inland", () => {
  let dug = 0, asked = 0;
  for (const code of ["vallee495", "V-4K7M2AB", "I-2345678"]) {
    const land = new GameLand(landConf(base, code), plants, { earthworks: true }), s = { paths: {}, placed: [] } as unknown as GameState;
    for (let y = -90; y < 90; y += 6) {
      const x = Array.from({ length: 180 }, (_, i) => i - 90).find((x) => land.wetTile(x - 1, y) && !land.wetTile(x, y));
      if (x === undefined) continue;
      asked++;
      const line: Point[] = Array.from({ length: 8 }, (_, i) => ({ x: x + i, y })), dry = line.filter((t) => !land.wetTile(t.x, t.y)), plan = land.view.canal!(line, s, true);
      if (plan.refused) continue;
      dug++;
      assertEquals(plan.dug.length, dry.length);
      const canals = Object.fromEntries(plan.dug.map((t) => [`${t.x},${t.y}`, t.to])), earth = Object.fromEntries(plan.banks.map((t) => [`${t.x},${t.y}`, t.to!]));
      const before = dry.map((t) => land.lvlAt(t.x, t.y)), changed = land.sync({ earth, canals });
      assert(dry.every((t) => changed.some((c) => c.x === t.x && c.y === t.y)), "every tile dug is drawn again");
      assertEquals([land.view.navigable!(line).length, land.view.water!(line).length], [8, 8]);
      assert(dry.every((t) => land.lvlAt(t.x, t.y) === plan.level && land.blocked([t]) !== null));
      // the rules read the canals of the state, not of the land shown
      assert(!land.gradeLand(s).water(dry[0].x, dry[0].y));
      land.sync({});
      assertEquals(dry.map((t) => land.lvlAt(t.x, t.y)), before);
      assert(dry.every((t) => !land.wetTile(t.x, t.y)));
    }
  }
  console.log(`${dug} canals of ${asked}`);
  assert(dug > asked / 3, `${dug} of ${asked}`);
});
