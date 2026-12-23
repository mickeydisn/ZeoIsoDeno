/** What the mouse aims at: the plant under it, and how the aim is drawn. */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { Point } from "../../../../../libs/engine/game/types.ts";
import type { SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import type { Aim, PlantSeen, SceneCamera } from "../../../../../libs/web/gameUi/play/scene.ts";
import type { LandIso } from "./landIso.ts";
import { boxOf } from "./marks.ts";

/** Px of a tile's height on the screen at zoom 1 (`screenOf` counts `up` in tiles). */
export const TILE_UP = 64;
/** Added to the distance of a plant out of reach: any in reach is before it. */
const FAR = 1000;

/** The plant whose picture, from its foot to its top, is the nearest to the mouse. In a wood they cover each other: those in reach of the hand come first. */
export function plantUnder(land: LandIso, screenOf: SceneCamera["screenOf"], zoom: number, sx: number, sy: number, tile: Point, inReach: (p: Point) => boolean): PlantSeen | null {
  let best: PlantSeen | null = null, bestD = Infinity;
  // a tall plant shows above its foot: those nearer than the ground under the mouse count too
  for (let down = -1; down <= 8; down++) {
    for (let across = -3; across <= 3; across++) {
      if ((down + across) & 1) continue;
      const p = land.plantAt(tile.x - (down + across) / 2, tile.y - (down - across) / 2);
      if (!p) continue;
      const foot = screenOf(land.placeOf(p)), top = p.height * TILE_UP * zoom;
      const d = Math.hypot(sx - foot.x, Math.max(0, sy - foot.y, foot.y - top - sy));
      if (d > Math.max(12, (p.tree ? 26 : 22) * zoom)) continue;
      const rank = d + (inReach(p) ? 0 : FAR);
      if (rank < bestD) best = p, bestD = rank;
    }
  }
  return best;
}

/** What is aimed at: a gold ring at the foot of a plant (red: out of reach), else the tile. */
export function aimThings({ plant, tile, far }: Aim, tool: boolean): SceneThing[] {
  if (plant) return [{ kind: "mark", id: "aim", shape: "radius", x: plant.x + 0.5, y: plant.y + 0.5, r: 0.45, color: far ? "#ff5a48" : "#ffd36b" }];
  if (!tile || tool) return [];
  return [{ kind: "mark", id: "aim", shape: "tiles", tiles: [[tile.x, tile.y]], color: "#ffffff", alpha: 0.18, edge: true }];
}

/** The tiles that touch a group of tiles. */
export function ringOf(cells: Point[]): string[] {
  if (!cells.length) return [];
  const { x, y, w, h } = boxOf(cells), out: string[] = [];
  for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) if (i < 0 || j < 0 || i === w || j === h) out.push(tileKey(x + i, y + j));
  return out;
}
