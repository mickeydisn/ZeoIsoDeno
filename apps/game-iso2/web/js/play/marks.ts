/** The marks of the hand (what is aimed at, the building in hand, the zone, the path), as things of the draw list. Pure. */
import type { SceneDir, SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import type { Point } from "../../../../../libs/engine/game/types.ts";
import type { RouteShown, ZoneShown } from "../../../../../libs/web/gameUi/play/scene.ts";

const GOOD = "#6cc94a", BAD = "#d8503a", WATER = "#4aa8d8", ZONE = "#f2d15a", LINK = "#ffffff";

const pairs = (cells: Point[]): [number, number][] => cells.map((c) => [c.x, c.y]);

const tiles = (id: string, cells: Point[], color: string, edge = false): SceneThing[] =>
  cells.length ? [{ kind: "mark", id, shape: "tiles", tiles: pairs(cells), color, edge }] : [];

/** The 4 sides of the buildings, one per quarter turn. */
const TURNS: SceneDir[] = ["SW", "SE", "NE", "NW"];

export function ghostThings(label: string, cells: Point[], r: number, ok: boolean): SceneThing[] {
  if (!cells.length) return [];
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return [{ kind: "mark", id: "ghost", shape: "ghost", label, x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1, dir: TURNS[((r % 4) + 4) % 4], ok }];
}

export function zoneThings(zone: ZoneShown | null): SceneThing[] {
  if (!zone) return [];
  return [
    ...tiles("zone-area", zone.area, ZONE, true),
    ...tiles("zone-marks", zone.marks, GOOD),
    ...tiles("zone-links", zone.links.flat(), LINK, true),
  ];
}

export function routeThings(route: RouteShown | null): SceneThing[] {
  if (!route) return [];
  const wet = new Set(route.wet.map((c) => `${c.x},${c.y}`));
  return [
    ...tiles("route-good", route.good.filter((c) => !wet.has(`${c.x},${c.y}`)), route.erase ? BAD : GOOD),
    ...tiles("route-wet", route.wet, WATER),
    ...tiles("route-bad", route.bad, BAD),
    ...tiles("route-links", route.links.flat(), LINK, true),
  ];
}

export function squareThings(cells: Point[], color: number): SceneThing[] {
  return tiles("squares", cells, `#${color.toString(16).padStart(6, "0")}`);
}
