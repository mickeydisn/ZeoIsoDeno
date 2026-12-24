import type { Inspected } from "../../core/types.ts";

/** What a tap with no tool shows: the citizen, the building or the box of a tile (pure). */
export type InspectTile = {
  entities?: unknown[];
  building?: unknown;
  itemsBox?: unknown;
};

export type { Inspected };

type Citizen = { name: string; activity?: string };
type BuildingData = { x: number; y: number; config: string };

const buildingData = (tile: InspectTile | null | undefined): BuildingData | null => {
  const data = (tile?.building as { building?: BuildingData } | undefined)?.building;
  return data && typeof data.config === "string" ? data : null;
};

/** A citizen on the tile or next to it (they are drawn a bit off their tile). */
export function citizenAt(at: (x: number, y: number) => InspectTile | null | undefined, x: number, y: number): Inspected | null {
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const c = at(x + dx, y + dy)?.entities?.[0] as Citizen | undefined;
    if (c) return { kind: "citizen", name: c.name, activity: c.activity ?? "walking", x: x + dx, y: y + dy };
  }
  return null;
}

/** The building of the tile: its config, and how many tiles around belong to the same one. */
export function buildingAt(at: (x: number, y: number) => InspectTile | null | undefined, x: number, y: number): Inspected | null {
  const found = buildingData(at(x, y));
  if (!found) return null;
  const seen = new Set([`${x},${y}`]);
  const todo = [[x, y]];
  while (todo.length && seen.size < 2000) {
    const [cx, cy] = todo.pop()!;
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      if (seen.has(`${nx},${ny}`) || buildingData(at(nx, ny)) !== found) continue;
      seen.add(`${nx},${ny}`);
      todo.push([nx, ny]);
    }
  }
  return { kind: "building", config: found.config, tiles: seen.size, x, y };
}
