/// <reference lib="dom" />
/** The picture of the rocket alone, drawn by the code of the iso sheets (it has no sheet on disk). */
import { ROCKET } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/drawnApart.ts";
import { isoSheet } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/isoSheet.ts";
import { SHEET_SCALE } from "../../../../../../libs/engine/iso/cell.ts";

export interface RocketPicture {
  image: HTMLCanvasElement;
  /** The point of the picture that stands on the ground, and its px for one px at zoom 1. */
  ax: number;
  ay: number;
  scale: number;
}

export function rocketPicture(): RocketPicture {
  const { image, config } = isoSheet(ROCKET);
  const w = image.width / 4, h = image.height / config.images.length;
  const cell = image.crop(0, 0, w, h), canvas = document.createElement("canvas");
  canvas.width = w, canvas.height = h;
  canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(cell.data), w, h), 0, 0);
  // under its origin: half the diamond of its one tile, and the margin of the sheet (singleSheet.ts)
  return { image: canvas, ax: w / 2, ay: h - 40, scale: SHEET_SCALE };
}
