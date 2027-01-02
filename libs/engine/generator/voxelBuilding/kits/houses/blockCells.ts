/**
 * The pieces placed whole of the small quarters: the eight tiles of a house two wide, and the tiles of a yard
 * where things are planted (a field, a grove) by their neighbours. A kit that draws them holds them as an album
 * (research.ts, `fromAlbum`): `params.cell` in 3D, the sides of the sheet in 2D. Pure.
 */
import type { ParamTree, SideKind, TileShape } from "../../types.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { KitContext } from "../kit.ts";
import { lookOf } from "../crafts/craft.ts";
import { fromAlbum } from "../research/research.ts";

/**
 * The 8 tiles of a house two tiles wide, in album order (grow/slim.ts, `SLIM_PARTS`), their sides at turn 0 (N, E, S, W):
 * 0 Head0 (the open work corner), 1 Head1 (the front corner with the door), 2 Tail0 and 3 Tail1 (the closing corners),
 * 4 Line (straight wall), 5 Door (straight wall with a door), 6 Bend (outer corner of a turn), 7 Notch (inner corner, NW).
 */
const SLIM: readonly (readonly SideKind[])[] = [
  ["out", "along", "along", "out"], ["door", "out", "along", "along"], ["out", "along", "along", "out"], ["out", "out", "along", "along"],
  ["out", "along", "along", "along"], ["door", "along", "along", "along"], ["out", "along", "along", "out"], ["along", "along", "along", "along"],
];
export const SLIM_CELL_COUNT = SLIM.length;
export const slimShape = (cell: number, layer: string): TileShape => ({ layer, sides: [...SLIM[cell]] as TileShape["sides"], notches: cell === 7 ? [3] : [] });

/** A tile of a yard: the sides where it goes on (N, E, S, W), and its inner corners (0 NE, 1 SE, 2 SW, 3 NW). */
export interface FieldShape {
  open: readonly boolean[];
  notches: readonly number[];
}
const turnedShape = (s: FieldShape, q: number): FieldShape => ({ open: [0, 1, 2, 3].map((d) => s.open[(d - q + 4) % 4]), notches: s.notches.map((c) => (c + q) % 4).sort() });
const idOf = (s: FieldShape) => `${s.open.map(Number).join("")}:${[...s.notches].sort().join("")}`;

const PLACES = new Map<string, { i: number; turn: number }>();
/** Every tile a yard may need, each one way round: another way is that tile turned. */
export const FIELD_SHAPES: readonly FieldShape[] = (() => {
  const out: FieldShape[] = [];
  for (let mask = 0; mask < 16; mask++) {
    const open = [0, 1, 2, 3].map((d) => !!(mask & (1 << d))), corners = [0, 1, 2, 3].filter((c) => open[c] && open[(c + 1) % 4]);
    for (let some = 0; some < 1 << corners.length; some++) {
      const s = { open, notches: corners.filter((_, i) => some & (1 << i)) };
      if (PLACES.has(idOf(s))) continue;
      for (let turn = 0; turn < 4; turn++) if (!PLACES.has(idOf(turnedShape(s, turn)))) PLACES.set(idOf(turnedShape(s, turn)), { i: out.length, turn });
      out.push(s);
    }
  }
  return out;
})();
/** The tile of this place in a yard, and its quarter turns. `has`: is the tile (dx, dy) of it part of the yard. */
export function fieldPlace(has: (dx: number, dy: number) => boolean): { i: number; turn: number } {
  const open = [has(0, -1), has(1, 0), has(0, 1), has(-1, 0)];
  const notches = [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], c) => open[c] && open[(c + 1) % 4] && !has(x, y) ? [c] : []);
  return PLACES.get(idOf({ open, notches }))!;
}
export const fieldShape = (i: number, layer: string): TileShape => ({ layer, sides: FIELD_SHAPES[i].open.map((o) => o ? "open" : "out") as TileShape["sides"], notches: [...FIELD_SHAPES[i].notches] });

/** An album kit (`params.album`): the tile `params.cell`, or the one of the place these sides have in the sheet. */
export function albumCell(params: ParamTree, shape: TileShape, ctx: KitContext, draw: (cell: number) => Primitive[]): Primitive[] {
  const cell = Number(params.cell ?? -1);
  return cell >= 0 ? draw(cell) : fromAlbum(shape.sides, (i) => draw(i + lookOf(ctx.seed)));
}
