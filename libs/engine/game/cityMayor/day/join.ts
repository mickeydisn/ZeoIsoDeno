/**
 * The last tiles between a quarter that just came and its street: a path that touches one of its openings joins it by
 * itself (../roads/joints.ts). Pure.
 */
import { openingsOf, opensOn, pathLevels } from "../../people/courts.ts";
import { tileKey } from "../../roads/graph.ts";
import { levelsOf } from "../../quarters/ground.ts";
import { streetTiles } from "../../streets/route.ts";
import type { GameState, Placed, Point, WorldView } from "../../types.ts";
import { ESWN } from "../../../core/sides.ts";
import { TUNE } from "../tune.ts";

const SIDES = ESWN;

/** The line of a street two wide from the quarter to the nearest path; null: one walks in already, or no path is near. */
export function joinLine(s: GameState, p: Placed, view?: WorldView): Point[] | null {
  const taken = new Set(s.placed.flatMap((q) => q.cells.map((c) => tileKey(c.x, c.y)))), from = new Map<string, Point | null>();
  const level = pathLevels(s, view), own = levelsOf(p), court = (t: Point) => own.get(tileKey(t.x, t.y)) ?? p.grow!.level;
  const walksIn = (path: Point, t: Point) => opensOn(level?.(path.x, path.y) ?? court(t), court(t));
  const gates = [...openingsOf(p) ?? []].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  if (gates.some((t) => SIDES.some(([dx, dy]) => s.paths[tileKey(t.x + dx, t.y + dy)] && walksIn({ x: t.x + dx, y: t.y + dy }, t)))) return null;
  let front: Point[] = gates;
  for (let n = 0; n <= TUNE.playerDay.joinLong; n++) {
    const next: Point[] = [];
    for (const t of front) for (const [dx, dy] of SIDES) {
      const to = { x: t.x + dx, y: t.y + dy }, k = tileKey(to.x, to.y);
      if (from.has(k) || taken.has(k)) continue;
      // too high or too low for its opening: another way in
      if (s.paths[k] && !n) continue;
      if (s.paths[k]) return wide(lineTo(t, from), taken, view);
      if (view?.water?.([to]).length || view?.amount?.(to.x, to.y) !== undefined) continue;
      from.set(k, n ? t : null), next.push(to);
    }
    front = next;
  }
  return null;
}

function lineTo(end: Point, from: ReadonlyMap<string, Point | null>): Point[] {
  const out: Point[] = [];
  for (let at: Point | null | undefined = end; at; at = from.get(tileKey(at.x, at.y))) out.push(at);
  return out;
}

/** The second tile goes to the side with the most room. */
function wide(line: Point[], taken: ReadonlySet<string>, view?: WorldView): Point[] {
  const room = (l: Point[]) => {
    const tiles = streetTiles(l);
    return tiles.filter((t) => !taken.has(tileKey(t.x, t.y)) && view?.amount?.(t.x, t.y) === undefined).length - (view?.water?.(tiles).length ?? 0);
  };
  const other = line.map((t) => ({ x: t.x - 1, y: t.y - 1 }));
  return room(other) > room(line) ? other : line;
}
