/** What the mouse aims at: the plant under it, and how the aim is drawn. */
import { groveOf } from "@iso-engine/game/growing.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { Point } from "../../../../../libs/engine/game/types.ts";
import type { SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import type { Aim, PlantSeen, SceneCamera } from "../../../../../libs/web/gameUi/play/scene.ts";
import type { LandIso } from "./landIso.ts";
import type { Prey } from "./beasts.ts";
import { turnPoint } from "../../../../../libs/engine/iso/turn.ts";

/** Px of a tile's height on the screen at zoom 1 (`screenOf` counts `up` in tiles). */
export const TILE_UP = 64;
/** Half the width of a picture (px at zoom 1): the crown and the trunk of a tree, the rest. And how far beside it the mouse may be. */
const CROWN = 26, TRUNK = 9, SMALL = 20, BESIDE = 12;
/** The crown starts at this part of the height. */
const LEAVES = 0.35;

/** How far (px) the mouse is from the picture of a plant whose foot is at (0, 0): 0 when it is on it. */
function off(p: PlantSeen, dx: number, up: number, zoom: number): number {
  const top = p.height * TILE_UP * zoom, trunk = p.tree && p.height > 1 && up < top * LEAVES;
  return Math.hypot(Math.max(0, Math.abs(dx) - (p.tree && p.height > 1 ? trunk ? TRUNK : CROWN : SMALL) * zoom), Math.max(0, up - top, -up - 6 * zoom));
}

/**
 * The plant under the mouse: of the pictures it is on, the one drawn on top, in reach of the hand or not; beside them
 * all, the nearest. Only between trees that cover each other, the one in reach comes first (a thick wood).
 */
export function plantUnder(land: LandIso, screenOf: SceneCamera["screenOf"], zoom: number, sx: number, sy: number, tile: Point, inReach: (p: Point) => boolean, turn = 0): PlantSeen | null {
  let top: PlantSeen | null = null, tree: PlantSeen | null = null, near: PlantSeen | null = null, nearest = BESIDE * zoom;
  const depth = (p: PlantSeen) => turnPoint(turn, p.x, p.y).reduce((a, b) => a + b);
  const front = (p: PlantSeen, q: PlantSeen | null) => !q || depth(p) < depth(q);
  // a tall plant shows above its foot: those nearer than the ground under the mouse count too
  for (let down = -2; down <= 8; down++) {
    for (let across = -3; across <= 3; across++) {
      if ((down + across) & 1) continue;
      const [ox, oy] = turnPoint(-turn, -(down + across) / 2, -(down - across) / 2), p = land.plantAt(tile.x + ox, tile.y + oy);
      if (!p) continue;
      const foot = screenOf(land.placeOf(p)), d = off(p, sx - foot.x, foot.y - sy, zoom);
      if (d === 0) {
        if (front(p, top)) top = p;
        if (p.tree && inReach(p) && front(p, tree)) tree = p;
      } else if (d <= nearest) near = p, nearest = d;
    }
  }
  return top?.tree && !inReach(top) && tree ? tree : top ?? near;
}

/** The beast whose body is under the mouse, or nearest within a few pixels. */
export function preyUnder(prey: Prey[], screenOf: SceneCamera["screenOf"], zoom: number, sx: number, sy: number): Prey | null {
  let best: Prey | null = null, least = BESIDE * zoom;
  for (const p of prey) {
    const foot = screenOf(p.at), d = off(p, sx - foot.x, foot.y - sy, zoom);
    if (d <= least && (d < least || !best)) best = p, least = d;
  }
  return best;
}

/** What is aimed at: a gold ring at the foot of a plant (red: out of reach), else the tile. */
export function aimThings({ plant, tile, far }: Aim, tool: boolean): SceneThing[] {
  // a beast is where it walks, not on its tile
  const foot = plant && ("at" in plant ? (plant as Prey).at : { x: plant.x + 0.5, y: plant.y + 0.5 });
  if (plant && foot) return [{ kind: "mark", id: "aim", shape: "radius", ...foot, r: "at" in plant && (plant as Prey).height < 0.45 ? 0.3 : 0.45, color: far ? "#ff5a48" : "#ffd36b" }];
  if (!tile || tool) return [];
  return [{ kind: "mark", id: "aim", shape: "tiles", tiles: [[tile.x, tile.y]], color: "#ffffff", alpha: 0.18, edge: true }];
}

/** The tiles that touch a group of tiles. */
/** `keys` without the plantations of the growing buildings: their trees are seen. */
export function offGroves(placed: readonly Placed[], keys: string[]): string[] {
  const trees = new Set(placed.flatMap(groveOf).map((t) => tileKey(t.x, t.y)));
  return trees.size ? keys.filter((k) => !trees.has(k)) : keys;
}

export function ringOf(cells: Point[]): string[] {
  if (!cells.length) return [];
  const own = new Set(cells.map((c) => tileKey(c.x, c.y))), out = new Set<string>();
  for (const c of cells) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.add(tileKey(c.x + i, c.y + j));
  return [...out].filter((k) => !own.has(k));
}
