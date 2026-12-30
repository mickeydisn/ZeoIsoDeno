/**
 * The place beside: when the ground under the mouse refuses a building, the nearest
 * place where the rules accept it, so that one click still sets it down.
 */
import { siteRefused } from "../land/clearing.ts";
import { standing } from "../water/viaduct.ts";
import { tileKey } from "../roads/field.ts";
import { reduce } from "../state.ts";
import type { Action, GameState, Point, Rules, WorldView } from "../types.ts";
import { monoTaken } from "../mono/look.ts";

export type PlaceAction = Extract<Action, { type: "place" }>;

/** The refusals that another place can lift. */
export const GROUND_REFUSALS: string[] = ["ground_taken", "water_here", "too_steep", "grade_gap", "grade_edge"];

/** How far (in tiles) the place beside is looked for. */
const REACH = 8;

/** Every shift within reach, the nearest first. */
const SHIFTS: Point[] = [];
for (let x = -REACH; x <= REACH; x++) for (let y = -REACH; y <= REACH; y++) if (x || y) SHIFTS.push({ x, y });
SHIFTS.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y) || a.y - b.y || a.x - b.x);

/** `a` moved to the nearest place the rules accept, or null (nowhere near, or something else is missing). */
export function freeSpot(s: GameState, rules: Rules, a: PlaceAction, view?: WorldView): PlaceAction | null {
  const taken = new Set([...s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))), ...Object.keys(s.paths), ...monoTaken(s)]);
  const from = a.cells?.length ? a.cells : [{ x: a.x, y: a.y }];
  for (const d of SHIFTS) {
    const cells = from.map((c) => ({ x: c.x + d.x, y: c.y + d.y }));
    // the cheap checks first: the rules copy the whole game to answer
    if (cells.some((c) => taken.has(tileKey(c.x, c.y))) || (view && siteRefused(view, standing(rules, a.build, cells, view))) || view?.plot?.(cells, s, a.r).refused) continue;
    const moved = { ...a, x: a.x + d.x, y: a.y + d.y, cells };
    const no = reduce(s, moved, rules, view).events.find((e) => e.type === "refused");
    if (!no) return moved;
    // not the ground: no other place would do better (nothing to pay with...)
    if (no.type === "refused" && no.reason !== "far" && no.reason !== "in_fog" && !GROUND_REFUSALS.includes(no.reason)) return null;
  }
  return null;
}
