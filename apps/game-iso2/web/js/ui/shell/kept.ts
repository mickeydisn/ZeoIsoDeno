/** Where the player dragged each window, kept by the browser from one visit to the next; refused: for this page only. */
import type { Box } from "./place.ts";

const KEY = "zeoiso-fenetres";
export type Spot = Pick<Box, "x" | "y">;

export function loadSpots(): Map<string, Spot> {
  try {
    const list = Object.entries(JSON.parse(globalThis.localStorage.getItem(KEY) ?? "{}") as Record<string, Spot>);
    return new Map(list.filter(([, s]) => Number.isFinite(s?.x) && Number.isFinite(s?.y)));
  } catch {
    return new Map();
  }
}

export function saveSpots(spots: Map<string, Spot>): void {
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...spots].map(([id, { x, y }]) => [id, { x, y }]))));
  } catch {
    // full or refused: kept until the page is left
  }
}
