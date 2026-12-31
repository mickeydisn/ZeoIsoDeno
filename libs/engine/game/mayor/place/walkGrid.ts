/** The walk on the streets as they are, or as they would be: the grid, the doors of a building, the way from them. */
import { opensOn, pathLevels } from "../../people/courts.ts";
import { type Field, type Grid, grow, newField, newGrid, placesOf } from "../../roads/field.ts";
import { builtTiles, ringKeys } from "../../sites/built.ts";
import { keyOf } from "../../streets/tiles.ts";
import type { GameState, Placed } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** The grid of these streets. `courts`: the open ground that is walked on, its levels as `of` has them. */
export function gridOf(p: Hands, paths: GameState["paths"], courts: Map<string, number>, of: GameState = p.s): Grid {
  const { view } = p.world, level = courts.size ? pathLevels(of, view) : undefined;
  return newGrid(paths, placesOf(builtTiles(p.s.placed)), p.rules.settings.pathKinds, view.water, { tiles: courts, level, opens: opensOn });
}

/** The places of the grid from which one walks to a building. */
export const doorsOf = (g: Grid, q: Placed | undefined): number[] => q ? [...ringKeys(q.cells), ...q.cells.map((c) => keyOf(c.x, c.y))].flatMap((k) => g.id.get(k) ?? []) : [];

/** The walk from these doors to everywhere. */
export function fieldFrom(g: Grid, doors: number[]): Field {
  const f = newField(g, { x: g.x[doors[0]], y: g.y[doors[0]] }, doors);
  while (grow(g, f));
  return f;
}
