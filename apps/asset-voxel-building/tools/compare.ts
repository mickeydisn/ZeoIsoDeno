/**
 * Comparison board of a building: for each tile type that draws, one row of
 * 8 cells: its 2D drawing (variant 0, the stack of its assets at their h) in
 * the 4 turns, then its 3D drawing (variant 0, its slices stacked as the game
 * draws them) in the 4 turns. To check the shapes, the heights and the turns
 * without the app.
 *
 *   deno run -A apps/asset-voxel-building/tools/compare.ts <building> <out.png> [look]
 *
 * Without a look file (iso-config/asset-voxel-building/looks/<look>.json), the
 * look is suggested from the 2D drawing with the archetypes' defaults.
 */
import { IDENTITY, Raster, translate } from "../../../libs/engine/raster/raster.ts";
import { decodePng, encodePng } from "../../../libs/engine/raster/png.ts";
import { renderMesh } from "../../../libs/engine/asset/voxelEnv/render.ts";
import { checkModel } from "../../../libs/engine/asset/voxelEnv/conf.ts";
import type { ModelConf } from "../../../libs/engine/asset/voxelEnv/types.ts";
import { checkKit, checkLook, defaultKit } from "../../../libs/engine/asset/voxelBuilding/conf.ts";
import { lookSheetRows } from "../../../libs/engine/asset/voxelBuilding/sheet.ts";
import { facesMesh } from "../../../libs/engine/asset/voxelBuilding/generate.ts";
import { suggestLook } from "../../../libs/engine/asset/voxelBuilding/suggest.ts";
import type { KitConf, LookConf } from "../../../libs/engine/asset/voxelBuilding/types.ts";
import type { BuildingConfig } from "../../../libs/engine/generator/building/types.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = (rel: string) => Deno.readTextFile(new URL(rel, ROOT));
const [buildingName, out = "compare.png", lookName] = Deno.args;
if (!buildingName) throw new Error("usage: compare.ts <building> <out.png> [look]");
const W = 192, LVL = 78, LEVELS = 3, H = 224 + LVL * LEVELS;

const building = JSON.parse(await read(`iso-config/generator-building/${buildingName}.json`)) as BuildingConfig;

async function readDir<T>(dir: string, check: (raw: unknown) => { conf: T; problems: string[] }): Promise<Record<string, T>> {
  const outMap: Record<string, T> = {};
  try {
    for await (const e of Deno.readDir(new URL(dir, ROOT))) {
      if (!e.name.endsWith(".json")) continue;
      const { conf, problems } = check(JSON.parse(await read(dir + e.name)));
      if (problems.length) console.warn(e.name, problems);
      outMap[e.name.slice(0, -5)] = conf;
    }
  } catch { /* no folder yet */ }
  return outMap;
}

const kits: Record<string, KitConf> = await readDir("iso-config/asset-voxel-building/kits/", checkKit);
for (const a of ["house", "fence", "corridor", "yard"]) kits[`_${a}`] ??= defaultKit(a);
const envModels: Record<string, ModelConf> = await readDir("iso-config/asset-voxel-env/models/", checkModel);
let look: LookConf;
if (lookName) {
  const { conf, problems } = checkLook(JSON.parse(await read(`iso-config/asset-voxel-building/looks/${lookName}.json`)));
  if (problems.length) console.warn(lookName, problems);
  look = conf;
} else look = suggestLook(buildingName, building, { house: "_house", fence: "_fence", corridor: "_corridor", yard: "_yard" });

// ---------- 2D assets: label -> sheet and row ----------
const where = new Map<string, { src: string; row: number }>();
for await (const e of Deno.readDir(new URL("iso-config/asset-manager/", ROOT))) {
  if (!e.name.endsWith(".json")) continue;
  const c = JSON.parse(await read(`iso-config/asset-manager/${e.name}`));
  if (!c.src || !Array.isArray(c.images)) continue;
  c.images.forEach((im: { label: string; row?: number; file?: string }, i: number) => {
    if (!im.file && !where.has(im.label)) where.set(im.label, { src: c.src, row: im.row ?? i });
  });
}
const sheets = new Map<string, Raster | null>();
async function sheet(src: string): Promise<Raster | null> {
  if (!sheets.has(src)) {
    try {
      sheets.set(src, await decodePng(await Deno.readFile(new URL(`img/asset-opti/${src}`, ROOT))));
    } catch {
      sheets.set(src, null);
    }
  }
  return sheets.get(src)!;
}

// ---------- board ----------
const { rows, plans, problems } = lookSheetRows(lookName ?? buildingName, look, building, kits, envModels);
if (problems.length) console.warn(problems);
const board = new Raster(8 * W, Math.max(1, plans.length) * H);
// A light backdrop per cell, so the transparent parts show.
for (let i = 0; i < board.data.length; i += 4) board.data.set([40, 44, 52, 255], i);

for (const [p, plan] of plans.entries()) {
  const y0 = p * H + LVL * LEVELS;
  const variant = plan.def.variants?.find((v) => v.weight > 0);
  for (let r = 0; r < 4; r++) {
    for (const a of variant?.assets ?? []) {
      const at = where.get(a.key);
      const img = at && await sheet(at.src);
      if (!img || !at) continue;
      const col = ((a.keyR ?? 0) + r) % 4;
      board.draw(img, { x: col * W, y: at.row * 224, w: W, h: 224 }, translate(IDENTITY, r * W - col * W, y0 - (a.h ?? 0) * LVL - at.row * 224));
    }
    for (const row of rows.filter((x) => x.tile === plan.tile && x.variant === 0)) {
      const cell = renderMesh(facesMesh(row.faces), { turns: r });
      board.draw(cell, { x: 0, y: 0, w: W, h: 224 }, translate(IDENTITY, (4 + r) * W, y0 - row.slice * LVL));
    }
  }
  console.log(`${p}: ${plan.tile} (${plan.shape.layer}) ${plan.shape.sides.join(" ")} storeys ${plan.storeys ?? "kit"}`);
}
await Deno.writeFile(out, await encodePng(board));
console.log(`${out}: ${plans.length} tiles, ${rows.length} sheet rows`);
