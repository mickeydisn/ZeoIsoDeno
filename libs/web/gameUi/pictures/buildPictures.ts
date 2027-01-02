/// <reference lib="dom" />
/**
 * The pictures of the buildings: cut out of their own iso sheet (`Single_<model>.png`, 4 directions in a row), so the
 * menu shows what will stand on the map. While a sheet loads, or when there is none, the painted icon is shown.
 */
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import type { BuildDef } from "@iso-engine/game/types.ts";
import { buildIconUrl, useBuildModels } from "./buildIcons.ts";
import { growPicture, kindPicture, kindWalk, labelsPicture, missing } from "./growPictures.ts";

const SHEETS = "/img/asset-opti/voxel-single/";
const DIRECTIONS = 4;
/** Shown in the menu: the last column (SE), the door side of most buildings. */
const COLUMN = 3;

const found = new Map<string, string | null>();
let changes = 0;
/** Goes up when a picture arrives: a strip that shows some is drawn again. */
export const picturesStamp = (): number => changes;

/** The smallest box that holds what is drawn. */
function bounds(data: Uint8ClampedArray, w: number, h: number): [number, number, number, number] | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 20) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

/** The height of a row of each sheet: the building alone is on the first, its loads and its lights on the next ones. */
let rows: Promise<Map<string, number>> | null = null;
/** Undefined: the server has no such sheet (nothing is asked in vain, the painted icon stays). */
const rowOf = async (model: string): Promise<number | undefined> => {
  rows ??= fetch(ASSET_CONFIG_URL).then((r) => r.json()).then((all: { group: string; imgHeight?: number }[]) => new Map(all.map((g) => [g.group, g.imgHeight ?? 0])));
  return (await rows.catch(() => null))?.get(`Single_${model}`);
};

function cut(img: HTMLImageElement, row = img.naturalHeight): string | null {
  const w = Math.floor(img.naturalWidth / DIRECTIONS), h = Math.min(row, img.naturalHeight);
  const cell = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = cell.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, COLUMN * w, 0, w, h, 0, 0, w, h);
  const box = bounds(g.getImageData(0, 0, w, h).data, w, h);
  if (!box) return null;
  const side = Math.max(box[2], box[3]), out = Object.assign(document.createElement("canvas"), { width: side, height: side });
  out.getContext("2d")!.drawImage(cell, box[0], box[1], box[2], box[3], (side - box[2]) / 2, side - box[3], box[2], box[3]);
  return out.toDataURL();
}

/** The sheets on their way. */
const loading = new Set<string>();

async function load(model: string): Promise<void> {
  found.set(model, null);
  loading.add(model);
  const arrived = () => (loading.delete(model), changes++);
  const row = await rowOf(model);
  if (row === undefined) return void arrived();
  const img = new Image();
  img.onload = () => {
    found.set(model, cut(img, row || undefined));
    arrived();
  };
  img.onerror = arrived;
  img.src = `${SHEETS}Single_${model}.png`;
}

/** The picture cut from the sheet, or null (none, or not loaded yet). */
function photo(def: BuildDef, age = def.age): string | null {
  // a growing building shows its own start house, never the model that stands for it in the rules
  if (def.grows) return growPicture(def, () => changes++);
  const model = modelOf(def, 0, age);
  if (model && !found.has(model)) load(model);
  if (model && loading.has(model)) missing();
  return (model && found.get(model)) || null;
}

/** The picture of one kind grown in a composed building, or null (none, or not made yet). */
export const growKindPicture = (def: BuildDef, target: string): string | null => kindPicture(def.grows!.config, target, () => changes++);

/** The picture of things of the world by their labels, or null (not made yet). */
export const worldPicture = (tiles: readonly { label: string; x: number; y: number; up?: number }[]): string | null => labelsPicture(tiles, () => changes++);

/** Can one walk on a piece grown in a composed building; null while its config is read. */
export const growKindWalk = (def: BuildDef, target: string): boolean | null => kindWalk(def.grows!.config, target, () => changes++);

/** The picture of a building of the rules, as an image address. */
export const buildPicture = (def: BuildDef, age = def.age): string => photo(def, age) ?? buildIconUrl(def);

/** Every view of gameUi (quick bar, windows of the buildings) takes these pictures too. `age`: the one of the game now. */
export const usePictures = (age: () => number): void =>
  useBuildModels({ has: (def) => modelOf(def, 0, age()) !== null, photo: (def) => photo(def, Math.max(def.age, age())), first: true });
