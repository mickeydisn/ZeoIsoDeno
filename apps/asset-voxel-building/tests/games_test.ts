/** The list of the page by game: every building each game shows is there, with a picture that exists. */
import { assert, assertEquals } from "jsr:@std/assert";
import { assetSrcPath, assetImageSrc, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { modelsOfBuild } from "@iso-engine/game/eraLook.ts";
import { singleGroup } from "@iso-engine/generator/voxelBuilding/singleSheet.ts";
import { singleBuildings } from "../../../iso-game/3d/singleBuildings.ts";
import { readGameUse, readIsoBuilding } from "../../../libs/server/asset/gameUse.ts";
import { assetConfPath, REPO_ROOT } from "../../../libs/server/asset/assetConfigFiles.ts";
import { underOf } from "../../../libs/web/asset/groupView.ts";
import { choiceIn, withChoice } from "../../../libs/web/gameFilter.ts";
import { readState } from "../configFiles.ts";
import { itemsOf } from "../web/items.ts";

const state = await readState(), rules = state.rules as Parameters<typeof singleBuildings>[0];
const items = itemsOf(singleBuildings(rules), await readGameUse());
const group = async (name: string): Promise<TypeAssetGroupConfig> => JSON.parse(await Deno.readTextFile(assetConfPath(name)!));
const picture = (src: string) => Deno.stat(`${REPO_ROOT}/${assetSrcPath(src)}`);

Deno.test("the ids are unique, and every building of the rules is listed under Iso game 2", () => {
  assertEquals(new Set(items.map((i) => i.id)).size, items.length);
  const iso2 = new Set(items.filter((i) => i.games.includes("game-iso2")).map((i) => i.id));
  assertEquals(Object.values(rules).flatMap((d) => d.builds ?? []).flatMap(modelsOfBuild).filter((m) => !iso2.has(m)), []);
});

Deno.test("what Iso game 2 shows has its sheet on disk: its models, its own vehicles, its bridges", async () => {
  const baked = new Set(state.sheets.map((s) => s.model));
  for (const i of items.filter((i) => i.games.includes("game-iso2"))) {
    const sheet = await group(i.kind === "code" ? i.group : baked.has(i.id) ? singleGroup(i.id) : `life_veh_${i.id}`);
    assert(sheet.images.length, i.id);
    await picture(sheet.src);
  }
});

Deno.test("each building of Iso game has its layers, their pictures on disk, and none is lost", async () => {
  const layers = items.filter((i) => i.kind === "layers");
  assert(layers.length > 60);
  for (const i of layers) {
    const { config, sheets } = (await readIsoBuilding(i.config))!;
    const have = new Set(sheets.flatMap((g) => g.images.map((im) => im.label)));
    const asked = config.listFaceKey.flatMap((t) => t.variants.flatMap((v) => v.assets.map((a) => a.key)));
    assertEquals(asked.filter((k) => !have.has(k)), [], i.id);
    for (const g of sheets) for (const im of g.images) await picture(assetImageSrc(g, im));
  }
  assertEquals(await readIsoBuilding("gare"), null);
});

Deno.test("the game chosen is in the address, and nothing else of it is lost", () => {
  const href = withChoice("http://localhost/asset-voxel-building/#gare", "game-iso2");
  assertEquals(href, "http://localhost/asset-voxel-building/?game=game-iso2#gare");
  assertEquals([choiceIn(new URL(href).search), choiceIn("?game=other"), choiceIn("")], ["game-iso2", "all", "all"]);
  assertEquals(withChoice(href, "all"), "http://localhost/asset-voxel-building/#gare");
});

Deno.test("an overlay is shown over its building", () => {
  assertEquals(["fill_gare_2", "lit_gare", "lvl_gare_3", "part_moulin_vent_0", "bld_gare"].map((label) => underOf({ label })), ["bld_gare", "bld_gare", "bld_gare", "base_moulin_vent", ""]);
  assertEquals(underOf({ label: "fill_gare_2", whole: true }), "");
});
