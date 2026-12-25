/** A saved world as the viewer shows it, whatever the game: things on a flat map. Pure. */
import type { Point } from "@iso-engine/game/types.ts";
import type { Holding } from "./contents.ts";
import type { Terrain } from "./terrain.ts";

export const LAYERS = ["buildings", "ways", "citizens", "animals", "vehicles", "plants", "places", "notes", "player"] as const;
export type Layer = typeof LAYERS[number];

export const LAYER_NAMES: Record<Layer, string> = {
  buildings: "Buildings",
  ways: "Roads, belts, rails, water works",
  citizens: "Citizens",
  animals: "Animals",
  vehicles: "Vehicles",
  plants: "Plants and resources",
  places: "Places",
  notes: "Text boxes",
  player: "Player",
};

export interface Link {
  label: string;
  href: string;
}

export interface Entity {
  id: string;
  layer: Layer;
  /** The row of the legend it counts in. */
  type: string;
  typeName: string;
  name: string;
  /** Top left corner and size, in tiles (a citizen: 1 x 1 around his place). */
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  /** The tiles covered, when they are not the whole rectangle. */
  cells?: Point[];
  /** A growing building: the colour of each of `cells`, so that its shape reads. */
  paint?: string[];
  /** Picture of a building, asked at each draw (it loads late). */
  icon?: () => string;
  /** The resources shown in it (items' ids): what it is set to or makes, else what it holds. */
  goods?: string[];
  /** A building of the player: all it holds (empty: nothing), for its card. */
  contents?: Holding[];
  /** Not built yet. */
  ghost?: boolean;
  facts: [string, string][];
  links: Link[];
}

/** One tile of road, belt, rail, canal or bridge. */
export interface Way {
  type: string;
  color: string;
}

export interface World {
  entities: Entity[];
  /** By "x,y". */
  ways: Map<string, Way>;
  terrain: Terrain;
  /** What holds the content, in tiles: [x0, x1) x [y0, y1). */
  bounds: Bounds;
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The rectangle of these points, with a margin; around (0, 0) when there is none. */
export function boundsOf(points: Iterable<Point>, margin = 8): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    x0 = Math.min(x0, p.x), y0 = Math.min(y0, p.y), x1 = Math.max(x1, p.x + 1), y1 = Math.max(y1, p.y + 1);
  }
  if (x0 > x1) x0 = y0 = -32, x1 = y1 = 32;
  return { x0: Math.floor(x0) - margin, y0: Math.floor(y0) - margin, x1: Math.ceil(x1) + margin, y1: Math.ceil(y1) + margin };
}

export function contentBounds(entities: Entity[], ways: Map<string, Way>): Bounds {
  return boundsOf((function* () {
    for (const e of entities) if (e.layer !== "places") yield* [{ x: e.x, y: e.y }, { x: e.x + e.w - 1, y: e.y + e.h - 1 }];
    for (const key of ways.keys()) {
      const [x, y] = key.split(",").map(Number);
      yield { x, y };
    }
  })());
}
