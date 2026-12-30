/**
 * The boats of the links, apart from their drawing: the way of water between two places (found once), the
 * open water a fishing hut sails to, which boat carries a link and where it is in its round. Pure.
 */
import { cargoOf } from "../carriers/cargoShape.ts";
import type { Point } from "../types.ts";
import { findWaterway, type Navigable } from "./waterway.ts";

/** Seconds at a quay. */
export const DWELL = 4;
/** A fishing hut is on the shore: its boat leaves from right there. */
export const FISH_REACH = 5;

export type BoatLook = "voilier" | "peniche" | "vapeur" | "cargo";

/** Tiles a second: a speed that looks right, whatever the goods the link moves. */
export const BOAT_SPEED: Record<BoatLook, number> = { voilier: 1.6, peniche: 1.2, vapeur: 2.2, cargo: 2.4 };

/** The boat of a link: of its age, and the barge for what is heavy until the cargo ships. */
/** The ages at which `boatOf` changes its mind. */
export const BOAT_LOOKS_AGES = [1, 5, 6];

export function boatOf(age: number, item: string): BoatLook {
  if (age >= 6) return "cargo";
  if (cargoOf(item).shape === "lumps" || cargoOf(item).shape === "logs") return "peniche";
  return age >= 5 ? "vapeur" : "voilier";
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

export class BoatWays {
  private ways = new Map<string, Point[] | null>();
  private spots = new Map<number, Point | null>();

  constructor(private navigable: Navigable) {}

  /** The way between two places, or null: found once for the same places and bridges. */
  way(a: Point, b: Point, bridges: Set<string>, reach?: number): Point[] | null {
    const key = `${a.x},${a.y}>${b.x},${b.y}:${bridges.size}:${reach}`;
    let way = this.ways.get(key);
    if (way === undefined) this.ways.set(key, way = findWaterway(a, b, this.navigable, bridges, reach));
    return way;
  }

  /** The way of the boat of fishing hut `id`, out to open water, or null. */
  fishingWay(id: number, hut: Point, bridges: Set<string> = new Set()): Point[] | null {
    let spot = this.spots.get(id);
    if (spot === undefined) this.spots.set(id, spot = this.openWater(hut));
    return spot && this.way(hut, spot, bridges, FISH_REACH);
  }

  /** A water tile well away from `from` (10 to 16 tiles), or null. */
  private openWater(from: Point): Point | null {
    for (let r = 16; r >= 10; r -= 2) {
      const ring = Array.from({ length: 24 }, (_, i) => ({ x: Math.round(from.x + Math.cos(i * Math.PI / 12) * r), y: Math.round(from.y + Math.sin(i * Math.PI / 12) * r) }));
      const wet = this.navigable(ring);
      if (wet.length) return wet[0];
    }
    return null;
  }
}
