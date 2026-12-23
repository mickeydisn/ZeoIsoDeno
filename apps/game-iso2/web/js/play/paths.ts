/**
 * The paths as things of the ground: each piece goes on into those of its family, its end into the building it
 * reaches, and it hides the step to a piece one level lower. The hand shows the same pieces before they are laid. Pure.
 */
import { JOIN, type SceneDir, type SceneGround } from "../../../../../iso-game/protocol/scene.ts";
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import { improves, isBelt, kindOf, tileOf } from "../../../../../libs/engine/game/roads.ts";
import type { GameState, PathTile, Placed } from "../../../../../libs/engine/game/types.ts";
import type { RouteShown } from "../../../../../libs/web/gameUi/play/scene.ts";

const SIDES: [number, number, number, SceneDir][] = [[1, 0, JOIN.NE, "NE"], [0, 1, JOIN.NW, "NW"], [-1, 0, JOIN.SW, "SW"], [0, -1, JOIN.SE, "SE"]];
type Paths = GameState["paths"];
const isRail = (tile: PathTile | undefined): boolean => tile === "rail" || tile === "erail";

export function pathThings(s: { paths: Paths; placed: Pick<Placed, "cells">[] }, level: (x: number, y: number) => number = () => 0): SceneGround[] {
  const built = new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  const road = (x: number, y: number): boolean => {
    const k = s.paths[tileKey(x, y)];
    return k !== undefined && !isRail(k) && !isBelt(k);
  };
  /** In a flat square of 2 x 2 road tiles: painted whole, or grass would show in the middle. */
  const wide = (x: number, y: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([i, j]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => road(x + i + a, y + j + b) && level(x + i + a, y + j + b) === level(x, y)));
  return Object.entries(s.paths).flatMap(([key, tile]): SceneGround[] => {
    if (isBelt(tile)) return []; // the belts have their own drawing
    const [x, y] = key.split(",").map(Number), kind = kindOf(tile), rail = isRail(tile);
    let joins = 0, doors = 0, n = 0;
    for (const [dx, dy, bit] of SIDES) {
      const near = tileKey(x + dx, y + dy);
      if (rail ? isRail(s.paths[near]) : road(x + dx, y + dy)) joins |= bit, n++;
      else if (built.has(near)) doors |= bit;
    }
    if (n <= 1) joins |= doors;
    const label = !rail && wide(x, y) ? `path_${kind}_fill` : `path_${kind}_${joins}`;
    const out: SceneGround[] = [{ kind: "ground", id: `path-${key}`, x, y, look: rail ? "rail" : "road", joins, label, dir: "NE" }];
    if (rail) return out;
    for (const [dx, dy, , dir] of SIDES) {
      if (!road(x + dx, y + dy) || level(x + dx, y + dy) >= level(x, y)) continue;
      // its id follows the piece under it: when that one changes, the step is laid again on top
      out.push({ kind: "ground", id: `step-${key}-${dir}-${label}`, x, y, look: "road", label: `path_${kind}_step`, dir });
    }
    return out;
  });
}

/** The paths as they will be once the line in hand is laid. */
export function withRoute(paths: Paths, route: RouteShown | null): Paths {
  if (!route || route.erase || !route.kind || !route.good.length) return paths;
  const out = { ...paths };
  for (const t of route.good) if (improves(paths[tileKey(t.x, t.y)], route.kind)) out[tileKey(t.x, t.y)] = tileOf(route.kind);
  return out;
}
