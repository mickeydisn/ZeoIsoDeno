/** Where an action of the mayor takes place, and whether he must stand there for it. Pure. */
import type { Action, GameState, Placed, Point } from "@iso-engine/game/types.ts";

/** Orders, given from wherever he is. */
const AFAR: ReadonlySet<Action["type"]> = new Set([
  "mayor", "mayorPlan", "atlas", "grown", "growth", "growOrder", "growFlag", "growRemove", "road", "roadCancel", "path", "repave", "ground", "mono", "configure", "assign", "free", "sendAway", "siteFirst", "research", "study", "unstudy",
  "restudy", "stopResearch", "takeOrder", "dropOrder", "choosePlan", "refusePlans", "chooseBonus", "planSave", "planUse", "planDrop", "city", "bestCrew", "levelUpAll", "visit", "declineVisit", "equip",
]);
/** Those he goes to look at when his hands are free. */
const SEEN: ReadonlySet<Action["type"]> = new Set(["growOrder", "growRemove", "road", "path", "repave", "mono", "place", "levelUp", "dismantle", "upgrade", "reconvert"]);
/** Done by hand near him, ordered from farther (tiles). */
const EITHER: ReadonlySet<Action["type"]> = new Set(["place", "levelUp", "dismantle", "upgrade", "reconvert"]);
const NEAR = 14;

const middle = (list: readonly Point[]): Point | undefined => list[list.length >> 1];
export const middleOf = (p: Placed): Point => middle(p.cells) ?? p;

export function placeOf(a: Action, s: GameState): Point | undefined {
  if ("cells" in a && a.cells?.length) return middle(a.cells);
  if ("tiles" in a && a.type !== "mono" && a.tiles.length) return middle(a.tiles);
  if ("x" in a && "y" in a) return { x: a.x, y: a.y };
  const p = "id" in a && typeof a.id === "number" ? s.placed.find((q) => q.id === a.id) : undefined;
  return p && middleOf(p);
}

/** `from`: where he was when he rehearsed it. */
export const byHand = (a: Action, s: GameState, from: Point): boolean => {
  if (AFAR.has(a.type)) return false;
  const at = EITHER.has(a.type) ? placeOf(a, s) : undefined;
  return !at || Math.hypot(at.x - from.x, at.y - from.y) <= NEAR;
};
export const worthALook = (a: Action): boolean => SEEN.has(a.type);

/** The free tile nearest to him round a place: he stands beside what is there, not in it. */
export function beside(s: GameState, to: Point, from: Point): Point {
  const x = Math.round(to.x), y = Math.round(to.y), far = 9, taken = new Set<string>();
  for (const p of s.placed) if (Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60) for (const c of p.cells) if (Math.abs(c.x - x) <= far && Math.abs(c.y - y) <= far) taken.add(`${c.x},${c.y}`);
  let best: Point | undefined, least = Infinity;
  for (let dx = -far; dx <= far; dx++) {
    for (let dy = -far; dy <= far; dy++) {
      const p = { x: x + dx, y: y + dy }, away = Math.hypot(dx, dy);
      if (away < 1 || taken.has(`${p.x},${p.y}`)) continue;
      // near the place first, on his side of it, and on a path when there is one
      const cost = away * 3 + Math.hypot(p.x - from.x, p.y - from.y) - (`${p.x},${p.y}` in s.paths ? 2 : 0);
      if (cost < least) least = cost, best = p;
    }
  }
  return best ?? { x, y };
}
