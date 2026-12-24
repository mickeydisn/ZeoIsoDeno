// The inspect feature: what is under a click (building or citizen), sent to the page.
import { emitNews } from "@iso-game/protocol/toScreen.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import { buildingAt, citizenAt } from "./inspect.ts";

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
