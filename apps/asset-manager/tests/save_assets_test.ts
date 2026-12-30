/** The assets a save uses (read on the project's files, never written), and a row put back with its fields. */
import { assert, assertEquals } from "@std/assert";
import { iso1AssetCounts, iso2AssetCounts, matchAssets } from "@iso-engine/registry/saveAssets.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { setRowUsed } from "@iso-engine/asset/manager/model.ts";
import { readAssetConfFiles } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const save = async (path: string) => JSON.parse(await Deno.readTextFile(new URL(`../../../iso-saves/${path}`, import.meta.url))).content;
const groups = (await readAssetConfFiles()).map((f) => f.config);

Deno.test("an Iso game world: its items, by label", async () => {
  const counts = iso1AssetCounts({ chunks: [{ cx: 0, cy: 0, deltas: [{ items: [{ t: "Asset", key: "Fence-B_003_SW#H0_S40" }, { t: "Asset", key: "Fence-B_003_NE" }] }] }], potions: [] });
  assertEquals([...counts], [["Fence-B_003", 2]]);
  const real = matchAssets(iso1AssetCounts(await save("iso1/iso-2-main-world.json")), groups);
  assert(real.counts.get("corridor_split")! > 0);
});

Deno.test("a game of Iso game 2: its buildings, ways and people", async () => {
  const content = JSON.parse(await Deno.readTextFile(new URL("./fixtures/partie3-valee-age-2-day-16.json", import.meta.url))).content;
  const read = iso2AssetCounts(content.save, checkRules(JSON.parse(await readGameText())).rules);
  const used = matchAssets(read.counts, groups, read.optional, read.kinds);
  assert([...used.counts.keys()].some((l) => l.startsWith("bld_")));
  assert([...used.counts.keys()].some((l) => l.startsWith("path_earth_")));
  assert([...used.counts.keys()].some((l) => l.startsWith("vox_")));
  console.log(used.counts.size, "used; missing:", used.missing.map(([l]) => l).join(" "));
});

Deno.test("a row unticked then ticked again keeps its label and fields", () => {
  const c = { src: "a.png", group: "a", mgroup: "a", imgType: "anim" as const, images: [{ row: 0, label: "walk", frames: 6 }] };
  setRowUsed(c, 0, false);
  setRowUsed(c, 0, true, "");
  assertEquals(c.images, [{ row: 0, label: "walk", frames: 6 }]);
});
