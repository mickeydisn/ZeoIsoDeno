/** "Include the map's nature": every plant the game generates on the map of a save is in the list (saves only read). */
import { assert, assertEquals } from "@std/assert";
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";
import { plantPicture } from "@iso-engine/asset/isoLife/trees.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { landConf } from "@iso-engine/generator/map/lands.ts";
import { gameNature, itemNature } from "@iso-engine/registry/mapNature.ts";
import { readMapConfigs } from "../../../libs/server/map/mapConfigs.ts";
import { readVoxelEnvState } from "../../../libs/server/voxel/voxelFiles.ts";

const maps = await readMapConfigs();

Deno.test("a land of Iso game 2: what grows in its chunks is in the list of its map", async () => {
  const save = JSON.parse(await Deno.readTextFile(new URL("../../../iso-saves/iso2/partie3-valee-age-2-day-16.json", import.meta.url)));
  const conf = landConf(parseMapFiles(maps[save.land.map]).conf, save.land.code), files = await readVoxelEnvState();
  const nature = gameNature(conf, files), land = new GameLand(conf, files);
  const missing = new Set<string>();
  let plants = 0;
  for (const [x0, y0] of [[0, 0], [-300, -150], [400, 300], [-500, 500]]) {
    for (let x = x0; x < x0 + 64; x++) {
      for (let y = y0; y < y0 + 64; y++) {
        const p = land.plantAt(x, y);
        if (!p) continue;
        const label = itemAsset(plantPicture(p.label, x, y, land.colorAt(x, y)));
        plants++;
        if (!nature.has(label)) missing.add(label);
      }
    }
  }
  assert(plants > 100);
  assertEquals([...missing], []);
});

Deno.test("a world of Iso game: the items generated on its map are in the list", () => {
  const conf = parseMapFiles(maps.default).conf, nature = itemNature(conf), missing = new Set<string>();
  let found = 0;
  for (const at of [0, -640, 900]) {
    for (const item of generateRegion(conf, { x: at, y: at, size: 128, step: 1 }).item) {
      if (item < 0) continue;
      found++;
      const label = itemAsset(conf.items.items[item].key);
      if (!nature.has(label)) missing.add(label);
    }
  }
  assert(found > 100);
  assertEquals([...missing], []);
});
