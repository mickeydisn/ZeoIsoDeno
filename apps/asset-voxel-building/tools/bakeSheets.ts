/**
 * Bakes the iso sheet of every model a game of the rules can show: PNG in img/asset-opti/voxel-single/ and its
 * Asset Manager group (one mgroup per first age). Writes only what is missing or stale; same input, same files.
 *
 *   deno run -A apps/asset-voxel-building/tools/bakeSheets.ts [--age=1,2,3] [--ids=a,b] [--check]
 *
 * `--check` writes nothing and lists what would be written.
 */
import { exportState } from "../../../libs/engine/asset/isoExport.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { footprintSize, placeableFaces } from "../../../libs/engine/generator/voxelBuilding/placeable/placeable.ts";
import { ruleModels } from "../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { SINGLE_GEN_DIR, singleGroup, singleSheet } from "../../../libs/engine/generator/voxelBuilding/singleSheet.ts";
import { encodePalettePng } from "../../../libs/engine/raster/png.ts";
import { ASSET_IMG_ABS, assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { writeAssetConfig } from "../../../libs/server/assetWrites.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

export const sheetOf = (model: string, age: number) => {
  const { w, h } = footprintSize(model);
  return singleSheet(model, placeableFaces(model, { x: 0, y: 0, r: 0, seed: 1 }), w, h, `4xBldAge${age}`);
};

const read = (path: string) => Deno.readFile(path).catch(() => null);

async function bake(model: string, age: number, check: boolean): Promise<{ written: boolean; bytes: number }> {
  const { image, config } = sheetOf(model, age), png = `${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}/${singleGroup(model)}.png`;
  const text = await Deno.readTextFile(assetConfPath(config.group)!).catch(() => null), found = await read(png);
  const state = await exportState({ config, label: `bld_${model}`, row: 0, picture: image }, text, found);
  const same = state === "exported" && JSON.stringify(JSON.parse(text!).images) === JSON.stringify(config.images) &&
    JSON.parse(text!).mgroup === config.mgroup;
  if (same) return { written: false, bytes: found!.length };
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
  const wanted = ruleModels(rules!.builds).filter((m) => (!ages || ages.includes(m.age)) && (!ids || ids.includes(m.model)));
  await Deno.mkdir(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}`, { recursive: true });
  let written = 0, total = 0;
  for (const { model, age } of wanted) {
    const r = await bake(model, age, check);
    total += r.bytes;
    if (r.written) written++, console.log(`${check ? "stale" : "baked"} ${model} (age ${age}) ${r.bytes} bytes`);
  }
  console.log(`${wanted.length} models, ${written} ${check ? "to bake" : "baked"}, ${(total / 1e6).toFixed(2)} MB of PNG`);
}
