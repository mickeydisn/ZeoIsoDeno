import { assert, assertEquals } from "@std/assert";
import { itemAsset } from "../../asset/assetLabel.ts";
import { START_MAP } from "../../registry/gameUse.ts";
import { defaultMapConf, parseMapFiles } from "../../generator/map/conf.ts";
import { generateRegion } from "../../generator/map/generate.ts";
import { mapSpread } from "../../generator/map/spread.ts";
import { MAP_FILES, type MapConf, type MapFiles } from "../../generator/map/types.ts";
import { harvestPlaces, HOME_MAP, sheetLabels, spreadOf, worldsOf } from "../harvestBiomes.ts";
import { mergePhases } from "../phases.ts";
import type { Rules } from "../types.ts";

const root = new URL("../../../../iso-config/", import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));
const folder = (path: string) =>
  Object.fromEntries([...Deno.readDirSync(new URL(path, root))].map((e) => [e.name.replace(".json", ""), read(`${path}/${e.name}`)]));
const mapOf = (name: string): MapConf =>
  parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, read(`generator-map/${name}/${k}.json`)])) as unknown as MapFiles).conf;

const rules = mergePhases(Object.fromEntries(Object.entries(folder("game-rules")).map(([n, t]) => [n, JSON.parse(t)]))).value as unknown as Rules;
const labels = sheetLabels({ models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") });
const worlds = worldsOf(rules, Object.fromEntries(["bois-vallee", "lune-rousse", "oceane"].map((n) => [n, mapOf(n)])));
const placesOf = (sheet: string, label?: string) => harvestPlaces(rules, rules.harvest.find((h) => h.sheet === sheet && h.label === label)!, worlds, labels);

Deno.test("spread: the last row of a biome wins a tile, and only the biomes of a row have it", () => {
  const conf = defaultMapConf();
  const row = (key: string, eq: number, mod = 4) => ({ key, b: ["1"], l: [0, 256] as [number, number], flore: { mod, eq, min: 0, max: 256 }, cFilter: "" });
  // "b" is asked first: it takes half of what "a" asks for
  conf.items = { version: 1, items: [row("a_NE", 0), row("b_NE", 0, 8)] };
  const s = mapSpread(conf);
  assertEquals(s.plants.get("b")!.get("1"), 1 / 8);
  assertEquals(s.plants.get("a")!.get("1"), 1 / 8);
  assertEquals([...s.plants.get("a")!.keys()], ["1"]);
});

Deno.test("spread: the shares are those of the tiles the generator makes", () => {
  const conf = mapOf("bois-vallee"), s = mapSpread(conf), banks = conf.items.banks!;
  delete conf.items.deposits;
  const r = generateRegion(conf, { x: -1024, y: -1024, size: 512, step: 4 });
  const tiles = new Map<string, number>(), count = new Map<string, number>();
  r.biome.forEach((b, k) => {
    // open ground: away from the water, as the card says
    if (r.fields.lvl[k] === undefined || Math.floor(r.fields.fLvl[k]) < conf.world.waterLvl + banks.sea || r.peakType[k] === 1) return;
    const id = conf.biomes.biomes[b].id;
    tiles.set(id, (tiles.get(id) ?? 0) + 1);
    const item = r.item[k];
    if (item >= 0 && itemAsset(conf.items.items[item].key).startsWith("vox_mushroom")) count.set(id, (count.get(id) ?? 0) + 1);
  });
  const mushrooms = [...s.plants].filter(([l]) => l.startsWith("vox_mushroom"));
  let compared = 0;
  for (const [id, n] of tiles) {
    if (n < 5000) continue;
    const said = mushrooms.reduce((sum, [, by]) => sum + (by.get(id) ?? 0), 0);
    // banks take a little more near the rivers
    assert(Math.abs((count.get(id) ?? 0) / n - said) < 0.012, `biome ${id}: ${(count.get(id) ?? 0) / n} counted, ${said} said`);
    compared++;
  }
  assert(compared > 3);
});

Deno.test("harvest places: a star lists each asset with its biomes, from the most to the least", () => {
  const p = placesOf("VoxFlower", "vox_mushroom*");
  assertEquals(p.assets.map((a) => a.label).sort(), ["vox_mushroom_red", "vox_mushroom_redGroup", "vox_mushroom_redTall"]);
  const shares = p.total.biomes.map((b) => b.share!);
  assertEquals(shares, [...shares].sort((a, b) => b - a));
  assert(p.total.biomes.length > 0 && !p.total.all);
});

Deno.test("harvest places: an asset is listed under the rule that wins it", () => {
  const rock = placesOf("VoxRock");
  assert(!rock.assets.some((a) => a.label.startsWith("vox_ore_")));
  assert(rock.taken.includes("vox_ore_stone"));
});

Deno.test("harvest places: assets no biome holds are seen; reeds are at the water's edge", () => {
  assert(placesOf("VoxTree").assets.some((a) => a.label === "vox_tree_thin" && !a.home.biomes.length));
  const reed = placesOf("VoxTree", "vox_tree_reed").total.biomes;
  assertEquals(reed.map((b) => [b.id, b.share]), [["river", null]]);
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
