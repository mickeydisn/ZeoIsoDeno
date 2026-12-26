/**
 * The flag of a growing quarter (libs/engine/game/quarterWays.ts): asked for in its window, then the next click on the
 * map puts it there. All the flags that stand are drawn, and the one in hand under the pointer.
 */
import type { SceneMark } from "../../../../../iso-game/protocol/scene.ts";
import { flagsOf } from "../../../../../libs/engine/game/quarterWays.ts";
import type { Action, GameState, Point } from "../../../../../libs/engine/game/types.ts";

const COLOR = "#ff5a3c", IN_HAND = "#ffc94a";

export class GrowFlag {
  /** The quarter whose flag is in hand. */
  waiting: number | null = null;
  /** Grows with each change of `waiting`, for who draws it. */
  version = 0;
  /** The tile under the pointer. */
  over: Point | null = null;
  send: (a: Action) => void = () => {};

  take(id: number): void {
    this.waiting = id, this.over = null, this.version++;
  }
  drop(): void {
    if (this.waiting === null) return;
    this.waiting = this.over = null, this.version++;
  }
  /** The click on the map. */
  put(at: Point): void {
    if (this.waiting === null) return;
    this.send({ type: "growFlag", id: this.waiting, at: { x: at.x, y: at.y } });
    this.drop();
  }

  marks(s: Pick<GameState, "placed">): SceneMark[] {
    const mark = (id: string, { x, y }: Point, color: string): SceneMark => ({ kind: "mark", id, shape: "flag", x, y, w: 1, h: 1, up: 0, color });
    // the one that moves is shown in hand only
    const up = flagsOf(s).filter((f) => f.id !== this.waiting || !this.over).map((f) => mark(`grow-flag-${f.id}`, f, COLOR));
    return this.waiting !== null && this.over ? [...up, mark("grow-flag-hand", this.over, IN_HAND)] : up;
  }
}
