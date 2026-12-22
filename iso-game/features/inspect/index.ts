import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import { buildingAt, citizenAt } from "./inspect.ts";

/** With no tool active, a tap on the map says what is there (the "look" tab, and the player mode). */
export const inspectFeature = defineFeature({
  id: "inspect",
  beforeClick(tile: { x: number; y: number }, ctx: TGameHandlerContext): boolean {
    if (ctx.tools.activeKey() !== null) return false;
    const at = (x: number, y: number) => ctx.services.map.getTileNoGen(x, y) as GameTile | undefined;
    const citizen = citizenAt(at, tile.x, tile.y);
    const box = at(tile.x, tile.y)?.itemsBox;
    if (citizen) ctx.emit("inspected", { found: citizen });
    else if (box) ctx.emit("itemsBoxOverlayOpen", { box });
    else {
      const building = buildingAt(at, tile.x, tile.y);
      if (!building) return false;
      ctx.emit("inspected", { found: building });
    }
    return true;
  },
});
