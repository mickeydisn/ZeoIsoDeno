/** What the rules ask of the world (`WorldView`), answered from the land of the scene. */
import type { WorldView } from "@iso-engine/game/types.ts";
import { isOre } from "./plants.ts";
import type { SceneLand } from "./scene.ts";

export function worldViewOf(land: SceneLand): WorldView {
  return {
    near: (x, y, radius) => {
      if (land.plantsNear) return land.plantsNear(x, y, radius);
      const out: { x: number; y: number; sheet: string; label: string; n?: number }[] = [];
      for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
        for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
          if (Math.hypot(tx - x, ty - y) > radius) continue;
          const p = land.plantAt(tx, ty, true);
          if (p) out.push({ x: tx, y: ty, sheet: p.sheet, label: p.label, n: isOre(p.label) ? land.oreAt(tx, ty) : undefined });
        }
      }
      return out;
    },
    blocked: (cells) => land.blocked(cells),
    // the water tiles: a path becomes a log bridge there (the `path` rule counts them)
    water: (tiles) => tiles.filter((t) => land.dryTiles([t]) === false),
    amount: (x, y) => land.oreAt(x, y),
    navigable: (tiles) => tiles.filter((t) => land.wetTile(t.x, t.y)),
  };
}
