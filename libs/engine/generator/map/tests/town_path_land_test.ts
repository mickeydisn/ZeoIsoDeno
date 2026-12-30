/** A path laid across a town moves neither its streets nor the ground of its houses (land.ts). */
import { assert, assertEquals } from "@std/assert";
import { gradeLine } from "../../../game/land/grade.ts";
import { townPlan } from "../../../game/towns/townPlan.ts";
import type { GameState } from "../../../game/types.ts";
import type { Town } from "../../../game/types/world.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };

Deno.test("lines across a village move none of its tiles", () => {
  const land = new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), plants, { earthworks: true });
  const empty = { paths: {}, placed: [], earth: {} } as unknown as GameState;
  // a site where the plain grading did move the village
  const site = land.townSite({ x: 60, y: -200 }, empty)!;
  const town = { id: 1, name: "", biome: "forest", x: site.x, y: site.y, level: 3, people: 40, homes: 14, stock: [], grows: [], acc: 0 } as Town;
  const s = { ...empty, towns: [town] } as GameState;
  const plan = townPlan(town, land.townSize, (x, y) => land.wetTile(x, y));
  const tiles = new Set([...Object.keys(plan.paving), ...plan.things.flatMap((h) => Array.from({ length: h.w * h.h }, (_, i) => `${h.x + i % h.w},${h.y + Math.floor(i / h.w)}`))]);
  let unguarded = 0;
  for (let d = -14; d <= 14; d++) {
    for (const vertical of [false, true]) {
      const cells = Array.from({ length: 41 }, (_, i) => vertical ? { x: site.x + d, y: site.y - 20 + i } : { x: site.x - 20 + i, y: site.y + d }).filter((c) => !land.wetTile(c.x, c.y));
      const inTown = (l: { change: { x: number; y: number }[] }) => l.change.filter((c) => tiles.has(`${c.x},${c.y}`)).length;
      unguarded += inTown(gradeLine("earth", cells, land.gradeLand(s)));
      assertEquals(inTown(land.view.grade!("earth", cells, s)), 0);
    }
  }
  assert(unguarded > 0);
});
