/**
 * Smooth turn of a sprite's displayed direction, for any 8-direction sprite
 * (player, entities).
 *
 * A change of 45° or less is shown at once. A bigger one goes through every
 * direction in between (shortest way round; clockwise for 180°), each shown
 * for `framesPerAxis` drawn frames: NE -> S shows E, then SE, then S.
 */
import { ASSET_DIRS_ANIM } from "@iso-engine/config/paths.ts";

/** Clockwise ring of the 8 directions. */
const RING: readonly string[] = ASSET_DIRS_ANIM;

/** Signed steps from `from` to `to` on the ring, in -3..4 (null if not ring directions). */
/** Drawn frames each in-between direction is shown when a sprite turns more than 45°. */
export const DIR_TURN_FRAMES_PER_AXIS = 4;

export const dirDelta = (from: string, to: string): number | null => {
  const a = RING.indexOf(from), b = RING.indexOf(to);
  if (a < 0 || b < 0) return null;
  const d = (b - a + 8) % 8;
  return d > 4 ? d - 8 : d;
};

/** `dir` turned by `steps` × 45° (clockwise when > 0). */
export const dirTurn = (dir: string, steps: number): string => {
  const i = RING.indexOf(dir);
  return i < 0 ? dir : RING[(((i + steps) % 8) + 8) % 8];
};

/** `dir` turned by 45° toward `target` (unchanged when already there). */
export const dirStepToward = (dir: string, target: string): string => {
  const d = dirDelta(dir, target);
  return d ? dirTurn(dir, Math.sign(d)) : dir;
};

export class DirectionTurner {
  /** Direction displayed now. */
  shown: string | null = null;
  private hold = 0;

  constructor(public framesPerAxis = 2) {}

  /** Call once per drawn frame with the wanted direction; returns the one to display. */
  update(target: string): string {
    if (this.shown === null || this.shown === target) {
      this.shown = target;
      this.hold = 0;
      return target;
    }
    const d = dirDelta(this.shown, target);
    if (d === null) {
      this.shown = target;
      this.hold = 0;
      return target;
    }
    if (this.hold > 0) {
      this.hold--;
      return this.shown;
    }
    if (Math.abs(d) <= 1) {
      this.shown = target;
      return target;
    }
    this.shown = dirTurn(this.shown, Math.sign(d));
    this.hold = Math.max(0, this.framesPerAxis - 1);
    return this.shown;
  }
}
