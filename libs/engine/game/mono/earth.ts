/** The ground moved for the monorail: under a line and a station, and the slopes beside, by steps of one level. */
import type { Ctx } from "../ctx.ts";
import { gradeLandOf } from "../land/grade.ts";
import type { GameState, WorldView } from "../types.ts";
import { monoGround } from "./look.ts";
import { DECK_LEVELS, xyOf } from "./net.ts";
import { groundFor } from "./plan.ts";
import type { Mono, MonoStep, MonoTile } from "./types.ts";
import { shoulders } from "../land/gradeSolve.ts";
import { keepGrade } from "../land/gradeEarth.ts";

/** The slopes beside go this far, in tiles. */
const REACH = 3;

/** Does this tile stand on the ground, moved to it if need be (else: a climb, or up on its pylons)? */
export const onGround = (tile: MonoTile, ground: number): boolean => tile.up === undefined && tile.h - ground < DECK_LEVELS;

type Ground = (x: number, y: number) => number;
/** The ground as it will be under these new tiles of line. */
export function groundAfter(ground: Ground, steps: readonly MonoStep[], laid: Mono["track"] = {}): Ground {
  const moved = new Map<string, number>();
  for (const { key, tile } of steps) {
    const to = laid[key] ? null : groundFor(tile, ground(...xyOf(key)));
    if (to !== null) moved.set(key, to);
  }
  return moved.size ? (x, y) => moved.get(`${x},${y}`) ?? ground(x, y) : ground;
}

/** Sets the ground of these tiles (`mono`: the monorail as it will be), and eases what is beside. */
export function moveGround(c: Ctx, mono: Mono, to: ReadonlyMap<string, number>): void {
  const land = groundLand({ ...c.s, mono }, c.view), change = [];
  for (const [k, level] of to) {
    const [x, y] = xyOf(k), from = land.level(x, y);
    if (from !== level) change.push({ x, y, from, to: level });
  }
  if (!change.length) return;
  change.push(...shoulders(change.map((m) => ({ x: m.x, y: m.y, lo: m.to, hi: m.to })), new Set(to.keys()), land, REACH));
  keepGrade(c.s, { change });
}

const groundLand = (s: GameState & { mono?: Mono }, view: WorldView | undefined) =>
  gradeLandOf(s, { level: monoGround(s, view), water: (x, y) => !!view?.water?.([{ x, y }]).length });
