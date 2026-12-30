/** The pictures of the great viaduct, tile by tile (generator/voxelBuilding/placeable/iso/viaduct.ts). */
import { type Cell, renderCell } from "@iso-engine/asset/isoLife/sheet.ts";
import { type Poly, PX_TILE, shift } from "@iso-engine/asset/isoLife/solid.ts";
import { VIADUCT_FEET, viaductSpan, viaductStop } from "@iso-engine/generator/voxelBuilding/placeable/iso/viaduct.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import type { Row } from "./rows.ts";

const TURNS = [0, 90, 180, 270];
/** The levels between the deck and the ground under a tile. */
export const ARCH_UPS = [3, 4, 5, 6, 7, 8, 9];
/** How wide the line round a picture is, in sheet px. */
const LINE = 3;

/** One tile of a row: the line goes round the whole row, never between two tiles. */
function inRow(own: Poly[], beside: Poly[], heading: number, size: Cell): Raster {
  const all = renderCell([...own, ...beside], heading, size), bare = renderCell([...own, ...beside], heading, size, true), mine = renderCell(own, heading, size, true);
  const out = new Raster(size.w, size.h), has = (r: Raster, x: number, y: number) => x >= 0 && y >= 0 && x < size.w && y < size.h && r.data[(y * size.w + x) * 4 + 3] > 0;
  for (let y = 0; y < size.h; y++) {
    for (let x = 0; x < size.w; x++) {
      const near = () => { for (let i = -LINE; i <= LINE; i++) for (let j = -LINE; j <= LINE; j++) if (has(mine, x + i, y + j)) return true; return false; };
      const i = (y * size.w + x) * 4;
      if (has(mine, x, y) || (!has(bare, x, y) && has(all, x, y) && near())) out.data.set(all.data.subarray(i, i + 4), i);
    }
  }
  return out;
}

export const archRows = (size: Cell): Row[] => [
  ...ARCH_UPS.flatMap((n) => [0, 1, 2, 3, 4].map((k): Row => {
    const next = [1, -1].flatMap((d) => shift(viaductSpan((k + d + 5) % 5, n), [d * PX_TILE, 0, 0]));
    return { label: `bridge_arches_${k}_up${n}`, cells: TURNS.map((h) => inRow(viaductSpan(k, n), next, h, size)) };
  })),
  { label: "bridge_arches_stop", cells: TURNS.map((h) => renderCell(viaductStop(), h, size)) },
  ...Object.entries(VIADUCT_FEET).map(([name, { draw }]) => ({ label: `viaduct_${name}`, cells: TURNS.map((h) => renderCell(draw(), h, size)) })),
];
