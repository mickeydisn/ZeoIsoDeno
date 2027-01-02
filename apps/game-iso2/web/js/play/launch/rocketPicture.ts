/// <reference lib="dom" />
/** The picture of the rocket that leaves: the same as on its pad, drawn by the code of the iso sheets. */
import { ROCKET } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { isoSheet } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/iso/sheet.ts";
import { ASSET_DIRS_4 } from "../../../../../../libs/engine/config/paths.ts";
import { SHEET_SCALE } from "../../../../../../libs/engine/iso/cell.ts";

export interface RocketPicture {
  image: HTMLCanvasElement;
  /** The point of the picture that stands on the middle of the pad, and its px for one px at zoom 1. */
  ax: number;
  ay: number;
  scale: number;
}

/** `dir`: the way the pad is turned. */
export function rocketPicture(dir: string): RocketPicture {
  const { image, config } = isoSheet(ROCKET);
  const w = image.width / 4, h = image.height / config.images.length;
  const cell = image.crop(Math.max(0, ASSET_DIRS_4.indexOf(dir as typeof ASSET_DIRS_4[number])) * w, 0, w, h), canvas = document.createElement("canvas");
  canvas.width = w, canvas.height = h;
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(cell.data), w, h), 0, 0);
  // the sheet's own anchor: the middle of the pad's footprint, over which the rocket is drawn
  const [ax, ay] = config.images[0].anchor!;
  return { image: canvas, ax, ay, scale: SHEET_SCALE };
}
