/**
 * What the pointer is on in the iso world (sceneIso.ts): the tile, the building, the beast or the plant.
 */
import { toLand } from "../../../../../../libs/engine/iso/view.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { GameState, Point } from "../../../../../../libs/engine/game/types.ts";
import type { LayoutTile } from "../../../../../../libs/engine/generator/building/villageLayout.ts";
import type { Aim } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { plantUnder, preyUnder } from "./aim.ts";
import type { LandIso } from "../land/landIso.ts";
import { type QuarterIndex, quarterUnder } from "../growing/quarterUnder.ts";
import type { SceneView } from "../scene/sceneIso.ts";

/** What the pointing reads of the scene. */
export interface PointedScene {
  view: SceneView;
  land: LandIso;
  /** The canvas in the window. */
  box: { left: number; top: number };
  /** A tool is in hand: the mouse aims at tiles, not at pictures. */
  tool: boolean;
  state: () => GameState | null;
  /** The tiles of the quarters (null: no game), and those drawn of one. */
  quarters: QuarterIndex | null;
  drawn: (id: number) => readonly LayoutTile[];
  prey: Parameters<typeof preyUnder>[0];
  screenOf: Parameters<typeof preyUnder>[1];
}

/** Px above the ground of the parts of a wall a pointer may be on, the highest first: its tile is the nearest one. */
const UPS = [56, 48, 40, 32, 24, 16, 8, 0];

/** The one of `pieces`, the tiles of a growing building, whose picture is under a point of the window. */
export function pieceUnder(view: SceneView, box: { left: number; top: number }, pieces: readonly Pick<LayoutTile, "x" | "y" | "solid">[], x: number, y: number): Point | null {
  const tiles = new Map(pieces.map((t) => [tileKey(t.x, t.y), t]));
  for (const up of UPS) {
    const tile = view.tileUnder(x - box.left, y - box.top + up * view.camera.view.zoom), t = tile && tiles.get(tileKey(tile.x, tile.y));
    if (t && (up <= 8 || t.solid)) return { x: t.x, y: t.y };
  }
  return null;
}

/** What the mouse aims at. `me`, `reach`: a plant further than that is marked as far. `walls`: buildings answer even to a tool. */
export function aimAt(scene: PointedScene, mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim {
  const none: Aim = { plant: null, tile: null, point: null, far: false };
  if (!mouse.inside) return none;
  const { view, land, box, tool, state, screenOf } = scene, sx = mouse.x - box.left, sy = mouse.y - box.top, { tile, id } = view.pick(sx, sy);
  if (!tile) return none;
  // the point on the flat top of the tile that was hit
  const p = toLand(view.camera.view, view.window, sx, sy, land.levelAt(tile.x, tile.y));
  const inTile = (v: number, t: number) => Math.min(t + 0.999, Math.max(t, v)), point = { x: inTile(p.x, tile.x), y: inTile(p.y, tile.y) };
  // the posts and strings of a site let the ground show between them: it answers there too
  const sites = tool ? [] : state()?.placed.filter((b) => !b.built) ?? [];
  const raised = sites.length ? [0, 8, 16, 24, 40, 56].map((up) => view.tileUnder(sx, sy + up * view.camera.view.zoom)) : [];
  const site = sites.find((b) => raised.some((t) => t && b.cells.some((c) => c.x === t.x && c.y === t.y)));
  // a building answers over its whole picture, but to a hand that places another one behind it
  const hit = walls || !tool ? state()?.placed.find((b) => `bld-${b.id}` === id?.split(":")[0]) : undefined;
  // a quarter answers anywhere on it, roofs, courts and its own paths: to empty hands only
  const quarter = hit || !scene.quarters ? null : quarterUnder(scene.quarters, (x, y) => view.tileUnder(x, y), scene.drawn, view.camera.view.zoom, sx, sy, tool || walls);
  if (quarter) return { ...none, tile: quarter.tile, point };
  if (hit ?? site) {
    const near = (c: Point) => Math.hypot(c.x + 0.5 - point.x, c.y + 0.5 - point.y);
    return { ...none, tile: (hit ?? site)!.cells.reduce((a, b) => near(b) < near(a) ? b : a), point };
  }
  const prey = preyUnder(scene.prey, screenOf, view.camera.view.zoom, sx, sy);
  const plant = prey ?? plantUnder(land, screenOf, view.camera.view.zoom, sx, sy, tile, (p) => Math.hypot(p.x - me.x, p.y - me.y) <= reach, view.camera.view.turn);
  return { plant, tile, point, far: !!plant && Math.hypot(plant.x - me.x, plant.y - me.y) > reach };
}
