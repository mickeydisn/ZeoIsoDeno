/**
 * Writes the light masks of every building (libs/engine/asset/lightMask.ts) from their models, no picture drawn:
 *   deno task lights
 * To run again when buildings are drawn anew: until then the new ones are lit by their outline. The kits are shared
 * between a few workers; about a minute.
 */
import { LIGHT_MASKS_PATH, maskOf, MaskShapes, packMasks, type MaskPlace, type PlacedMask, zip } from "@iso-engine/asset/lightMask.ts";
import { DIR_TURNS } from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { hexColor } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { projectModel } from "@iso-engine/asset/voxelEnv/render.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "@iso-engine/config/paths.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { renderKitRows } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { checkKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { checkEdit } from "@iso-engine/generator/voxelBuilding/model/edits.ts";
import { setEdit } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { PLACEABLE_DATA } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { modelRows } from "@iso-engine/generator/voxelBuilding/placeable/iso/sheet.ts";
import { ruleModels } from "@iso-engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { colorSets, kit2dName, kitEnvModels } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import type { LookPalette, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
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

/**
 * The roles of a palette that are a window, a glazed door or a lit opening. Not here: water, fires, flasks, crystals,
 * small lights (glow), solar panels, glazed tiles, and the dark pits of halls, sheds and stores.
 */
const WINDOW_ROLE = /^(h_)?(glass([67][BC]?|[ABRY]|Gr|G|H|N)?|lit[4-7]?|pane([456]B?|B)?|sky(5B?|GB?|7[A-E])|wPane|wGlass|smGlass|rglassB?|orGlassB?|orGlow|hbGlass|cpGlassB?|labGlass|shopGlass|shLit|lanternLit)$/;
/** Used for lanterns too: a window only when that wide, in units. */
const WIDE_ONLY: Record<string, number> = { wLamp: .15, flameB: .1 };

interface Faced {
  pts: Vec3[];
  color: Vec3;
  material?: string;
}
/** Is a face a window: its colour is a window role's of the palettes, lit or shaded, and no other role's. */
function windowsOf(...palettes: (LookPalette | undefined)[]): (f: Faced) => boolean {
  const glass: [Vec3, number][] = [], other: Vec3[] = [];
  for (const [role, hex] of palettes.flatMap((p) => Object.entries(p ?? {}))) {
    const name = role.slice(role.lastIndexOf(".") + 1);
    for (const c of [hex].flat().map(hexColor)) {
      if (WINDOW_ROLE.test(name)) glass.push([c, 0]);
      else if (WIDE_ONLY[name]) glass.push([c, WIDE_ONLY[name]]);
      else other.push(c);
    }
  }
  // a face is its role's colour times a little light or shade
  const is = (c: Vec3, b: Vec3) => {
    const k = (c[0] * b[0] + c[1] * b[1] + c[2] * b[2]) / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2] || 1);
    return k > .75 && k < 1.12 && Math.abs(c[0] - k * b[0]) + Math.abs(c[1] - k * b[1]) + Math.abs(c[2] - k * b[2]) < 1e-6;
  };
  const wide = (f: Faced) => Math.hypot(...[0, 1].map((i) => Math.max(...f.pts.map((p) => p[i])) - Math.min(...f.pts.map((p) => p[i]))));
  return (f) => glass.some(([b, least]) => is(f.color, b) && (!least || wide(f) >= least)) && !other.some((b) => is(f.color, b));
}

function kitMasks(name: string): Made[] {
  const kit = checkKit(json(`${KITS}/${name}.json`)).conf, sets = colorSets(kit), base = kit2dName(name, sets[0]);
  const models = Object.fromEntries([...new Set(kitEnvModels(kit))].map((m) => [m, checkModel(json(`${MODELS}/${m}.json`)).conf])) as Read;
  const cell = { w: ASSET_CELL_W, h: ASSET_CELL_H }, [ax, ay] = cellAnchor({ cw: cell.w, ch: cell.h }, 1, 1);
  const glass = windowsOf({ ...BUILDING_ARCHETYPES.get(kit.archetype)?.palette, ...kit.palette, ...kit.colors?.[sets[0]] });
  return renderKitRows(name, kit, sets[0], models).rows.flatMap(({ label, faces }) =>
    ASSET_DIRS_4.flatMap((dir) => {
      const mask = maskOf(faces, DIR_TURNS[dir] ?? 0, { ...cell, dx: 0, dy: 0, ax, ay }, undefined, glass);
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
  return ruleModels(rules!.builds, rules!.items).flatMap(({ model, dress }) => {
    // its own palette, when it is a placeable model; the iso dressing also says what is glass
    const layer = PLACEABLE_DATA.looks[model]?.layers.H, kit = layer && PLACEABLE_DATA.kits[layer.kit];
    const painted = kit ? windowsOf({ ...BUILDING_ARCHETYPES.get(kit.archetype)?.palette, ...kit.palette }, layer.palette) : null;
    const glass = (f: Faced) => /^(glass|lit|shopglass)$/.test(f.material ?? "") || !!painted?.(f);
    return modelRows(model, dress).flatMap((row) => {
      // what shines, and what is laid over a picture, leave the mask of the picture
      if (row.label.startsWith("lit_") || row.over) return [];
      const mid = [(Math.max(1, row.w) - 1) / 2, (Math.max(1, row.h) - 1) / 2];
      const faces = row.faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] - mid[0], p[1] - mid[1], p[2]]) }));
      return ASSET_DIRS_4.flatMap((dir) => {
        const mask = maskOf(faces, DIR_TURNS[dir] ?? 0, { w, h, dx: ax - ox, dy: ay - oy, ax, ay }, row.keep, glass);
        return mask ? [{ mask, names: [`${row.label}_${dir}`] }] : [];
      });
    });
  });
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
