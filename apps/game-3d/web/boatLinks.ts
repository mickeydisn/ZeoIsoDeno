/**
 * The boats of a link, drawn: which boats, where they are on their way of water at `time` (they wait at
 * the quays to load and unload) and what they carry. The way is found again when a bridge is laid.
 */
import { BOAT_SPEED, boatOf, BoatWays, DWELL, sailing } from "@iso-engine/game/boatWays.ts";
import type { Navigable } from "@iso-engine/game/waterway.ts";
import type { Point as Tile } from "@iso-engine/game/types.ts";
import type { Link } from "@iso-engine/game/worldTypes.ts";
import { cargoOf } from "@iso-game/3d/cargo.ts";
import type { Mover } from "@iso-game/3d/movers.ts";
import { pathLength, type Point } from "@iso-game/3d/path.ts";

export { boatOf, DWELL, sailing };

export class BoatLinks {
  private ways: BoatWays;

  constructor(navigable: Navigable) {
    this.ways = new BoatWays(navigable);
  }

  /** The way between two places, or null. */
  way(a: Tile, b: Tile, bridges: Set<string>, reach?: number): Tile[] | null {
    return this.ways.way(a, b, bridges, reach);
  }

  /** The boat of a fishing hut: out to open water and back, its catch aboard on the way home. */
  fisher(id: number, hut: Tile, time: number, at: (x: number, z: number) => Point): Mover[] {
    const way = this.ways.fishingWay(id, hut);
    if (!way || way.length < 2) return [];
    const points = way.map((p) => at(p.x, p.y)), now = sailing(time + id * 7, pathLength(points) / 0.9), fish = cargoOf("fish");
    return [{ id: 100000 + id, look: "barque_peche", points: now.back ? [...points].reverse() : points, t: now.back ? 1 - now.t : now.t, still: now.still, load: now.back ? fish.colour : null, cargo: fish.shape }];
  }

  /** The boats of `link`: `count` of them, spread over the round. `at` puts a tile in the 3D world. */
  movers(link: Link, way: Tile[], count: number, age: number, time: number, at: (x: number, z: number) => Point): Mover[] {
    const points = way.map((p) => at(p.x, p.y)), length = pathLength(points);
    if (!length) return [];
    return Array.from({ length: count }, (_, i) => {
      const look = boatOf(age, link.item), sail = length / BOAT_SPEED[look];
      const now = sailing(time + link.id * 5 + (i * 2 * (DWELL + sail)) / count, sail);
      const item = now.back ? link.back : link.item;
      return {
        id: link.id * 10 + i,
        look,
        points: now.back ? [...points].reverse() : points,
        t: now.back ? 1 - now.t : now.t,
        still: now.still,
        load: item ? cargoOf(item).colour : null,
        cargo: item ? cargoOf(item).shape : undefined,
      };
    });
  }
}
