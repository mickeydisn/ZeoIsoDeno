/**
 * The boats of a link, drawn: which boats, where they are on their way of water at `time` (they wait at
 * the quays to load and unload) and what they carry. The way is found again when a bridge is laid.
 */
import { findWaterway, type Navigable } from "@iso-engine/game/waterway.ts";
import type { Point as Tile } from "@iso-engine/game/types.ts";
import type { Link } from "@iso-engine/game/worldTypes.ts";
import { cargoOf } from "@iso-game/3d/cargo.ts";
import type { Mover, MoverLook } from "@iso-game/3d/movers.ts";
import { pathLength, type Point } from "@iso-game/3d/path.ts";

/** Seconds at a quay. */
export const DWELL = 4;
/** A fishing hut is on the shore: its boat leaves from right there. */
const FISH_REACH = 5;
/** Tiles a second: a speed that looks right, whatever the goods the link moves. */
const SPEED: Partial<Record<MoverLook, number>> = { voilier: 1.6, peniche: 1.2, vapeur: 2.2, cargo: 2.4 };

/** The boat of a link: of its age, and the barge for what is heavy until the cargo ships. */
export function boatOf(age: number, item: string): MoverLook {
  if (age >= 8) return "cargo";
  if (cargoOf(item).shape === "lumps" || cargoOf(item).shape === "logs") return "peniche";
  return age >= 6 ? "vapeur" : "voilier";
}

/**
 * Where a boat is in its round (quay, there, quay, back) at `time`: share of the way from the first
 * quay, whether it heads back, and whether it lies still.
 */
export function sailing(time: number, sail: number): { t: number; back: boolean; still: boolean } {
  const half = DWELL + sail, k = ((time % (2 * half)) + 2 * half) % (2 * half), back = k >= half;
  const share = Math.max(0, (k % half) - DWELL) / sail;
  // gently off the quay and gently in
  const eased = share < 0.5 ? 2 * share * share : 1 - 2 * (1 - share) * (1 - share);
  return { t: back ? 1 - eased : eased, back, still: share === 0 };
}

export class BoatLinks {
  private ways = new Map<string, Tile[] | null>();
  private spots = new Map<number, Tile | null>();

  constructor(private navigable: Navigable) {}

  /** The way between two places, or null: found once for the same places and bridges. */
  way(a: Tile, b: Tile, bridges: Set<string>, reach?: number): Tile[] | null {
    const key = `${a.x},${a.y}>${b.x},${b.y}:${bridges.size}:${reach}`;
    let way = this.ways.get(key);
    if (way === undefined) this.ways.set(key, way = findWaterway(a, b, this.navigable, bridges, reach));
    return way;
  }

  /** The boat of a fishing hut: out to open water and back, its catch aboard on the way home. */
  fisher(id: number, hut: Tile, time: number, at: (x: number, z: number) => Point): Mover[] {
    let spot = this.spots.get(id);
    if (spot === undefined) this.spots.set(id, spot = this.openWater(hut));
    const way = spot && this.way(hut, spot, new Set(), FISH_REACH);
    if (!way || way.length < 2) return [];
    const points = way.map((p) => at(p.x, p.y)), now = sailing(time + id * 7, pathLength(points) / 0.9), fish = cargoOf("fish");
    return [{ id: 100000 + id, look: "barque_peche", points: now.back ? [...points].reverse() : points, t: now.back ? 1 - now.t : now.t, still: now.still, load: now.back ? fish.colour : null, cargo: fish.shape }];
  }

  /** A water tile well away from `from` (10 to 16 tiles), or null. */
  private openWater(from: Tile): Tile | null {
    for (let r = 16; r >= 10; r -= 2) {
      const ring = Array.from({ length: 24 }, (_, i) => ({ x: Math.round(from.x + Math.cos(i * Math.PI / 12) * r), y: Math.round(from.y + Math.sin(i * Math.PI / 12) * r) }));
      const wet = this.navigable(ring);
      if (wet.length) return wet[0];
    }
    return null;
  }

  /** The boats of `link`: `count` of them, spread over the round. `at` puts a tile in the 3D world. */
  movers(link: Link, way: Tile[], count: number, age: number, time: number, at: (x: number, z: number) => Point): Mover[] {
    const points = way.map((p) => at(p.x, p.y)), length = pathLength(points);
    if (!length) return [];
    return Array.from({ length: count }, (_, i) => {
      const look = boatOf(age, link.item), sail = length / SPEED[look]!;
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
