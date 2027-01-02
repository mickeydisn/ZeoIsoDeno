/**
 * Districts of a city: equal slices of the circle round the start, clockwise from the east, each
 * with its own list of buildings. Pure.
 */
import type { CityDistrict } from "../params.ts";

/** The index of the district of (x, y) for a city started at (cx, cy), among `count`. */
export function districtAt(count: number, cx: number, cy: number, x: number, y: number): number {
  const turn = (Math.atan2(y - cy, x - cx) / (2 * Math.PI) + 1) % 1;
  return Math.min(count - 1, Math.floor(turn * count));
}

/**
 * Picks the building of each new plot: the list of its district (else `fallback`), each list
 * used in turn. One picker per city.
 */
export function buildingPicker(
  fallback: readonly string[],
  districts: readonly CityDistrict[] | undefined,
  cx: number,
  cy: number,
): (x: number, y: number) => string {
  const used = new Map<number, number>();
  return (x, y) => {
    const i = districts?.length ? districtAt(districts.length, cx, cy, x, y) : -1;
    const list = i < 0 ? fallback : districts![i].buildList;
    const n = used.get(i) ?? 0;
    used.set(i, n + 1);
    return list[n % list.length];
  };
}
