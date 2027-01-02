/**
 * Bakes the iso sheet of every model a game of the rules can show: PNG in img/asset-opti/voxel-single/ and its
 * Asset Manager group (one mgroup per first age). Writes only what is missing or stale; same input, same files.
 *
 *   deno run -A apps/asset-voxel-building/tools/bakeSheets.ts [--age=1,2,3] [--ids=a,b] [--part=1/3] [--check]
 *
 * `--check` writes nothing and lists what would be written. `--part` cuts a long bake in parts.
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { checkEdit } from "../../../libs/engine/generator/voxelBuilding/model/edits.ts";
import { setEdit } from "../../../libs/engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { sheetState, wantedSheet } from "../../../libs/engine/generator/voxelBuilding/placeable/sheetState.ts";
import { ruleModels } from "../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { SINGLE_GEN_DIR, singleGroup } from "../../../libs/engine/generator/voxelBuilding/singleSheet.ts";
import { encodePalettePng } from "../../../libs/engine/raster/png.ts";
import { ASSET_IMG_ABS, assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { writeAssetConfig } from "../../../libs/server/assetWrites.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { readBuildingEdits } from "../../../libs/server/voxel/buildingEdits.ts";

const read = (path: string) => Deno.readFile(path).catch(() => null);

async function bake({ model, age, dress }: ReturnType<typeof ruleModels>[number], check: boolean): Promise<{ written: boolean; bytes: number }> {
  const sheet = wantedSheet(model, { age, dress }), { image, config } = sheet, png = `${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}/${singleGroup(model)}.png`;
  const text = await Deno.readTextFile(assetConfPath(config.group)!).catch(() => null), found = await read(png);
  if (await sheetState(sheet, text, found) === "exported") return { written: false, bytes: found!.length };
  if (check) return { written: true, bytes: found?.length ?? 0 };
  const bytes = await encodePalettePng(image);
  await Deno.writeFile(png, bytes);
  await writeAssetConfig("asset-manager", config.group, config);
  return { written: true, bytes: bytes.length };
}

if (import.meta.main) {
  const arg = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3).split(",");
  const ages = arg("age")?.map(Number), ids = arg("ids"), check = Deno.args.includes("--check");
  const { rules } = checkRules(JSON.parse(await readGameText()));
  // the buildings as their edits make them, as Voxel Building draws them
  for (const [id, value] of Object.entries(await readBuildingEdits())) setEdit(id, checkEdit(value).conf);
  const [part, parts] = arg("part")?.[0].split("/").map(Number) ?? [1, 1];
  const wanted = ruleModels(rules!.builds, rules!.items).filter((m) => (!ages || ages.includes(m.age)) && (!ids || ids.includes(m.model)))
    .filter((_, n) => n % parts === part - 1);
  await Deno.mkdir(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}`, { recursive: true });
  let written = 0, total = 0;
  for (const wish of wanted) {
    const { model, age } = wish, r = await bake(wish, check);
    total += r.bytes;
    if (r.written) written++, console.log(`${check ? "stale" : "baked"} ${model} (age ${age}) ${r.bytes} bytes`);
  }
  console.log(`${wanted.length} models, ${written} ${check ? "to bake" : "baked"}, ${(total / 1e6).toFixed(2)} MB of PNG`);
}
