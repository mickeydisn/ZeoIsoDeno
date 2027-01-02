/**
 * The route of a path that will flatten the ground (« Aplanir le terrain »): flat stretches along the hill and short
 * straight climbs (streets/hillRoute.ts), round what is laid. Where only a bridge leads there, the router of the streets
 * crosses the water (streets/route.ts). Where there is no clean way, the route says so and nothing is laid.
 */
import { routeHill } from "@iso-engine/game/streets/hillRoute.ts";
import { routeStreet } from "@iso-engine/game/streets/route.ts";
import { Terrain } from "@iso-engine/game/streets/terrain.ts";
import { guardOf } from "@iso-engine/game/roads/guard.ts";
import { sideSteps } from "@iso-engine/game/roads/works.ts";
import type { Point } from "@iso-engine/game/types.ts";
import { blockAt, edgeTile, planRoute, type Route, type RouteInput } from "./routing.ts";

/** Shorter than this, the usual bend does. */
const NEAR = 4;
/** The squares of two by two that hold a tile: the router reads the lowest corner of one. */
const CORNERS: readonly Point[] = [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: -1 }];

export type Heights = (x: number, y: number) => number;
/** A town's or a village's ground: it does not move. */
export type Kept = (x: number, y: number) => boolean;

export class FlatRouter {
  /** The line shown last from this start: the next one stays near it. */
  private last: { from: string; line: Set<string> } | null = null;

  route(i: RouteInput, level: Heights, kept?: Kept): Route {
    const plain = { ...i, trail: undefined };
    let a = i.start, b = i.end;
    const from = blockAt(a, i.buildings), to = blockAt(b, i.buildings);
    if (from && to && from.id === to.id) return planRoute(plain);
    if (from) a = edgeTile(from, b, i.buildings) ?? a;
    if (to) b = edgeTile(to, a, i.buildings) ?? b;
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < NEAR) return planRoute(plain);
    const taken = new Set(i.buildings.flatMap((x) => x.cells.map((c) => `${c.x},${c.y}`)));
    const built = (x: number, y: number) => taken.has(`${x},${y}`), way = (x: number, y: number) => i.hasPath({ x, y });
    const water = (x: number, y: number) => !built(x, y) && i.isWater({ x, y });
    const free = (x: number, y: number) => !built(x, y) && (way(x, y) || (!water(x, y) && !i.reasonOf({ x, y })));
    const start = `${a.x},${a.y}`;
    let line = routeHill(a, b, { level, free: (x, y) => free(x, y) && !water(x, y), held: guardOf({ built, way, water, kept }) }, this.last?.from === start ? this.last.line : undefined);
    if (!line && i.bridge.cost !== undefined) line = this.over(a, b, level, free, water);
    const route = line && planRoute({ ...i, trail: sideSteps([a, ...line, b], level) });
    if (!line || !route || route.bad.length) return noWay(planRoute(plain));
    this.last = { from: start, line: new Set(line.map((t) => `${t.x},${t.y}`)) };
    return { ...route, line };
  }

  /** The way of the streets, kept only when it takes a bridge. */
  private over(a: Point, b: Point, level: Heights, free: (x: number, y: number) => boolean, water: (x: number, y: number) => boolean): Point[] | null {
    const land = new Terrain({ free: (x, y) => !water(x, y) && free(x, y), level, water }, a);
    const corner = (t: Point) => CORNERS.map((d) => ({ x: t.x + d.x, y: t.y + d.y })).find((c) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => land.free(c.x + dx, c.y + dy)));
    const start = corner(a), end = corner(b);
    const found = start && end ? routeStreet(start, end, land, { bridge: true }) : null;
    return found?.some((t) => CORNERS.some((d) => water(t.x - d.x, t.y - d.y))) ? found : null;
  }
}

/** The bend proposed, all in red: what is in its way says why, else there is no clean way. */
function noWay(route: Route): Route {
  return route.bad.length ? route : { ...route, ok: false, bad: route.tiles.map((tile) => ({ tile, reason: "grade_clean" })) };
}
