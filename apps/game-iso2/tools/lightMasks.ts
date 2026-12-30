/**
 * Writes the light masks of every building (libs/engine/asset/lightMask.ts) from their models, no picture drawn:
 *   deno task lights
 * To run again when buildings are drawn anew: until then the new ones are lit by their outline. The kits are shared
 * between a few workers; about a minute.
 */
import { LIGHT_MASKS_PATH, maskOf, MaskShapes, packMasks, type MaskPlace, type PlacedMask, zip } from "@iso-engine/asset/lightMask.ts";
import { DIR_TURNS } from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { projectModel } from "@iso-engine/asset/voxelEnv/render.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "@iso-engine/config/paths.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { renderKitRows } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { checkKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { checkEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import { setEdit } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { modelRows } from "@iso-engine/generator/voxelBuilding/placeable/iso/sheet.ts";
import { ruleModels } from "@iso-engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { colorSets, kit2dName, kitEnvModels } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import type { Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { cellAnchor } from "@iso-engine/iso/cell.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { readBuildingEdits } from "../../../libs/server/voxel/buildingEdits.ts";

const ROOT = new URL("../../../", import.meta.url).pathname, KITS = `${ROOT}iso-config/asset-voxel-building-kit`, MODELS = `${ROOT}iso-config/asset-voxel-env/models`;
const WORKERS = 3;
/** The names of the pictures of one mask. */
interface Made {
  names: string[];
  mask: PlacedMask;
}
type Read = Parameters<typeof renderKitRows>[3];
const json = (path: string) => JSON.parse(Deno.readTextFileSync(path));

function kitMasks(name: string): Made[] {
  const kit = checkKit(json(`${KITS}/${name}.json`)).conf, sets = colorSets(kit), base = kit2dName(name, sets[0]);
  const models = Object.fromEntries([...new Set(kitEnvModels(kit))].map((m) => [m, checkModel(json(`${MODELS}/${m}.json`)).conf])) as Read;
  const cell = { w: ASSET_CELL_W, h: ASSET_CELL_H }, [ax, ay] = cellAnchor({ cw: cell.w, ch: cell.h }, 1, 1);
  return renderKitRows(name, kit, sets[0], models).rows.flatMap(({ label, faces }) =>
    ASSET_DIRS_4.flatMap((dir) => {
      const mask = maskOf(faces, DIR_TURNS[dir] ?? 0, { ...cell, dx: 0, dy: 0, ax, ay });
      // the same shapes in other colours
      return mask ? [{ mask, names: sets.map((set) => `${label.replace(`${base}_`, `${kit2dName(name, set)}_`)}_${dir}`) }] : [];
    })
  );
}

async function singleMasks(): Promise<Made[]> {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  for (const [id, edit] of Object.entries(await readBuildingEdits())) setEdit(id, checkEdit(edit).conf);
  // a cell larger than any building
  const w = 1536, h = 1536, ax = w / 2, ay = h - 256, [ox, oy] = projectModel([0, 0, 0], 0);
  return ruleModels(rules!.builds, rules!.items).flatMap(({ model, dress }) =>
    modelRows(model, dress).flatMap((row) => {
      // what shines, and what is laid over a picture, leave the mask of the picture
      if (row.label.startsWith("lit_") || row.over) return [];
      const mid = [(Math.max(1, row.w) - 1) / 2, (Math.max(1, row.h) - 1) / 2];
      const faces = row.faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] - mid[0], p[1] - mid[1], p[2]]) }));
      return ASSET_DIRS_4.flatMap((dir) => {
        const mask = maskOf(faces, DIR_TURNS[dir] ?? 0, { w, h, dx: ax - ox, dy: ay - oy, ax, ay }, row.keep);
        return mask ? [{ mask, names: [`${row.label}_${dir}`] }] : [];
      });
    })
  );
}

// `import.meta.main` is true in a worker too: only a worker can post
// deno-lint-ignore no-explicit-any
const port = self as any;
if (typeof port.postMessage === "function") {
  port.onmessage = async ({ data }: MessageEvent<string[] | null>) => {
    port.postMessage(data ? data.flatMap(kitMasks) : await singleMasks());
    port.close();
  };
} else {
  const start = performance.now(), kits = [...Deno.readDirSync(KITS)].map((e) => e.name).filter((n) => /^[^_].*\.json$/.test(n)).sort().map((n) => n.slice(0, -5));
  const ask = (what: string[] | null) =>
    new Promise<Made[]>((done, fail) => {
      const worker = new Worker(import.meta.url, { type: "module" });
      worker.onmessage = (e) => done(e.data);
      worker.onerror = (e) => fail(new Error(e.message));
      worker.postMessage(what);
    });
  const parts = await Promise.all([...Array.from({ length: WORKERS }, (_, k) => ask(kits.filter((_, i) => i % WORKERS === k))), ask(null)]);
  const shapes = new MaskShapes(), names = new Map<string, MaskPlace>();
  for (const { names: own, mask } of parts.flat()) {
    const shape = shapes.add(mask);
    for (const name of own) names.set(name, { shape, x: mask.x, y: mask.y });
  }
  const bytes = packMasks(names, shapes.shapes), small = await zip(bytes, new CompressionStream("gzip"));
  await Deno.writeFile(`${ROOT}${LIGHT_MASKS_PATH}`, small);
  const kb = (n: number) => `${Math.round(n / 1024)} KB`;
  console.log(`${names.size} pictures, ${shapes.shapes.length} shapes, ${kb(bytes.length)} in memory, ${kb(small.length)} on disk, ${Math.round((performance.now() - start) / 1000)} s`);
}
