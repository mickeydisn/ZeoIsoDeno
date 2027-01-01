/** Where the buildings of the town stand beside the line, and on which beat of the music each rises. From the seed. Pure. */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { type Age, ageAt } from "./score.ts";

/** The height of the roofs one runs on. */
export const ROOF = 3;
/** Half the width of the line, and the way beside it kept free. */
const EDGE = 2.7;
export interface Shape { age: Age | 0; w: number; d: number; h: number }
export interface Spot { shape: Shape; x: number; y: number; size: number; rise: number; seed: number }
/** One row of buildings: its side, how far from the line, how much larger they are, beats before one is there that they rise. */
interface Row { side: -1 | 1; off: number; size: number; soon: [number, number]; room: number; y: number }

export class Town {
  private rows: Row[];
  private rng: () => number;
  private last: Shape | null = null;

  /** `tiles`: of a beat. */
  constructor(seed: number, private tiles: number) {
    this.rng = subRng(seed, "metro town");
    this.rows = ([-1, 1] as const).flatMap((side): Row[] => [
      { side, off: EDGE, size: 1.1, soon: [4, 10], room: 0.8, y: 3 + side * 2 },
      { side, off: 10.5, size: 1.45, soon: [7, 13], room: 3.5, y: 6 - side * 3 },
    ]);
  }

  /** The next building before `y`, or none. `shapes`: those that are made. */
  next(y: number, shapes: readonly Shape[]): Spot | null {
    const row = this.rows.reduce((a, b) => b.y < a.y ? b : a), { rng, tiles } = this;
    if (row.y > y || !shapes.length) return null;
    const age = ageAt(row.y / tiles), own = shapes.filter((s) => s.age === age), from = own.length ? own : shapes;
    let shape = from[Math.floor(rng() * from.length)];
    if (shape === this.last && from.length > 1) shape = from[(from.indexOf(shape) + 1) % from.length];
    this.last = shape;
    const { size } = row, x = row.off + shape.w * size + rng() * 0.7;
    const mid = row.y + shape.d * size, beat = mid / tiles, [a, b] = row.soon;
    row.y = mid + shape.d * size + row.room * (0.5 + rng());
    // on a whole beat; the first ones, that are near at the start, one after the other as the music begins
    const rise = Math.max(1 + Math.floor(beat * 0.45), Math.round(beat - a - rng() * (b - a)));
    return { shape, x: x * row.side, y: mid, size, rise, seed: rng() };
  }
}
