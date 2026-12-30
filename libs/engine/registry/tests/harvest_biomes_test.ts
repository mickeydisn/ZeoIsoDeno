import { assert, assertEquals } from "@std/assert";
import { itemAsset } from "../../asset/assetLabel.ts";
import { START_MAP } from "../gameUse.ts";
import { defaultMapConf, parseMapFiles } from "../../generator/map/conf.ts";
import { generateRegion } from "../../generator/map/generate.ts";
import { landConf } from "../../generator/map/lands/lands.ts";
import { mapSpread } from "../../generator/map/plants/spread.ts";
import { MAP_FILES, type MapConf, type MapFiles } from "../../generator/map/types.ts";
import { harvestPlaces, HOME_LANDS, HOME_MAP, sheetLabels, spreadOf, worldsOf } from "../harvestBiomes.ts";
import { mergePhases } from "../../game/phases.ts";
import type { Rules } from "../../game/types.ts";

const root = new URL("../../../../iso-config/", import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));
const folder = (path: string) =>
  Object.fromEntries([...Deno.readDirSync(new URL(path, root))].map((e) => [e.name.replace(".json", ""), read(`${path}/${e.name}`)]));
const mapOf = (name: string): MapConf =>
  parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, read(`generator-map/${name}/${k}.json`)])) as unknown as MapFiles).conf;

const rules = mergePhases(Object.fromEntries(Object.entries(folder("game-rules")).map(([n, t]) => [n, JSON.parse(t)]))).value as unknown as Rules;
const labels = sheetLabels({ models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") });
const worlds = worldsOf(rules, Object.fromEntries(["bois-vallee", "lune-rousse", "oceane"].map((n) => [n, mapOf(n)])));
const home = worlds[0].spread;
const placesOf = (sheet: string, label?: string) => harvestPlaces(rules, rules.harvest.find((h) => h.sheet === sheet && h.label === label)!, worlds, labels);

Deno.test("spread: the last row of a biome wins a tile, and a biome never met is not a place", () => {
  const conf = defaultMapConf();
  const row = (key: string, eq: number, mod = 4) => ({ key, b: conf.biomes.biomes.map((b) => b.id), l: [0, 256] as [number, number], flore: { mod, eq, min: 0, max: 256 }, cFilter: "" });
  // "b" is asked first: it takes half of what "a" asks for
  conf.items = { version: 1, items: [row("a_NE", 0), row("b_NE", 0, 8)] };
  const s = mapSpread([conf], { size: 256, step: 8 });
  const biome = s.land.toSorted((a, b) => b.cover - a.cover)[0].id;
  for (const label of ["a", "b"]) assert(Math.abs(s.plants.get(label)!.get(biome)! - 1 / 8) < 0.02);
  assert(s.never.length > 0 && !s.land.some((b) => s.never.includes(b.name)));
});

Deno.test("spread: the shares hold on game tiles counted far from the start", () => {
  const base = mapOf("bois-vallee");
  const groups = ["vox_tree_", "vox_crops_wheat", "vox_mushroom", "vox_plant_bush"];
  const tiles = new Map<string, number>(), count = new Map<string, number>();
  // other lands than the ones counted, every tile of squares far away
  for (const code of ["V-QQ4T7MNAB", "B-ZW3D8RSKE", "M-P6J9CFGH2"]) {
    const conf = landConf(base, code);
    for (const [x, y] of [[2500, 1800], [-2800, 900], [700, -2600], [-1900, -2400], [2200, -900], [-600, 2700]]) {
      const r = generateRegion(conf, { x, y, size: 256, step: 1 });
      r.biome.forEach((b, k) => {
        const id = conf.biomes.biomes[b].id;
        tiles.set(id, (tiles.get(id) ?? 0) + 1);
        const item = r.item[k];
        const group = item >= 0 && groups.find((g) => itemAsset(conf.items.items[item].key).startsWith(g));
        if (group) count.set(`${id} ${group}`, (count.get(`${id} ${group}`) ?? 0) + 1);
      });
    }
  }
  let compared = 0;
  for (const [id, n] of tiles) {
    if (n < 30000 || !home.land.some((b) => b.id === id)) continue;
    for (const g of groups) {
      const shown = [...home.plants].filter(([l]) => l.startsWith(g)).reduce((sum, [, by]) => sum + (by.get(id) ?? 0), 0);
      const measured = (count.get(`${id} ${g}`) ?? 0) / n;
      assert(Math.abs(measured - shown) < 0.015 + shown * 0.2, `biome ${id} ${g}: ${measured} counted, ${shown} shown`);
      compared++;
    }
  }
  assert(compared >= 20, `${compared}`);
});

Deno.test("spread: every biome of the home map is met by the lands counted, and says how rare it is", () => {
  assertEquals(home.lands, HOME_LANDS.length);
  assertEquals(home.never, []);
  assertEquals(Math.round(home.land.reduce((n, b) => n + b.cover, 0) * 100), 100);
  assert(home.land.find((b) => b.id === "1")!.near > 4);
});

Deno.test("harvest places: a star lists each asset with its biomes, from the most to the least", () => {
  const p = placesOf("VoxFlower", "vox_mushroom*");
  assertEquals(p.assets.map((a) => a.label).sort(), ["vox_mushroom_red", "vox_mushroom_redGroup", "vox_mushroom_redTall"]);
  const shares = p.total.biomes.map((b) => b.share);
  assertEquals(shares, [...shares].sort((a, b) => b - a));
  assert(p.total.biomes.length > 0 && !p.total.all);
});

Deno.test("harvest places: an asset is listed under the rule that wins it", () => {
  const rock = placesOf("VoxRock");
  assert(!rock.assets.some((a) => a.label.startsWith("vox_ore_")));
  assert(rock.taken.includes("vox_ore_stone"));
});

Deno.test("harvest places: assets no biome holds are seen; reeds are by the river", () => {
  assert(placesOf("VoxTree").assets.some((a) => a.label === "vox_tree_thin" && !a.home.biomes.length));
  assertEquals(placesOf("VoxTree", "vox_tree_reed").total.biomes.map((b) => [b.id, b.water]), [["river", true]]);
});

Deno.test("harvest places: ores by the deposits, planets apart, animals by the game", () => {
  const coal = placesOf("VoxRock", "vox_ore_coal");
  assertEquals(coal.total.kind, "ore");
  assertEquals(coal.total.biomes.map((b) => b.id), ["1"]);
  assertEquals(coal.elsewhere, []);
  assertEquals(placesOf("VoxRock", "vox_ore_copper").replaced.map((r) => r.gives), ["selenite", "coral"]);
  assert(placesOf("Faune", "faune_gibier").placed);
  const moon = worlds.find((w) => w.id === "lune")!;
  assert(spreadOf(moon, ["vox_ore_copper"]).biomes.length > 0);
  assertEquals(HOME_MAP, START_MAP);
});
