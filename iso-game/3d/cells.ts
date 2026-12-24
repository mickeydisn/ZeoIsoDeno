/**
 * The few layers of a terrain region the 3D view needs, without the others
 * (a `MapRegion` has 19 float layers). Pure (no DOM): used by the worker too.
 */
import type { MapRegion } from "@iso-engine/generator/map/types.ts";

/** Samples of a square, index row * size + col (world tile x + col * step, y + row * step). */
export interface Cells {
  x: number;
  y: number;
  size: number;
  step: number;
  lvl: Float32Array;
  fLvl: Float32Array;
  rgb: Uint8Array;
  item: Int16Array;
  peakType: Uint8Array;
  /** Building number + 1 of each sample (0 = none): only the centre area with a city has it. */
  building?: Uint16Array;
}

export function cellsOf(r: MapRegion, building?: Uint16Array): Cells {
  return {
    x: r.x,
    y: r.y,
    size: r.size,
    step: r.step,
    lvl: r.fields.lvl,
    fLvl: r.fields.fLvl,
    rgb: r.rgb,
    item: r.item,
    peakType: r.peakType,
    building,
  };
}

export function cellsBuffers(c: Cells): ArrayBuffer[] {
  const list = [c.lvl, c.fLvl, c.rgb, c.item, c.peakType, ...(c.building ? [c.building] : [])];
  return list.map((a) => a.buffer as ArrayBuffer);
}

/**
 * `size` × `size` samples every `step` tiles from (x, y), taken from `src`
 * (step a multiple of src.step, the square inside src). The building layer is not kept.
 */
export function resample(src: Cells, x: number, y: number, size: number, step: number): Cells {
  const n = size * size;
  const out: Cells = {
    x,
    y,
    size,
    step,
    lvl: new Float32Array(n),
    fLvl: new Float32Array(n),
    rgb: new Uint8Array(n * 3),
    item: new Int16Array(n),
    peakType: new Uint8Array(n),
  };
  for (let r = 0; r < size; r++) {
    const sy = Math.floor((y + r * step - src.y) / src.step);
    for (let c = 0; c < size; c++) {
      const sx = Math.floor((x + c * step - src.x) / src.step);
      copy(src, sy * src.size + sx, out, r * size + c);
    }
  }
  return out;
}

/** Writes the samples of `top` (step 1, e.g. the centre area with its city) over the samples of `dst` it covers. */
export function overlay(dst: Cells, top: Cells): boolean {
  let hit = false;
  for (let r = 0; r < dst.size; r++) {
    const ty = dst.y + r * dst.step - top.y;
    if (ty < 0 || ty >= top.size) continue;
    for (let c = 0; c < dst.size; c++) {
      const tx = dst.x + c * dst.step - top.x;
      if (tx < 0 || tx >= top.size) continue;
      copy(top, ty * top.size + tx, dst, r * dst.size + c);
      hit = true;
    }
  }
  return hit;
}

function copy(a: Cells, i: number, b: Cells, j: number): void {
  b.lvl[j] = a.lvl[i];
  b.fLvl[j] = a.fLvl[i];
  b.item[j] = a.item[i];
  b.peakType[j] = a.peakType[i];
  b.rgb[j * 3] = a.rgb[i * 3];
  b.rgb[j * 3 + 1] = a.rgb[i * 3 + 1];
  b.rgb[j * 3 + 2] = a.rgb[i * 3 + 2];
}
