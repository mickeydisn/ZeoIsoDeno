// The inspect feature: what is under a click (building or citizen), sent to the page.
import { emitNews } from "@iso-game/protocol/toScreen.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import type { Inspected } from "../../core/types.ts";

// What a tap with no tool shows: the citizen, the building or the box of a tile (pure).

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

// -------------------------------------

/** With no tool active, a tap on the map says what is there (the "look" tab, and the player mode). */
export const inspectFeature = defineFeature({
  id: "inspect",
  beforeClick(tile: { x: number; y: number }, ctx: TGameHandlerContext): boolean {
    if (!ctx.services.options.inspect || ctx.tools.activeKey() !== null) return false;
    const at = (x: number, y: number) => ctx.services.map.getTileNoGen(x, y) as GameTile | undefined;
    const box = at(tile.x, tile.y)?.itemsBox;
    // a box under the pointer is nearer than a citizen of a tile beside it: only one standing on the box hides it
    const near = citizenAt(at, tile.x, tile.y);
    const citizen = box && near?.kind === "citizen" && (near.x !== tile.x || near.y !== tile.y) ? null : near;
    if (citizen) emitNews(ctx.emit, "inspected", { found: citizen });
    else if (box) ctx.emit("itemsBoxOverlayOpen", { box });
    else {
      const building = buildingAt(at, tile.x, tile.y);
      if (!building) return false;
      emitNews(ctx.emit, "inspected", { found: building });
    }
    return true;
  },
});
