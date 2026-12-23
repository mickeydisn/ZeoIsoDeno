/** One sheet to bake: its group, its cell and its gestures. */
import type { Anim, Cell } from "../../../../libs/engine/generator/isoLife/sheet.ts";

export interface Job {
  group: string;
  cell: Cell;
  anims: () => Anim[];
  /** Degrees added to the directions of an image. */
  turn?: (label: string) => number;
}
